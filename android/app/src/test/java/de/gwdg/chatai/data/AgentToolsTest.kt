package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonNull
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AgentToolsTest {
    private fun chunk(json: String) = AppJson.parseToJsonElement(json)
    private val tools = ChatSettings.DEFAULT_TOOLS + ("web_search" to true) + ("image_generation" to true)

    @Test
    fun searchAndImageBecomeFunctionToolsInsteadOfTheGateway() {
        val settings = ChatSettings(model = "m", enableTools = true, tools = tools)
        assertEquals(
            listOf("web_search", "generate_image", "edit_image", "explain_image", "generate_speech", "create_docx"),
            AgentTools.offered(settings, ModelInfo("m", "M")),
        )
        // A chat saved before the new switches existed gets their defaults, like the web.
        val old = settings.copy(tools = mapOf("web_search" to false, "image_generation" to true))
        assertEquals(listOf("generate_image", "edit_image", "explain_image", "generate_speech", "create_docx"), AgentTools.offered(old, ModelInfo("m", "M")))
        assertEquals(emptyList<String>(), AgentTools.offered(settings.copy(enableTools = false), ModelInfo("m", "M")))
        assertEquals(emptyList<String>(), AgentTools.offered(settings, ModelInfo("m", "M", external = true)))

        val c = Conversation(settings = settings, messages = listOf(Message(role = "user", text = "meme")))
        val call = ToolCall("c1", "web_search", """{"query":"news"}""")
        val body = ChatApi.buildRequest(
            c, ModelInfo("m", "M"),
            functionTools = listOf("web_search", "generate_image"),
            toolTurns = listOf(AgentTools.assistantTurn("", listOf(call)), AgentTools.toolResult(call, "1. A")),
        )
        assertNull(body["enable_tools"])
        val defs = body["tools"].arr()!!
        assertEquals(listOf("web_search", "generate_image"), defs.map { it["function"]["name"].str() })
        val messages = body["messages"].arr()!!
        val turn = messages[messages.size - 2]
        assertEquals(JsonNull, turn["content"])
        assertEquals("c1", turn["tool_calls"].arr()!![0]["id"].str())
        assertEquals("tool", messages.last()["role"].str())
        assertEquals("c1", messages.last()["tool_call_id"].str())
    }

    @Test
    fun modelsConfiguredWithoutToolsKeepTheGateway() {
        ModelDefaults.register("no-tools", AppJson.parseToJsonElement("""{"tools":false}"""))
        val settings = ChatSettings(model = "no-tools", enableTools = true, tools = tools)
        assertEquals(emptyList<String>(), AgentTools.offered(settings, ModelInfo("no-tools", "N")))
    }

    @Test
    fun streamedFunctionCallsAreAssembledByIndex() {
        val acc = StreamAccumulator()
        acc.startRound()
        acc.accept(chunk("""{"choices":[{"delta":{"content":"Let me search."}}]}"""))
        acc.accept(chunk("""{"choices":[{"delta":{"tool_calls":[{"id":"t1","type":"function","index":0,"function":{"name":"web_search"}}]}}]}"""))
        acc.accept(chunk("""{"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"{\"query\": \""}}]}}]}"""))
        acc.accept(chunk("""{"choices":[{"delta":{"tool_calls":[{"index":0,"function":{"arguments":"news\"}"}}]}}]}"""))
        acc.accept(chunk("""{"choices":[{"delta":{},"finish_reason":"tool_calls"}]}"""))
        assertEquals(listOf(ToolCall("t1", "web_search", """{"query": "news"}""")), acc.toolCalls)
        assertEquals("news", acc.toolCalls[0].args["query"].str())
        assertEquals("Let me search.", acc.roundText)

        // The next round keeps the visible text, but starts with no pending calls.
        acc.note("Searching for \"news\"\n\n")
        acc.startRound()
        acc.accept(chunk("""{"choices":[{"delta":{"content":" Done."}}]}"""))
        acc.finish()
        assertTrue(acc.toolCalls.isEmpty())
        assertEquals(" Done.", acc.roundText)
        assertEquals("Let me search.<think>Searching for \"news\"\n\n</think> Done.", acc.currentText)
    }

    @Test
    fun searchResultsBecomeTextAndSources() {
        val (text, sources) = AgentTools.searchResultText(
            "q",
            AppJson.parseToJsonElement("""{"results":[{"title":"A","url":"https://a.org","snippet":"x\n y"}]}"""),
        )
        assertEquals("1. A\n   https://a.org\n   x y", text)
        assertEquals(listOf(Source("https://a.org", "A")), sources)
        assertEquals("No results for \"q\"." to emptyList<Source>(), AgentTools.searchResultText("q", AppJson.parseToJsonElement("""{"results":[]}""")))
    }

    @Test
    fun arcanaIdIsSentNextToFunctionToolsAndToTheGateway() {
        val settings = ChatSettings(model = "m", enableTools = true, tools = tools, arcanaId = "team/notes")
        val c = Conversation(settings = settings, messages = listOf(Message(role = "user", text = "q")))
        val fn = ChatApi.buildRequest(c, ModelInfo("m", "M"), functionTools = listOf("web_search"))
        assertEquals("team/notes", fn["arcana"]["id"].str())
        val gw = ChatApi.buildRequest(c, ModelInfo("m", "M"))
        assertEquals(3.0, gw["arcana"]["limit"].num())
        assertTrue(gw["tools"].arr()!!.any { it["type"].str() == "arcana" })
        val off = c.copy(settings = settings.copy(tools = tools + ("arcana" to false)))
        assertNull(ChatApi.buildRequest(off, ModelInfo("m", "M"))["arcana"])
    }

    @Test
    fun imagesAreNumberedForEditAndExplain() {
        val messages = listOf(
            Message(role = "user", text = "look", attachments = listOf(Attachment("cat.jpg", "image/jpeg", dataUrl = "data:image/jpeg;base64,AA"))),
            Message(role = "assistant", text = "ok", images = listOf("data:image/png;base64,BB")),
        )
        val images = AgentTools.chatImages(messages)
        assertEquals(2, images.size)
        val ctx = AgentTools.imageContext(images, listOf("edit_image"))!!
        assertTrue(ctx.contains("1. cat.jpg (uploaded by the user)"))
        assertTrue(ctx.contains("2. image generated earlier in this chat"))
        assertNull(AgentTools.imageContext(images, listOf("web_search")))
    }

    @Test
    fun gatewayAudioBecomesAPlayableDataUrl() {
        val acc = StreamAccumulator()
        acc.accept(chunk("""{"choices":[{"delta":{"audio":{"data":"SUQz","format":"mp3"}}}]}"""))
        assertEquals(listOf("data:audio/mpeg;base64,SUQz"), acc.audios)
    }

    @Test
    fun docxIsAWordPackageWithTheMarkdown() {
        val bytes = Docx.fromMarkdown("# Title\n\nSome **bold** and `code`.\n\n- one\n1. first", "T")
        val entries = mutableMapOf<String, String>()
        java.util.zip.ZipInputStream(bytes.inputStream()).use { zip ->
            while (true) {
                val e = zip.nextEntry ?: break
                entries[e.name] = zip.readBytes().decodeToString()
            }
        }
        assertTrue(entries.keys.containsAll(listOf("[Content_Types].xml", "_rels/.rels", "word/document.xml", "word/styles.xml")))
        val doc = entries.getValue("word/document.xml")
        assertTrue(doc.contains("<w:pStyle w:val=\"Heading1\"/>"))
        assertTrue(doc.contains("<w:b/></w:rPr><w:t xml:space=\"preserve\">bold</w:t>"))
        assertTrue(doc.contains("• one"))
        assertTrue(doc.contains("1. first"))
        assertEquals("My notes.docx", AgentTools.docxName("../My notes.docx", null))
    }
}
