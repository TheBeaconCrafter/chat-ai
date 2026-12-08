import { createContext, useContext } from "react";

// True while the assistant message around a renderer is still being generated.
// The markdown renderer provides it, so fenced-block components (code, html)
// can read it without the renderer rebuilding its `components` map: a new
// component function would remount every block when streaming ends.
export const MessageStreamingContext = createContext(false);

export const useMessageStreaming = () => useContext(MessageStreamingContext);
