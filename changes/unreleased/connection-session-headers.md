Fix: in browser connection mode with a GWDG Chat AI session, chat requests from the browser agent
(the default workflow) returned 401 "missing_session" even when logged in. The agent builds its own
model client that sent only the API key, so the relay's `x-chatai-session` header was dropped.
`withConnectionHeaders` now injects the connection's headers into every agent model call.
