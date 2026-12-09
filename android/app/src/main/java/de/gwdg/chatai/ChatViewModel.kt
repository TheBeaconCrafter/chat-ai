package de.gwdg.chatai

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import de.gwdg.chatai.data.ApiError
import de.gwdg.chatai.data.AppJson
import de.gwdg.chatai.data.AppPrefs
import de.gwdg.chatai.data.Attachment
import de.gwdg.chatai.data.ChatApi
import de.gwdg.chatai.data.ChatSettings
import de.gwdg.chatai.data.Connection
import de.gwdg.chatai.data.ConnectionStore
import de.gwdg.chatai.data.Conversation
import de.gwdg.chatai.data.ConversationStore
import de.gwdg.chatai.data.Message
import de.gwdg.chatai.data.ModelDefaults
import de.gwdg.chatai.data.ModelInfo
import de.gwdg.chatai.data.PrefsStore
import de.gwdg.chatai.data.SessionExpired
import de.gwdg.chatai.data.StreamAccumulator
import de.gwdg.chatai.data.ThemeMode
import de.gwdg.chatai.data.ThinkText
import de.gwdg.chatai.data.UserInfo
import de.gwdg.chatai.data.WebExport
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.SharedFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

data class UiState(
    val ready: Boolean = false,
    val connection: Connection? = null,
    val models: List<ModelInfo> = emptyList(),
    val modelsLoading: Boolean = false,
    val modelsError: String? = null,
    val user: UserInfo? = null,
    val conversations: List<Conversation> = emptyList(),
    val current: Conversation = Conversation(),
    val streaming: Boolean = false,
    val coldStart: Boolean = false,
    val sessionExpired: Boolean = false,
    val prefs: AppPrefs = AppPrefs(),
) {
    val currentModel: ModelInfo?
        get() = models.firstOrNull { it.id == current.settings.model } ?: models.firstOrNull()
}

class ChatViewModel(app: Application) : AndroidViewModel(app) {
    private val connections = ConnectionStore(app)
    private val store = ConversationStore(app)
    private val prefsStore = PrefsStore(app)

    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state
    private val _messages = MutableSharedFlow<String>(extraBufferCapacity = 4)
    /** One-off notices for a snackbar. */
    val notices: SharedFlow<String> = _messages

    private var api: ChatApi? = null
    private var sendJob: Job? = null

    init {
        viewModelScope.launch {
            val (conn, prefs, list) = withContext(Dispatchers.IO) {
                ModelDefaults.load(app)
                Triple(connections.load(), prefsStore.load(), store.list())
            }
            _state.update {
                it.copy(
                    ready = true, connection = conn, prefs = prefs,
                    conversations = list.filterNot(Conversation::isDraft),
                    current = newConversation(prefs),
                )
            }
            if (conn != null) {
                api = ChatApi(conn)
                refresh()
            }
        }
    }

    private fun newConversation(prefs: AppPrefs = _state.value.prefs) = Conversation(
        settings = ChatSettings(
            model = prefs.defaultModel,
            temperature = prefs.temperature,
            topP = prefs.topP,
            tools = ChatSettings.DEFAULT_TOOLS + prefs.tools,
            enableTools = prefs.enableTools,
        ),
    )

    fun notify(text: String) { _messages.tryEmit(text) }

    // ---- connection ---------------------------------------------------------------

    /** Verifies a connection by listing the models, then stores it. */
    suspend fun connect(connection: Connection): String? {
        val candidate = ChatApi(connection)
        return try {
            val models = candidate.models()
            if (models.isEmpty()) return "The endpoint answered, but listed no models."
            withContext(Dispatchers.IO) { connections.save(connection) }
            api = candidate
            _state.update { it.copy(connection = connection, models = models, sessionExpired = false, modelsError = null) }
            fixModel()
            loadUser()
            null
        } catch (e: CancellationException) {
            throw e
        } catch (e: SessionExpired) {
            "The session was not accepted. Sign in again."
        } catch (e: Exception) {
            e.message ?: e.toString()
        }
    }

    fun signOut() {
        sendJob?.cancel()
        connections.clear()
        api = null
        _state.update { it.copy(connection = null, models = emptyList(), user = null, sessionExpired = false) }
    }

    fun clearSessionExpired() = _state.update { it.copy(sessionExpired = false) }

    /** A fresh SSO cookie after the session expired: keep everything, swap the cookie. */
    fun reconnectWithCookie(cookie: String) {
        val current = _state.value.connection ?: return
        viewModelScope.launch {
            val error = connect(current.copy(cookie = cookie))
            if (error != null) notify(error)
        }
    }

