package de.gwdg.chatai.data

import kotlinx.serialization.json.JsonElement
import kotlinx.serialization.json.JsonObject

/** One entry of `/models`, read tolerantly: SAIA returns rich metadata, plain OpenAI only `id`. */
data class ModelInfo(
    val id: String,
    val name: String,
    val company: String? = null,
    val input: List<String> = emptyList(),
    val output: List<String> = emptyList(),
    val demand: Double? = null,
    val status: String? = null,
    val external: Boolean = false,
    val description: String? = null,
    val contextLength: Long? = null,
) {
    val online: Boolean get() = status == null || status == "ready"
    val offline: Boolean get() = status == "offline" || status == "unavailable"
    val supportsImages: Boolean get() = "image" in input
    val supportsAudio: Boolean get() = "audio" in input
    val supportsVideo: Boolean get() = "video" in input
    val thinks: Boolean get() = "thought" in output || ModelDefaults.supportsReasoning(id)

    /** Load bars like the web DemandIndicator: 4 = low, 3 = medium, 2 = high, 1 = very high, 0 = not online. */
    val loadBars: Int
        get() {
            if (status != null && status != "ready") return 0
            val d = demand ?: return 4
            return when {
                d <= 1 -> 4
                d <= 3 -> 3
                d <= 5 -> 2
                else -> 1
            }
        }

    companion object {
        fun parse(body: JsonElement): List<ModelInfo> {
            val list = body["data"].arr() ?: body.arr() ?: return emptyList()
            return list.mapNotNull { el ->
                val o = el as? JsonObject ?: return@mapNotNull null
                val id = o["id"].str() ?: return@mapNotNull null
                ModelInfo(
                    id = id,
                    name = o["name"].str() ?: id,
                    company = o["company"].str() ?: o["owned_by"].str(),
                    input = o["input"].arr()?.mapNotNull { it.str() } ?: emptyList(),
                    output = o["output"].arr()?.mapNotNull { it.str() } ?: emptyList(),
                    demand = o["demand"].num(),
                    status = o["status"].str(),
                    external = o["external"].bool() ?: false,
                    description = o["description"].str(),
                    contextLength = o["contextLength"].num()?.toLong() ?: o["context_length"].num()?.toLong(),
                )
            }
        }
    }
}
