package de.gwdg.chatai.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.data.ModelInfo
import de.gwdg.chatai.ui.theme.LocalWeb
import kotlin.math.cos
import kotlin.math.sin

/**
 * Port of `front/src/components/Header/ProviderMark.jsx`: the family glyph shown in the
 * model chip and picker. Same matching rules and the same 16×16 drawings.
 */
object ModelFamily {
    private val families = listOf(
        "openai" to Regex("openai|(^|[^a-z])gpt|(^|[^a-z])o[134](-mini|-pro)?([^a-z0-9]|$)", RegexOption.IGNORE_CASE),
        "anthropic" to Regex("anthropic|claude", RegexOption.IGNORE_CASE),
        "qwen" to Regex("qwen|qwq|alibaba", RegexOption.IGNORE_CASE),
        "google" to Regex("gemma|gemini|google|medgemma", RegexOption.IGNORE_CASE),
        "meta" to Regex("llama|meta", RegexOption.IGNORE_CASE),
        "mistral" to Regex("mistral|mixtral|codestral|devstral|magistral|pixtral", RegexOption.IGNORE_CASE),
        "deepseek" to Regex("deepseek", RegexOption.IGNORE_CASE),
        "eurollm" to Regex("eurollm", RegexOption.IGNORE_CASE),
        "glm" to Regex("(^|[^a-z])glm|zhipu|z\\.ai", RegexOption.IGNORE_CASE),
    )

    fun of(model: ModelInfo?): String? {
        model ?: return null
        val hay = listOfNotNull(model.company, model.name, model.id).joinToString(" ")
        return families.firstOrNull { it.second.containsMatchIn(hay) }?.first
    }
}

private fun p(d: String): Path = PathParser().parsePathString(d).toPath()

private object Paths {
    val qwenOuter = p("M8 1.2 14 4.6v6.8L8 14.8 2 11.4V4.6Z")
    val qwenInner = p("M8 4.6 11 6.3v3.4L8 11.4 5 9.7V6.3Z")
    val google = listOf(
        p("M14.4 8.2c0-.5 0-.9-.1-1.3H8v2.5h3.6a3.2 3.2 0 0 1-1.3 2v1.7h2.1c1.3-1.1 2-2.8 2-4.9Z") to Color(0xFF4285F4),
        p("M8 14.6c1.8 0 3.3-.6 4.4-1.6l-2.1-1.6c-.6.4-1.4.7-2.3.7-1.7 0-3.2-1.2-3.7-2.8H2.1v1.7A6.6 6.6 0 0 0 8 14.6Z") to Color(0xFF34A853),
        p("M4.3 9.3a4 4 0 0 1 0-2.6V5H2.1a6.6 6.6 0 0 0 0 6Z") to Color(0xFFFBBC05),
        p("M8 3.9c1 0 1.9.3 2.6 1l1.9-1.9A6.6 6.6 0 0 0 2.1 5l2.2 1.7C4.8 5.1 6.3 3.9 8 3.9Z") to Color(0xFFEA4335),
    )
    val meta = p("M2 9.6C2 7.4 3.2 5.4 4.6 5.4c1.7 0 2.6 2.4 3.4 3.6.8 1.2 1.6 2.6 3 2.6 1.3 0 2-1.1 2-2.4 0-1.8-1-3.8-2.4-3.8-1.6 0-2.5 2.2-3.2 3.4C6.7 10 5.8 11.6 4.4 11.6 3 11.6 2 10.8 2 9.6Z")
    val deepseek = p("M14.6 4.2c-.3-.1-.5.1-.7.3-.5-.6-1.3-.9-2.2-.9H8.9C5.4 3.6 2 5.7 1.4 9.3c-.2 1.3.2 2.4 1.1 3.1 1.2.9 3 .9 4.6.4 1.1.6 2.4.7 3.5.2 2.1-.8 3.1-3 3.1-5.3.4-.4.8-.9 1-1.5.2-.5.3-1.4-.1-2Z")
    val deepseekSmile = p("M4.2 10.6c1.4.6 3 .4 4.3-.5")
    val glmZ = p("M4.6 4.8h6.8L4.6 11.2h6.8")
    val claudeSpoke = p("M8 8 7.1 1.1 8 0.6 8.9 1.1Z")
    val openai = p("M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z")
}

