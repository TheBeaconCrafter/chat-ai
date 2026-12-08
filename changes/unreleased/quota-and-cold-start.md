Show the remaining request quota, explain reached limits, and wait for cold-starting models.

- `back` forwards the gateway's `x-ratelimit-*`, `ratelimit-reset`, `retry-after` and `x-should-retry` headers on every proxied route and exposes them through CORS (`back/rateLimitHeaders.mjs`).
- The front end records them from every chat and agent request (`utils/rateLimits.js`). Settings → Usage shows "Request limits" (this minute / hour / today / this month, remaining of limit) once an answer reported them; `components/Others/RateLimitMeter.jsx` is the same meter for the sidebar.
- A 429 now says which limit was hit and when it resets, e.g. "Your organisation's daily limit is reached. It resets in 4 h."
- A 503 "Model Not Loaded" is retried every 10–15 s for up to two minutes, with a "<model> is starting on the cluster — retrying…" notice; the stop button cancels the wait. The browser agent waits the same way.
- Models whose `/models` `status` is `unavailable` (the documented value) are treated like `offline`: greyed out in the selectors and the offline notice is shown when picked.
