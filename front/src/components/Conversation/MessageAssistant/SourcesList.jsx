import { useState } from "react";
import { ChevronDown, ChevronRight, Globe } from "lucide-react";
import { useTranslation } from "react-i18next";

import { sourceDomain } from "../../../utils/messageSources";

const COLLAPSED_COUNT = 3;

/**
 * The web pages an answer used (`meta.sources`). Only text and links: no
 * favicons, so showing the list contacts no third-party host.
 */
export default function SourcesList({ sources }) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  if (!Array.isArray(sources) || sources.length === 0) return null;
  const shown = open ? sources : sources.slice(0, COLLAPSED_COUNT);

  return (
    <div className="mt-2 flex flex-col gap-1" data-guide="answer-sources">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-fit items-center gap-1 text-xs font-medium text-base-content/50 hover:text-base-content"
        aria-expanded={open}
      >
        {open ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronRight className="h-3.5 w-3.5" />}
        {t("conversation.sources", { count: sources.length })}
      </button>
      <ol className="flex flex-wrap gap-1.5">
        {shown.map((source, index) => (
          <li key={source.url} className="min-w-0 max-w-full">
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              title={source.snippet || source.title || source.url}
              className="flex max-w-xs items-center gap-1.5 rounded-lg border border-base-300 bg-base-100 px-2 py-1 text-xs text-base-content/70 transition hover:bg-base-200 hover:text-base-content"
            >
              <span className="shrink-0 tabular-nums text-base-content/40">{index + 1}</span>
              <Globe className="h-3 w-3 shrink-0 text-base-content/40" />
              <span className="truncate">
                {source.title ? `${source.title} · ` : ""}
                <span className="text-base-content/50">{sourceDomain(source.url)}</span>
              </span>
            </a>
          </li>
        ))}
        {!open && sources.length > COLLAPSED_COUNT && (
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-lg border border-base-300 px-2 py-1 text-xs text-base-content/60 hover:bg-base-200"
            >
              +{sources.length - COLLAPSED_COUNT}
            </button>
          </li>
        )}
      </ol>
    </div>
  );
}
