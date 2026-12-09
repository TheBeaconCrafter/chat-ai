package de.gwdg.chatai.data

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.awaitAll
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.sync.Semaphore
import kotlinx.coroutines.sync.withPermit
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import kotlinx.serialization.json.JsonElement
import okhttp3.OkHttpClient
import okhttp3.Request
import java.io.File
import java.net.URLEncoder

@Serializable
data class PersonaEntry(val path: String, val title: String, val description: String, val category: String)

/**
 * Port of the web's `utils/personaCatalog.js`: the persona library is the public
 * `gwdg/chat-ai-personas` repository, listed through GitHub's tree API and cached for 6 h.
 */
class PersonaCatalog(context: Context, private val client: OkHttpClient = ChatApi.defaultClient) {
    private val cache = File(context.cacheDir, "personas-v2.json")

    companion object {
        const val OWNER = "gwdg"
        const val REPO = "chat-ai-personas"
        const val BRANCH = "main"
        private const val TTL_MS = 6 * 60 * 60 * 1000L
        private val COURSE_ASSET = Regex("^courses/[^/]+/.+\\.json$", RegexOption.IGNORE_CASE)

        fun downloadUrl(path: String): String {
            val segments = path.split('/')
            require(segments.none { it.isEmpty() || it == "." || it == ".." }) { "Invalid persona path" }
            val encoded = segments.joinToString("/") { URLEncoder.encode(it, "UTF-8").replace("+", "%20") }
            return "https://raw.githubusercontent.com/$OWNER/$REPO/$BRANCH/$encoded"
        }

        /** Same filter as the web: JSON blobs, no `.github/`, no course assets, no `_hidden` folders. */
        fun isPersonaPath(path: String): Boolean =
            path.endsWith(".json", ignoreCase = true) &&
                !path.startsWith(".github/") &&
                !COURSE_ASSET.matches(path) &&
                path.split('/').dropLast(1).none { it.startsWith("_") }

        /**
         * A tooling file in the repository (its `package.json`) parses but is no persona:
         * a persona carries a title, messages or settings.
         */
        fun looksLikePersona(data: JsonElement): Boolean =
            data["title"] != null || data["messages"] != null || data["settings"] != null

        fun titleFromPath(path: String) = path.substringAfterLast('/').removeSuffix(".json").replace(Regex("[-_]+"), " ")

        /** The web strips trailing commas before parsing (`parsePersonaText`). */
        fun parse(text: String): JsonElement = AppJson.parseToJsonElement(text.replace(Regex(",(\\s*[}\\]])"), "$1"))

        fun entry(path: String, data: JsonElement?): PersonaEntry = PersonaEntry(
            path = path,
            title = data["title"].str()?.trim()?.takeIf { it.isNotEmpty() } ?: titleFromPath(path),
            description = (data["subtitle"].str() ?: data["description"].str())?.trim().orEmpty(),
            category = if (path.contains('/')) path.substringBeforeLast('/') else "",
        )
    }

    private fun get(url: String): String {
        val req = Request.Builder().url(url).header("Accept", "application/vnd.github+json").build()
        client.newCall(req).execute().use { res ->
            if (!res.isSuccessful) error("HTTP ${res.code}")
            return res.body.string()
        }
    }

    suspend fun list(force: Boolean = false): List<PersonaEntry> = withContext(Dispatchers.IO) {
        if (!force && cache.exists() && System.currentTimeMillis() - cache.lastModified() < TTL_MS) {
            runCatching { return@withContext AppJson.decodeFromString(ListSerializer(PersonaEntry.serializer()), cache.readText()) }
        }
        val tree = AppJson.parseToJsonElement(get("https://api.github.com/repos/$OWNER/$REPO/git/trees/$BRANCH?recursive=1"))
        val paths = tree["tree"].arr().orEmpty()
            .filter { it["type"].str() == "blob" }
            .mapNotNull { it["path"].str() }
            .filter(::isPersonaPath)
        val gate = Semaphore(8)
        val entries = coroutineScope {
            paths.map { p ->
                async {
                    gate.withPermit {
                        val data = runCatching { parse(get(downloadUrl(p))) }.getOrNull()
                        if (data == null || looksLikePersona(data)) entry(p, data) else null
                    }
                }
            }.awaitAll().filterNotNull()
        }.sortedBy { it.title.lowercase() }
        runCatching { cache.writeText(AppJson.encodeToString(ListSerializer(PersonaEntry.serializer()), entries)) }
        entries
    }

    suspend fun load(path: String): JsonElement = withContext(Dispatchers.IO) { parse(get(downloadUrl(path))) }
}
