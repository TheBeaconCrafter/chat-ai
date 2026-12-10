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

/**
 * The function tools the app runs itself, in a loop — the Android port of the web's browser
 * agent tools (`front/src/agent/tools.ts`: `web_search`, `generate_image`).
 *
 * The server's tool gateway (`enable_tools`) runs at most one web search and then ends the turn,
 * so a request such as "search, then make an image of it" stopped after the search. With function
 * tools the model can chain them: the app calls `/websearch` and `/images/generations` and sends
 * the results back until the model answers without a tool call.
 */
object AgentTools {
    const val WEB_SEARCH = "web_search"
    const val GENERATE_IMAGE = "generate_image"

    /** Settings toggle → function tool, like `TOGGLES` in tools.ts. */
    private val TOGGLES = linkedMapOf("web_search" to WEB_SEARCH, "image_generation" to GENERATE_IMAGE)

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
        return TOGGLES.filter { (toggle, _) -> settings.tools[toggle] == true }.values.toList()
    }

    fun definitions(names: List<String>): JsonArray = buildJsonArray {
        names.forEach { name -> DEFINITIONS[name]?.let { add(it) } }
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
            schema(
                listOf("prompt"),
                "prompt" to prop("string", "Description of the image"),
                "size" to prop("string", "e.g. 1024x1024"),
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
}
