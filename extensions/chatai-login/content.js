// Bridges the Chat AI web app (on localhost) and the extension's background.
// It only runs on localhost / 127.0.0.1 pages (see manifest), only answers
// messages from the page's own window, and only ever relays the one login
// cookie. It never exposes anything else.
(() => {
  const EXT = "chatai-login-extension";
  const PAGE = "chatai-login-page";

  const announce = () => {
    window.postMessage({ source: EXT, type: "available", version: "1.0.0" }, window.location.origin);
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window) return;
    const data = event.data;
    if (!data || data.source !== PAGE) return;

    if (data.type === "ping") {
      announce();
      return;
    }
    if (data.type === "get-session") {
      const nonce = data.nonce;
      chrome.runtime.sendMessage({ type: "get-session" }, (response) => {
        const base = { source: EXT, type: "session", nonce };
        if (chrome.runtime.lastError || !response) {
          window.postMessage({ ...base, ok: false, reason: "extension_error" }, window.location.origin);
        } else {
          window.postMessage({ ...base, ...response }, window.location.origin);
        }
      });
    }
  });

  // Tell the page the helper is present, now and on later asks (ping).
  announce();
})();
