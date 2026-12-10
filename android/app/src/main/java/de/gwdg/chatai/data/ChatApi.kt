package de.gwdg.chatai.data

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.flow.flowOn
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withContext
import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import okhttp3.Call
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.Callback
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Response
import java.io.IOException
import java.text.DateFormat
import java.util.Date
import java.util.concurrent.TimeUnit
import kotlin.coroutines.resume
import kotlin.coroutines.resumeWithException

/** The OIDC session is gone (login redirect or 401): the user has to sign in again. */
class SessionExpired : IOException("Your session expired. Sign in again.")

class ApiError(val status: Int, message: String) : IOException(message)

/**
 * The model API: `/models`, `/user` and `/chat/completions` (streamed). Mirrors the
 * request the web builds in `apis/chatCompletions.jsx` + `utils/sendMessage.jsx`.
 */
class ChatApi(
    private val connection: Connection,
    private val client: OkHttpClient = defaultClient,
) {
    companion object {
        val defaultClient: OkHttpClient = OkHttpClient.Builder()
            .followRedirects(false)
            .followSslRedirects(false)
            .connectTimeout(20, TimeUnit.SECONDS)
            .readTimeout(10, TimeUnit.MINUTES)
            .build()

        private const val JSON = "application/json"
        val INTERNAL_TOOLS = setOf("audio_transcription")

        /** The JSON body of one chat request. Pure, so tests can compare it with the web. */
        fun buildRequest(
            conversation: Conversation,
            model: ModelInfo?,
            stream: Boolean = true,
            now: Date = Date(),
            /** Extra system context, e.g. the files of attached workspaces. */
            context: String? = null,
            /** Function tools the app runs itself ([AgentTools]); empty sends the gateway tools. */
            functionTools: List<String> = emptyList(),
            /** Tool-call turns of this answer so far (assistant `tool_calls` + `tool` results). */
            toolTurns: List<JsonObject> = emptyList(),
            /** `"none"` makes the model answer with what it has (the tool loop's last round). */
            toolChoice: String? = null,
        ): JsonObject {
            val settings = conversation.settings
            val modelId = settings.model ?: model?.id
            // External models never get the gateway tools, like the web (brand + data-safety rule).
            val toolsActive = settings.enableTools && model?.external != true
            var system = settings.systemPrompt + context.orEmpty()
            if (toolsActive) {
                val date = DateFormat.getDateTimeInstance().format(now)
                system = "\n\n--- Begin System Context ---\nCurrent Date: $date\n--- End System Context ---$system"
            }
            val messages = buildJsonArray {
                if (system.isNotBlank()) add(buildJsonObject { put("role", "system"); put("content", system) })
                for (m in conversation.messages) {
                    if (m.role != "user" && m.role != "assistant") continue
                    if (m.role == "assistant" && m.error != null && m.text.isBlank()) continue
                    add(messageJson(m))
                }
                toolTurns.forEach { add(it) }
            }
            return buildJsonObject {
                put("model", modelId)
                put("messages", messages)
                put("temperature", settings.temperature)
                put("top_p", settings.topP)
                put("stream", stream)
                if (stream) put("stream_options", buildJsonObject { put("include_usage", true) })
                ModelDefaults.reasoningParams(modelId, settings.reasoningEffort).forEach { (k, v) -> put(k, v) }
                val arcana = settings.activeArcana?.takeIf { toolsActive }
                if (toolsActive && functionTools.isNotEmpty()) {
                    put("tools", AgentTools.definitions(functionTools))
                    toolChoice?.let { put("tool_choice", it) }
                    // The gateway still reads the Arcana next to function tools (web: gatewayRequestFields).
                    arcana?.let { id -> put("arcana", buildJsonObject { put("id", id) }) }
                } else if (toolsActive) {
                    put("enable_tools", true)
                    put("tools", buildJsonArray {
                        ChatSettings.TOOL_KEYS.filter { settings.toolOn(it) && (it != "arcana" || arcana != null) }
                            .forEach { key -> add(buildJsonObject { put("type", key) }) }
                        INTERNAL_TOOLS.forEach { key -> add(buildJsonObject { put("type", key) }) }
                    })
                    // web: sendMessage sets limit 3 on the plain path
                    arcana?.let { id -> put("arcana", buildJsonObject { put("id", id); put("limit", 3) }) }
                }
            }
        }

        /**
         * One web search through the server's tool gateway, for accounts without `/websearch`:
         * the gateway searches and the model condenses the pages into findings with URLs.
         */
        fun gatewaySearchRequest(model: String, query: String, now: Date = Date()): JsonObject = buildJsonObject {
            put("model", model)
            put("stream", true)
            put("temperature", 0.2)
            put("messages", buildJsonArray {
                val date = DateFormat.getDateTimeInstance().format(now)
                add(buildJsonObject {
                    put("role", "system")
                    put("content", "--- Begin System Context ---\nCurrent Date: $date\n--- End System Context ---\nYou are a web search tool. Search once and reply only with the relevant findings as a short list, each with its source URL.")
                })
                add(buildJsonObject { put("role", "user"); put("content", "Search the web for: $query") })
            })
            ModelDefaults.reasoningParams(model, 0).forEach { (k, v) -> put(k, v) }
            put("enable_tools", true)
            put("tools", buildJsonArray { add(buildJsonObject { put("type", "web_search") }) })
        }

        private fun messageJson(m: Message): JsonObject = buildJsonObject {
            put("role", m.role)
            if (m.role == "assistant") {
                put("content", ThinkText.answerOnly(m.text))
                return@buildJsonObject
            }
            val texts = m.attachments.filter { it.text != null }
            val images = m.attachments.filter { it.dataUrl != null }
            val body = buildString {
                append(m.text)
                for (a in texts) append("\n\n<attachment name=\"${a.name}\">\n${a.text}\n</attachment>")
            }
            if (images.isEmpty()) {
                put("content", body)
            } else {
                put("content", buildJsonArray {
                    add(buildJsonObject { put("type", "text"); put("text", body) })
                    images.forEach { img ->
                        add(buildJsonObject {
                            put("type", "image_url")
                            put("image_url", buildJsonObject { put("url", img.dataUrl) })
                        })
                    }
                })
            }
        }

        /** Readable text for an HTTP error, like `utils/modelErrors.js#friendlyModelError`. */
        fun friendlyError(status: Int, body: String): String {
            val parsed = runCatching { AppJson.parseToJsonElement(body) }.getOrNull()
            val msg = parsed?.get("error")?.let { it["message"].str() ?: it.str() }
                ?: parsed?.get("message").str()
                ?: parsed?.get("detail").str()
                ?: body.take(200).ifBlank { null }
            return when (status) {
                429 -> "The rate limit is reached. Try again later." + (msg?.let { " ($it)" } ?: "")
                503 -> msg ?: "The model is not available right now."
                else -> "$status ${msg ?: "Request failed"}"
            }
        }
    }

    private fun request(url: String): Request.Builder = Request.Builder().url(url).apply {
        connection.headers().forEach { (k, v) -> header(k, v) }
    }

    private suspend fun Call.await(): Response = suspendCancellableCoroutine { cont ->
        enqueue(object : Callback {
            override fun onFailure(call: Call, e: IOException) { if (cont.isActive) cont.resumeWithException(e) }
            override fun onResponse(call: Call, response: Response) { cont.resume(response) }
        })
        cont.invokeOnCancellation { cancel() }
    }

    private fun checkSession(response: Response) {
        if (connection.kind == Connection.Kind.CHATAI && (response.code in 300..399 || response.code == 401)) {
            response.close()
            throw SessionExpired()
        }
    }

    private suspend fun getJson(url: String): JsonElement = withContext(Dispatchers.IO) {
        val response = client.newCall(request(url).header("Accept", JSON).get().build()).await()
        checkSession(response)
        response.use {
            val body = it.body.string()
            if (!it.isSuccessful) {
                if (it.code == 401) throw ApiError(401, "The API key was rejected (401).")
                throw ApiError(it.code, friendlyError(it.code, body))
            }
            val parsed = runCatching { AppJson.parseToJsonElement(body) }
                .getOrElse { _ -> throw ApiError(it.code, "The server did not answer with JSON.") }
            // The Chat AI back service answers an upstream rejection with 200 (AGENTS.md §4.8).
            parsed["message"].str()?.takeIf { msg -> msg.contains("Unauthorized", true) }?.let { msg ->
                if (connection.kind == Connection.Kind.CHATAI) throw SessionExpired()
                throw ApiError(401, msg)
            }
            parsed
        }
    }

    suspend fun models(): List<ModelInfo> = ModelInfo.parse(getJson(connection.modelsUrl))

    suspend fun user(): JsonElement? = connection.userUrl?.let { getJson(it) }

    /** One non-streamed completion, used for chat titles. */
    suspend fun complete(model: String, messages: List<Pair<String, String>>): String = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("model", model)
            put("messages", JsonArray(messages.map { (role, content) ->
                buildJsonObject { put("role", role); put("content", content) }
            }))
            put("temperature", 0.3)
            put("stream", false)
            ModelDefaults.reasoningParams(model, 0).forEach { (k, v) -> put(k, v) }
        }
        val req = request(connection.chatUrl).post(body.toString().toRequestBody(JSON.toMediaType())).build()
        val response = client.newCall(req).await()
        checkSession(response)
        response.use {
            val text = it.body.string()
            if (!it.isSuccessful) throw ApiError(it.code, friendlyError(it.code, text))
            val json = AppJson.parseToJsonElement(text)
            json["choices"].arr()?.firstOrNull()?.get("message")?.get("content").str().orEmpty()
        }
    }

    private suspend fun postJson(url: String, body: JsonObject): Response = withContext(Dispatchers.IO) {
        val req = request(url).header("Accept", JSON).post(body.toString().toRequestBody(JSON.toMediaType())).build()
        val response = client.newCall(req).await()
        checkSession(response)
        if (!response.isSuccessful) {
            val text = response.use { it.body.string() }
            throw ApiError(response.code, friendlyError(response.code, text))
        }
        response
    }

    /** `POST /websearch` (saia-engine), like `webSearch` in `apis/agentEndpoints.ts`. */
    suspend fun webSearch(query: String, count: Int? = null, freshness: String? = null): JsonElement = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("query", query)
            count?.let { put("count", it.coerceIn(1, 10)) }
            freshness?.takeIf { it in setOf("day", "week", "month", "year") }?.let { put("freshness", it) }
        }
        postJson(connection.routeUrl("websearch"), body).use { AppJson.parseToJsonElement(it.body.string()) }
    }

    /** `POST /images/generations`; returns the image as a `data:` URL. */
    suspend fun generateImage(prompt: String, size: String? = null): String = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("prompt", prompt)
            put("n", 1)
            size?.takeIf { Regex("\\d+x\\d+").matches(it) }?.let { put("size", it) }
        }
        postJson(connection.routeUrl("images/generations"), body).use { readImage(it) }
    }

    /** `POST /images/edits` (multipart, like `editImage`); returns the result as a `data:` URL. */
    suspend fun editImage(image: ByteArray, name: String, prompt: String): String = withContext(Dispatchers.IO) {
        val form = okhttp3.MultipartBody.Builder().setType(okhttp3.MultipartBody.FORM)
            .addFormDataPart("image", name, image.toRequestBody("image/png".toMediaType()))
            .addFormDataPart("prompt", prompt)
            .build()
        val req = request(connection.routeUrl("images/edits")).post(form).build()
        val response = client.newCall(req).await()
        checkSession(response)
        if (!response.isSuccessful) {
            val text = response.use { it.body.string() }
            throw ApiError(response.code, friendlyError(response.code, text))
        }
        response.use { readImage(it) }
    }

    /** `POST /audio/speech` (Kokoro, mp3); returns a `data:audio/mpeg` URL. */
    suspend fun generateSpeech(input: String, voice: String = AgentTools.DEFAULT_VOICE): String = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("model", AgentTools.SPEECH_MODEL)
            put("input", input)
            put("voice", voice)
            put("response_format", "mp3")
        }
        postJson(connection.routeUrl("audio/speech"), body).use { r ->
            "data:audio/mpeg;base64," + android.util.Base64.encodeToString(r.body.bytes(), android.util.Base64.NO_WRAP)
        }
    }

    /** Asks the vision model about an image (`explainImage`). */
    suspend fun explainImage(dataUrl: String, question: String): String = withContext(Dispatchers.IO) {
        val body = buildJsonObject {
            put("model", AgentTools.EXPLAIN_IMAGE_MODEL)
            put("stream", false)
            put("messages", buildJsonArray {
                add(buildJsonObject {
                    put("role", "user")
                    put("content", buildJsonArray {
                        add(buildJsonObject { put("type", "text"); put("text", question) })
                        add(buildJsonObject { put("type", "image_url"); put("image_url", buildJsonObject { put("url", dataUrl) }) })
                    })
                })
            })
        }
        postJson(connection.chatUrl, body).use { r ->
            AppJson.parseToJsonElement(r.body.string())["choices"].arr()?.firstOrNull()?.get("message")?.get("content").str()
                ?.trim()?.takeIf { it.isNotEmpty() } ?: throw ApiError(r.code, "The image model returned no description")
        }
    }

    private fun readImage(r: Response): String {
        val type = r.header("Content-Type").orEmpty()
        if (!type.contains("json")) {
            val bytes = r.body.bytes()
            return "data:${type.ifBlank { "image/png" }.substringBefore(';')};base64," +
                android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP)
        }
        val json = AppJson.parseToJsonElement(r.body.string())
        val b64 = json["data"].arr()?.firstOrNull()?.get("b64_json").str()
            ?: throw ApiError(r.code, "The image endpoint returned no image")
        return "data:image/png;base64,$b64"
    }

    /**
     * Streams the SSE chunks of one chat turn. Waits through a cold-starting model
     * (503 "Model Not Loaded") for up to two minutes, like `fetchClient.js`.
     */
    fun stream(body: JsonObject, onColdStart: (Boolean) -> Unit = {}): Flow<JsonElement> = flow {
        var call: Call? = null
        // A blocking read is not interrupted by coroutine cancellation: cancel the call instead.
        currentCoroutineContext()[Job]?.invokeOnCompletion { call?.cancel() }
        val deadline = System.currentTimeMillis() + 120_000
        var response: Response
        while (true) {
            val req = request(connection.chatUrl)
                .header("Accept", "text/event-stream")
                .post(body.toString().toRequestBody(JSON.toMediaType()))
                .build()
            call = client.newCall(req)
            response = call.await()
            checkSession(response)
            if (response.code == 503 && System.currentTimeMillis() < deadline) {
                val text = response.body.string()
                response.close()
                if (text.contains("not loaded", ignoreCase = true)) {
                    onColdStart(true)
                    delay(10_000)
                    continue
                }
                throw ApiError(503, friendlyError(503, text))
            }
            break
        }
        onColdStart(false)
        if (!response.isSuccessful) {
            val text = response.body.string()
            response.close()
            throw ApiError(response.code, friendlyError(response.code, text))
        }
        response.use { r ->
            val source = r.body.source()
            while (!source.exhausted()) {
                val line = source.readUtf8Line() ?: break
                if (!line.startsWith("data:")) continue
                val data = line.removePrefix("data:").trim()
                if (data.isEmpty()) continue
                if (data == "[DONE]") break
                val chunk = runCatching { AppJson.parseToJsonElement(data) }.getOrNull() ?: continue
                emit(chunk)
            }
        }
    }.flowOn(Dispatchers.IO)
}

