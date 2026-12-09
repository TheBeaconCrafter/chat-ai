package de.gwdg.chatai.data

import org.junit.Assert.assertEquals
import org.junit.Test

/** Cases mirror `reasoningParams` in front/src/apis/chatCompletions.jsx. */
class ModelDefaultsTest {
    private fun reg(id: String, json: String) = ModelDefaults.register(id, AppJson.parseToJsonElement(json))

    @Test
    fun qwenOnOffUsesEnableThinking() {
        reg("qwen-x", """{"reasoning_effort":1,"reasoning_options":["none","on"]}""")
        assertEquals("""{"chat_template_kwargs":{"enable_thinking":true}}""", ModelDefaults.reasoningParams("qwen-x", null).toString())
        assertEquals("""{"chat_template_kwargs":{"enable_thinking":false}}""", ModelDefaults.reasoningParams("qwen-x", 0).toString())
    }

    @Test
    fun claudeGetsReasoningEffortAndTheTemplateKwargs() {
        reg("claude-x", """{"reasoning_effort":2,"reasoning_options":["low","medium","high"]}""")
        assertEquals(
            """{"reasoning_effort":"high","chat_template_kwargs":{"enable_thinking":true,"reasoning_effort":"high"}}""",
            ModelDefaults.reasoningParams("claude-x", null).toString(),
        )
        // A setting beyond the options is clamped.
        assertEquals("high", ModelDefaults.reasoningParams("claude-x", 9)["reasoning_effort"].str())
    }

    @Test
    fun mistralOnlyGetsReasoningEffort() {
        reg("mistral-x", """{"reasoning_effort":0,"reasoning_options":["none","high"]}""")
        assertEquals("""{"reasoning_effort":"none"}""", ModelDefaults.reasoningParams("mistral-x", null).toString())
    }

    @Test
    fun unknownModelSendsNothing() {
        assertEquals("{}", ModelDefaults.reasoningParams("nope", 1).toString())
    }
}
