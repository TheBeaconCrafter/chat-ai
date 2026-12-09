# Chat AI Login Helper

A tiny browser extension so you can use a locally-run Chat AI web interface with
your **GWDG Academic Cloud login** (your university federated SSO) instead of
copying the `mod_auth_openidc_session` cookie by hand.

## Why an extension is needed

The Chat AI login cookie is `HttpOnly` and set on `chat-ai.academiccloud.de`, so
a web page (including this app on `localhost`) can never read it, and the SSO
only ever redirects back to `chat-ai.academiccloud.de`. The only safe way to let
a local app reuse your existing login is a browser extension that holds cookie
access for that one domain. This extension does exactly that and nothing else.

## What it does (and does not)

- **Does:** when the app asks, it reads the single cookie
  `mod_auth_openidc_session` for `https://chat-ai.academiccloud.de` and hands the
  value to the app page.
- **Only on your machine:** it talks to no network of its own and only answers
  pages on `http://localhost/*` and `http://127.0.0.1/*` (the local app).
- **Does not:** read any other cookie, site, or data; store anything; or send
  anything anywhere.

It is the equivalent of the manual "copy the cookie from DevTools" step, done for
you. Trust it like you would any extension with cookie access: it is small and
readable (three short files — `manifest.json`, `background.js`, `content.js`).

## Install (Chrome / Edge / Brave)

1. Open `chrome://extensions`, turn on **Developer mode**.
2. **Load unpacked** → choose this `extensions/chatai-login` folder.
3. Log in at <https://chat-ai.academiccloud.de> with your university login.
4. In the local app's connection screen (Chat AI tab), click **Log in with Chat AI**.

Firefox: `about:debugging` → This Firefox → **Load Temporary Add-on** → pick
`manifest.json`. (Temporary add-ons are removed when Firefox restarts.)

## Updating the login

The session expires when your Academic Cloud login does. Log in again at
chat-ai.academiccloud.de and click **Log in with Chat AI** once more — still no
copy-paste.
