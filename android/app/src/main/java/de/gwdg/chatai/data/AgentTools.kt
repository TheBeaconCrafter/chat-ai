package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import kotlinx.serialization.json.putJsonArray
import kotlinx.serialization.json.putJsonObject

/** One function call the model asked for, assembled from the streamed `tool_calls` deltas. */
data class ToolCall(val id: String, val name: String, val arguments: String) {
    val args: JsonObject get() = runCatching { AppJson.parseToJsonElement(arguments) }.getOrNull().obj() ?: JsonObject(emptyMap())
}

/** An image the tools can address by number: an upload or an image the model generated. */
data class ChatImage(val dataUrl: String, val label: String)

/**
 * The function tools the app runs itself, in a loop — the Android port of the web's browser
 * agent tools (`front/src/agent/tools.ts`: `web_search`, `generate_image`, `edit_image`,
 * `explain_image`, `generate_speech`, `create_docx`).
 *
 * The server's tool gateway (`enable_tools`) runs at most one web search and then ends the turn,
 * so a request such as "search, then make an image of it" stopped after the search. With function
 * tools the model can chain them: the app calls `/websearch`, `/images/generations`, `/images/edits`, `/audio/speech` itself
 * and sends the results back until the model answers without a tool call.
 */
object AgentTools {
    const val WEB_SEARCH = "web_search"
    const val GENERATE_IMAGE = "generate_image"
    const val EDIT_IMAGE = "edit_image"
    const val EXPLAIN_IMAGE = "explain_image"
    const val GENERATE_SPEECH = "generate_speech"
    const val CREATE_DOCX = "create_docx"

    /** The vision model `explain_image` asks (web: `EXPLAIN_IMAGE_MODEL`). */
    const val EXPLAIN_IMAGE_MODEL = "gemma-4-31b-it"
    /** Kokoro voice and model of `generate_speech` (web: `DEFAULT_VOICE`, `SPEECH_MODEL`). */
    const val DEFAULT_VOICE = "bf_alice"
    const val SPEECH_MODEL = "speaches-ai/Kokoro-82M-v1.0-ONNX"

    /** Settings switch → function tool, like `TOGGLES` in tools.ts. */
    private val TOGGLES = linkedMapOf(
        "web_search" to WEB_SEARCH,
        "image_generation" to GENERATE_IMAGE,
        "image_modification" to EDIT_IMAGE,
        "image_analysis" to EXPLAIN_IMAGE,
        "audio_generation" to GENERATE_SPEECH,
        "create_docx" to CREATE_DOCX,
    )

    /** Rounds of tool calls in one answer before the loop gives up. */
    const val MAX_ROUNDS = 8

    /**
     * The function tools for this turn, or empty when the turn goes to the gateway: tools off,
     * an external model (never gets tools), a model configured without tool support, or none
     * of the switches that have a function tool is on.
     */
    fun offered(settings: ChatSettings, model: ModelInfo?): List<String> {
        if (!settings.enableTools || model?.external == true) return emptyList()
        if (ModelDefaults.get(settings.model ?: model?.id)?.tools == false) return emptyList()
        return TOGGLES.filter { (toggle, _) -> settings.toolOn(toggle) }.values.toList()
    }

    fun definitions(names: List<String>): JsonArray = buildJsonArray {
        names.forEach { name -> DEFINITIONS[name]?.let { add(it) } }
    }

    /** Every image of the chat, numbered from 1 in order of appearance. */
    fun chatImages(messages: List<Message>): List<ChatImage> = buildList {
        messages.forEach { m ->
            m.attachments.filter { it.dataUrl != null && it.mime.startsWith("image") }
                .forEach { add(ChatImage(it.dataUrl!!, "${it.name} (uploaded by the user)")) }
            m.images.forEach { add(ChatImage(it, "image generated earlier in this chat")) }
        }
    }

    /** System context that tells the model which image numbers exist. */
    fun imageContext(images: List<ChatImage>, tools: List<String>): String? {
        if (images.isEmpty() || (EDIT_IMAGE !in tools && EXPLAIN_IMAGE !in tools)) return null
        val lines = images.mapIndexed { i, img -> "${i + 1}. ${img.label}" }.joinToString("\n")
        return "\n\nImages in this chat (refer to them by number in $EDIT_IMAGE / $EXPLAIN_IMAGE):\n$lines"
    }

    private fun function(name: String, description: String, params: () -> JsonObject) = buildJsonObject {
        put("type", "function")
        putJsonObject("function") {
            put("name", name)
            put("description", description)
            put("parameters", params())
        }
    }

    private fun schema(required: List<String>, vararg props: Pair<String, JsonObject>) = buildJsonObject {
        put("type", "object")
        putJsonObject("properties") { props.forEach { (k, v) -> put(k, v) } }
        putJsonArray("required") { required.forEach { add(JsonPrimitive(it)) } }
    }

