import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSelector } from "react-redux";
import { useSearchParams } from "react-router";
import { ChevronDown, ChevronUp } from "lucide-react";

// Hooks
import { selectShowSettings } from "../../Redux/reducers/interfaceSettingsSlice";
import { useBrand } from "../../config/BrandProvider";
import Prompt from "../Prompt/Prompt";
import BrandChatWarning from "./BrandChatWarning";
import BrandDisclaimer from "./BrandDisclaimer";
import EmptyConversation from "./EmptyConversation";
import MessageAssistant from "./MessageAssistant/MessageAssistant";
import MarkdownRenderer from "./MessageAssistant/MarkdownRenderer";
import MessageUser from "./MessageUser/MessageUser";
import Motto from "./Motto";
import UndoButton from "./UndoButton";
import { FLOATING_BUTTON_CLASS } from "./floatingButton";
import Tooltip from "../Others/Tooltip";
import CloseChatButton from "./CloseChatButton";
import { ChatUsageLine, LongChatNotice, useChatUsage } from "./ChatUsageSummary";
import { useModal } from "../../modals/ModalContext";
import { useWindowSize } from "../../hooks/useWindowSize";

export default function Conversation({
  localState,
  setLocalState,
  modelsData,
  userData,
  hideCloseButton = false,
  // Rendered directly under the chat title, e.g. the persona chip.
  titleAccessory = null,
}) {
  const showSettings = useSelector(selectShowSettings);
  const { t } = useTranslation();
  const { brand } = useBrand();
  const [searchParams] = useSearchParams();
  const targetMessageId = searchParams.get("message");
  const hasBrandChatDisclaimer = Boolean(brand?.chatDisclaimer);

  // UI
  const [copied, setCopied] = useState(false);
  const emptyConversation = Boolean(localState?.messages?.length <= 2);
  const isMetaChat =
    localState?.isMetaChat === true || localState?.id === "meta-chat";
  // On a wide screen the empty chat's hero sits in the middle, so the model
  // list opens below the composer; once docked at the bottom it opens above.
  const { windowWidth } = useWindowSize();
  const chatUsage = useChatUsage(localState, modelsData);
  const modal = useModal();
  const modelPlacement = emptyConversation && windowWidth >= 768 ? "bottom" : "top";

  // --- Core scroll state ---
  const [autoFollow, setAutoFollow] = useState(true); // << explicit follow switch
  const [isAtBottom, setIsAtBottom] = useState(true);
  const [showScrollButton, setShowScrollButton] = useState(false);
  const [showTopScrollButtons, setShowTopScrollButtons] = useState(false);
  const [highlightedMessageId, setHighlightedMessageId] = useState(null);

  // Refs
  const containerRef = useRef(null);
  const messageRefs = useRef({});
  const contentObserver = useRef(null);
  const resizeObserver = useRef(null);
  const programmaticGuardUntil = useRef(0); // ignore our own scrolls for a short window
  const smoothTimer = useRef(null);
  const jumpTimer = useRef(null);

  // Helpers
  const hasOverflow = useCallback(() => {
    const el = containerRef.current;
    if (!el) return false;
    return el.scrollHeight > el.clientHeight + 1;
  }, []);

  const checkIfAtBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return true;
    const threshold = 8; // tight → no visible gap
    return el.scrollHeight - el.scrollTop - el.clientHeight <= threshold;
  }, []);

  const updateArrow = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const overflow = hasOverflow();
    const atBottom = checkIfAtBottom();
    setIsAtBottom((prev) => (prev !== atBottom ? atBottom : prev));

    const shouldShowBottom = overflow && !atBottom;
    setShowScrollButton((prev) =>
      prev !== shouldShowBottom ? shouldShowBottom : prev
    );

    const shouldShowTop = overflow && el.scrollTop > 8;
    setShowTopScrollButtons((prev) =>
      prev !== shouldShowTop ? shouldShowTop : prev
    );

  }, [checkIfAtBottom, hasOverflow]);

  const scrollToBottom = useCallback((behavior = "auto") => {
    const el = containerRef.current;
    if (!el) return;
    const guardMs = behavior === "smooth" ? 400 : 60;
    programmaticGuardUntil.current = Date.now() + guardMs;
    el.scrollTo({ top: el.scrollHeight, behavior });
    clearTimeout(smoothTimer.current);
    smoothTimer.current = setTimeout(() => {
      // end guard after animation; isAtBottom will be updated by next events
    }, guardMs);
  }, []);

  const scrollElementToTop = useCallback(
    (element) => {
      const el = containerRef.current;
      if (!el || !element) return;

      setAutoFollow(false);
      setShowScrollButton(hasOverflow());

      const guardMs = 400;
      programmaticGuardUntil.current = Date.now() + guardMs;

      const containerRect = el.getBoundingClientRect();
      const elementRect = element.getBoundingClientRect();
      const targetTop = Math.max(
        0,
        el.scrollTop + elementRect.top - containerRect.top
      );
      el.scrollTo({ top: targetTop, behavior: "smooth" });

      clearTimeout(jumpTimer.current);
      jumpTimer.current = setTimeout(updateArrow, guardMs + 50);
    },
    [hasOverflow, updateArrow]
  );

  const scrollToTop = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    setAutoFollow(false);
    setShowScrollButton(hasOverflow());

    const guardMs = 400;
    programmaticGuardUntil.current = Date.now() + guardMs;
    el.scrollTo({ top: 0, behavior: "smooth" });

    clearTimeout(jumpTimer.current);
    jumpTimer.current = setTimeout(updateArrow, guardMs + 50);
  }, [hasOverflow, updateArrow]);

  const handlePreviousMessage = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const containerTop = el.getBoundingClientRect().top;
    let previousElement = null;
    let previousTop = -Infinity;

    Object.keys(messageRefs.current).forEach((key) => {
      const element = messageRefs.current[key];
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.height === 0) return;
      if (rect.top < containerTop - 8 && rect.top > previousTop) {
        previousTop = rect.top;
        previousElement = element;
      }
    });

    if (previousElement) {
      scrollElementToTop(previousElement);
      return;
    }

    scrollToTop();
  }, [scrollElementToTop, scrollToTop]);

  useEffect(() => {
    if (!targetMessageId || localState.messages.length <= 2) return undefined;

    setHighlightedMessageId(targetMessageId);
    const frame = requestAnimationFrame(() => {
      const element = Array.from(
        document.querySelectorAll("[data-message-id]"),
      ).find(
        (candidate) =>
          candidate.getAttribute("data-message-id") === targetMessageId,
      );
      if (element) scrollElementToTop(element);
    });
    const timer = setTimeout(() => setHighlightedMessageId(null), 3000);

    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [targetMessageId, localState.messages.length, scrollElementToTop]);

  const handleNextMessage = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    const containerTop = el.getBoundingClientRect().top;
    let nextElement = null;
    let nextTop = Infinity;

    Object.keys(messageRefs.current).forEach((key) => {
      const element = messageRefs.current[key];
      if (!element) return;
      const rect = element.getBoundingClientRect();
      if (rect.height === 0) return;
      if (rect.top > containerTop + 8 && rect.top < nextTop) {
        nextTop = rect.top;
        nextElement = element;
      }
    });

    if (nextElement) {
      scrollElementToTop(nextElement);
      return;
    }

    setAutoFollow(true);
    requestAnimationFrame(() => scrollToBottom("smooth"));
    clearTimeout(jumpTimer.current);
    jumpTimer.current = setTimeout(updateArrow, 450);
  }, [scrollElementToTop, scrollToBottom, updateArrow]);

  useEffect(() => () => clearTimeout(jumpTimer.current), []);

  // Track bottom state on scroll; disable follow only on real user scroll away
  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;

    // Ignore programmatic scrolls
    if (Date.now() < programmaticGuardUntil.current) return;

    const atBottomNow = checkIfAtBottom();
    if (atBottomNow !== isAtBottom) setIsAtBottom(atBottomNow);

    // If the user moved away from bottom, stop following until arrow click
    if (!atBottomNow && autoFollow) setAutoFollow(false);

    // Arrow depends only on overflow & bottom state
    updateArrow();
  }, [checkIfAtBottom, isAtBottom, autoFollow, updateArrow]);

  // Wheel / touch just funnel to the same logic by triggering a visibility recompute
  const handleWheel = useCallback(() => updateArrow(), [updateArrow]);
  const handleTouchMove = useCallback(() => updateArrow(), [updateArrow]);

  // Observe DOM growth (streaming/resends). If autoFollow is ON, always snap to bottom.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    contentObserver.current?.disconnect();

    let pending = false;
    contentObserver.current = new MutationObserver(() => {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        if (autoFollow) {
          // use "auto" during streaming to avoid jitter
          scrollToBottom("auto");
        }
        // update bottom + arrow states after growth
        const atBottomNow = checkIfAtBottom();
        if (atBottomNow !== isAtBottom) setIsAtBottom(atBottomNow);
        updateArrow();
      });
    });

    // Only structural changes; avoid characterData spam
    contentObserver.current.observe(el, {
      childList: true,
      subtree: true,
      characterData: false,
      attributes: false,
    });

    return () => contentObserver.current?.disconnect();
  }, [autoFollow, scrollToBottom, checkIfAtBottom, isAtBottom, updateArrow]);

  // Keep bottom on container resizes only if following
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    resizeObserver.current?.disconnect();
    resizeObserver.current = new ResizeObserver(() => {
      if (autoFollow) scrollToBottom("auto");
      const atBottomNow = checkIfAtBottom();
      if (atBottomNow !== isAtBottom) setIsAtBottom(atBottomNow);
      updateArrow();
    });
    resizeObserver.current.observe(el);

    return () => resizeObserver.current?.disconnect();
  }, [autoFollow, scrollToBottom, checkIfAtBottom, isAtBottom, updateArrow]);

  // Event listeners
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const opt = { passive: true };
    el.addEventListener("scroll", handleScroll, opt);
    el.addEventListener("wheel", handleWheel, opt);
    el.addEventListener("touchmove", handleTouchMove, opt);

    // Initial states
    setIsAtBottom(checkIfAtBottom());
    updateArrow();

    return () => {
      el.removeEventListener("scroll", handleScroll);
      el.removeEventListener("wheel", handleWheel);
      el.removeEventListener("touchmove", handleTouchMove);
    };
  }, [
    handleScroll,
    handleWheel,
    handleTouchMove,
    checkIfAtBottom,
    updateArrow,
  ]);

  // Reset on empty
  useEffect(() => {
    if (emptyConversation) {
      setAutoFollow(true);
      setIsAtBottom(true);
      setShowScrollButton(false);
      requestAnimationFrame(() => scrollToBottom("auto"));
    }
  }, [emptyConversation, scrollToBottom]);

  // “Copied” flash
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1000);
    return () => clearTimeout(t);
  }, [copied]);

  // Lifecycle nudges: first message / sending while at bottom
  useEffect(() => {
    const msgs = localState?.messages;
    if (!msgs || msgs.length <= 2) return;

    // First real message: start at bottom if following
    if (msgs.length === 3 && autoFollow) {
      requestAnimationFrame(() => scrollToBottom("auto"));
      return;
    }

    // If a user message was added and we are following, stay at bottom
    const earlier = msgs.slice(0, -1);
    const last = earlier[earlier.length - 1];
    if (last?.role === "user" && autoFollow) {
      requestAnimationFrame(() => scrollToBottom("auto"));
    }
  }, [localState?.messages, autoFollow, scrollToBottom]);

  // Down-arrow: explicitly re-enable following and smooth jump
  const handleScrollButtonClick = useCallback(() => {
    setAutoFollow(true);
    requestAnimationFrame(() => scrollToBottom("smooth"));
    // After the smooth jump completes, bottom state/arrow will settle via handlers
  }, [scrollToBottom]);

  return (
    <div
      className={`relative flex h-full min-h-0 w-full flex-col overflow-hidden ${
        emptyConversation ? "justify-end md:justify-center" : "justify-between"
      }`}
    >
      {/* Empty conversation: the hero above the composer */}
      <div
        className={`flex flex-col justify-end ${
          emptyConversation ? "pb-4 md:pb-8" : "pointer-events-none absolute"
        }`}
      >
        <div
          className={`transition-all duration-500 ease-in-out ${
            emptyConversation
              ? "scale-100 opacity-100"
              : "pointer-events-none scale-95 opacity-0"
          }`}
        >
          {emptyConversation && titleAccessory && (
            <div className="mx-auto mb-4 flex w-full max-w-3xl justify-center px-4">
              {titleAccessory}
            </div>
          )}
          {emptyConversation && (
            <EmptyConversation localState={localState} userData={userData} />
          )}
        </div>
      </div>

      {/* Messages area */}
      <div
        className={`flex flex-col relative w-full
          transition-opacity duration-500 ease-in-out 
          ${
            localState.messages.length <= 2
              ? "max-h-0 opacity-0 scale-0 pointer-events-none overflow-hidden"
              : "scale-100 opacity-100 flex-1 min-h-0"
          }`}
      >
        {/* Scrollable messages container */}
        <div className="relative flex-1 min-h-0">
          <div ref={containerRef}
            className="h-full overflow-y-auto"
            style={{
                scrollPaddingBottom: "20px",
                WebkitOverflowScrolling: "touch",
                // no scroll-smooth class and no inline scrollBehavior
              }}
          >
          <div
            className="mx-auto flex h-full w-full max-w-3xl flex-col gap-1.5 px-4 pt-6 pb-10 md:pb-6"
          >
            {/* The chat's title, with its close control in the same row. */}
            <div className="mb-3 flex items-start gap-3 border-b border-base-300 pb-4">
              <div className="min-w-0 flex-1">
                <h1 className="break-words text-xl font-semibold leading-snug text-base-content md:text-2xl">
                  {localState?.title ||
                    t("conversation.untitled", { defaultValue: "Untitled Chat" })}
                </h1>
                {!emptyConversation && titleAccessory && (
                  <div className="mt-2">{titleAccessory}</div>
                )}
                <ChatUsageLine usage={chatUsage} />
              </div>
              {!hideCloseButton && localState?.id && (
                <CloseChatButton
                  localState={localState}
                  setLocalState={setLocalState}
                />
              )}
            </div>
            {/* The chat disclaimer scrolls with the messages instead of covering
                the top of the conversation. */}
            {!isMetaChat && hasBrandChatDisclaimer && <BrandChatWarning />}
            {localState.messages.slice(0, -1)?.map((message, message_index) => (
              <div
                key={message_index}
                className={`flex flex-col transition-shadow duration-300 ${
                  message.id === highlightedMessageId
                    ? "ring-2 ring-accent ring-offset-2 ring-offset-base-200 rounded-2xl"
                    : ""
                }`}
                data-message-id={message.id}
                ref={(node) => {
                  messageRefs.current[message_index] = node;
                }}
              >
                {message.role === "user" && (
                  <MessageUser
                    localState={localState}
                    setLocalState={setLocalState}
                    message_index={message_index}
                  />
                )}
                {message.role === "assistant" && (
                  <MessageAssistant
                    localState={localState}
                    setLocalState={setLocalState}
                    message_index={message_index}
                    modelsData={modelsData}
                  />
                )}
                {/* A persona's greeting reads like a normal assistant answer. */}
                {message.role === "info" && message.content?.[0]?.text && (
                  <div className="px-1 pt-5 text-base-content" data-message-role="info">
                    <MarkdownRenderer isLoading={false}>
                      {message.content[0].text}
                    </MarkdownRenderer>
                  </div>
                )}
              </div>
            ))}
            <LongChatNotice
              usage={chatUsage}
              onSummarize={() =>
                modal?.openModal("summarizeChat", { localState, setLocalState })
              }
            />
          </div>
          </div>

          {/* Floating previous-message / scroll-to-top buttons */}
          {showTopScrollButtons && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
              <Tooltip text={t("common.previous_message")}>
                <button
                  onClick={handlePreviousMessage}
                  aria-label={t("common.previous_message")}
                  className={FLOATING_BUTTON_CLASS}
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
              </Tooltip>
              <Tooltip text={t("common.scroll_to_top")}>
                <button
                  onClick={scrollToTop}
                  aria-label={t("common.scroll_to_top")}
                  className={FLOATING_BUTTON_CLASS}
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 10l7-7m0 0l7 7m-7-7v18"
                    />
                  </svg>
                </button>
              </Tooltip>
            </div>
          )}
        </div>

        <div
          className="relative mx-auto flex max-h-0 w-full max-w-3xl flex-col px-4"
        >
        {/* Floating next-message / scroll-to-bottom buttons */}
          {showScrollButton && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-10 flex items-center gap-2">
              <Tooltip text={t("common.next_message")}>
                <button
                  onClick={handleNextMessage}
                  aria-label={t("common.next_message")}
                  className={FLOATING_BUTTON_CLASS}
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
              </Tooltip>
              <Tooltip text={t("common.scroll")}>
                <button
                  onClick={handleScrollButtonClick}
                  aria-label="Scroll to bottom"
                  className={FLOATING_BUTTON_CLASS}
                >
                  <svg
                    className="w-5 h-5"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M19 14l-7 7m0 0l-7-7m7 7V3"
                    />
                  </svg>
                </button>
              </Tooltip>
            </div>
          )}
          {/* Floating actions - bottom right above the prompt box */}
          <div className="absolute bottom-3 right-5 md:right-3 z-10 flex flex-col items-center gap-2">
            {localState?.messages?.length >= 4 && (
              <UndoButton
                localState={localState}
                setLocalState={setLocalState}
              />
            )}
          </div>
        </div>
      </div>

      {/* Prompt: one element in both states, so the draft survives the switch */}
      <div className={`w-full px-3 md:px-6 ${emptyConversation ? "" : "pb-3"}`}>
        <Prompt
          localState={localState}
          setLocalState={setLocalState}
          userData={userData}
          modelsData={modelsData}
          modelPlacement={modelPlacement}
        />
      </div>
      {emptyConversation && <BrandDisclaimer />}
      {emptyConversation && (
        <div className="mx-auto w-full max-w-3xl px-4 pb-3 md:pb-0">
          <Motto />
        </div>
      )}
    </div>
  );
}
