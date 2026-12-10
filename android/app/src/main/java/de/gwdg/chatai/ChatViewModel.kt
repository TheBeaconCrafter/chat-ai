package de.gwdg.chatai

import android.app.Application
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import de.gwdg.chatai.data.AgentTools
import de.gwdg.chatai.data.ApiError
import de.gwdg.chatai.data.ChatImage
import de.gwdg.chatai.data.Docx
import de.gwdg.chatai.data.Source
import de.gwdg.chatai.data.ToolCall
import de.gwdg.chatai.data.get
import de.gwdg.chatai.data.num
import de.gwdg.chatai.data.str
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
import de.gwdg.chatai.data.Folder
import de.gwdg.chatai.data.LibraryStore
import de.gwdg.chatai.data.Persona
import de.gwdg.chatai.data.PersonaCatalog
import de.gwdg.chatai.data.PersonaEntry
import de.gwdg.chatai.data.Workspace
import de.gwdg.chatai.data.WorkspaceContext
import de.gwdg.chatai.data.WorkspaceFile
import android.net.Uri
import android.provider.OpenableColumns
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
    val folders: List<Folder> = emptyList(),
    val workspaces: List<Workspace> = emptyList(),
    val personas: List<PersonaEntry> = emptyList(),
    val personasLoading: Boolean = false,
    val personasError: String? = null,
) {
    val currentModel: ModelInfo?
        get() = models.firstOrNull { it.id == current.settings.model } ?: models.firstOrNull()
}

