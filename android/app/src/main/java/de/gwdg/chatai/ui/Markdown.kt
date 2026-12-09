package de.gwdg.chatai.ui

import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.mikepenz.markdown.compose.components.markdownComponents
import com.mikepenz.markdown.compose.elements.MarkdownHighlightedCodeBlock
import com.mikepenz.markdown.compose.elements.MarkdownHighlightedCodeFence
import com.mikepenz.markdown.m3.Markdown
import com.mikepenz.markdown.m3.markdownColor
import com.mikepenz.markdown.m3.markdownTypography
import com.mikepenz.markdown.model.rememberMarkdownState
import de.gwdg.chatai.ui.theme.LocalDark
import de.gwdg.chatai.ui.theme.LocalWeb
import dev.snipme.highlights.Highlights
import dev.snipme.highlights.model.SyntaxThemes

/** Model output rendered natively; raw HTML is not interpreted (same rule as the web's SafeMarkdown). */
@Composable
fun MarkdownText(text: String, modifier: Modifier = Modifier) {
    val web = LocalWeb.current
    val dark = LocalDark.current
    val highlights = remember(dark) { Highlights.Builder().theme(SyntaxThemes.default(darkMode = dark)) }
    val body = TextStyle(fontSize = 16.sp, lineHeight = 25.sp, color = web.baseContent)
    val code = TextStyle(fontFamily = FontFamily.Monospace, fontSize = 13.sp, lineHeight = 19.sp, color = web.baseContent)
    // retainState keeps the previous render while the next text is parsed off the main thread,
    // so a streaming answer grows instead of blanking for a frame on every update.
    val markdownState = rememberMarkdownState(text, retainState = true)
    Markdown(
        markdownState = markdownState,
        modifier = modifier,
        colors = markdownColor(
            text = web.baseContent,
            codeBackground = web.base200,
            inlineCodeBackground = web.base300.copy(alpha = 0.6f),
            dividerColor = web.base300,
            tableBackground = web.base200,
        ),
        typography = markdownTypography(
            h1 = body.copy(fontSize = 22.sp, lineHeight = 30.sp, fontWeight = FontWeight.SemiBold),
            h2 = body.copy(fontSize = 19.sp, lineHeight = 27.sp, fontWeight = FontWeight.SemiBold),
            h3 = body.copy(fontSize = 17.sp, lineHeight = 25.sp, fontWeight = FontWeight.SemiBold),
            h4 = body.copy(fontWeight = FontWeight.SemiBold),
            h5 = body.copy(fontWeight = FontWeight.SemiBold),
            h6 = body.copy(fontWeight = FontWeight.SemiBold),
            text = body,
            paragraph = body,
            code = code,
            inlineCode = code.copy(fontSize = 14.sp),
            quote = body.copy(color = web.baseContent.copy(alpha = 0.7f)),
            ordered = body,
            bullet = body,
            list = body,
            table = body.copy(fontSize = 14.sp),
        ),
        components = markdownComponents(
            codeFence = { MarkdownHighlightedCodeFence(content = it.content, node = it.node, style = it.typography.code, highlightsBuilder = highlights, showHeader = true) },
            codeBlock = { MarkdownHighlightedCodeBlock(content = it.content, node = it.node, style = it.typography.code, highlightsBuilder = highlights, showHeader = true) },
        ),
    )
}
