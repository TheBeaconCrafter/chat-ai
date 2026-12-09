package de.gwdg.chatai.data

import kotlinx.coroutines.flow.toList
import kotlinx.coroutines.runBlocking
import kotlinx.serialization.json.JsonObject
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import org.junit.Assert.assertEquals
import org.junit.Test

class ChatApiStreamTest {
    @Test
    fun streamsChunksAndMapsALoginRedirectToSessionExpired() = runBlocking {
        val server = MockWebServer()
        server.start()
        val sse = "data: {\"choices\":[{\"delta\":{\"content\":\"He\"}}]}\n\n" +
            "data: {\"choices\":[{\"delta\":{\"content\":\"llo\"}}]}\n\n" +
            "data: [DONE]\n\n"
        server.enqueue(MockResponse.Builder().code(200).addHeader("content-type", "text/event-stream").body(sse).build())
        server.enqueue(MockResponse.Builder().code(302).addHeader("location", "https://login.example").build())
        val base = server.url("/").toString().trimEnd('/')
        val api = ChatApi(Connection(Connection.Kind.CHATAI, base, cookie = "mod_auth_openidc_session=x"))
        val chunks = api.stream(JsonObject(emptyMap())).toList()
        val acc = StreamAccumulator()
        chunks.forEach { acc.accept(it) }
        assertEquals("Hello", acc.currentText)
        val req = server.takeRequest()
        assertEquals("/api/chat/completions", req.target)
        assertEquals("mod_auth_openidc_session=x", req.headers["Cookie"])
        val result = runCatching { api.models() }
        assertEquals(SessionExpired::class, result.exceptionOrNull()!!::class)
        server.close()
    }
}
