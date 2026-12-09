package de.gwdg.chatai.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.material3.ColorScheme
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.data.ThemeMode

/** The web palette for the current theme; components read daisyUI names from it. */
val LocalWeb = staticCompositionLocalOf { WebTokens.dark }
val LocalDark = staticCompositionLocalOf { true }

private fun scheme(p: WebPalette, dark: Boolean): ColorScheme {
    val base = if (dark) darkColorScheme() else lightColorScheme()
    return base.copy(
        primary = p.accent,
        onPrimary = p.accentContent,
        primaryContainer = p.accent.copy(alpha = 0.18f),
        onPrimaryContainer = p.baseContent,
        secondary = p.secondary,
        onSecondary = Color.White,
        secondaryContainer = p.base300,
        onSecondaryContainer = p.baseContent,
        tertiary = p.primary,
        background = p.base100,
        onBackground = p.baseContent,
        surface = p.base100,
        onSurface = p.baseContent,
        surfaceVariant = p.chat,
        onSurfaceVariant = p.baseContent.copy(alpha = 0.6f),
        surfaceContainerLowest = p.base100,
        surfaceContainerLow = p.base200,
        surfaceContainer = p.base200,
        surfaceContainerHigh = p.chat,
        surfaceContainerHighest = p.base300,
        surfaceBright = p.chat,
        outline = p.base300,
        outlineVariant = p.base300,
        error = p.error,
        onError = Color.White,
        scrim = Color.Black.copy(alpha = 0.5f),
    )
}

private val typography = Typography().let { t ->
    t.copy(
        bodyLarge = t.bodyLarge.copy(fontSize = 16.sp, lineHeight = 24.sp),
        bodyMedium = t.bodyMedium.copy(fontSize = 15.sp, lineHeight = 22.sp),
        titleLarge = t.titleLarge.copy(fontSize = 20.sp, fontWeight = FontWeight.SemiBold),
        titleMedium = t.titleMedium.copy(fontSize = 17.sp, fontWeight = FontWeight.Medium),
        labelLarge = t.labelLarge.copy(fontSize = 14.sp, fontWeight = FontWeight.Medium),
    )
}

@Composable
fun ChatAiTheme(mode: ThemeMode, pureBlack: Boolean = false, content: @Composable () -> Unit) {
    val dark = when (mode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.DARK -> true
        ThemeMode.LIGHT -> false
    }
    val palette = when {
        !dark -> WebTokens.light
        pureBlack -> WebTokens.dark.copy(
            // OLED: true black planes; raised surfaces keep a little lift so cards still read.
            base100 = Color.Black,
            base200 = Color(0xFF0B0B0B),
            base300 = Color(0xFF262626),
            chat = Color(0xFF1A1A1A),
        )
        else -> WebTokens.dark
    }
    CompositionLocalProvider(LocalWeb provides palette, LocalDark provides dark) {
        MaterialTheme(colorScheme = scheme(palette, dark), typography = typography) {
            // Text outside a Surface would otherwise fall back to black, even in dark mode.
            CompositionLocalProvider(androidx.compose.material3.LocalContentColor provides palette.baseContent, content = content)
        }
    }
}

/** Muted text, like `text-base-content/60`. */
val WebPalette.muted: Color get() = baseContent.copy(alpha = 0.6f)
val WebPalette.faint: Color get() = baseContent.copy(alpha = 0.4f)

@Suppress("unused")
private val unusedStyle = TextStyle()
