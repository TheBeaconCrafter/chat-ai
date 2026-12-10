package de.gwdg.chatai.data

import org.junit.Assert.assertEquals
import org.junit.Test

class WebExportTest {
    @Test
    fun roundTripKeepsMessagesAndSettings() {
        val c = Conversation(
            title = "Trip",
            pinned = true,
            settings = ChatSettings(model = "m", temperature = 0.7, topP = 0.4, systemPrompt = "Be brief.", reasoningEffort = 1),
            messages = listOf(Message(role = "user", text = "hi"), Message(role = "assistant", text = "hello")),
        )
        val json = WebExport.export(listOf(c, Conversation()), "1.0.0")
        assertEquals(1, json["conversations"].arr()!!.size) // drafts are not exported
        val back = WebExport.import(AppJson.parseToJsonElement(json.toString())).single()
        assertEquals(c.id, back.id)
        assertEquals("Trip", back.title)
        assertEquals(true, back.pinned)
        assertEquals("Be brief.", back.settings.systemPrompt)
        assertEquals("m", back.settings.model)
        assertEquals(0.7, back.settings.temperature, 0.0)
        assertEquals(1, back.settings.reasoningEffort)
        assertEquals(listOf("user" to "hi", "assistant" to "hello"), back.messages.map { it.role to it.text })
    }

    @Test
    fun readsAWebExport() {
        val web = """{"conversations":[{"id":"w1","title":"From web","folderId":null,"messages":[
            {"role":"system","content":"You are a helpful assistant."},
            {"role":"user","content":[{"type":"text","text":"q"}]},
            {"role":"assistant","content":"a"}],
            "model":{"id":"qwen","name":"Qwen"},"temperature":0.5,"top_p":0.5,"tools":{"web_search":true,"arcana":true,"mcp":true},"arcana":{"id":"team/notes"}}],"version":"1.2.3"}"""
        val c = WebExport.import(AppJson.parseToJsonElement(web)).single()
        assertEquals("qwen", c.settings.model)
        assertEquals(true, c.settings.tools["web_search"])
        assertEquals(true, c.settings.tools["arcana"])
        assertEquals("team/notes", c.settings.arcanaId)
        // Web-only switches (MCP needs the browser's local servers) are not carried over.
        assertEquals(false, c.settings.tools.containsKey("mcp"))
        assertEquals("q", c.messages[0].text)
    }
}
