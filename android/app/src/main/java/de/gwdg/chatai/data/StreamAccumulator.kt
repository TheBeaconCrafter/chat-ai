package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

class StreamError(message: String, val code: String? = null) : Exception(message)

/**
 * Folds the SSE chunks of one answer into text, sources, images and usage — the
 * Android port of the stream loop in `front/src/utils/sendMessage.jsx`.
 * Reasoning and tool events are wrapped in `<think>…</think>` the same way.
 */
class StreamAccumulator {
    private val text = StringBuilder()
    private var inThinking = false
    val sources = mutableListOf<Source>()
    val images = mutableListOf<String>()
    val audios = mutableListOf<String>()
    val files = mutableListOf<Attachment>()
    var usage: Usage? = null; private set
    var finishReason: String? = null; private set
    var thinkingStartedAt: Long? = null; private set
    var thinkingEndedAt: Long? = null; private set

    val currentText: String get() = text.toString()

    private class PendingCall(val id: String, val name: String, val arguments: StringBuilder)
    private val calls = sortedMapOf<Int, PendingCall>()
    private val roundContent = StringBuilder()

    /** Function calls the model asked for in the current round. */
    val toolCalls: List<ToolCall> get() = calls.values.map { ToolCall(it.id, it.name, it.arguments.toString()) }

    /** The answer text of the current round, without reasoning: what goes back into the history. */
    val roundText: String get() = roundContent.toString()

    /** Starts the next request of a tool loop: text, sources and images carry over. */
    fun startRound() {
        calls.clear()
        roundContent.clear()
        finishReason = null
    }

    /** Appends a step of the app's own tool loop to the reasoning block. */
    fun note(step: String, now: Long = System.currentTimeMillis()) {
        if (!inThinking) {
            text.append("<think>")
            inThinking = true
            if (thinkingStartedAt == null) thinkingStartedAt = now
        }
        text.append(step)
    }

    /** Returns true when the chunk changed something visible. */
    fun accept(chunk: JsonElement, now: Long = System.currentTimeMillis()): Boolean {
        if (chunk["object"].str() == "error") {
            throw StreamError(chunk["message"].str() ?: "Unknown error", chunk["code"].str() ?: chunk["type"].str())
        }
        chunk["error"]?.let { err ->
            throw StreamError(err["message"].str() ?: err.str() ?: "Unknown error", err["code"].str())
        }
        chunk["usage"].obj()?.let { u ->
            usage = Usage(
                promptTokens = u["prompt_tokens"].num()?.toLong() ?: 0,
                completionTokens = u["completion_tokens"].num()?.toLong() ?: 0,
                totalTokens = u["total_tokens"].num()?.toLong() ?: 0,
            )
        }
        val choice = chunk["choices"].arr()?.firstOrNull()
        choice?.get("finish_reason")?.str()?.let { finishReason = it }
        val delta = choice?.get("delta").obj() ?: return false

        val process = StringBuilder()
        (delta["reasoning"].str() ?: delta["reasoning_content"].str())?.let { process.append(it) }

        delta["tool_calls"].arr()?.forEach { call ->
            val fn = call["function"] ?: return@forEach
            val name = fn["name"].str()
            val rawArgs = fn["arguments"]
            if (name != null && name.endsWith(".event")) {
                // A status event of the server's tool gateway, complete in one chunk.
                val args: JsonElement? = rawArgs.str()?.let { runCatching { AppJson.parseToJsonElement(it) }.getOrNull() } ?: rawArgs.obj()
                if (args is JsonObject) {
                    if (name == "websearch.event") sourceFrom(args)?.let { s -> if (sources.none { it.url == s.url }) sources += s }
                    toolEventText(name, args)?.let { process.append(it) }
                }
                return@forEach
            }
            // A function call of ours: the name arrives once, the arguments in pieces.
            val index = call["index"].num()?.toInt() ?: 0
            val part = rawArgs.str() ?: rawArgs.obj()?.toString() ?: ""
            val current = calls[index]
            if (name != null && current == null) {
                calls[index] = PendingCall(call["id"].str() ?: "call_${index}_${System.nanoTime()}", name, StringBuilder(part))
            } else current?.arguments?.append(part)
        }

        if (process.isNotEmpty()) {
            if (!inThinking) {
                text.append("<think>")
                inThinking = true
                if (thinkingStartedAt == null) thinkingStartedAt = now
            }
            text.append(process)
        }

        // Gateway audio (web: `delta.audio` in sendMessage.jsx), one whole file per delta.
        delta["audio"].obj()?.let { audio ->
            audio["data"].str()?.takeIf { it.isNotEmpty() }?.let { b64 ->
                val format = audio["format"].str() ?: "wav"
                audios += "data:${if (format == "mp3") "audio/mpeg" else "audio/$format"};base64,$b64"
            }
        }

        val content = delta["content"]
        val contentText = content.str()
        if (!contentText.isNullOrEmpty()) {
            closeThinking(now)
            text.append(contentText)
            roundContent.append(contentText)
        } else if (content is JsonObject && content["type"].str() == "image") {
            content["image_url"].str()?.takeIf { it.startsWith("data:") }?.let { images += it }
        }
        return process.isNotEmpty() || !contentText.isNullOrEmpty() || content is JsonObject || delta["audio"] != null
    }

