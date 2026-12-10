package de.gwdg.chatai.data

import android.content.Context
import android.content.SharedPreferences
import androidx.security.crypto.EncryptedSharedPreferences
import androidx.security.crypto.MasterKey
import kotlinx.serialization.Serializable

/**
 * How the app reaches a model API — the Android twin of the web's browser connection
 * mode (`front/src/apis/connection.js`, AGENTS.md §4.37).
 *
 * - [Kind.OPENAI]: any OpenAI-compatible base URL plus an optional key.
 * - [Kind.CHATAI]: the Chat AI web endpoint with the `mod_auth_openidc_session` cookie
 *   from an SSO login. A native app has no CORS, so it calls the same upstream paths
 *   the web relay (`vite-plugins/chataiRelay.js`) maps to.
 */
@Serializable
data class Connection(
    val kind: Kind,
    val baseUrl: String,
    val apiKey: String = "",
    /** Full `Cookie` header value for [Kind.CHATAI]. */
    val cookie: String = "",
) {
    @Serializable
    enum class Kind { OPENAI, CHATAI }

    private val base get() = baseUrl.trim().trimEnd('/')

    val modelsUrl: String get() = "$base/models"
    val chatUrl: String get() = if (kind == Kind.CHATAI) "$base/api/chat/completions" else "$base/chat/completions"
    /** A non-chat route (`websearch`, `images/generations`): the relay maps it under `/api`. */
    fun routeUrl(path: String): String = if (kind == Kind.CHATAI) "$base/api/$path" else "$base/$path"
    val userUrl: String? get() = if (kind == Kind.CHATAI) "$base/user" else null

    fun headers(): Map<String, String> = when (kind) {
        Kind.CHATAI -> mapOf(
            "Cookie" to cookie,
            // The gateway expects an Authorization header and ignores this value
            // when the OIDC session cookie authenticates the caller (same as the relay).
            "Authorization" to "Bearer Missing Key",
        )
        Kind.OPENAI -> if (apiKey.isNotBlank()) mapOf("Authorization" to "Bearer ${apiKey.trim()}") else emptyMap()
    }

    /** What the UI may show: never the key or the cookie. */
    fun describe(): String = when (kind) {
        Kind.CHATAI -> "Chat AI (SSO) · ${base.removePrefix("https://")}"
        Kind.OPENAI -> "API · ${base.removePrefix("https://")}"
    }

    companion object {
        const val CHATAI_BASE = "https://chat-ai.academiccloud.de"
        const val DEFAULT_OPENAI_BASE = "https://chat-ai.academiccloud.de/v1"
        const val SESSION_COOKIE = "mod_auth_openidc_session"

        /**
         * Accepts a bare token, `mod_auth_openidc_session=…`, or a whole `Cookie:` header,
         * like the web's `extractSessionCookie`. Returns the `Cookie` header value or null.
         */
        fun cookieHeaderFrom(input: String): String? {
            val text = input.trim().removePrefix("Cookie:").removePrefix("cookie:").trim()
            if (text.isEmpty()) return null
            if (!text.contains('=')) return "$SESSION_COOKIE=$text"
            val parts = text.split(';').map { it.trim() }.filter { it.isNotEmpty() }
            val session = parts.filter { it.startsWith(SESSION_COOKIE) }
            return if (session.isEmpty()) null else session.joinToString("; ")
        }
    }
}

/** Keeps the connection in EncryptedSharedPreferences; nothing else stores the secret. */
class ConnectionStore(context: Context) {
    private val prefs: SharedPreferences = try {
        val key = MasterKey.Builder(context).setKeyScheme(MasterKey.KeyScheme.AES256_GCM).build()
        EncryptedSharedPreferences.create(
            context, "connection", key,
            EncryptedSharedPreferences.PrefKeyEncryptionScheme.AES256_SIV,
            EncryptedSharedPreferences.PrefValueEncryptionScheme.AES256_GCM,
        )
    } catch (_: Exception) {
        // A keystore that cannot be opened (rare, after a restore) must not brick the app.
        context.getSharedPreferences("connection_fallback", Context.MODE_PRIVATE)
    }

    fun load(): Connection? = prefs.getString("v1", null)?.let {
        runCatching { AppJson.decodeFromString(Connection.serializer(), it) }.getOrNull()
    }

    fun save(connection: Connection) {
        prefs.edit().putString("v1", AppJson.encodeToString(Connection.serializer(), connection)).apply()
    }

    fun clear() = prefs.edit().clear().apply()
}
