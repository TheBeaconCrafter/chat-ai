package de.gwdg.chatai.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import de.gwdg.chatai.ui.theme.LocalWeb

/** The floating round button of the top bar (ChatGPT-style, on the web's chat colour). */
@Composable
fun RoundButton(icon: ImageVector, label: String, onClick: () -> Unit, modifier: Modifier = Modifier, size: Dp = 44.dp) {
    val web = LocalWeb.current
    val haptics = rememberHaptics()
    Surface(
        onClick = { haptics.click(); onClick() },
        shape = CircleShape,
        color = web.chat,
        contentColor = web.baseContent,
        modifier = modifier.size(size),
        shadowElevation = 0.dp,
    ) {
        Box(contentAlignment = Alignment.Center) { Icon(icon, contentDescription = label, modifier = Modifier.size(22.dp)) }
    }
}

/** Four-bar load meter, same thresholds and colours as the web DemandIndicator. */
@Composable
fun LoadBars(bars: Int, modifier: Modifier = Modifier) {
    val web = LocalWeb.current
    val color = when (bars) {
        4 -> web.success
        3 -> web.warning
        2 -> web.error.copy(alpha = 0.7f)
        else -> web.error
    }
    Row(modifier.height(12.dp), horizontalArrangement = Arrangement.spacedBy(2.dp), verticalAlignment = Alignment.Bottom) {
        for (i in 0 until 4) {
            val on = i < bars
            Box(
                Modifier
                    .width(3.dp)
                    .height((5 + i * 2.3f).dp)
                    .clip(RoundedCornerShape(1.dp))
                    .background(if (on) color else web.baseContent.copy(alpha = 0.18f)),
            )
        }
    }
}

/** The yellow triangle the web shows on every option that sends data outside GWDG. */
@Composable
fun WarningTriangle(modifier: Modifier = Modifier, size: Dp = 14.dp) {
    Icon(Icons.Rounded.Warning, contentDescription = null, tint = LocalWeb.current.warning, modifier = modifier.size(size))
}

@Composable
fun Chip(text: String, onClick: (() -> Unit)? = null, leading: (@Composable () -> Unit)? = null, trailing: (@Composable () -> Unit)? = null) {
    val web = LocalWeb.current
    Row(
        Modifier
            .clip(RoundedCornerShape(16.dp))
            .background(web.base300.copy(alpha = 0.6f))
            .let { if (onClick != null) it.clickable(onClick = onClick) else it }
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        leading?.invoke()
        Text(text, fontSize = 13.sp, fontWeight = FontWeight.Medium, maxLines = 1, color = web.baseContent)
        trailing?.invoke()
    }
}

@Composable
fun SectionLabel(text: String, modifier: Modifier = Modifier) {
    Text(
        text,
        modifier = modifier.padding(start = 4.dp, top = 18.dp, bottom = 6.dp),
        fontSize = 12.sp,
        fontWeight = FontWeight.Medium,
        color = LocalWeb.current.baseContent.copy(alpha = 0.5f),
    )
}
