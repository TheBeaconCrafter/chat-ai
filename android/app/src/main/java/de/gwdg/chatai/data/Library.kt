package de.gwdg.chatai.data

import android.content.Context
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.ListSerializer
import java.io.File
import java.util.UUID

/** A topic (the web's `folders` table, §4.4: "folder" in code, "topic" in the UI). */
@Serializable
data class Folder(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    /** One of [TopicColors] ids; null = derived from the id like the web's `topicColor`. */
    val color: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
)

@Serializable
data class WorkspaceFile(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val mime: String,
    val size: Long,
    val addedAt: Long = System.currentTimeMillis(),
)

/**
 * A workspace: files plus the chats attached to it (`Conversation.workspaceIds`).
 * The phone has no browser agent, so attached chats get the workspace's text files
 * as context instead of file tools (the web's fallback for chats without file access).
 */
@Serializable
data class Workspace(
    val id: String = UUID.randomUUID().toString(),
    val name: String,
    val color: String? = null,
    val createdAt: Long = System.currentTimeMillis(),
    val lastModified: Long = System.currentTimeMillis(),
    val files: List<WorkspaceFile> = emptyList(),
)

/** The eight topic colours of `components/Sidebar/topicColors.ts`. */
object TopicColors {
    val all = listOf(
        "rose" to 0xFFE11D48, "orange" to 0xFFEA580C, "amber" to 0xFFD97706, "emerald" to 0xFF059669,
        "teal" to 0xFF0D9488, "cyan" to 0xFF0891B2, "violet" to 0xFF7C3AED, "fuchsia" to 0xFFC026D3,
    )

    /** Same hash as the web, so a topic has the same colour on both. */
    fun of(id: String, explicit: String?): Long {
        all.firstOrNull { it.first == explicit }?.let { return it.second }
        var hash = 0
        for (ch in id) hash = hash * 31 + ch.code
        return all[Math.abs(hash) % all.size].second
    }
}

class LibraryStore(context: Context) {
    private val root = context.filesDir
    private val foldersFile = File(root, "folders.json")
    private val workspacesFile = File(root, "workspaces.json")
    private val filesDir = File(root, "workspace-files").apply { mkdirs() }

    fun folders(): List<Folder> = read(foldersFile) { AppJson.decodeFromString(ListSerializer(Folder.serializer()), it) }
    fun saveFolders(list: List<Folder>) = write(foldersFile, AppJson.encodeToString(ListSerializer(Folder.serializer()), list))

    fun workspaces(): List<Workspace> = read(workspacesFile) { AppJson.decodeFromString(ListSerializer(Workspace.serializer()), it) }
    fun saveWorkspaces(list: List<Workspace>) = write(workspacesFile, AppJson.encodeToString(ListSerializer(Workspace.serializer()), list))

    fun fileOf(id: String) = File(filesDir, id)
    fun writeFile(id: String, bytes: ByteArray) = fileOf(id).writeBytes(bytes)
    fun deleteFile(id: String) { fileOf(id).delete() }
    fun clearFiles() { filesDir.listFiles()?.forEach { it.delete() } }

    private fun <T> read(f: File, parse: (String) -> List<T>): List<T> =
        if (!f.exists()) emptyList() else runCatching { parse(f.readText()) }.getOrDefault(emptyList())

    private fun write(f: File, text: String) {
        val tmp = File(f.parentFile, f.name + ".tmp")
        tmp.writeText(text)
        tmp.renameTo(f)
    }
}

/** Text of a workspace's readable files for the system prompt, bounded like an attachment. */
object WorkspaceContext {
    const val MAX_CHARS = 120_000

    fun isText(mime: String, name: String): Boolean {
        val ext = name.substringAfterLast('.', "").lowercase()
        return mime.startsWith("text/") || mime.contains("json") || mime.contains("xml") || ext in TEXT_EXT
    }

    val TEXT_EXT = setOf(
        "txt", "md", "markdown", "csv", "tsv", "json", "xml", "yaml", "yml", "html", "htm", "css", "js", "ts",
        "jsx", "tsx", "py", "java", "kt", "kts", "c", "h", "cpp", "hpp", "cs", "go", "rs", "rb", "php", "sh",
        "sql", "tex", "bib", "log", "ini", "toml", "r", "swift", "m", "scala", "lua", "pl", "typ", "svg",
    )

    /** `read(fileId)` returns the file's text; files that are not text are only named. */
    fun build(workspaces: List<Workspace>, read: (String) -> String?): String? {
        if (workspaces.isEmpty()) return null
        val sb = StringBuilder("\n\n--- Begin Workspace Files ---\n")
        sb.append("The user attached this chat to the following workspace(s). Use these files as context.\n")
        var budget = MAX_CHARS
        for (w in workspaces) {
            sb.append("\nWorkspace \"").append(w.name).append("\":\n")
            if (w.files.isEmpty()) sb.append("(no files)\n")
            for (f in w.files) {
                val text = if (isText(f.mime, f.name)) read(f.id) else null
                if (text == null) {
                    sb.append("- ").append(f.name).append(" (").append(f.mime).append(", not readable as text)\n")
                    continue
                }
                val part = if (text.length > budget) text.take(budget) + "\n[truncated]" else text
                budget -= part.length
                sb.append("<file name=\"").append(f.name).append("\">\n").append(part).append("\n</file>\n")
                if (budget <= 0) { sb.append("[further files omitted: context limit]\n"); break }
            }
            if (budget <= 0) break
        }
        sb.append("--- End Workspace Files ---")
        return sb.toString()
    }
}