class ChatViewModel(app: Application) : AndroidViewModel(app) {
    private val connections = ConnectionStore(app)
    private val store = ConversationStore(app)
    private val prefsStore = PrefsStore(app)
    private val library = LibraryStore(app)
    private val personaCatalog = PersonaCatalog(app)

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
            val (folders, workspaces) = withContext(Dispatchers.IO) { library.folders() to library.workspaces() }
            _state.update {
                it.copy(
                    ready = true, connection = conn, prefs = prefs, folders = folders, workspaces = workspaces,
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

    private fun newConversation(
        prefs: AppPrefs = _state.value.prefs,
        folderId: String? = null,
        workspaceIds: List<String> = emptyList(),
    ) = Conversation(
        folderId = folderId,
        workspaceIds = workspaceIds,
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

    fun newChat(folderId: String? = null, workspaceId: String? = null) {
        if (_state.value.streaming) stop()
        val c = newConversation(folderId = folderId, workspaceIds = listOfNotNull(workspaceId))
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
            val workspace = withContext(Dispatchers.IO) { workspaceContext(start) }
            val request = start.copy(settings = start.settings.copy(model = modelId))
            var functionTools = AgentTools.offered(request.settings, model)
            val priorImages = AgentTools.chatImages(start.messages)
            val context = workspace.orEmpty() + AgentTools.imageContext(priorImages, functionTools).orEmpty()
            val toolTurns = mutableListOf<kotlinx.serialization.json.JsonObject>()
            var error: String? = null
            var lastPaint = 0L
            fun paint(final: Boolean = false) {
                val msg = placeholder.copy(
                    text = acc.currentText, images = acc.images.toList(), sources = acc.sources.toList(),
                    audios = acc.audios.toList(), files = acc.files.toList(),
                    usage = acc.usage, finishReason = acc.finishReason, error = error,
                    thoughtSeconds = acc.thoughtSeconds,
                )
                conversation = conversation.copy(messages = conversation.messages.dropLast(1) + msg)
                if (final) persist(conversation.copy(lastModified = System.currentTimeMillis()))
                else _state.update { s -> if (s.current.id == conversation.id) s.copy(current = conversation) else s }
            }
            try {
                var round = 0
                var searches = 0
                var lastRound = false
                while (true) {
                    val body = ChatApi.buildRequest(
                        request, model, context = context, functionTools = functionTools, toolTurns = toolTurns,
                        toolChoice = if (lastRound) "none" else null,
                    )
                    acc.startRound()
                    try {
                        api.stream(body) { cold -> _state.update { it.copy(coldStart = cold) } }.collect { chunk ->
                            if (acc.accept(chunk)) {
                                val now = System.currentTimeMillis()
                                if (now - lastPaint > 40) { paint(); lastPaint = now }
                            }
                        }
                    } catch (e: ApiError) {
                        // A server that rejects function tools: answer through the gateway instead,
                        // like the web's markToolless retry.
                        if (round == 0 && functionTools.isNotEmpty() && e.status in 400..422) {
                            android.util.Log.w("ChatAi", "function tools rejected, falling back to the gateway", e)
                            functionTools = emptyList()
                            continue
                        }
                        throw e
                    }
                    val calls = acc.toolCalls
                    if (calls.isEmpty() || functionTools.isEmpty() || lastRound) break
                    toolTurns += AgentTools.assistantTurn(acc.roundText, calls)
                    if (++round > AgentTools.MAX_ROUNDS) {
                        // Answer with what is there instead of ending mid-thought.
                        acc.note("Stopped after ${AgentTools.MAX_ROUNDS} rounds of tool calls.\n\n")
                        calls.forEach { toolTurns += AgentTools.toolResult(it, "Not run: the tool-call limit for this answer is reached. Answer now with what you have.") }
                        lastRound = true
                        continue
                    }
                    for (call in calls) {
                        val result = runTool(api, modelId, call, acc, priorImages, firstSearch = searches == 0, onSearch = { searches++ }) { paint() }
                        toolTurns += AgentTools.toolResult(call, result)
                        paint()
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

    /**
     * Runs one function call of the tool loop and returns the text the model gets back.
     * Failures are reported to the model (and in the reasoning block), never thrown, so the
     * model can still answer with what it has.
     */
    private suspend fun runTool(
        api: ChatApi,
        modelId: String,
        call: ToolCall,
        acc: StreamAccumulator,
        priorImages: List<ChatImage>,
        firstSearch: Boolean,
        onSearch: () -> Unit,
        paint: () -> Unit,
    ): String {
        val args = call.args
        return when (call.name) {
            AgentTools.WEB_SEARCH -> {
                val query = args["query"].str()?.trim().orEmpty()
                if (query.isEmpty()) return "The web_search call needs a query."
                if (!firstSearch) return "Web search was already used for this answer; only one search is allowed. Answer with the results you have."
                onSearch()
                acc.note("Searching for \"$query\"\n\n")
                paint()
                try {
                    val (text, sources) = webSearch(api, modelId, query, args["count"].num()?.toInt(), args["freshness"].str())
                    sources.forEach { s -> if (acc.sources.none { it.url == s.url }) acc.sources += s }
                    acc.note("Web search completed. Found ${sources.size} sources.\n\n")
                    text
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    acc.note("Websearch Error: ${e.message}\n\n")
                    "Web search failed: ${e.message}"
                }
            }
            AgentTools.GENERATE_IMAGE -> {
                val prompt = args["prompt"].str()?.trim().orEmpty()
                if (prompt.isEmpty()) return "The generate_image call needs a prompt."
                acc.note("Generating image: \"$prompt\" \n\n")
                paint()
                try {
                    acc.images += api.generateImage(prompt, args["size"].str())
                    "The image was generated and is shown to the user below your answer. Do not add it as a link or Markdown image; describe it briefly if useful."
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    acc.note("Image generation failed: ${e.message}\n\n")
                    "Image generation failed: ${e.message}"
                }
            }
            AgentTools.EDIT_IMAGE, AgentTools.EXPLAIN_IMAGE -> {
                // Numbered like the system context: the chat's images, then this answer's.
                val all = priorImages + acc.images.map { ChatImage(it, "generated in this answer") }
                if (all.isEmpty()) return "There is no image in this chat."
                val n = args["image"].num()?.toInt() ?: args["image"].str()?.filter { it.isDigit() }?.toIntOrNull() ?: all.size
                val image = all.getOrNull(n - 1) ?: return "There is no image $n; the chat has ${all.size} image(s)."
                if (call.name == AgentTools.EDIT_IMAGE) {
                    val prompt = args["prompt"].str()?.trim().orEmpty()
                    if (prompt.isEmpty()) return "The edit_image call needs a prompt."
                    acc.note("Modifying image: $prompt\n\n")
                    paint()
                    guard(acc, "Image modification failed") {
                        val bytes = android.util.Base64.decode(image.dataUrl.substringAfter("base64,"), android.util.Base64.DEFAULT)
                        acc.images += api.editImage(bytes, "image-$n.png", prompt)
                        "The edited image (image ${priorImages.size + acc.images.size}) is shown to the user below your answer. Do not add it as a link or Markdown image."
                    }
                } else {
                    val question = args["question"].str()?.trim()?.takeIf { it.isNotEmpty() }
                        ?: "Describe this image in detail. Quote any text in it verbatim."
                    acc.note("Looking at image $n\n\n")
                    paint()
                    guard(acc, "Image analysis failed") { api.explainImage(image.dataUrl, question) }
                }
            }
            AgentTools.GENERATE_SPEECH -> {
                val text = args["text"].str()?.trim().orEmpty()
                if (text.isEmpty()) return "The generate_speech call needs text."
                acc.note("Generating audio: \"${text.take(80)}${if (text.length > 80) "…" else ""}\" \n\n")
                paint()
                guard(acc, "Audio generation failed") {
                    acc.audios += api.generateSpeech(text, args["voice"].str()?.takeIf { it.isNotBlank() } ?: AgentTools.DEFAULT_VOICE)
                    "The audio was generated and is shown to the user as a player below your answer. Do not add a link to it."
                }
            }
            AgentTools.CREATE_DOCX -> {
                val markdown = args["markdown"].str().orEmpty()
                if (markdown.isBlank()) return "The create_docx call needs markdown."
                val title = args["title"].str()
                val name = AgentTools.docxName(args["file_name"].str(), title)
                acc.note("Creating document: $name\n\n")
                paint()
                guard(acc, "Document creation failed") {
                    val bytes = withContext(Dispatchers.Default) { Docx.fromMarkdown(markdown, title) }
                    acc.files += Attachment(name, DOCX_MIME, dataUrl = "data:$DOCX_MIME;base64," + android.util.Base64.encodeToString(bytes, android.util.Base64.NO_WRAP))
                    "Created $name; it is shown to the user as a file below your answer."
                }
            }
            else -> "Unknown tool ${call.name}."
        }
    }

    /**
     * `/websearch`, or — when this account or endpoint has no such route (401/403/404/405) —
     * one search through the server's tool gateway, whose answer becomes the tool result.
     */
    private suspend fun webSearch(api: ChatApi, model: String, query: String, count: Int?, freshness: String?): Pair<String, List<Source>> {
        try {
            return AgentTools.searchResultText(query, api.webSearch(query, count, freshness))
        } catch (e: ApiError) {
            if (e.status !in setOf(401, 403, 404, 405)) throw e
            android.util.Log.i("ChatAi", "websearch route unavailable (${e.status}), searching through the gateway")
        }
        val sub = StreamAccumulator()
        api.stream(ChatApi.gatewaySearchRequest(model, query)).collect { sub.accept(it) }
        sub.finish()
        val parts = ThinkText.split(sub.currentText)
        val sources = (sub.sources + parts.references).distinctBy { it.url.trimEnd('/') }
        val text = parts.answer.ifBlank { "No results for \"$query\"." } +
            sources.takeIf { it.isNotEmpty() }?.joinToString("\n", prefix = "\n\nSources:\n") { "- ${it.title ?: it.url}: ${it.url}" }.orEmpty()
        return text to sources
    }

    /** Runs one tool step; a failure becomes text for the model and a line in the reasoning. */
    private suspend fun guard(acc: StreamAccumulator, failure: String, block: suspend () -> String): String = try {
        block()
    } catch (e: CancellationException) {
        throw e
    } catch (e: Exception) {
        acc.note("$failure: ${e.message}\n\n")
        "$failure: ${e.message}"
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
        WebExport.export(_state.value.conversations, BuildConfig.VERSION_NAME, _state.value.folders),
    )

    fun importJson(text: String): Int {
        val json = runCatching { AppJson.parseToJsonElement(text) }.getOrElse { return -1 }
        val imported = runCatching { WebExport.import(json) }.getOrElse { return -1 }
        val names = WebExport.folderNames(json)
        imported.forEach { c ->
            // Topics travel by name (the web's folderName); ids of another device mean nothing here.
            val folderId = names[c.id]?.let { name -> (_state.value.folders.firstOrNull { it.name == name } ?: createFolder(name)).id }
            persist(c.copy(folderId = folderId, workspaceIds = c.workspaceIds.filter { id -> _state.value.workspaces.any { it.id == id } }))
        }
        return imported.size
    }

    // ---- topics -------------------------------------------------------------------

    private fun saveFolders(list: List<Folder>) {
        _state.update { it.copy(folders = list) }
        viewModelScope.launch(Dispatchers.IO) { library.saveFolders(list) }
    }

    fun createFolder(name: String, color: String? = null): Folder {
        val f = Folder(name = name.trim().ifEmpty { "Topic" }, color = color)
        saveFolders(_state.value.folders + f)
        return f
    }

    fun updateFolder(id: String, block: (Folder) -> Folder) =
        saveFolders(_state.value.folders.map { if (it.id == id) block(it) else it })

    /** Deleting a topic keeps its chats; they move back to the unsorted list (web behaviour). */
    fun deleteFolder(id: String) {
        _state.value.conversations.filter { it.folderId == id }.forEach { mutate(it.id) { c -> c.copy(folderId = null) } }
        if (_state.value.current.folderId == id) _state.update { it.copy(current = it.current.copy(folderId = null)) }
        saveFolders(_state.value.folders.filterNot { it.id == id })
    }

    fun moveToFolder(conversationId: String, folderId: String?) {
        val s = _state.value
        if (s.current.id == conversationId && s.current.isDraft) _state.update { it.copy(current = it.current.copy(folderId = folderId)) }
        else mutate(conversationId) { it.copy(folderId = folderId) }
    }

    // ---- workspaces ---------------------------------------------------------------

    private fun saveWorkspaces(list: List<Workspace>) {
        _state.update { it.copy(workspaces = list) }
        viewModelScope.launch(Dispatchers.IO) { library.saveWorkspaces(list) }
    }

    fun createWorkspace(name: String, color: String? = null): Workspace {
        val w = Workspace(name = name.trim().ifEmpty { "Workspace" }, color = color)
        saveWorkspaces(_state.value.workspaces + w)
        return w
    }

    fun updateWorkspace(id: String, block: (Workspace) -> Workspace) =
        saveWorkspaces(_state.value.workspaces.map { if (it.id == id) block(it).copy(lastModified = System.currentTimeMillis()) else it })

    fun deleteWorkspace(id: String) {
        val w = _state.value.workspaces.firstOrNull { it.id == id } ?: return
        _state.value.conversations.filter { id in it.workspaceIds }.forEach { mutate(it.id) { c -> c.copy(workspaceIds = c.workspaceIds - id) } }
        if (id in _state.value.current.workspaceIds) _state.update { it.copy(current = it.current.copy(workspaceIds = it.current.workspaceIds - id)) }
        saveWorkspaces(_state.value.workspaces.filterNot { it.id == id })
        viewModelScope.launch(Dispatchers.IO) { w.files.forEach { library.deleteFile(it.id) } }
    }

    /** Attaches or detaches the open chat (a draft keeps the link until its first send). */
    fun toggleWorkspace(workspaceId: String) {
        val c = _state.value.current
        val ids = if (workspaceId in c.workspaceIds) c.workspaceIds - workspaceId else c.workspaceIds + workspaceId
        if (c.isDraft) _state.update { it.copy(current = c.copy(workspaceIds = ids)) } else persist(c.copy(workspaceIds = ids))
    }

    fun detachChat(workspaceId: String, conversationId: String) =
        mutate(conversationId) { it.copy(workspaceIds = it.workspaceIds - workspaceId) }

    fun addWorkspaceFiles(workspaceId: String, uris: List<Uri>) {
        val app = getApplication<Application>()
        viewModelScope.launch {
            val added = withContext(Dispatchers.IO) {
                uris.mapNotNull { uri ->
                    runCatching {
                        var name = uri.lastPathSegment ?: "file"
                        app.contentResolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use { c ->
                            if (c.moveToFirst()) c.getString(0)?.let { name = it }
                        }
                        val mime = app.contentResolver.getType(uri) ?: "application/octet-stream"
                        val bytes = app.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: return@runCatching null
                        if (bytes.size > MAX_WORKSPACE_FILE) { notify(app.getString(R.string.attach_too_large, name)); return@runCatching null }
                        val f = WorkspaceFile(name = name, mime = mime, size = bytes.size.toLong())
                        library.writeFile(f.id, bytes)
                        f
                    }.getOrNull()
                }
            }
            if (added.isNotEmpty()) updateWorkspace(workspaceId) { it.copy(files = it.files + added) }
        }
    }

    fun removeWorkspaceFile(workspaceId: String, fileId: String) {
        updateWorkspace(workspaceId) { it.copy(files = it.files.filterNot { f -> f.id == fileId }) }
        viewModelScope.launch(Dispatchers.IO) { library.deleteFile(fileId) }
    }

    fun readWorkspaceText(fileId: String): String? =
        runCatching { library.fileOf(fileId).takeIf { it.exists() }?.readText() }.getOrNull()

    private fun workspaceContext(c: Conversation): String? {
        val attached = _state.value.workspaces.filter { it.id in c.workspaceIds }
        return WorkspaceContext.build(attached) { readWorkspaceText(it) }
    }

    // ---- personas -----------------------------------------------------------------

    fun loadPersonas(force: Boolean = false) {
        if (_state.value.personasLoading) return
        if (!force && _state.value.personas.isNotEmpty()) return
        viewModelScope.launch {
            _state.update { it.copy(personasLoading = true, personasError = null) }
            try {
                val list = personaCatalog.list(force)
                _state.update { it.copy(personas = list, personasLoading = false) }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                _state.update { it.copy(personasLoading = false, personasError = e.message ?: e.toString()) }
            }
        }
    }

    /** Starts a chat from a persona, like the web's `PersonaStartLink` → `useImportConversation`. */
    fun startPersona(entry: PersonaEntry, folderId: String? = null, workspaceId: String? = null) {
        if (_state.value.streaming) stop()
        viewModelScope.launch {
            try {
                val data = personaCatalog.load(entry.path)
                val base = WebExport.import(data).firstOrNull()
                val prefs = _state.value.prefs
                val fresh = newConversation(prefs, folderId, listOfNotNull(workspaceId))
                val c = fresh.copy(
                    title = entry.title,
                    persona = Persona(entry.path, entry.title, entry.description),
                    messages = base?.messages.orEmpty().filter { it.role == "info" },
                    settings = base?.settings?.let { s ->
                        s.copy(model = s.model?.takeIf { id -> _state.value.models.any { it.id == id } } ?: fresh.settings.model)
                    } ?: fresh.settings,
                )
                _state.update { it.copy(current = c) }
                fixModel()
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                notify(e.message ?: e.toString())
            }
        }
    }

    fun clearChats() {
        viewModelScope.launch(Dispatchers.IO) { store.clear() }
        _state.update { it.copy(conversations = emptyList()) }
        newChat()
    }

    companion object {
        const val DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        const val MAX_WORKSPACE_FILE = 20 * 1024 * 1024
        const val TITLE_PROMPT = "Create a very short title (maximum 4 words) for this conversation that captures its main topic. Respond only with the title - no quotes, punctuation, or additional text."

        fun cleanTitle(raw: String): String = ThinkText.answerOnly(raw)
            .lineSequence().map { it.trim() }.firstOrNull { it.isNotEmpty() }.orEmpty()
            .trim('"', '\'', '*', '#', ' ', '.')
            .take(60)
    }
}

