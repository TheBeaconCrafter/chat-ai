package de.gwdg.chatai.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.provider.OpenableColumns
import android.util.Base64
import de.gwdg.chatai.R
import de.gwdg.chatai.data.Attachment
import java.io.ByteArrayOutputStream

/** Turns a picked file into an [Attachment], or returns an error text for the user. */
object Attachments {
    private const val MAX_BYTES = 4 * 1024 * 1024
    private const val MAX_EDGE = 1600
    private val TEXT_EXT = setOf(
        "txt", "md", "markdown", "csv", "tsv", "json", "xml", "yaml", "yml", "html", "htm", "css", "js", "ts",
        "jsx", "tsx", "py", "java", "kt", "kts", "c", "h", "cpp", "hpp", "cs", "go", "rs", "rb", "php", "sh",
        "sql", "tex", "bib", "log", "ini", "toml", "r", "swift", "m", "scala", "lua", "pl", "typ", "svg",
    )

    private fun nameOf(context: Context, uri: Uri): String {
        context.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
            if (c.moveToFirst()) c.getString(0)?.let { return it }
        }
        return uri.lastPathSegment ?: "file"
    }

    fun load(context: Context, uri: Uri): Result<Attachment> = runCatching {
        val name = nameOf(context, uri)
        val mime = context.contentResolver.getType(uri) ?: "application/octet-stream"
        val bytes = context.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: error(name)
        if (mime.startsWith("image/")) return@runCatching image(name, bytes)
        val ext = name.substringAfterLast('.', "").lowercase()
        if (bytes.size > MAX_BYTES) error(context.getString(R.string.attach_too_large, name))
        if (mime.startsWith("text/") || mime.contains("json") || mime.contains("xml") || ext in TEXT_EXT) {
            return@runCatching Attachment(name, mime, text = bytes.toString(Charsets.UTF_8))
        }
        error(context.getString(R.string.attach_unsupported, name))
    }

    /** Images are scaled to 1600 px and sent as JPEG, so a phone photo stays a few hundred kB. */
    private fun image(name: String, bytes: ByteArray): Attachment {
        val opts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
        BitmapFactory.decodeByteArray(bytes, 0, bytes.size, opts)
        var sample = 1
        while (maxOf(opts.outWidth, opts.outHeight) / (sample * 2) >= MAX_EDGE) sample *= 2
        val bitmap = BitmapFactory.decodeByteArray(bytes, 0, bytes.size, BitmapFactory.Options().apply { inSampleSize = sample })
            ?: error(name)
        val scale = MAX_EDGE.toFloat() / maxOf(bitmap.width, bitmap.height)
        val scaled = if (scale < 1f) Bitmap.createScaledBitmap(bitmap, (bitmap.width * scale).toInt(), (bitmap.height * scale).toInt(), true) else bitmap
        val out = ByteArrayOutputStream()
        scaled.compress(Bitmap.CompressFormat.JPEG, 85, out)
        val b64 = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        return Attachment(name, "image/jpeg", dataUrl = "data:image/jpeg;base64,$b64")
    }

    fun fromBitmap(bitmap: Bitmap): Attachment {
        val out = ByteArrayOutputStream()
        bitmap.compress(Bitmap.CompressFormat.JPEG, 88, out)
        return image("photo.jpg", out.toByteArray())
    }
}
