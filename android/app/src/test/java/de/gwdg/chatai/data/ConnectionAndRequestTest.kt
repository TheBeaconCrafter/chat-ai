package de.gwdg.chatai.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Date

class ConnectionAndRequestTest {
    @Test
    fun urlsFollowTheRelayMapping() {
        val chatai = Connection(Connection.Kind.CHATAI, Connection.CHATAI_BASE, cookie = "c")
        assertEquals("https://chat-ai.academiccloud.de/models", chatai.modelsUrl)
        assertEquals("https://chat-ai.academiccloud.de/api/chat/completions", chatai.chatUrl)
        assertEquals("https://chat-ai.academiccloud.de/user", chatai.userUrl)
        val openai = Connection(Connection.Kind.OPENAI, "https://x.example/v1/", apiKey = " k ")
        assertEquals("https://x.example/v1/chat/completions", openai.chatUrl)
        assertEquals("Bearer k", openai.headers()["Authorization"])
        assertNull(openai.userUrl)
        assertFalse(openai.describe().contains("k "))
    }

    @Test
    fun cookieInputForms() {
        assertEquals("mod_auth_openidc_session=abc", Connection.cookieHeaderFrom("abc"))
        assertEquals("mod_auth_openidc_session=abc", Connection.cookieHeaderFrom("Cookie: foo=1; mod_auth_openidc_session=abc; bar=2"))
        assertEquals(
            "mod_auth_openidc_session_chunks=2; mod_auth_openidc_session_0=a; mod_auth_openidc_session_1=b",
            Connection.cookieHeaderFrom("x=1; mod_auth_openidc_session_chunks=2; mod_auth_openidc_session_0=a; mod_auth_openidc_session_1=b"),
        )
        assertNull(Connection.cookieHeaderFrom("other=1"))
        assertNull(Connection.cookieHeaderFrom("  "))
    }

    @Test
    fun requestBodyMatchesTheWebShape() {
        val c = Conversation(
            settings = ChatSettings(model = "m", enableTools = true, tools = ChatSettings.DEFAULT_TOOLS + ("web_search" to true)),
            messages = listOf(
                Message(role = "user", text = "hi", attachments = listOf(Attachment("a.md", "text/markdown", text = "# A"))),
                Message(role = "assistant", text = "<think>x</think>hello"),
                Message(role = "user", text = "look", attachments = listOf(Attachment("p.jpg", "image/jpeg", dataUrl = "data:image/jpeg;base64,AA"))),
            ),
        )
        val body = ChatApi.buildRequest(c, ModelInfo("m", "M"), now = Date(0))
        assertEquals("m", body["model"].str())
        assertEquals(true, body["stream"].bool())
        assertEquals(true, body["enable_tools"].bool())
        val tools = body["tools"].arr()!!.map { it["type"].str() }
        assertEquals(
            listOf("web_search", "image_generation", "image_modification", "audio_generation", "image_analysis", "create_docx", "audio_transcription"),
            tools,
        )
        // Arcana is only sent with an id
        assertNull(body["arcana"])
        val messages = body["messages"].arr()!!
        assertTrue(messages[0]["content"].str()!!.startsWith("\n\n--- Begin System Context ---\nCurrent Date: "))
        assertEquals("hi\n\n<attachment name=\"a.md\">\n# A\n</attachment>", messages[1]["content"].str())
        assertEquals("hello", messages[2]["content"].str())
        assertEquals("image_url", messages[3]["content"].arr()!![1]["type"].str())
    }

    @Test
    fun externalModelsNeverGetTools() {
        val c = Conversation(settings = ChatSettings(model = "gpt", enableTools = true), messages = listOf(Message(role = "user", text = "hi")))
        val body = ChatApi.buildRequest(c, ModelInfo("gpt", "GPT", external = true))
        assertNull(body["enable_tools"])
        assertEquals("You are a helpful assistant.", body["messages"].arr()!![0]["content"].str())
    }

    @Test
    fun modelsParseSaiaAndPlainLists() {
        val saia = ModelInfo.parse(AppJson.parseToJsonElement(
            """{"data":[{"id":"q","name":"Qwen","demand":2,"status":"ready","input":["text","image"],"external":false}]}""",
        ))
        assertEquals(3, saia.single().loadBars)
        assertTrue(saia.single().supportsImages)
        val plain = ModelInfo.parse(AppJson.parseToJsonElement("""{"object":"list","data":[{"id":"x","owned_by":"y"}]}"""))
        assertEquals("x", plain.single().name)
        assertEquals(4, plain.single().loadBars)
    }
}
