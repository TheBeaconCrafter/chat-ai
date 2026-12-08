import { useSyncExternalStore, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Check,
  ChevronDown,
  CircleX,
  FilePen,
  FileText,
  FolderOpen,
  Globe,
  Search,
  Sparkles,
  SquareTerminal,
  Wrench,
} from "lucide-react";
import MarkdownRenderer from "./MarkdownRenderer";
import ThinkingBlock from "./ThinkingBlock";
import Code from "./Code";
import McpConfirmationCard from "./McpConfirmationCard";
import {
  isMcpConfirmationAlwaysAllowed,
  subscribeMcpConfirmations,
} from "../../../agent/mcpConfirmation";

// Images are attached to the message as files (agent/writtenFiles.ts), so the tool result only
// contributes its text; the old "[image]" placeholder is gone.
const resultText = (result) =>
  (result?.content ?? [])
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("\n");

// The icon says what kind of work a step did; the name says which tool.
const TOOL_ICONS = [
  [/(^|_)(write|edit|append|rename|create|mkdir|move)/, FilePen],
  [/(^|_)(read|fetch|stat)/, FileText],
  [/(^|_)(list|ls|files|tree)/, FolderOpen],
  [/(grep|search|find|glob)/, Search],
  [/(shell|bash|exec|run|command)/, SquareTerminal],
  [/(web|browse|url|http)/, Globe],
  [/(image|speech|audio|transcribe|explain)/, Sparkles],
];

const toolIcon = (name = "") => {
  const lower = name.toLowerCase();
  return TOOL_ICONS.find(([pattern]) => pattern.test(lower))?.[1] ?? Wrench;
};

const toolLabel = (name = "") => {
  const words = name.replace(/[_-]+/g, " ").trim();
  return words ? words[0].toUpperCase() + words.slice(1) : name;
};

