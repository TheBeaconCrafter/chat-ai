package de.gwdg.chatai.data

import android.content.Context
import kotlinx.serialization.Serializable
import java.io.File
import java.util.UUID

@Serializable
data class Source(val url: String, val title: String? = null)

@Serializable
data class Attachment(
    val name: String,
    val mime: String,
    /** Text of a text-like file, inlined into the request like the web's attachmentContext. */
    val text: String? = null,
    /** `data:` URL of an image, sent as an `image_url` content part. */
    val dataUrl: String? = null,
)

@Serializable
data class Usage(val promptTokens: Long = 0, val completionTokens: Long = 0, val totalTokens: Long = 0)

@Serializable
data class Message(
    val id: String = UUID.randomUUID().toString(),
    val role: String,
    /** Visible text; a reasoning trace is kept inline as `<think>…</think>` like the web. */
    val text: String = "",
    val attachments: List<Attachment> = emptyList(),
    /** Images the model returned (`data:` URLs). */
    val images: List<String> = emptyList(),
    val sources: List<Source> = emptyList(),
    /** Audio the model generated (`data:audio/…` URLs), shown as players. */
    val audios: List<String> = emptyList(),
    /** Files the model created, e.g. a Word document from `create_docx` (`dataUrl` set). */
    val files: List<Attachment> = emptyList(),
    val model: String? = null,
    val usage: Usage? = null,
    val finishReason: String? = null,
    val error: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
    /** Seconds the model spent reasoning, for "Thought for 12 s". */
    val thoughtSeconds: Int? = null,
)

@Serializable
data class ChatSettings(
    val model: String? = null,
    val temperature: Double = 0.5,
    val topP: Double = 0.5,
    /** Index into the model's `reasoning_options`; null = model default. */
    val reasoningEffort: Int? = null,
    val systemPrompt: String = DEFAULT_SYSTEM_PROMPT,
    val tools: Map<String, Boolean> = DEFAULT_TOOLS,
    val enableTools: Boolean = false,
    /** The Arcana (RAG collection) the gateway reads when the `arcana` tool is on (web: `settings.arcana.id`). */
    val arcanaId: String = "",
) {
    /** A switch's value; a key an older chat never stored takes the default, like the web. */
    fun toolOn(key: String): Boolean = tools[key] ?: DEFAULT_TOOLS[key] ?: false

    /** The Arcana id when it is switched on and set, else null. */
    val activeArcana: String? get() = arcanaId.trim().takeIf { it.isNotEmpty() && enableTools && toolOn("arcana") }

    companion object {
        const val DEFAULT_SYSTEM_PROMPT = "You are a helpful assistant."
        /** The gateway tools a phone offers; the defaults match `getDefaultSettings` on the web. */
        val TOOL_KEYS = listOf(
            "web_search", "image_generation", "image_modification", "audio_generation",
            "image_analysis", "create_docx", "arcana",
        )
        val DEFAULT_TOOLS = mapOf(
            "web_search" to false,
            "image_generation" to true,
            "image_modification" to true,
            "audio_generation" to true,
            "image_analysis" to true,
            "create_docx" to true,
            "arcana" to true,
        )
    }
}

/** The persona a chat was started from (web: `conversation.persona`). */
@Serializable
data class Persona(val path: String? = null, val title: String, val description: String = "")

@Serializable
data class Conversation(
    val id: String = UUID.randomUUID().toString(),
    val title: String = "",
    val createdAt: Long = System.currentTimeMillis(),
    val lastModified: Long = System.currentTimeMillis(),
    val pinned: Boolean = false,
    val settings: ChatSettings = ChatSettings(),
    val messages: List<Message> = emptyList(),
    /** Topic id; "folder" in code like the web (AGENTS.md §4.4). */
    val folderId: String? = null,
    val workspaceIds: List<String> = emptyList(),
    val persona: Persona? = null,
) {
    /** Like the web's draft rule: nothing sent yet means the chat is not listed. */
    val isDraft: Boolean get() = messages.none { it.role == "user" }
}

/** One JSON file per chat in the app's private files dir. */
class ConversationStore(context: Context) {
    private val dir = File(context.filesDir, "conversations").apply { mkdirs() }

    fun list(): List<Conversation> = dir.listFiles { f -> f.extension == "json" }.orEmpty()
        .mapNotNull { f -> runCatching { AppJson.decodeFromString(Conversation.serializer(), f.readText()) }.getOrNull() }
        .sortedByDescending { it.lastModified }

    fun save(conversation: Conversation) {
        val tmp = File(dir, "${conversation.id}.json.tmp")
        tmp.writeText(AppJson.encodeToString(Conversation.serializer(), conversation))
        tmp.renameTo(File(dir, "${conversation.id}.json"))
    }

    fun delete(id: String) {
        File(dir, "$id.json").delete()
    }

    fun clear() {
        dir.listFiles()?.forEach { it.delete() }
    }
}

/**
 * Strip `<think>` blocks before a turn goes back to the model, and split them for display.
 * The tool gateway's web search appends a `-----\nReferences:\n[RREFn] …` block of scraped
 * pages to the answer; like the web's `separateContentAndReferences` it is cut off the
 * visible text and only its links are kept.
 */
object ThinkText {
    private val closed = Regex("<think>([\\s\\S]*?)</think>")
    private val refsHeader = Regex("(^|\n)[ \\t]*-{5,}[ \\t]*\n\\s*References\\s*:", RegexOption.IGNORE_CASE)
    private val trailingRule = Regex("\n[ \\t]*-{3,}[ \\t]*(\n\\s*([A-Za-z]{0,10}:?)?)?\\s*$")
    private val refEntry = Regex("\\[RREF\\d+\\]\\s*(?:\\[[^\\]]*\\]\\()?(https?://[^\\s)\\]]+)", RegexOption.IGNORE_CASE)

    data class Parts(
        val reasoning: String?,
        val answer: String,
        val thinking: Boolean,
        val references: List<Source> = emptyList(),
    )

    fun split(text: String): Parts {
        val sb = StringBuilder()
        var answer = text
        closed.findAll(text).forEach { sb.append(it.groupValues[1]) }
        answer = closed.replace(answer, "")
        var thinking = false
        val open = answer.indexOf("<think>")
        if (open >= 0) {
            sb.append(answer.substring(open + 7))
            answer = answer.substring(0, open)
            thinking = true
        }
        var references = emptyList<Source>()
        val header = refsHeader.find(answer)
        if (header != null) {
            val refs = answer.substring(header.range.last + 1)
            references = refEntry.findAll(refs).map { Source(it.groupValues[1]) }.distinctBy { it.url }.toList()
            answer = answer.substring(0, header.range.first)
        } else {
            // Mid-stream the separator arrives before "References:"; never show it as a rule
            // or let it turn the sentence above into a setext heading.
            trailingRule.find(answer)?.let { m ->
                val word = m.groupValues[2].trimEnd(':')
                if ("references".startsWith(word.lowercase())) answer = answer.substring(0, m.range.first)
            }
        }
        val reasoning = sb.toString().trim().ifEmpty { null }
        return Parts(reasoning, answer.trim(), thinking, references)
    }

    fun answerOnly(text: String): String = split(text).answer
}