    private fun prop(type: String, description: String) = buildJsonObject { put("type", type); put("description", description) }

    private val IMAGE_PARAM = prop("integer", "Number of the image in this chat (see the list in the system context); default: the most recent image")

    private val DEFINITIONS: Map<String, JsonObject> = mapOf(
        WEB_SEARCH to function(
            WEB_SEARCH,
            "Search the web. Returns up to `count` results with title, URL and snippet. Operators such as site:, filetype: and \"quotes\" go into the query. Only one search per answer is allowed, so make the query count.",
        ) {
            schema(
                listOf("query"),
                "query" to prop("string", "Search query"),
                "count" to prop("integer", "Number of results, 1-10, default 10"),
                "freshness" to buildJsonObject {
                    put("type", "string")
                    putJsonArray("enum") { listOf("day", "week", "month", "year").forEach { add(JsonPrimitive(it)) } }
                    put("description", "Only results from the last day/week/month/year")
                },
            )
        },
        GENERATE_IMAGE to function(
            GENERATE_IMAGE,
            "Generate an image (png) from a text prompt. The image is shown to the user below your answer.",
        ) {
            schema(listOf("prompt"), "prompt" to prop("string", "Description of the image"), "size" to prop("string", "e.g. 1024x1024"))
        },
        EDIT_IMAGE to function(
            EDIT_IMAGE,
            "Change an existing image of this chat according to a prompt. The result (png) is shown to the user below your answer.",
        ) {
            schema(listOf("prompt"), "image" to IMAGE_PARAM, "prompt" to prop("string", "What to change"))
        },
        EXPLAIN_IMAGE to function(
            EXPLAIN_IMAGE,
            "Have a vision model describe an image of this chat or answer a question about it. Use it when you cannot see images yourself.",
        ) {
            schema(emptyList(), "image" to IMAGE_PARAM, "question" to prop("string", "A specific question about the image"))
        },
        GENERATE_SPEECH to function(
            GENERATE_SPEECH,
            "Turn text into spoken audio (mp3). The audio is shown to the user as a player below your answer.",
        ) {
            schema(listOf("text"), "text" to prop("string", "What to say"), "voice" to prop("string", "Kokoro voice id, default $DEFAULT_VOICE"))
        },
        CREATE_DOCX to function(
            CREATE_DOCX,
            "Create a Word document (.docx) from Markdown. Supports #-headings, paragraphs, - and 1. lists, **bold**, *italic* and `code`. The file is shown to the user below your answer.",
        ) {
            schema(
                listOf("markdown"),
                "markdown" to prop("string", "Content in Markdown"),
                "title" to prop("string", "Document title (metadata)"),
                "file_name" to prop("string", "File name ending in .docx"),
            )
        },
    )

    /** The assistant turn that asked for [calls], as it goes back into the history. */
    fun assistantTurn(content: String, calls: List<ToolCall>): JsonObject = buildJsonObject {
        put("role", "assistant")
        if (content.isBlank()) put("content", JsonNull) else put("content", content)
        putJsonArray("tool_calls") {
            calls.forEach { c ->
                add(buildJsonObject {
                    put("id", c.id)
                    put("type", "function")
                    putJsonObject("function") { put("name", c.name); put("arguments", c.arguments.ifBlank { "{}" }) }
                })
            }
        }
    }

    fun toolResult(call: ToolCall, content: String): JsonObject = buildJsonObject {
        put("role", "tool")
        put("tool_call_id", call.id)
        put("content", content)
    }

    /** Text for the model from a `/websearch` answer, like the web tool's result. */
    fun searchResultText(query: String, result: JsonElement?): Pair<String, List<Source>> {
        val items = result["results"].arr().orEmpty().mapNotNull { it.obj() }
        if (items.isEmpty()) return "No results for \"$query\"." to emptyList()
        val sources = items.mapNotNull { r -> r["url"].str()?.takeIf { it.startsWith("http") }?.let { Source(it, r["title"].str()) } }
        val text = items.mapIndexed { i, r ->
            val snippet = r["snippet"].str()?.replace(Regex("\\s+"), " ")?.takeIf { it.isNotBlank() }
            "${i + 1}. ${r["title"].str().orEmpty()}\n   ${r["url"].str().orEmpty()}" + (snippet?.let { "\n   $it" } ?: "")
        }.joinToString("\n\n")
        return text to sources
    }

    /** A safe `.docx` file name from the model's suggestion or the title. */
    fun docxName(fileName: String?, title: String?): String {
        val base = (fileName ?: title ?: "document").substringAfterLast('/').removeSuffix(".docx")
            .replace(Regex("[^\\p{L}\\p{N} ._-]"), "").trim().take(60).ifBlank { "document" }
        return "$base.docx"
    }
}
