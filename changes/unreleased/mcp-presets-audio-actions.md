MCP server discovery finds the GWDG companion servers.

The local scan in "Add MCP server" now probes the default ports of the github.com/gwdg/chat-ai-tools
servers first (local-folder 3921, browser 3922, thunderbird 8765, chromium/crm 8766, calendar 8767,
outlook-calendar 8768) before the range above 5000, and names a hit after its server. 3921 and 3922
were never found before because the scan started at 5001. The dialog also offers those servers as
presets (Browser, Local folder, Thunderbird, Calendar (CalDAV), Outlook calendar, CRM) that fill the
address, with a link to chat-ai-tools for installing them. Nothing is saved until the user clicks
Save.

Audio and video attachments: transcribe, speakers, translation and subtitles.

An audio or video attachment card has a captions menu with Transcribe, Transcribe with speakers
(`diarize`), Translate to English (`/audio/translations`) and Download subtitles (SRT / VTT).
Transcripts and translations are attached to the draft message as Markdown files; subtitles are
downloaded. A deployment without the audio service gets a readable "not available" message instead
of a raw 404. `back` gains `POST /audio/translations`, and both audio routes forward every multipart
field (`diarize`, `prompt`, `response_format`, `language`, ...) unchanged. The agent's
`transcribe_audio` tool accepts `diarize` and `translate`. New feature guide:
`audio_transcription`.