private fun DrawScope.drawFamily(family: String, ink: Color) {
    val k = size.minDimension / 16f
    scale(k, k, pivot = Offset.Zero) {
        when (family) {
            "qwen" -> { drawPath(Paths.qwenOuter, Color(0xFF7C5CF2)); drawPath(Paths.qwenInner, Color.White.copy(alpha = 0.9f)) }
            "google" -> Paths.google.forEach { (path, c) -> drawPath(path, c) }
            "meta" -> drawPath(Paths.meta, Color(0xFF0A7CFF), style = Stroke(1.6f, join = StrokeJoin.Round))
            "mistral" -> {
                val cells = listOf(1f to 2f, 11f to 2f, 1f to 5f, 4f to 5f, 8f to 5f, 11f to 5f, 1f to 8f, 4.5f to 8f, 7.5f to 8f, 11f to 8f, 1f to 11f, 11f to 11f)
                val colors = listOf(Color(0xFFFFD800), Color(0xFFFFAF00), Color(0xFFFF8205), Color(0xFFFA500F))
                cells.forEach { (x, y) ->
                    drawRect(colors[minOf(3, ((y - 2) / 3).toInt())], Offset(x, y), androidx.compose.ui.geometry.Size(3.5f, 3f))
                }
            }
            "deepseek" -> {
                drawPath(Paths.deepseek, Color(0xFF4D6BFE))
                drawCircle(Color.White, 0.9f, Offset(11f, 6.4f))
                drawPath(Paths.deepseekSmile, Color.White, style = Stroke(1f, cap = StrokeCap.Round))
            }
            "eurollm" -> {
                drawCircle(Color(0xFF1D4ED8), 7.4f, Offset(8f, 8f))
                for (i in 0 until 8) {
                    val a = i / 8.0 * Math.PI * 2
                    drawCircle(Color(0xFFFFCC00), 1f, Offset((8 + cos(a) * 4.4).toFloat(), (8 + sin(a) * 4.4).toFloat()))
                }
            }
            "glm" -> {
                drawRoundRect(Color(0xFF2F6BFF), Offset(1f, 1f), androidx.compose.ui.geometry.Size(14f, 14f), androidx.compose.ui.geometry.CornerRadius(3.5f))
                drawPath(Paths.glmZ, Color.White, style = Stroke(1.7f, cap = StrokeCap.Round, join = StrokeJoin.Round))
            }
            "anthropic" -> {
                for (i in 0 until 12) rotate(i * 30f, pivot = Offset(8f, 8f)) { drawPath(Paths.claudeSpoke, Color(0xFFD97757)) }
                drawCircle(Color(0xFFD97757), 1.7f, Offset(8f, 8f))
            }
            "openai" -> scale(16f / 24f, 16f / 24f, pivot = Offset.Zero) { drawPath(Paths.openai, ink) }
        }
    }
}

@Composable
fun ProviderMark(model: ModelInfo?, size: Dp = 16.dp, modifier: Modifier = Modifier) {
    val family = remember(model?.id) { ModelFamily.of(model) }
    val web = LocalWeb.current
    if (family != null) {
        Canvas(modifier.size(size)) { drawFamily(family, web.baseContent) }
    } else {
        val initial = (model?.name ?: model?.id ?: "?").trim().firstOrNull()?.uppercase() ?: "?"
        Box(
            modifier.size(size).background(web.base300, RoundedCornerShape(4.dp)),
            contentAlignment = Alignment.Center,
        ) {
            Text(initial, fontSize = (size.value * 0.62f).sp, fontWeight = FontWeight.SemiBold, color = web.baseContent.copy(alpha = 0.7f))
        }
    }
}