    /** Closes an open reasoning block at the end of the stream. */
    fun finish(now: Long = System.currentTimeMillis()) = closeThinking(now)

    private fun closeThinking(now: Long) {
        if (inThinking) {
            text.append("</think>")
            inThinking = false
            thinkingEndedAt = now
        }
    }

    val thoughtSeconds: Int?
        get() {
            val start = thinkingStartedAt ?: return null
            val end = thinkingEndedAt ?: return null
            return ((end - start) / 1000).toInt().coerceAtLeast(1)
        }

    companion object {
        fun sourceFrom(arg: JsonObject): Source? {
            val event = arg["event"].str()
            if (event != "websearch_page_cache" && event != "fetch") return null
            val url = arg["url"].str()?.takeIf { it.startsWith("http") } ?: return null
            return Source(url, arg["title"].str())
        }

        /** Same strings as `handleToolEvent` on the web. */
        fun toolEventText(name: String, arg: JsonObject): String? {
            val event = arg["event"].str()
            fun s(key: String) = arg[key]?.let { it.str() ?: it.toString() } ?: "undefined"
            return when (name) {
                "tools.event" -> if (event == "error") "Could not use tools: ${s("msg")}\n\n" else null
                "mcp.event" -> when (event) {
                    "call" -> "Calling MCP server: ${s("server")}\n\nfunction: `${s("function")}` with args: `${s("arguments")}`\n\n"
                    "result" -> "MCP response received of type `${s("type")}`\n\n"
                    else -> null
                }
                "rscript.event" -> when (event) {
                    "preparing_script" -> "Running R Script:\n```r\n${s("script")}\n```\n\n"
                    "error" -> "Cannot use Rscript: ${s("msg")}\n\n"
                    else -> null
                }
                "websearch.event" -> when (event) {
                    "begin" -> "Searching for \"${s("query")}\" on "
                    "config" -> "${s("search-engine")}\n\n"
                    "websearch_done" -> "Web search completed. Used ${s("selected")} relevant sources.\n\n"
                    "websearch_page_cache", "fetch" -> "Reading source: ${s("url")}\n\n"
                    "error" -> "Websearch Error: ${s("msg")}\n\n"
                    else -> null
                }
                "arcana.event" -> if (event == "accessing") "Reading arcana \"${s("arcana")}\" \n\n" else null
                "image.event" -> when (event) {
                    "image_creation_begin" -> "Generating image: \"${s("query")}\" \n\n"
                    "image_modify_begin" -> "Modifying image: ${s("query")}\n\n"
                    "error" -> "Image generation failed: ${s("msg")}\n\n"
                    else -> null
                }
                "audio.event" -> when (event) {
                    "audio_creation_begin" -> "Generating audio: \"${s("query")}\" \n\n"
                    "error" -> "Audio generation failed: ${s("msg")}\n\n"
                    else -> null
                }
                "audio_transcription.event" -> when (event) {
                    "begin" -> "Transcribing audio: "
                    "done" -> "${s("transcription")}\n\n"
                    "error" -> "Audio transcription failed: ${s("msg")}\n\n"
                    else -> null
                }
                else -> null
            }
        }
    }
}
