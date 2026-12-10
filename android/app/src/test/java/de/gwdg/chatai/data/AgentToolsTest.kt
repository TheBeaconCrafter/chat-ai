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
        assertEquals(listOf("web_search", "generate_image"), AgentTools.offered(settings, ModelInfo("m", "M")))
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
}
