import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { Captions, Languages, Loader2, Mic, Users, Download } from "lucide-react";

import {
  isAudioServiceMissing,
  transcribeAudioFile,
  translateAudioFile,
} from "../../apis/agentEndpoints";
import { loadFile } from "../../db";
import { downloadBlob } from "../../utils/download";
import { useToast } from "../../hooks/useToast";

// What each entry asks the audio service for, and what becomes of the answer: a Markdown file
// attached to the draft message, or a subtitle file the browser downloads.
const AUDIO_ACTIONS = [
  { id: "transcribe", icon: Mic, run: "transcribe", output: "attach", suffix: "transcript" },
  { id: "speakers", icon: Users, run: "transcribe", diarize: true, output: "attach", suffix: "speakers" },
  { id: "translate", icon: Languages, run: "translate", output: "attach", suffix: "en" },
  { id: "srt", icon: Download, run: "transcribe", format: "srt", output: "download" },
  { id: "vtt", icon: Download, run: "transcribe", format: "vtt", output: "download" },
];

/** `meeting.mp3` → `meeting`; a name without an extension stays as it is. */
const stemOf = (name = "") => {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? name.slice(0, dot) : name || "audio";
};

/**
 * The action menu of an audio or video attachment: transcribe (optionally with speaker labels),
 * translate to English, or export subtitles. A text result is handed to `onResultFile` (the card
 * attaches it to the draft message); subtitles are downloaded.
 */
export default function AudioTextActions({ fileId, fileName, onResultFile }) {
  const { t } = useTranslation();
  const { notifySuccess, notifyError } = useToast();
  const [busy, setBusy] = useState(null);
  const controller = useRef(null);

  useEffect(() => () => controller.current?.abort(), []);

  const run = async (action) => {
    if (busy) return;
    const abort = new AbortController();
    controller.current = abort;
    setBusy(action.id);
    try {
      const source = await loadFile(fileId);
      if (!source) throw new Error(t("audio_actions.file_missing"));
      const name = source.name || fileName || "audio";
      const call = action.run === "translate" ? translateAudioFile : transcribeAudioFile;
      const result = await call(source, {
        name,
        diarize: !!action.diarize,
        format: action.format,
        signal: abort.signal,
      });
      if (abort.signal.aborted) return;
      const text = (result?.text ?? "").trim();
      if (!text) {
        notifyError(t("audio_actions.empty"));
        return;
      }
      const stem = stemOf(name);
      if (action.output === "download") {
        const type = action.format === "vtt" ? "text/vtt" : "application/x-subrip";
        downloadBlob(new Blob([`${text}\n`], { type }), `${stem}.${action.format}`);
        notifySuccess(t("audio_actions.downloaded", { name: `${stem}.${action.format}` }));
        return;
      }
      const heading = t(`audio_actions.heading_${action.id}`, { name });
      const resultFile = new File([`# ${heading}\n\n${text}\n`], `${stem}.${action.suffix}.md`, {
        type: "text/markdown",
      });
      await onResultFile?.(resultFile);
      notifySuccess(t("audio_actions.attached", { name: resultFile.name }));
    } catch (error) {
      if (abort.signal.aborted) return;
      notifyError(
        isAudioServiceMissing(error)
          ? t(
              action.run === "translate"
                ? "audio_actions.translate_unavailable"
                : "audio_actions.transcribe_unavailable",
            )
          : t("audio_actions.failed", {
              error: error instanceof Error ? error.message : String(error),
            }),
      );
    } finally {
      if (controller.current === abort) controller.current = null;
      setBusy(null);
    }
  };

  // Clicks inside the card would otherwise open the file preview.
  const stop = (event) => event.stopPropagation();

  if (busy) {
    return (
      <button
        type="button"
        data-guide="audio-actions"
        onClick={(event) => {
          stop(event);
          controller.current?.abort();
        }}
        title={t("audio_actions.cancel")}
        aria-label={t("audio_actions.cancel")}
        className="btn btn-ghost btn-xs h-5 min-h-5 gap-1 px-1 text-[10px] font-normal text-base-content/60"
      >
        <Loader2 className="h-3 w-3 animate-spin" />
        <span className="max-w-[5.5rem] truncate">{t(`audio_actions.progress_${busy}`)}</span>
      </button>
    );
  }

  return (
    <Menu as="div" className="shrink-0" onClick={stop}>
      <MenuButton
        data-guide="audio-actions"
        title={t("audio_actions.menu")}
        aria-label={t("audio_actions.menu")}
        className="btn btn-ghost btn-xs btn-square h-5 min-h-5 w-5 text-base-content/60"
      >
        <Captions className="h-3.5 w-3.5" />
      </MenuButton>
      <MenuItems
        anchor="bottom start"
        className="z-50 w-56 rounded-xl border border-base-300 bg-base-100 p-1 text-xs shadow-lg focus:outline-none"
      >
        {AUDIO_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <MenuItem key={action.id}>
              <button
                type="button"
                data-guide={`audio-action-${action.id}`}
                onClick={(event) => {
                  stop(event);
                  run(action);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-base-content/80 data-[focus]:bg-base-200"
              >
                <Icon className="h-3.5 w-3.5 shrink-0 text-base-content/50" />
                <span className="min-w-0 flex-1">{t(`audio_actions.${action.id}`)}</span>
              </button>
            </MenuItem>
          );
        })}
      </MenuItems>
    </Menu>
  );
}
