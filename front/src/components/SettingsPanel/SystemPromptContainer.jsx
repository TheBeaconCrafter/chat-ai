import { useState, useEffect } from "react";
import { Trans, useTranslation } from "react-i18next";
import { ChevronRight, CircleHelp, MessageSquareText } from "lucide-react";
import { useModal } from "../../modals/ModalContext";
import { useDebounce } from "../../hooks/useDebounce";

export default function SystemPromptContainer({ localState, setLocalState }) {
  const { openModal } = useModal();
  const [systemPromptError, setSystemPromptError] = useState("");
  const [ignoreChanges, setIgnoreChanges] = useState(false);
  const [value, setValue] = useState(localState.messages[0]?.content[0]?.text || "");
  // Rarely edited per chat, so it starts folded to one line of preview.
  const [expanded, setExpanded] = useState(false);
  const { t } = useTranslation();
  // Validate the system prompt is not empty
  const validateSystemPrompt = () => {
    if (!value.trim()) {
      setSystemPromptError(t("alert.system_prompt_empty"));
      return false;
    }
    return true;
  };

  // UseEffect to listen to indirect changes to system prompt
  useEffect(() => {
    if (ignoreChanges) {
      setIgnoreChanges(false); // Ignore once
    } else {
      setValue(localState.messages[0]?.content[0]?.text || "");
    }
  }, [localState.messages[0]?.content[0]]);

  // Handle changes to the system instructions/prompt
  const saveSystemPrompt = () => {
    setIgnoreChanges(true);
    // Update system prompt in local state
    setLocalState((prevState) => ({
      ...prevState,
      messages: [
        {
          role: "system",
          content: [
            {
              type: "text",
              text: value,
            },
          ],
        },
        ...localState.messages.slice(1),
      ],
    }));
  };

  const debouncedSave = useDebounce(saveSystemPrompt, 300);

  const onChange = (e) => {
    if (systemPromptError) {
      setSystemPromptError("");
    }
    setValue(e.target.value);
    debouncedSave();
  };

  return (
    <div className="w-full flex flex-col flex-grow gap-2">
      <div className="flex-shrink-0 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setExpanded((open) => !open)}
          aria-expanded={expanded}
          data-guide="system-prompt-toggle"
          className="flex min-w-0 cursor-pointer items-center gap-2 text-left"
        >
          <MessageSquareText
            className="h-4 w-4 shrink-0 text-base-content/50"
            aria-hidden="true"
          />
          <span className="text-sm font-medium">System prompt</span>
          <ChevronRight
            className={`h-3.5 w-3.5 shrink-0 text-base-content/50 transition-transform ${expanded ? "rotate-90" : ""}`}
            aria-hidden="true"
          />
        </button>
        <CircleHelp
          className="h-[14px] w-[14px] cursor-pointer text-base-content/40 hover:text-base-content/70"
          alt="help"
          onClick={() => openModal("helpSystemPrompt")}
        />
      </div>
      {expanded ? (
        <div className="w-full relative z-10 flex-grow">
          <textarea
            className="textarea h-full w-full min-h-32 resize-y rounded-xl border-base-300 bg-base-200/60 text-sm overflow-y-auto"
            type="text"
            name="systemPrompt"
            autoFocus
            placeholder={t("settings.system_prompt_placeholder")}
            value={value || ""}
            onChange={onChange}
            onBlur={() => validateSystemPrompt()}
          />
        </div>
      ) : (
        value && (
          <button
            type="button"
            onClick={() => setExpanded(true)}
            className="w-full cursor-pointer truncate text-left text-xs text-base-content/60"
            title={value}
          >
            {value}
          </button>
        )
      )}
      {(systemPromptError || !value) && (
          <p className="text-warning text-xs">
            <Trans i18nKey="alert.system_prompt_empty" />
          </p>
        )}
    </div>
  );
}
