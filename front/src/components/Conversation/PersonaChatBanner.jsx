import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { Bot, Course } from "@carbon/icons-react";

import { brandPersonaBanners } from "../../config/brandFeatures";

/**
 * The persona indication of a persona chat: one small chip under the chat
 * title (persona icon + name). The description and category open in a small
 * card on hover or focus/click, so the conversation is not pushed down by a
 * full-width banner. Brand persona rows (`brandPersonaBanners`, e.g. GAIA's
 * course-material ask row) and the course link stay below the chip.
 */
export default function PersonaChatBanner({
  persona,
  localState,
  setLocalState,
  sendMessage,
  className = "",
}) {
  const { t } = useTranslation();
  const banners = brandPersonaBanners();

  const title = String(persona?.title || "").trim();
  const description = String(persona?.description || "").trim();
  const category = String(persona?.category || "").trim();
  const courseId = String(persona?.courseId || "").trim();

  if (!title && !description) return null;

  const kindLabel = courseId ? t("course.banner_label") : t("persona.chat_label");
  const name = title || kindLabel;
  const Icon = courseId ? Course : Bot;
  const hasDetails = Boolean(description || category);

  const chipClass =
    "inline-flex max-w-full items-center gap-1.5 rounded-full border border-base-300 bg-base-100 px-2.5 py-0.5 text-xs text-base-content/70";

  const chipContent = (
    <>
      <Icon size={12} className="shrink-0" aria-hidden="true" />
      <span className="truncate">{name}</span>
    </>
  );

  return (
    <div
      data-guide="persona-chip"
      className={`flex flex-wrap items-center gap-2 ${className}`}
    >
      {hasDetails ? (
        <div className="dropdown dropdown-hover dropdown-bottom max-w-full">
          <button
            type="button"
            aria-label={t("persona.chip_label", { kind: kindLabel, name })}
            className={`${chipClass} cursor-pointer transition hover:bg-base-300/50`}
          >
            {chipContent}
          </button>
          <div
            tabIndex={-1}
            role="tooltip"
            className="dropdown-content z-30 mt-1 w-72 max-w-[80vw] rounded-box border border-base-300 bg-base-100 p-3 shadow-sm"
          >
            <p className="text-xs font-medium text-base-content">
              {kindLabel}
              {title && (
                <span className="font-normal text-base-content/70">
                  {" · "}
                  {title}
                </span>
              )}
            </p>
            {description && (
              <p className="mt-1 text-xs leading-relaxed text-base-content/70">
                {description}
              </p>
            )}
            {category && (
              <p className="mt-1 text-xs text-base-content/50">
                {t("persona.category_label")}: {category}
              </p>
            )}
          </div>
        </div>
      ) : (
        <span
          className={chipClass}
          aria-label={t("persona.chip_label", { kind: kindLabel, name })}
        >
          {chipContent}
        </span>
      )}
      {courseId && (
        <Link
          to={`/course/${courseId}`}
          data-guide="course-banner-link"
          className="inline-flex items-center gap-1 text-xs font-medium text-info hover:underline"
        >
          <Course size={12} aria-hidden="true" />
          {t("course.open_course")}
        </Link>
      )}
      {banners.length > 0 && (
        <div className="w-full">
          {banners.map((Banner, index) => (
            <Banner
              key={index}
              persona={persona}
              localState={localState}
              setLocalState={setLocalState}
              sendMessage={sendMessage}
            />
          ))}
        </div>
      )}
    </div>
  );
}