// "src/app/button.html" -> ["button.html", "src/app/"]: the file name is what
// a reader scans for, the folder only disambiguates.
const splitTarget = (value) => {
  const text = String(value ?? "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!text || /\s/.test(text) || !text.includes("/")) return [text, ""];
  const trimmed = text.replace(/\/+$/, "");
  const cut = trimmed.lastIndexOf("/");
  return [trimmed.slice(cut + 1) || trimmed, trimmed.slice(0, cut + 1)];
};

function StepStatus({ result }) {
  const { t } = useTranslation();
  if (!result) {
    return <span className="loading loading-spinner loading-xs shrink-0 text-base-content/40" />;
  }
  if (result.isError) {
    return (
      <span className="flex shrink-0 items-center gap-1 text-error">
        <CircleX className="h-3.5 w-3.5" aria-hidden="true" />
        {t("conversation.tool_failed")}
      </span>
    );
  }
  return <Check className="h-3.5 w-3.5 shrink-0 text-success" aria-hidden="true" />;
}

// One tool call of the agent, collapsed to its name and main argument
function ToolCall({ call, result }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const alwaysAllowed = useSyncExternalStore(
    subscribeMcpConfirmations,
    () => isMcpConfirmationAlwaysAllowed(call.name),
  );
  const args = call.arguments ?? {};
  const summary = args.path ?? args.prompt ?? args.pattern ?? args.text ?? args.query ?? args.command ?? "";
  const [target, folder] = splitTarget(summary);
  const Icon = toolIcon(call.name);
  const output = result ? resultText(result) : "";
  return (
    <div className="overflow-hidden rounded-xl border border-base-300 bg-base-100 text-xs">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        title={call.name}
        className="flex w-full cursor-pointer items-center gap-2.5 px-3 py-2 text-left transition hover:bg-base-200/60"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-base-200 text-base-content/60">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <span className="sr-only">{call.name}</span>
        <span className="shrink-0 font-medium text-base-content/80" aria-hidden="true">
          {toolLabel(call.name)}
        </span>
        {target && (
          <span className="flex min-w-0 items-baseline gap-1">
            <span className="truncate font-mono text-base-content/90">{target}</span>
            {folder && (
              <span className="hidden truncate font-mono text-base-content/40 sm:inline">{folder}</span>
            )}
          </span>
        )}
        <span className="ml-auto flex shrink-0 items-center gap-2">
          {alwaysAllowed && (
            <span className="whitespace-nowrap text-success">
              {t("mcp_confirmation.always_allowed")}
            </span>
          )}
          <StepStatus result={result} />
          <ChevronDown
            className={`h-3.5 w-3.5 text-base-content/40 transition-transform ${open ? "" : "-rotate-90"}`}
            aria-hidden="true"
          />
        </span>
      </button>
      {call.id && <McpConfirmationCard callId={call.id} />}
      {open && (
        <div className="flex flex-col gap-2 border-t border-base-300 px-3 py-2">
          <div>
            <p className="mb-1 text-[11px] font-medium text-base-content/50">
              {t("conversation.tool_input")}
            </p>
            <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-base-200 p-2 font-mono text-base-content/80">
              {JSON.stringify(args, null, 2)}
            </pre>
          </div>
          {result && (
            <div>
              <p className="mb-1 text-[11px] font-medium text-base-content/50">
                {t("conversation.tool_output")}
              </p>
              <pre
                className={`max-h-64 overflow-auto whitespace-pre-wrap break-all rounded-lg p-2 font-mono ${
                  result.isError ? "bg-error/10 text-error" : "bg-base-200 text-base-content/80"
                }`}
              >
                {output}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

const codemodeSource = (call) => {
  const args = call?.arguments;
  if (args && typeof args === "object" && typeof args.code === "string") return args.code;
  if (typeof args === "string") {
    try {
      const parsed = JSON.parse(args);
      if (typeof parsed?.code === "string") return parsed.code;
    } catch {
      // Partial JSON while the call is still streaming.
    }
    const match = args.match(/"code"\s*:\s*"((?:\\.|[^"\\])*)/);
    if (match) {
      try {
        return JSON.parse(`"${match[1]}"`);
      } catch {
        return match[1].replace(/\\n/g, "\n");
      }
    }
  }
  return "";
};

function CodemodeStep({ call, result }) {
  const { t } = useTranslation();
  const code = codemodeSource(call);

  if (!result) {
    return (
      <div
        role="status"
        aria-label={t("conversation.codemode_running")}
        className="flex items-center gap-2 px-1 py-0.5 text-sm text-base-content/60"
      >
        <span className="loading loading-dots loading-xs" />
        {t("conversation.codemode_running")}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-1">
      {code && <Code language="javascript">{code}</Code>}
      <details className="overflow-hidden rounded-xl border border-base-300 bg-base-100 text-xs">
        <summary className="cursor-pointer px-3 py-2 text-base-content/70 hover:bg-base-200/60">
          {t("conversation.codemode_output")}
        </summary>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-all border-t border-base-300 px-3 py-2 font-mono">
          {resultText(result)}
        </pre>
      </details>
    </div>
  );
}

// The agent's turn in order: thinking boxes, text as Markdown, tool calls as steps
export default function AgentSteps({ agentMessages, isLoading, renderMode }) {
  const results = new Map(
    agentMessages.filter((m) => m.role === "toolResult").map((m) => [m.toolCallId, m])
  );
  const segments = [];
  let markdown = "";
  const flush = () => {
    if (markdown.trim()) segments.push({ kind: "markdown", text: markdown });
    markdown = "";
  };

  const lastAssistantMessageIndex = agentMessages.reduce(
    (last, message, index) => (message.role === "assistant" ? index : last),
    -1,
  );
  for (const [messageIndex, message] of agentMessages.entries()) {
    if (message.role !== "assistant") continue;
    const blocks = message.content ?? [];
    const lastThinkingIndex = blocks.reduce(
      (last, block, index) => (block.type === "thinking" ? index : last),
      -1,
    );
    for (const [blockIndex, block] of blocks.entries()) {
      if (block.type === "thinking") {
        flush();
        const liveThinking =
          isLoading &&
          messageIndex === lastAssistantMessageIndex &&
          blockIndex === lastThinkingIndex;
        segments.push({
          kind: "thinking",
          text: block.thinking || "",
          autoExpand: liveThinking,
          isStreaming: liveThinking,
        });
      } else if (block.type === "text") markdown += block.text;
      else if (block.type === "toolCall") {
        flush();
        const codemodeArgs =
          block.arguments && typeof block.arguments === "object"
            ? block.arguments
            : null;
        if (
          block.name === "codemode" ||
          (!block.name &&
            (typeof codemodeArgs?.code === "string" ||
              (typeof block.arguments === "string" &&
                block.arguments.includes('"code"'))))
        ) {
          segments.push({ kind: "codemode", call: block, result: results.get(block.id) });
        } else {
          segments.push({ kind: "tool", call: block, result: results.get(block.id) });
        }
      }
    }
    if (messageIndex !== agentMessages.length - 1) markdown += "\n\n";
  }
  flush();

  return (
    <div className="flex flex-col gap-1.5 [&_.thinking-block:first-child]:mt-0 [&_.thinking-block:last-child]:mb-0">
      {segments.map((segment, i) =>
        segment.kind === "tool" ? (
          <ToolCall key={i} call={segment.call} result={segment.result} />
        ) : segment.kind === "codemode" ? (
          <CodemodeStep key={i} call={segment.call} result={segment.result} />
        ) : segment.kind === "thinking" ? (
          <ThinkingBlock
            key={i}
            autoExpand={segment.autoExpand}
            isStreaming={segment.isStreaming}
          >
            {segment.text}
          </ThinkingBlock>
        ) : (
          <MarkdownRenderer
            key={i}
            isLoading={isLoading && i === segments.length - 1}
            renderMode={renderMode}
          >
            {segment.text}
          </MarkdownRenderer>
        )
      )}
    </div>
  );
}
