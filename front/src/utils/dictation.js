/**
 * The conversation state with `text` appended to the draft (the last, user,
 * message), separated by a space. Attachments of the draft stay untouched.
 */
export function appendDictation(state, text) {
  const messages = [...(state?.messages || [])];
  const index = messages.length - 1;
  const draft = messages[index];
  if (!draft || draft.role !== "user" || !text) return state;
  const content = Array.isArray(draft.content) ? draft.content : [];
  const current = content[0]?.text || "";
  const joined = current.trim() ? `${current.replace(/\s+$/, "")} ${text}` : text;
  messages[index] = {
    ...draft,
    content: [{ type: "text", text: joined }, ...content.slice(1)],
  };
  return { ...state, messages };
}
