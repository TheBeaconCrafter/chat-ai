package de.gwdg.chatai.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotNull
import org.junit.Test

class StreamAccumulatorTest {
    private fun chunk(json: String) = AppJson.parseToJsonElement(json)

    @Test
    fun reasoningIsWrappedInThinkTagsLikeTheWeb() {
        val acc = StreamAccumulator()
        acc.accept(chunk("""{"choices":[{"delta":{"reasoning":"Let me think"}}]}"""), now = 1_000)
        acc.accept(chunk("""{"choices":[{"delta":{"reasoning":" more."}}]}"""), now = 1_500)
        acc.accept(chunk("""{"choices":[{"delta":{"content":"Answer"}}]}"""), now = 4_000)
        acc.accept(chunk("""{"choices":[{"delta":{},"finish_reason":"stop"}]}"""))
        acc.accept(chunk("""{"choices":[],"usage":{"prompt_tokens":3,"completion_tokens":5,"total_tokens":8}}"""))
        acc.finish()
        assertEquals("<think>Let me think more.</think>Answer", acc.currentText)
        assertEquals(3, acc.thoughtSeconds)
        assertEquals("stop", acc.finishReason)
        assertEquals(8L, acc.usage?.totalTokens)
        val parts = ThinkText.split(acc.currentText)
        assertEquals("Let me think more.", parts.reasoning)
        assertEquals("Answer", parts.answer)
    }

    @Test
    fun websearchEventsBecomeReasoningTextAndSources() {
        val acc = StreamAccumulator()
        fun tool(args: String) = chunk("""{"choices":[{"delta":{"tool_calls":[{"function":{"name":"websearch.event","arguments":${AppJson.encodeToString(kotlinx.serialization.json.JsonPrimitive.serializer(), kotlinx.serialization.json.JsonPrimitive(args))}}}]}}]}""")
        acc.accept(tool("""{"event":"begin","query":"GWDG"}"""))
        acc.accept(tool("""{"event":"config","search-engine":"duckduckgo"}"""))
        acc.accept(tool("""{"event":"fetch","url":"https://gwdg.de","title":"GWDG"}"""))
        acc.accept(tool("""{"event":"websearch_done","selected":1}"""))
        acc.accept(chunk("""{"choices":[{"delta":{"content":"Done"}}]}"""))
        assertEquals(
            "<think>Searching for \"GWDG\" on duckduckgo\n\nReading source: https://gwdg.de\n\nWeb search completed. Used 1 relevant sources.\n\n</think>Done",
            acc.currentText,
        )
        assertEquals(listOf(Source("https://gwdg.de", "GWDG")), acc.sources)
    }

    @Test
    fun imageContentIsCollected() {
        val acc = StreamAccumulator()
        acc.accept(chunk("""{"choices":[{"delta":{"content":{"type":"image","image_url":"data:image/png;base64,AAAA"}}}]}"""))
        assertEquals(listOf("data:image/png;base64,AAAA"), acc.images)
    }

    @Test(expected = StreamError::class)
    fun errorChunkThrows() {
        StreamAccumulator().accept(chunk("""{"object":"error","message":"boom","code":500}"""))
    }

    @Test
    fun openThinkBlockIsStreamingState() {
        val parts = ThinkText.split("<think>still going")
        assertEquals(true, parts.thinking)
        assertNotNull(parts.reasoning)
        assertEquals("", parts.answer)
    }

    /** The gateway's web search appends scraped pages after a dashed rule (GLM 5.3 export, 2026-12-09). */
    @Test
    fun gatewayReferencesBlockIsCutAndKeptAsLinks() {
        val text = "<think>Reading source: https://news.va.gov/</think>Let me get more details.\n" +
            "-----------------------------------------\nReferences:\n\n" +
            "[RREF10] [https://news.va.gov/](https://news.va.gov/)\nSkip to content\n\n![U.S.\nflag](data:image/gif;base64,R0lG)\n" +
            "An official website of the United States government\n\n" +
            "[RREF11] https://www.scotusblog.com/\n[View All](/columns/)\n... (truncated for length)"
        val parts = ThinkText.split(text)
        assertEquals("Let me get more details.", parts.answer)
        assertEquals(listOf("https://news.va.gov/", "https://www.scotusblog.com/"), parts.references.map { it.url })
        assertEquals("Let me get more details.", ThinkText.answerOnly(text))
    }

    @Test
    fun halfStreamedReferencesSeparatorIsHidden() {
        assertEquals("Let me check.", ThinkText.split("Let me check.\n----------").answer)
        assertEquals("Let me check.", ThinkText.split("Let me check.\n----------\nRefer").answer)
        // A rule followed by real text stays.
        assertEquals("A\n---\nB", ThinkText.split("A\n---\nB").answer)
    }
}
