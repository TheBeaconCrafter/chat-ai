package de.gwdg.chatai.data

import android.content.Context
import kotlinx.serialization.Serializable

enum class ThemeMode { SYSTEM, LIGHT, DARK }

/**
 * Device preferences. Like the web (§4.15 "New chats start from the last choices"),
 * the last model and the tool switches seed the next new chat.
 */
@Serializable
data class AppPrefs(
    val theme: ThemeMode = ThemeMode.SYSTEM,
    val defaultModel: String? = null,
    val tools: Map<String, Boolean> = ChatSettings.DEFAULT_TOOLS,
    val enableTools: Boolean = false,
    val temperature: Double = 0.5,
    val topP: Double = 0.5,
    val sendWithEnter: Boolean = false,
    val generateTitles: Boolean = true,
    /** Pure black background whenever the dark palette is used (OLED). */
    val pureBlack: Boolean = false,
    val haptics: Boolean = true,
)

class PrefsStore(context: Context) {
    private val prefs = context.getSharedPreferences("app_prefs", Context.MODE_PRIVATE)

    fun load(): AppPrefs = prefs.getString("v1", null)
        ?.let { runCatching { AppJson.decodeFromString(AppPrefs.serializer(), it) }.getOrNull() }
        ?: AppPrefs()

    fun save(value: AppPrefs) {
        prefs.edit().putString("v1", AppJson.encodeToString(AppPrefs.serializer(), value)).apply()
    }
}
