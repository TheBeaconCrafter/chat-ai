package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonArray
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonNull
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.buildJsonArray
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * The web app's data export (`utils/conversationUtils.js#getExportData`): one file the
 * web's Import reads and that this app reads back. Messages are `{role, content}` with
 * a string or an OpenAI content array; settings are flattened onto the conversation.
 */
object WebExport {
    fun export(conversations: List<Conversation>, version: String): JsonObject = buildJsonObject {
        put("conversations", buildJsonArray {
            for (c in conversations.filterNot { it.isDraft }) add(conversationJson(c))
        })
        put("version", version)
    }

    private fun conversationJson(c: Conversation): JsonObject = buildJsonObject {
        put("id", c.id)
        put("title", c.title.ifBlank { "Untitled Chat" })
        put("folderId", JsonNull)
        put("folderName", JsonNull)
        put("messages", buildJsonArray {
            add(buildJsonObject { put("role", "system"); put("content", c.settings.systemPrompt) })
            for (m in c.messages) {
                if (m.role != "user" && m.role != "assistant") continue
                val images = m.attachments.mapNotNull { it.dataUrl } + m.images
                val text = if (m.role == "user") m.text + m.attachments.filter { it.text != null }
                    .joinToString("") { "\n\n<attachment name=\"${it.name}\">\n${it.text}\n</attachment>" } else m.text
                add(buildJsonObject {
                    put("role", m.role)
                    if (images.isEmpty()) put("content", text)
                    else put("content", buildJsonArray {
                        add(buildJsonObject { put("type", "text"); put("text", text) })
                        images.forEach { url ->
                            add(buildJsonObject {
                                put("type", "image_url"); put("image_url", buildJsonObject { put("url", url) })
                            })
                        }
                    })
                })
            }
        })
        c.settings.model?.let { put("model", buildJsonObject { put("id", it); put("name", it) }) }
        put("temperature", c.settings.temperature)
        put("top_p", c.settings.topP)
        put("enable_tools", c.settings.enableTools)
        val effort = c.settings.reasoningEffort
        if (effort != null) put("reasoning_effort", effort) else put("reasoning_effort", JsonNull)
        put("tools", buildJsonObject { c.settings.tools.forEach { (k, v) -> put(k, v) } })
        put("createdAt", c.createdAt)
        put("lastModified", c.lastModified)
        if (c.pinned) put("pinned", true)
    }

    /** Reads a web export, a single exported chat, or a list of chats. */
    fun import(json: JsonElement): List<Conversation> {
        val list: List<JsonElement> = json["conversations"].arr()
            ?: json.arr()
            ?: (json as? JsonObject)?.takeIf { it["messages"] != null }?.let { listOf(it) }
            ?: emptyList()
        return list.mapNotNull { runCatching { conversationFrom(it) }.getOrNull() }
    }

    private fun contentText(content: JsonElement?): Pair<String, List<String>> = when (content) {
        is JsonArray -> {
            val text = content.mapNotNull { if (it["type"].str() == "text") it["text"].str() else null }.joinToString("\n")
            val images = content.mapNotNull { if (it["type"].str() == "image_url") it["image_url"]["url"].str() ?: it["image_url"].str() else null }
            text to images
        }
        else -> (content.str() ?: "") to emptyList()
    }

    private fun conversationFrom(el: JsonElement): Conversation? {
        val o = el as? JsonObject ?: return null
        val raw = o["messages"].arr() ?: return null
        var system = ChatSettings.DEFAULT_SYSTEM_PROMPT
        val messages = mutableListOf<Message>()
        for (m in raw) {
            val role = m["role"].str() ?: continue
            val (text, images) = contentText(m["content"])
            when (role) {
                "system" -> if (text.isNotBlank()) system = text
                "user" -> if (text.isNotEmpty() || images.isNotEmpty()) messages += Message(
                    role = "user", text = text,
                    attachments = images.mapIndexed { i, url -> Attachment("image-${i + 1}", url.substringAfter("data:").substringBefore(';'), dataUrl = url) },
                )
                "assistant" -> if (text.isNotEmpty() || images.isNotEmpty()) messages += Message(role = "assistant", text = text, images = images)
            }
        }
        if (messages.isEmpty()) return null
        val settingsSrc = o["settings"].obj() ?: o
        val model = settingsSrc["model"].let { it.str() ?: it["id"].str() }?.takeIf { it.isNotBlank() }
        val tools = settingsSrc["tools"].obj()?.mapNotNull { (k, v) -> v.bool()?.let { k to it } }?.toMap()
        val now = System.currentTimeMillis()
        return Conversation(
            id = o["id"].str() ?: java.util.UUID.randomUUID().toString(),
            title = o["title"].str() ?: "",
            createdAt = o["createdAt"].num()?.toLong() ?: now,
            lastModified = o["lastModified"].num()?.toLong() ?: now,
            pinned = o["pinned"].bool() ?: false,
            settings = ChatSettings(
                model = model,
                temperature = settingsSrc["temperature"].num() ?: 0.5,
                topP = settingsSrc["top_p"].num() ?: 0.5,
                reasoningEffort = settingsSrc["reasoning_effort"].num()?.toInt(),
                systemPrompt = system,
                tools = ChatSettings.DEFAULT_TOOLS + (tools ?: emptyMap()).filterKeys { it in ChatSettings.TOOL_KEYS },
                enableTools = settingsSrc["enable_tools"].bool() ?: false,
            ),
            messages = messages,
        )
    }
}
