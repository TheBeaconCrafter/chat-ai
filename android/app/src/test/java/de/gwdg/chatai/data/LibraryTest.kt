package de.gwdg.chatai.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class LibraryTest {
    @Test
    fun topicColourFollowsTheWebHash() {
        // web: hashToIndex("abc", 8) == 96354 % 8 == 2 → amber
        assertEquals(0xFFD97706, TopicColors.of("abc", null))
        assertEquals(0xFF7C3AED, TopicColors.of("abc", "violet"))
        assertEquals(TopicColors.of("abc", null), TopicColors.of("abc", "no-such-colour"))
    }

    @Test
    fun workspaceContextInlinesTextAndNamesTheRest() {
        val ws = Workspace(
            name = "Thesis",
            files = listOf(
                WorkspaceFile(id = "a", name = "notes.md", mime = "application/octet-stream", size = 5),
                WorkspaceFile(id = "b", name = "figure.png", mime = "image/png", size = 9),
            ),
        )
        val text = WorkspaceContext.build(listOf(ws)) { id -> if (id == "a") "hello" else error("must not read $id") }!!
        assertTrue(text.contains("Workspace \"Thesis\""))
        assertTrue(text.contains("<file name=\"notes.md\">\nhello\n</file>"))
        assertTrue(text.contains("- figure.png (image/png, not readable as text)"))
        assertTrue(text.endsWith("--- End Workspace Files ---"))
        assertNull(WorkspaceContext.build(emptyList()) { null })
    }

    @Test
    fun workspaceContextStopsAtTheBudget() {
        val big = "x".repeat(WorkspaceContext.MAX_CHARS + 10)
        val ws = Workspace(
            name = "W",
            files = listOf(
                WorkspaceFile(id = "a", name = "a.txt", mime = "text/plain", size = 1),
                WorkspaceFile(id = "b", name = "b.txt", mime = "text/plain", size = 1),
            ),
        )
        val text = WorkspaceContext.build(listOf(ws)) { big }!!
        assertTrue(text.contains("[truncated]"))
        assertFalse(text.contains("b.txt"))
    }

    @Test
    fun personaPathsMatchTheWebFilter() {
        assertTrue(PersonaCatalog.isPersonaPath("general/assistant.json"))
        assertTrue(PersonaCatalog.isPersonaPath("courses/intro.json"))
        assertFalse(PersonaCatalog.isPersonaPath("courses/intro/quiz.json"))
        assertFalse(PersonaCatalog.isPersonaPath(".github/labels.json"))
        assertFalse(PersonaCatalog.isPersonaPath("_tests/foo.json"))
        assertFalse(PersonaCatalog.isPersonaPath("README.md"))
    }

    @Test
    fun personaParsingToleratesTrailingCommasAndSkipsToolingFiles() {
        val data = PersonaCatalog.parse("""{"title":"Tutor","messages":[{"role":"info","content":"Hi"},],}""")
        assertTrue(PersonaCatalog.looksLikePersona(data))
        assertEquals("Tutor", PersonaCatalog.entry("edu/tutor.json", data).title)
        assertEquals("edu", PersonaCatalog.entry("edu/tutor.json", data).category)
        assertFalse(PersonaCatalog.looksLikePersona(PersonaCatalog.parse("""{"name":"chat-ai-personas","version":"1.0.0"}""")))
        assertEquals("job posting writer", PersonaCatalog.titleFromPath("business/job-posting_writer.json"))
    }

    @Test
    fun exportCarriesTopicPersonaAndGreeting() {
        val topic = Folder(name = "Research")
        val c = Conversation(
            title = "Tutor chat",
            folderId = topic.id,
            persona = Persona(path = "edu/tutor.json", title = "Tutor", description = "Helps"),
            messages = listOf(Message(role = "info", text = "Hi, I am your tutor."), Message(role = "user", text = "hello")),
        )
        val json = AppJson.parseToJsonElement(WebExport.export(listOf(c), "1.0.0", listOf(topic)).toString())
        assertEquals(mapOf(c.id to "Research"), WebExport.folderNames(json))
        val back = WebExport.import(json).single()
        assertEquals("Tutor", back.persona?.title)
        assertEquals(listOf("info", "user"), back.messages.map { it.role })
    }
}

class EuroFormatTest {
    @Test
    fun showsCentsAndTheEuroSign() {
        assertEquals("0.74€", formatEuro(0.7412, java.util.Locale.US))
        assertEquals("0.70€", formatEuro(0.7, java.util.Locale.US))
        assertEquals("10€", formatEuro(10.0, java.util.Locale.US))
        assertEquals("0,74€", formatEuro(0.74, java.util.Locale.GERMANY))
    }
}
