package de.gwdg.chatai.ui

import androidx.activity.BackEventCompat
import androidx.activity.compose.PredictiveBackHandler
import androidx.compose.foundation.layout.Box
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.CancellationException

/**
 * A full-screen page that follows the predictive back gesture: it shrinks towards the
 * swipe edge and rounds its corners, revealing the chat underneath, and closes on commit.
 */
@Composable
fun PredictiveBackPage(onBack: () -> Unit, modifier: Modifier = Modifier, enabled: Boolean = true, content: @Composable () -> Unit) {
    var progress by remember { mutableFloatStateOf(0f) }
    var edge by remember { mutableIntStateOf(BackEventCompat.EDGE_LEFT) }
    PredictiveBackHandler(enabled) { events ->
        try {
            events.collect { e -> progress = e.progress; edge = e.swipeEdge }
            onBack()
        } catch (e: CancellationException) {
            progress = 0f
            throw e
        }
    }
    Box(
        modifier.graphicsLayer {
            val p = progress
            val scale = 1f - 0.1f * p
            scaleX = scale
            scaleY = scale
            translationX = (if (edge == BackEventCompat.EDGE_LEFT) 1f else -1f) * p * 16.dp.toPx()
            shape = RoundedCornerShape((32 * p).dp)
            clip = p > 0f
        },
    ) { content() }
}
