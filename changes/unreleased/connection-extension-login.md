Browser connection mode (GWDG Chat AI): a one-click **Log in with Chat AI** when the optional login-helper
browser extension (`extensions/chatai-login`) is installed, so you log in with your university SSO
instead of pasting the `mod_auth_openidc_session` cookie. The extension reads only that one cookie, only
for chat-ai.academiccloud.de, only for the local app, and hands it over through a `window` postMessage
handshake; nothing leaves the browser. Manual cookie paste stays available behind a small toggle.
