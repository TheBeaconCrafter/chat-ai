package de.gwdg.chatai.data

import android.content.Context
import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put

/**
 * Per-model defaults from `assets/models/<id>.json`, copied by `scripts/sync-web.mjs`
 * from `front/src/config/models/` — the same data, never a second registry.
 */
data class ModelConfig(
    val reasoningEffort: Int?,
    val reasoningOptions: List<String>,
    /** `"tools": false` marks a model without function-tool support (`modelSupportsTools`). */
    val tools: Boolean? = null,
)

object ModelDefaults {
    private val configs = mutableMapOf<String, ModelConfig>()

    fun load(context: Context) {
        val files = context.assets.list("models") ?: return
        for (file in files) {
            if (!file.endsWith(".json")) continue
            val text = context.assets.open("models/$file").bufferedReader().use { it.readText() }
            register(file.removeSuffix(".json"), AppJson.parseToJsonElement(text))
        }
    }

    fun register(id: String, json: JsonElement) {
        configs[id] = ModelConfig(
            reasoningEffort = json["reasoning_effort"].num()?.toInt(),
            reasoningOptions = json["reasoning_options"].arr()?.mapNotNull { it.str() } ?: emptyList(),
            tools = json["tools"].bool(),
        )
    }

    fun get(id: String?): ModelConfig? = id?.let { configs[it] }

    fun supportsReasoning(id: String): Boolean =
        get(id)?.reasoningOptions?.any { !it.equals("none", ignoreCase = true) } ?: false

    /**
     * Port of `reasoningParams` in `front/src/apis/chatCompletions.jsx`, branch for branch,
     * so the same model gets the same request fields on both clients.
     */
    fun reasoningParams(model: String?, settingsEffort: Int?): JsonObject {
        val cfg = get(model) ?: return JsonObject(emptyMap())
        val default = cfg.reasoningEffort ?: return JsonObject(emptyMap())
        val options = cfg.reasoningOptions
        if (options.isEmpty()) return JsonObject(emptyMap())
        val effort = if (settingsEffort != null) minOf(settingsEffort, options.size - 1) else default
        val lower = model!!.lowercase()
        val out = linkedMapOf<String, JsonElement>()
        val option = options.getOrNull(effort) ?: return JsonObject(emptyMap())
        if (lower.startsWith("claude")) out["reasoning_effort"] = JsonPrimitive(option)
        else if (lower.startsWith("openai") && !lower.startsWith("openai-gpt-oss")) out["reasoning_effort"] = JsonPrimitive(option)
        if (lower.contains("mistral")) {
            out["reasoning_effort"] = JsonPrimitive(option)
        } else {
            out["chat_template_kwargs"] = when {
                effort == 0 -> if (options[0] == "none") buildJsonObject { put("enable_thinking", false) }
                else buildJsonObject { put("reasoning_effort", options[0]) }
                option == "on" -> buildJsonObject { put("enable_thinking", true) }
                else -> buildJsonObject { put("enable_thinking", true); put("reasoning_effort", option) }
            }
        }
        return JsonObject(out)
    }
}
