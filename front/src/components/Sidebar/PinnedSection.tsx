import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { ChevronDown } from "@carbon/icons-react";

import {
  selectCollapsedTopics,
  toggleTopic,
} from "../../Redux/reducers/interfaceSettingsSlice";
import { useAgents } from "../../agents/agentStore";
import { isAgentsEnabled } from "../../utils/modules";
import { useWorkspaceList } from "../../db/workspaceDb";
import { isFeatureEnabled } from "../../config/deployment";
import { PINNED_COLLAPSE_ID } from "./TopicList";
import { SECTION_RHYTHM } from "./sectionSpacing";

/**
 * Top-level sidebar section for pinned chats, topics, workspaces and agents.
 *
 * It sits above the Chats section and owns its own collapse state
 * (`__pinned__`), so folding the chats list does not hide the pinned items.
 * The rows themselves are the real list rows: `TopicList`, `WorkspaceList` and
 * `AgentList` are rendered here with `variant="pinned"`, so a pinned workspace
 * or agent keeps its whole subtree (attached chats, agents and sessions).
 */
export default function PinnedSection({
  children,
  chatCount = 0,
  showAgents = isAgentsEnabled(),
}: {
  children?: ReactNode;
  chatCount?: number;
  showAgents?: boolean;
}) {
  const { t } = useTranslation();
  const dispatch = useDispatch();
  const workspaces = useWorkspaceList();
  const agents = useAgents();
  const collapsedTopicIds = useSelector(selectCollapsedTopics) ?? [];

  const pinnedWorkspaceCount = isFeatureEnabled("workspaces")
    ? workspaces.filter((workspace) => workspace.pinned === true).length
    : 0;
  const pinnedAgentCount = showAgents
    ? agents.filter((agent) => agent.pinned === true).length
    : 0;
  const count = chatCount + pinnedWorkspaceCount + pinnedAgentCount;
  if (count === 0) return null;

  const collapsed = collapsedTopicIds.includes(PINNED_COLLAPSE_ID);

  return (
    <div className={`px-3 ${SECTION_RHYTHM}`} data-guide="pinned-section">
      <div className="group/section mb-0.5 flex min-h-8 items-center gap-1 rounded-lg px-3 py-1">
        <button
          type="button"
          onClick={() => dispatch(toggleTopic(PINNED_COLLAPSE_ID))}
          aria-expanded={!collapsed}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md text-left text-xs font-medium text-base-content/50 transition hover:text-base-content"
        >
          <span className="truncate">{t("folders.pinned")}</span>
          <ChevronDown
            size={12}
            aria-hidden="true"
            className={`shrink-0 transition ${collapsed ? "-rotate-90" : "opacity-0 group-hover/section:opacity-100"}`}
          />
        </button>
        <span className="text-[11px] font-normal tabular-nums text-base-content/35">
          {count}
        </span>
      </div>

      {collapsed ? null : (
        <div className="flex flex-col gap-1">{children}</div>
      )}
    </div>
  );
}