    fun refresh() {
        val api = api ?: return
        viewModelScope.launch {
            _state.update { it.copy(modelsLoading = true, modelsError = null) }
            try {
                val models = api.models()
                _state.update { it.copy(models = models, modelsLoading = false) }
                fixModel()
                loadUser()
            } catch (e: SessionExpired) {
                _state.update { it.copy(modelsLoading = false, sessionExpired = true) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(modelsLoading = false, modelsError = e.message ?: e.toString()) }
            }
        }
    }

    private suspend fun loadUser() {
        val json = runCatching { api?.user() }.getOrNull() ?: return
        _state.update { it.copy(user = UserInfo.parse(json)) }
    }

    /** Like `ModelSelectorWrapper`'s fallback: a stored model the endpoint does not offer is replaced. */
    private fun fixModel() {
        val s = _state.value
        if (s.models.isEmpty()) return
        val wanted = s.current.settings.model
        if (wanted != null && s.models.any { it.id == wanted }) return
        val fallback = s.models.firstOrNull { it.id == s.prefs.defaultModel } ?: s.models.first()
        updateSettings { it.copy(model = fallback.id) }
    }

    // ---- chats --------------------------------------------------------------------

    fun newChat() {
        if (_state.value.streaming) stop()
        val c = newConversation()
        _state.update { it.copy(current = c) }
        fixModel()
    }

    fun open(id: String) {
        if (_state.value.streaming) stop()
        val c = _state.value.conversations.firstOrNull { it.id == id } ?: return
        _state.update { it.copy(current = c) }
        fixModel()
    }

    fun delete(id: String) {
        viewModelScope.launch(Dispatchers.IO) { store.delete(id) }
        _state.update { s ->
            s.copy(conversations = s.conversations.filterNot { it.id == id })
        }
        if (_state.value.current.id == id) newChat()
    }

    fun rename(id: String, title: String) = mutate(id) { it.copy(title = title.trim()) }

    fun togglePin(id: String) = mutate(id) { it.copy(pinned = !it.pinned) }

    private fun mutate(id: String, touch: Boolean = false, block: (Conversation) -> Conversation) {
        val s = _state.value
        val base = if (s.current.id == id) s.current else s.conversations.firstOrNull { it.id == id } ?: return
        var next = block(base)
        if (touch) next = next.copy(lastModified = System.currentTimeMillis())
        persist(next)
    }

    private fun persist(c: Conversation) {
        _state.update { s ->
            val list = if (c.isDraft) s.conversations.filterNot { it.id == c.id }
            else (listOf(c) + s.conversations.filterNot { it.id == c.id }).sortedByDescending { it.lastModified }
            s.copy(conversations = list, current = if (s.current.id == c.id) c else s.current)
        }
        if (!c.isDraft) viewModelScope.launch(Dispatchers.IO) { store.save(c) }
    }

    fun updateSettings(block: (ChatSettings) -> ChatSettings) {
        val c = _state.value.current
        val next = c.copy(settings = block(c.settings))
        if (next.isDraft) _state.update { it.copy(current = next) } else persist(next)
        // New chats start from the last choices (web §4.15).
        updatePrefs {
            it.copy(
                defaultModel = next.settings.model ?: it.defaultModel,
                tools = next.settings.tools,
                enableTools = next.settings.enableTools,
            )
        }
    }

    fun updatePrefs(block: (AppPrefs) -> AppPrefs) {
        val next = block(_state.value.prefs)
        if (next == _state.value.prefs) return
        _state.update { it.copy(prefs = next) }
        viewModelScope.launch(Dispatchers.IO) { prefsStore.save(next) }
    }

    fun setTheme(mode: ThemeMode) = updatePrefs { it.copy(theme = mode) }

    // ---- sending ------------------------------------------------------------------

    fun send(text: String, attachments: List<Attachment>) {
        if (text.isBlank() && attachments.isEmpty()) return
        if (_state.value.streaming) return
        val c = _state.value.current
        val user = Message(role = "user", text = text.trim(), attachments = attachments)
        run(c.copy(messages = c.messages + user, lastModified = System.currentTimeMillis()))
    }

    /** Replaces the last answer with a new one (optionally from another model). */
    fun regenerate(model: String? = null) {
        if (_state.value.streaming) return
        val c = _state.value.current
        val lastUser = c.messages.indexOfLast { it.role == "user" }
        if (lastUser < 0) return
        run(c.copy(messages = c.messages.subList(0, lastUser + 1)), model)
    }

