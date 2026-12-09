An instance whose `front.json` sets neither `backendPath` nor `apiKey` now runs entirely in the
browser: on first load it asks for the API and keeps it in that browser only.

- **OpenAI-compatible API** – base URL plus optional key, called directly (e.g. the SAIA API at
  `https://chat-ai.academiccloud.de/v1`).
- **GWDG Chat AI (browser session)** – the web endpoint
  `https://chat-ai.academiccloud.de/api/chat/completions` with the `mod_auth_openidc_session` login
  cookie, through a new same-origin relay in the Vite dev/preview server (`/__chatai`). A static build
  has no relay, so this kind is unavailable there.

Profile → Connection changes or forgets the connection. All endpoint reads now go through
`apis/connection.js`. The README has a one-line local quickstart using the new
`secrets/front-browser.json.sample`.
