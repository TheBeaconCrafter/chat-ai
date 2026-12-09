Browser connection mode:

- Fix: an expired Chat AI session left you stuck on "Your session has expired. Please refresh the
  webpage." — the only button reloaded, which hit the same expired cookie and showed the dialog again.
  In browser connection mode the dialog now offers **Reconnect**, which opens the connection form.
- The connection form serves the Chat AI Login Helper extension itself: a **Download extension**
  button (`/chatai-login-extension.zip`, built from `extensions/chatai-login` by
  `vite-plugins/extensionZip.js` and also emitted into static builds), the browser's extensions address
  as a copy button, three short steps, and an "I've installed it — reload" button. Without the
  extension, the cookie can still be pasted by hand.