    /** Edits a sent prompt: drops it and everything after it, then sends the new text. */
    fun editAndResend(messageId: String, text: String) {
        if (_state.value.streaming) return
        val c = _state.value.current
        val index = c.messages.indexOfFirst { it.id == messageId }
        if (index < 0) return
        val old = c.messages[index]
        run(c.copy(messages = c.messages.subList(0, index) + old.copy(text = text.trim())))
    }

    fun continueAnswer() = send(getApplication<Application>().getString(R.string.web_conversation_continue_prompt), emptyList())

    fun stop() {
        sendJob?.cancel()
    }

    private fun run(start: Conversation, overrideModel: String? = null) {
        val api = api ?: return
        val modelId = overrideModel ?: start.settings.model ?: _state.value.currentModel?.id ?: return
        val model = _state.value.models.firstOrNull { it.id == modelId }
        val placeholder = Message(role = "assistant", model = modelId)
        var conversation = start.copy(messages = start.messages + placeholder)
        persist(conversation)
        _state.update { it.copy(streaming = true) }
        val firstTurn = start.messages.count { it.role == "user" } == 1 && start.title.isBlank()

        sendJob = viewModelScope.launch {
            val acc = StreamAccumulator()
            val body = ChatApi.buildRequest(start.copy(settings = start.settings.copy(model = modelId)), model)
            var error: String? = null
            var lastPaint = 0L
            fun paint(final: Boolean = false) {
                val msg = placeholder.copy(
                    text = acc.currentText, images = acc.images.toList(), sources = acc.sources.toList(),
                    usage = acc.usage, finishReason = acc.finishReason, error = error,
                    thoughtSeconds = acc.thoughtSeconds,
                )
                conversation = conversation.copy(messages = conversation.messages.dropLast(1) + msg)
                if (final) persist(conversation.copy(lastModified = System.currentTimeMillis()))
                else _state.update { s -> if (s.current.id == conversation.id) s.copy(current = conversation) else s }
            }
            try {
                api.stream(body) { cold -> _state.update { it.copy(coldStart = cold) } }.collect { chunk ->
                    if (acc.accept(chunk)) {
                        val now = System.currentTimeMillis()
                        if (now - lastPaint > 40) { paint(); lastPaint = now }
                    }
                }
            } catch (e: CancellationException) {
                // Stopped by the user: keep what arrived.
            } catch (e: SessionExpired) {
                error = e.message
                _state.update { it.copy(sessionExpired = true) }
            } catch (e: ApiError) {
                error = e.message
            } catch (e: Exception) {
                error = e.message ?: e.toString()
            }
            acc.finish()
            paint(final = true)
            _state.update { it.copy(streaming = false, coldStart = false) }
            if (firstTurn && error == null && _state.value.prefs.generateTitles) generateTitle(conversation, modelId)
        }
    }

    private fun generateTitle(c: Conversation, model: String) {
        val api = api ?: return
        viewModelScope.launch {
            val turns = c.messages.map { it.role to ThinkText.answerOnly(it.text).take(4000) }
            val title = runCatching {
                api.complete(
                    model,
                    listOf("system" to "You are a helpful assistant.") + turns + ("user" to TITLE_PROMPT),
                )
            }.onFailure { android.util.Log.w("ChatAi", "title generation failed", it) }.getOrNull()?.let { cleanTitle(it) }
            val fallback = c.messages.firstOrNull { it.role == "user" }?.text?.lineSequence()?.firstOrNull()?.take(40)
            val chosen = title?.takeIf { it.isNotBlank() } ?: fallback ?: return@launch
            val latest = _state.value.conversations.firstOrNull { it.id == c.id } ?: return@launch
            if (latest.title.isBlank()) persist(latest.copy(title = chosen))
        }
    }

    // ---- data ---------------------------------------------------------------------

    fun exportJson(): String = AppJson.encodeToString(
        kotlinx.serialization.json.JsonObject.serializer(),
        WebExport.export(_state.value.conversations, BuildConfig.VERSION_NAME),
    )

    fun importJson(text: String): Int {
        val imported = runCatching { WebExport.import(AppJson.parseToJsonElement(text)) }.getOrElse { return -1 }
        imported.forEach { persist(it) }
        return imported.size
    }

    fun clearChats() {
        viewModelScope.launch(Dispatchers.IO) { store.clear() }
        _state.update { it.copy(conversations = emptyList()) }
        newChat()
    }

    companion object {
        const val TITLE_PROMPT = "Create a very short title (maximum 4 words) for this conversation that captures its main topic. Respond only with the title - no quotes, punctuation, or additional text."

        fun cleanTitle(raw: String): String = ThinkText.answerOnly(raw)
            .lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }.orEmpty()
            .trim('"', '\'', '*', '#', ' ', '.')
            .take(60)
    }
}

