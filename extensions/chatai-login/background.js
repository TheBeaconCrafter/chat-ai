// Reads the one Chat AI login cookie, on request from a content script running
// on a localhost page. It never reads anything else and talks to no network.
const CHATAI_ORIGIN = "https://chat-ai.academiccloud.de";
const COOKIE_NAME = "mod_auth_openidc_session";

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message || message.type !== "get-session") return false;
  chrome.cookies.get({ url: `${CHATAI_ORIGIN}/`, name: COOKIE_NAME }, (cookie) => {
    if (chrome.runtime.lastError) {
      sendResponse({ ok: false, reason: chrome.runtime.lastError.message });
    } else if (cookie && cookie.value) {
      sendResponse({ ok: true, session: cookie.value });
    } else {
      sendResponse({ ok: false, reason: "not_logged_in" });
    }
  });
  // Keep the message channel open for the async cookies.get callback.
  return true;
});
