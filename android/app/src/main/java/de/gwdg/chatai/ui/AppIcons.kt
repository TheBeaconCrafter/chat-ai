package de.gwdg.chatai.ui

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.graphics.vector.addPathNodes
import androidx.compose.ui.graphics.vector.path
import androidx.compose.ui.unit.dp

/** Outline icons drawn from path data (24 × 24, 2 px stroke), matching the web's lucide set. */
object AppIcons {
    private fun stroke(name: String, vararg paths: String, width: Float = 1.9f): ImageVector =
        ImageVector.Builder(name, 24.dp, 24.dp, 24f, 24f).apply {
            paths.forEach { d ->
                addPath(
                    pathData = addPathNodes(d),
                    stroke = SolidColor(Color.Black),
                    strokeLineWidth = width,
                    strokeLineCap = StrokeCap.Round,
                    strokeLineJoin = StrokeJoin.Round,
                )
            }
        }.build()

    /** lucide `square-pen`: the "new chat" mark of the web header and of chat apps. */
    val NewChat: ImageVector = stroke(
        "NewChat",
        "M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7",
        "M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z",
    )

    /** lucide `drama`-like persona mark, kept simple: a face in a speech bubble. */
    val Persona: ImageVector = stroke(
        "Persona",
        "M12 21a9 9 0 1 0-9-9c0 1.5.37 2.9 1 4.13L3 21l4.87-1c1.23.63 2.63 1 4.13 1z",
        "M9 10h.01", "M15 10h.01", "M9 14.5c1.5 1.3 4.5 1.3 6 0",
    )

    /** lucide `layers`: the web's workspace mark. */
    val Workspace: ImageVector = stroke(
        "Workspace",
        "M12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83z",
        "M2 12a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 12",
        "M2 17a1 1 0 0 0 .58.91l8.6 3.91a2 2 0 0 0 1.65 0l8.58-3.9A1 1 0 0 0 22 17",
    )
}
