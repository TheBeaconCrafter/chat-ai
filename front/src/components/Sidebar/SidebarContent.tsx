import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type { DragEvent } from "react";
import { Trans, useTranslation } from "react-i18next";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router";
import {
  Popover,
  PopoverButton,
  PopoverPanel,
} from "@headlessui/react";

import {
  ArrangeHorizontal,
  Calendar,
  Chat,
  Checkmark,
  ChevronDown,
  ChevronLeft,
  DataBase,
  FolderMoveTo,
  FolderTree,
  Grid,
  OverflowMenuVertical,
  Pin,
  PinFilled,
  Search,
  SortAscending,
} from "@carbon/icons-react";
import {
  setConversationPinned,
  setFolderPinned,
  useConversationList,
  useFolderList,
} from "../../db";
import { useModal } from "../../modals/ModalContext";

import {
  collapseTopics,
  selectCollapsedTopics,
  selectConversationGrouping,
  selectConversationSort,
  selectDarkMode,
  selectShowUsageInSidebar,
  setConversationGrouping,
  toggleSidebar,
  toggleTopic,
} from "../../Redux/reducers/interfaceSettingsSlice";
import {
  selectAdvancedMode,
  selectConversationSummaries,
} from "../../Redux/reducers/userSettingsReducer";

import { useWindowSize } from "../../hooks/useWindowSize";
import { getWorkspaceSize } from "../../agent/workspace";
import { sortConversations } from "../../utils/conversationSort";
import { formatBytes } from "../../utils/formatBytes";
import { isAgentsEnabled } from "../../utils/modules";
import {
  formatCompactDate,
  formatModifiedTime,
  formatRelativeTime,
  groupConversationsByCreationDate,
  groupConversationsByDate,
} from "../../utils/conversationDates";
import TopicList, {
  CREATED_TOPIC_ID,
  DATE_TOPIC_ID,
  UNSORTED_TOPIC_ID,
  dateBucketCollapseId,
} from "./TopicList";
import TopicCreateBubble from "./TopicCreateBubble";
import {
  dropConversationOnTopic,
  dropConversationOnWorkspace,
  setChatDragData,
} from "./chatDrop";
import { dropAgentSessionOnWorkspace } from "./sessionDrop";
import { rememberSidebarScroll, restoreSidebarScroll } from "./sidebarScroll";
import { chatRowTint, neutralRowTint, topicColor } from "./topicColors";
import { SECTION_BOTTOM, SECTION_TOP } from "./sectionSpacing";
import PinnedSection from "./PinnedSection";
import { showAdvancedSidebarSections } from "./sidebarVisibility";
import SidebarUserCard from "./SidebarUserCard";
import AiServicesMenu from "./AiServicesMenu";
import { useToast } from "../../hooks/useToast";
import SidebarUsageSummary from "../../modals/UserSettings/SidebarUsageSummary";
import ShortcutTooltip from "./ShortcutTooltip";
import Tooltip from "../Others/Tooltip";
import ChattyLogo from "../Others/ChattyLogo";
import ImportChatButton from "./Buttons/ImportChatButton";
import ImportPersonaButton from "./Buttons/ImportPersonaButton";
import NewChatButton from "./Buttons/NewChatButton";
import SummarizeChatButton from "./Buttons/SummarizeChatButton";
import ExportChatButton from "./Buttons/ExportChatButton";
import DeleteChatButton from "./Buttons/DeleteChatButton";
import RenameChatButton from "./Buttons/RenameChatButton";
import TutorialStatus from "../Others/TutorialStatus";
import WorkspaceList from "../Workspace/WorkspaceList";
import AgentList from "./AgentList";
import McpServerList from "./McpServerList";
import { isFeatureEnabled } from "../../config/deployment";
import { isBrandExternalAllowed } from "../../config/brandPolicy";

// Collapse id of the "Workspace tools" group (workspaces, agents, MCP servers,
// personas and import). Open by default, so a tour into it finds its rows.
export const WORKSPACE_TOOLS_ID = "__workspace_tools__";

// One quiet navigation row: New chat's neighbours and the group toggles.
const NAV_ROW_CLASS =
  "flex min-h-9 w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-1.5 text-left text-sm text-base-content/80 transition hover:bg-base-300/50 hover:text-base-content";

export default function SidebarContent({
  localState,
  setLocalState,
  handleNewConversation,
  activeWorkspaceId = null,
  userData,
  modelsData,
}: {
  localState: any;
  setLocalState: (state: any) => void;
  handleNewConversation: (folderId?: string | null) => Promise<void>;
  /** Workspace the new-chat and import actions create their chat in. */
  activeWorkspaceId?: string | null;
  userData?: any;
  modelsData?: any;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { openModal } = useModal();
  const { t, i18n } = useTranslation();
  const { notifyError } = useToast();
  const currentConversationId = localState?.id;
  const showUsageInSidebar = useSelector(selectShowUsageInSidebar);
  const isDark = useSelector(selectDarkMode);
  const conversationSort = useSelector(selectConversationSort);
  const conversationGrouping = useSelector(selectConversationGrouping);
  const summariesEnabled = useSelector(selectConversationSummaries);
  // Advanced mode is off by default: an ordinary account sees chats, topics and
  // workspaces only; the Agents and MCP server lists stay hidden until it is on.
  const advancedMode = useSelector(selectAdvancedMode);
  const { agents: showAgents, mcpServers: showMcpServers } =
    showAdvancedSidebarSections(advancedMode, isAgentsEnabled());
  const collapsedTopicIds = useSelector(selectCollapsedTopics) ?? [];
  const chatsCollapsed = collapsedTopicIds.includes("__chats__");
  const workspaceToolsCollapsed = collapsedTopicIds.includes(WORKSPACE_TOOLS_ID);

  const { isDesktop, windowWidth } = useWindowSize();
  // Below this the sidebar is an overlay drawer (see Sidebar.jsx), which leaves
  // an anchored bubble nowhere to go — those widths keep the dialog.
  const sidebarIsDocked = windowWidth >= 1081;
  const conversations = useConversationList() || [];
  const folders = useFolderList() || [];
  const [conversationSizes, setConversationSizes] = useState<
    Record<string, number>
  >({});
  const [sizeRefresh, setSizeRefresh] = useState(0);
  const conversationIds = useMemo(
    () =>
      conversations
        .map((conversation) => conversation.id)
        .sort()
        .join("|"),
    [conversations],
  );

  useEffect(() => {
    const refresh = () => setSizeRefresh((value) => value + 1);
    window.addEventListener("chatai:message-complete", refresh);
    return () =>
      window.removeEventListener("chatai:message-complete", refresh);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (conversations.length === 0) {
      setConversationSizes({});
      return;
    }
    void Promise.all(
      conversations.map(async (conversation) => {
        const size = await getWorkspaceSize(conversation.id);
        return [conversation.id, size] as const;
      }),
    ).then((entries) => {
      if (!cancelled) setConversationSizes(Object.fromEntries(entries));
    });
    return () => {
      cancelled = true;
    };
  }, [conversationIds, sizeRefresh]);

  const conversationsWithSize = useMemo(
    () =>
      conversations.map((conversation) => ({
        ...conversation,
        storageSize: conversationSizes[conversation.id] ?? 0,
      })),
    [conversations, conversationSizes],
  );

  const orderedConversations = useMemo(
    () =>
      sortConversations(
        conversationsWithSize,
        conversationGrouping === "size" ? "size_desc" : conversationSort,
        t("conversation.untitled", { defaultValue: "Untitled Chat" }),
      ),
    [conversationsWithSize, conversationSort, conversationGrouping, t],
  );
  
  const pinnedConversations = useMemo(
    () => orderedConversations.filter((conv) => conv.pinned),
    [orderedConversations],
  );
  const groupableConversations = useMemo(
    () => orderedConversations.filter((conv) => !conv.pinned),
    [orderedConversations],
  );
  const pinnedTopics = useMemo(
    () => folders.filter((folder) => folder.pinned),
    [folders],
  );
  const unpinnedFolders = useMemo(
    () => folders.filter((folder) => !folder.pinned),
    [folders],
  );
  const pinnedTopicIds = useMemo(
    () => new Set(pinnedTopics.map((folder) => folder.id)),
    [pinnedTopics],
  );
  // Conversations inside a pinned topic are shown with that topic in the
  // pinned area, so they must not appear a second time in date buckets.
  const dateGroupableConversations = useMemo(
    () =>
      groupableConversations.filter(
        (conv) => !conv.folderId || !pinnedTopicIds.has(conv.folderId),
      ),
    [groupableConversations, pinnedTopicIds],
  );

  // have an own state of selected Conversation id to update the ui smoothly
  const [selectedConversationId, setSelectedConversationId] = useState(currentConversationId);
  const [hoveredId, setHoveredId] = useState(null);
  const [draggingConversationId, setDraggingConversationId] = useState<
    string | null
  >(null);
  // Set while a chat row is dragged out of a workspace row, so the drop can
  // detach it from that workspace.
  const [draggingWorkspaceId, setDraggingWorkspaceId] = useState<string | null>(
    null,
  );
  const [dragOverTopicId, setDragOverTopicId] = useState<string | null>(null);

  useEffect(() => {
    if (localState?.id) {
      setSelectedConversationId(currentConversationId);
    }
  }, [localState, currentConversationId]);

  // Searching happens in the Search chats dialog; the list itself is never
  // filtered, so the highlight and filter paths below stay at rest.
  const searchQuery = "";
  const normalizedSearch = searchQuery.trim().toLowerCase();
  const hasSearch = normalizedSearch.length > 0;

  const openSearch = useCallback(() => {
    openModal("searchChats", { currentId: currentConversationId });
  }, [openModal, currentConversationId]);

  const [activeMenu, setActiveMenu] = useState(null);
  const [menuPosition, setMenuPosition] = useState({ x: 0, y: 0 });
  const menuRef = useRef(null);
  const menuButtonRefs = useRef({}); // Add refs for menu buttons

  // The sticky chats header only casts a shadow while the list is scrolled
  // underneath it. At rest every sidebar section then has the same flat edge.
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const [chatsHeaderElevated, setChatsHeaderElevated] = useState(false);
  const syncChatsHeaderShadow = useCallback(() => {
    const container = scrollContainerRef.current;
    // Opening a topic or workspace row replaces this page, and with it this
    // component, so the offset is kept outside it (see ./sidebarScroll).
    rememberSidebarScroll(container);
    setChatsHeaderElevated((container?.scrollTop ?? 0) > 0);
  }, []);

  // The list is new after such a navigation. Restore the offset before paint,
  // and keep retrying while the first render still shows an empty list.
  const scrollRestorePending = useRef(true);
  useLayoutEffect(() => {
    if (!scrollRestorePending.current) return;
    if (!restoreSidebarScroll(scrollContainerRef.current)) return;
    scrollRestorePending.current = false;
    syncChatsHeaderShadow();
  });

  const visibleConversations = useMemo(() => {
    if (!hasSearch) return orderedConversations;
    return orderedConversations.filter((conv) => {
      const title =
        conv.title ||
        t("conversation.untitled", { defaultValue: "Untitled Chat" });
      return title.toLowerCase().includes(normalizedSearch);
    });
  }, [orderedConversations, hasSearch, normalizedSearch, t]);

  const conversationsByTopic = useMemo(() => {
    const grouped = new Map<string, any[]>();
    folders.forEach((folder) => grouped.set(folder.id, []));
    groupableConversations.forEach((conv) => {
      const bucket = conv.folderId ? grouped.get(conv.folderId) : undefined;
      if (bucket) bucket.push(conv);
    });
    return grouped;
  }, [groupableConversations, folders]);

  // Conversations with no topic — plus any whose topic has since disappeared,
  // so a stale folderId can never hide a conversation from the sidebar.
  const unsortedConversations = useMemo(() => {
    const known = new Set(folders.map((folder) => folder.id));
    return groupableConversations.filter(
      (conv) => !conv.folderId || !known.has(conv.folderId),
    );
  }, [groupableConversations, folders]);

  // The colour a chat wears when it is the open one: its own topic's, or the
  // unsorted bucket's slate. Every list — under a topic, in a pinned group, in
  // a date bucket, in the search results — asks this map, so the selected row
  // is never the neutral grey.
  const topicHexByConversation = useMemo(() => {
    const hexByFolder = new Map<string, string>();
    folders.forEach((folder) =>
      hexByFolder.set(folder.id, topicColor(folder).hex),
    );
    const unsortedHex = isDark ? "#94A3B8" : "#64748B";
    const map = new Map<string, string>();
    orderedConversations.forEach((conv) => {
      const hex = conv.folderId ? hexByFolder.get(conv.folderId) : undefined;
      map.set(conv.id, hex ?? unsortedHex);
    });
    return map;
  }, [orderedConversations, folders, isDark]);

  const dateGroups = useMemo(
    () => groupConversationsByDate(dateGroupableConversations),
    [dateGroupableConversations],
  );

  const creationDateGroups = useMemo(
    () => groupConversationsByCreationDate(dateGroupableConversations),
    [dateGroupableConversations],
  );

  // Date-based groupings start with every bucket collapsed when the user opens
  // them, while later chat updates keep the user's expand/collapse choices.
  const collapsedGroupingRef = useRef<string | null>(null);
  useEffect(() => {
    if (conversationGrouping === "topic") {
      collapsedGroupingRef.current = null;
      return;
    }
    const groups =
      conversationGrouping === "date" ? dateGroups : creationDateGroups;
    if (groups.length === 0) return;
    if (collapsedGroupingRef.current === conversationGrouping) return;
    const parentId =
      conversationGrouping === "date" ? DATE_TOPIC_ID : CREATED_TOPIC_ID;
    dispatch(
      collapseTopics(
        groups.map((group) => dateBucketCollapseId(parentId, group.key)),
      ),
    );
    collapsedGroupingRef.current = conversationGrouping;
  }, [
    conversationGrouping,
    dateGroups,
    creationDateGroups,
    dispatch,
  ]);

  const noSearchResults = hasSearch && visibleConversations.length === 0;

  const handleConversationDragStart = useCallback(
    (event: DragEvent<HTMLDivElement>, conversationId: string) => {
      setChatDragData(event.dataTransfer, conversationId);
      setDraggingConversationId(conversationId);
      setDraggingWorkspaceId(null);
      setDragOverTopicId(null);
    },
    [],
  );

  // A chat row inside a workspace row: the same drag, but it also remembers the
  // workspace it came from so dropping it elsewhere detaches it.
  const handleWorkspaceChatDragStart = useCallback(
    (conversationId: string, workspaceId: string) => {
      setDraggingConversationId(conversationId);
      setDraggingWorkspaceId(workspaceId);
      setDragOverTopicId(null);
    },
    [],
  );

  const handleConversationDragEnd = useCallback(() => {
    setDraggingConversationId(null);
    setDraggingWorkspaceId(null);
    setDragOverTopicId(null);
  }, []);

  const handleTopicDrop = useCallback(
    async (targetId: string) => {
      if (!draggingConversationId) return;

      const conversation = orderedConversations.find(
        (conv) => conv.id === draggingConversationId,
      );
      if (!conversation) {
        setDraggingConversationId(null);
        setDraggingWorkspaceId(null);
        setDragOverTopicId(null);
        return;
      }

      // The Unsorted row is virtual, so dropping on it clears the topic.
      const nextFolderId = targetId === UNSORTED_TOPIC_ID ? null : targetId;

      try {
        await dropConversationOnTopic({
          conversationId: draggingConversationId,
          currentFolderId: conversation.folderId ?? null,
          targetFolderId: nextFolderId,
          sourceWorkspaceId: draggingWorkspaceId,
        });
      } catch (error) {
        console.error("Failed to move conversation via drag & drop", error);
        notifyError(t("folders.error_generic"));
      } finally {
        setDraggingConversationId(null);
        setDraggingWorkspaceId(null);
        setDragOverTopicId(null);
      }
    },
    [
      orderedConversations,
      draggingConversationId,
      draggingWorkspaceId,
      notifyError,
      t,
    ],
  );

  // Dropping a chat on a workspace row attaches it. A chat dragged out of
  // another workspace moves instead of being attached to both.
  const handleWorkspaceDrop = useCallback(
    async ({
      conversationId,
      targetWorkspaceId,
      sourceWorkspaceId,
    }: {
      conversationId: string;
      targetWorkspaceId: string;
      sourceWorkspaceId: string | null;
    }) => {
      try {
        await dropConversationOnWorkspace({
          conversationId,
          targetWorkspaceId,
          sourceWorkspaceId,
        });
      } catch (error) {
        console.error("Failed to attach conversation via drag & drop", error);
        notifyError(t("workspace.attach_chat_error"));
      } finally {
        setDraggingConversationId(null);
        setDraggingWorkspaceId(null);
        setDragOverTopicId(null);
      }
    },
    [notifyError, t],
  );

  // Dropping an agent session on a workspace row attaches the session there.
  // A session dragged out of another workspace moves instead of being
  // attached to both.
  const handleWorkspaceSessionDrop = useCallback(
    async ({
      agentId,
      sessionId,
      targetWorkspaceId,
      sourceWorkspaceId,
    }: {
      agentId: string;
      sessionId: string;
      targetWorkspaceId: string;
      sourceWorkspaceId: string | null;
    }) => {
      try {
        await dropAgentSessionOnWorkspace({
          agentId,
          sessionId,
          targetWorkspaceId,
          sourceWorkspaceId,
        });
      } catch (error) {
        console.error("Failed to attach session via drag & drop", error);
        notifyError(t("workspace.attach_session_error"));
      }
    },
    [notifyError, t],
  );

  function onClose() {
    dispatch(toggleSidebar());
  }

  const [createTopicAnchor, setCreateTopicAnchor] = useState<{
    x: number;
    y: number;
  } | null>(null);

  const handleCreateFolder = (anchor: { x: number; y: number }) => {
    if (sidebarIsDocked) {
      setCreateTopicAnchor(anchor);
      return;
    }
    openModal("createFolder");
  };

  const handleRenameFolder = (folder: {
    id: string;
    name: string;
    color?: string;
    icon?: string;
  }) => {
    openModal("renameFolder", {
      folderId: folder.id,
      initialName: folder.name,
      initialColor: folder.color ?? null,
      initialIcon: folder.icon ?? null,
    });
  };

  const handleDeleteFolder = (folder: { id: string; name: string }) => {
    openModal("deleteFolder", {
      folderId: folder.id,
      folderName: folder.name,
    });
  };

  // Removing every unsorted chat deletes the chats themselves, so it goes
  // through a confirmation dialog instead of acting on the menu click.
  const handleDeleteUnsortedChats = (conversations: any[]) => {
    if (!conversations?.length) return;
    openModal("deleteUnsortedChats", {
      conversations,
      currentConversationId,
    });
  };

  const handleTogglePinned = async (conv: { id: string; pinned?: boolean }) => {
    if (!conv) return;
    try {
      await setConversationPinned(conv.id, !conv.pinned);
    } catch (error) {
      console.error("Failed to update pinned state", error);
      notifyError(t("folders.error_generic"));
    }
  };

  const handleToggleTopicPinned = async (topic: {
    id: string;
    pinned?: boolean;
  }) => {
    if (!topic) return;
    try {
      await setFolderPinned(topic.id, !topic.pinned);
    } catch (error) {
      console.error("Failed to update topic pinned state", error);
      notifyError(t("folders.error_generic"));
    }
  };

  const handleGroupingChange = (
    grouping: "topic" | "date" | "created" | "size",
  ) => {
    dispatch(setConversationGrouping(grouping));
    if (grouping === "topic" || grouping === "size") return;
    const groups = grouping === "date" ? dateGroups : creationDateGroups;
    const parentId = grouping === "date" ? DATE_TOPIC_ID : CREATED_TOPIC_ID;
    dispatch(
      collapseTopics(
        groups.map((group) => dateBucketCollapseId(parentId, group.key)),
      ),
    );
  };

  const handleMoveConversation = (conv) => {
    if (!conv) return;
    openModal("moveChat", {
      conversationId: conv.id,
      conversationTitle: conv.title || "Untitled Chat",
      currentFolderId: conv.folderId ?? null,
      folders,
      localState,
      setLocalState,
    });
  };

  const highlightText = (text?: string | null) => {
    const value =
      text ||
      t("conversation.untitled", { defaultValue: "Untitled Chat" });
    if (!hasSearch) return value;
    const escapeRegExp = (str: string) =>
      str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapeRegExp(normalizedSearch)})`, "ig");
    const parts = value.split(regex);
    return parts.map((part, index) => {
      if (part.toLowerCase() === normalizedSearch) {
        return (
          <mark
            key={`highlight-${index}`}
            className="bg-warning/30 text-base-content px-0.5 rounded-sm"
          >
            {part}
          </mark>
        );
      }
      return <span key={`text-${index}`}>{part}</span>;
    });
  };

  const handleSelectConversation = (id) => {
    if (id === currentConversationId) return;
    setSelectedConversationId(id); // update selected now for nicer user interaction
    // A chat that lives in a workspace opens its Files panel too; a plain chat has no panel.
    navigate(`/chat/${id}`, { state: { openWorkspacePanel: true } });
    if (!isDesktop) {
      onClose();
    }
  };

  const handleOpenTopic = (topicId: string) => {
    navigate(`/topic/${topicId}`);
    if (!isDesktop) {
      onClose();
    }
  };

  const handleTitleDoubleClick = (e, conv) => {
    e.stopPropagation(); // Prevent conversation selection
    e.preventDefault();

    // Only enable double-click rename on desktop
    if (!isDesktop) return;

    openModal("renameChat", {
      id: conv.id,
      currentTitle: conv.title || "Untitled Chat",
      localState: localState,
      setLocalState: setLocalState,
    });
  };

  const openMenu = (e, convId) => {
    e.stopPropagation();
    e.preventDefault();

    // Get button position first (while e.currentTarget is still valid)
    const rect = e.currentTarget.getBoundingClientRect();
    const newPosition = {
      x: rect.right + 5,
      y: rect.top - 5,
    };

    // Use functional setState to ensure we're working with the latest state
    setActiveMenu((prevActiveMenu) => {
      if (prevActiveMenu === convId) {
        // Menu is already open for this conversation, close it
        return null;
      } else {
        // Open menu for this conversation
        // Set the position that we calculated earlier
        setMenuPosition(newPosition);
        return convId;
      }
    });
  };

  const closeMenu = () => {
    setActiveMenu(null);
  };

  // Close menu when clicking outside
  useEffect(() => {
    const handleClickOutside = (event) => {
      // Check if click is on menu or any menu button
      const clickedOnMenuButton = Object.values(menuButtonRefs.current).some(
        (ref) => ref && ref.contains(event.target),
      );

      if (
        menuRef.current &&
        !menuRef.current.contains(event.target) &&
        !clickedOnMenuButton
      ) {
        closeMenu();
      }
    };

    if (activeMenu) {
      // Use a slight delay to avoid immediate firing
      setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside);
      }, 0);

      return () => {
        document.removeEventListener("mousedown", handleClickOutside);
      };
    }
  }, [activeMenu]);

  // Close menu on escape key
  useEffect(() => {
    const handleEscape = (e) => {
      if (e.key === "Escape") {
        closeMenu();
      }
    };

    if (activeMenu) {
      document.addEventListener("keydown", handleEscape);
      return () => {
        document.removeEventListener("keydown", handleEscape);
      };
    }
  }, [activeMenu]);

  const renderConversationRow = (conv, options = {}) => {
    if (!conv) return null;
    const id = conv.id;
    const isActive = id === selectedConversationId;
    const isHovered = hoveredId === id;
    const isMenuOpen = activeMenu === id;
    const isDragging = draggingConversationId === id;
    const summary = summariesEnabled ? (conv.summary ?? "").trim() : "";
    const showSummary = summary.length > 0;
    const showCreated = options.showCreated === true;
    const showDateModified = options.showModified === true;
    const leadingDash = options.leadingDash === true;
    // A chat listed under a topic or a workspace takes that group's colour, so
    // its selected state is a tint of the group, never the neutral grey. It
    // also runs edge to edge between the group's two coloured rules.
    const accentHex = options.accentHex ?? topicHexByConversation.get(id);
    // A row inside a topic's or a workspace's four-pixel rails runs edge to
    // edge between them; nowhere else has rules to sit between.
    const flush = options.flush === true;
    const accentStyle = accentHex
      ? options.neutral
        ? {
            // Chats under Unsorted Chats follow that group's near-transparent scale.
            "--chat-tint": neutralRowTint(isDark, { active: true, chat: true }),
            "--chat-tint-hover": neutralRowTint(isDark, {
              hover: true,
              chat: true,
            }),
          }
        : {
            "--chat-tint": chatRowTint(accentHex, isDark, { active: true }),
            "--chat-tint-hover": chatRowTint(accentHex, isDark, { hover: true }),
          }
      : undefined;
    const showDates =
      !showCreated &&
      (showDateModified || (isActive && options.showMetadata !== false));
    const modifiedTimestamp = conv.lastModified ?? conv.createdAt;
    const modified = showDateModified
      ? formatModifiedTime(modifiedTimestamp, i18n.language)
      : formatRelativeTime(modifiedTimestamp, i18n.language);
    const storageSize = conv.storageSize ?? conversationSizes[id] ?? 0;
    const storageLabel = storageSize > 0 ? formatBytes(storageSize) : "";
    const metadata = [
      showDates ? t("folders.modified", { date: modified }) : "",
      storageLabel,
    ]
      .filter(Boolean)
      .join(" · ");

    return (
      <ShortcutTooltip
        key={id}
        label={summary}
        position="right"
        enterDelay={350}
        multiline
        disabled={!showSummary}
        containerClassName="block w-full"
      >
        <div
          onClick={() => handleSelectConversation(id)}
          draggable
          onMouseEnter={() => setHoveredId(id)}
          onMouseLeave={() => setHoveredId(null)}
          onDragStart={(event) => handleConversationDragStart(event, id)}
          onDragEnd={handleConversationDragEnd}
          className={`sidebar-wrapper group relative px-2 py-1 touch-manipulation border border-transparent ${
            flush ? "-mx-2" : ""
          } ${flush || isActive ? "" : "rounded-xl"} ${
            isActive
              ? accentHex
                ? "bg-[var(--chat-tint)] text-base-content"
                : "bg-base-300/60 text-base-content"
              : accentHex
                ? "text-base-content hover:bg-[var(--chat-tint-hover)] transition-all duration-100"
                : "text-base-content hover:bg-base-300/50 transition-all duration-100"
          } ${isDragging ? "border-accent/60 bg-accent/10 dark:bg-accent/20" : ""}`}
          data-current={isActive ? "true" : "false"}
          style={{
            WebkitTapHighlightColor: "transparent",
            minHeight: "16px",
            ...accentStyle,
          }}
        >
          {isActive && (
            <span
              aria-hidden="true"
              className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-accent"
            />
          )}
          {/* Title container */}
          <div className="flex items-center h-full w-full group">
            {leadingDash && (
              // Sits exactly where a topic's collapse button sits: that row has
              // px-1 plus the button's p-1, this row has px-2, so the slot is
              // pulled 4px left and keeps the same 20px footprint.
              <span
                aria-hidden="true"
                className="-ml-1 mr-2 flex h-5 w-5 shrink-0 select-none items-center justify-center text-xs leading-none text-base-content/50"
              >
                -
              </span>
            )}
            {!leadingDash && !flush && (
              <Chat
                size={14}
                aria-hidden="true"
                className="mr-2 shrink-0 text-base-content/50"
              />
            )}
            <div
              className="flex-1 overflow-hidden min-w-0"
              title={showSummary ? undefined : conv.title || "Untitled Chat"}
              onDoubleClick={(e) => handleTitleDoubleClick(e, conv)}
              style={{ cursor: isDesktop ? "text" : "pointer" }}
            >
              <div className="flex items-center gap-2">
                <div className="truncate text-xs leading-relaxed cursor-pointer flex-1">
                  {highlightText(conv.title)}
                </div>
                {showCreated && conv.createdAt ? (
                  <span className="shrink-0 text-[10px] leading-tight text-base-content/70">
                    {formatCompactDate(conv.createdAt, i18n.language)}
                  </span>
                ) : null}
              </div>
              {metadata && (
                <div
                  className="truncate text-[10px] leading-tight text-base-content/70"
                  title={
                    storageSize > 0
                      ? t("folders.storage_size", {
                          size: formatBytes(storageSize),
                        })
                      : undefined
                  }
                >
                  {metadata}
                </div>
              )}
            </div>

            {/* Dropdown Menu Button */}
            <div
              className={`transition-opacity duration-200 ${
                window.innerWidth < 1024 || isHovered || isActive || isMenuOpen
                  ? "opacity-100"
                  : "opacity-0"
              } group-hover:opacity-100`}
            >
              <button
                ref={(el) => (menuButtonRefs.current[id] = el)}
                onClick={(e) => openMenu(e, id)}
                data-guide="conversation-menu"
                className={`p-1.5 hover:bg-base-300 rounded-lg transition-all duration-200 touch-manipulation flex items-center justify-center 
                  hover:scale-110 active:scale-95 cursor-pointer`}
                style={{
                  WebkitTapHighlightColor: "transparent",
                }}
              >
                <OverflowMenuVertical size={16} className="text-base-content/70" />
              </button>
            </div>
          </div>
        </div>
      </ShortcutTooltip>
    );
  };

  const activeConversation = orderedConversations.find(
    (conv) => conv.id === activeMenu,
  );

  // Shared by the pinned section and the chats list; each renders its own half.
  const topicListProps = {
    topics: unpinnedFolders,
    pinnedTopics,
    pinnedConversations,
    conversationsByTopic,
    unsortedConversations,
    sizeConversations: dateGroupableConversations,
    onCreateTopic: handleCreateFolder,
    onRenameTopic: handleRenameFolder,
    onDeleteTopic: handleDeleteFolder,
    onToggleTopicPinned: handleToggleTopicPinned,
    onDeleteUnsortedChats: handleDeleteUnsortedChats,
    onOpenTopic: handleOpenTopic,
    draggingConversationId,
    dragOverTopicId,
    onDragEnterTopic: setDragOverTopicId,
    onDragLeaveTopic: (topicId: string) =>
      setDragOverTopicId((current) => (current === topicId ? null : current)),
    onDropTopic: handleTopicDrop,
    renderConversationRow,
    dateGroups,
    creationDateGroups,
    isDark,
    grouping: conversationGrouping,
  };

  return (
    <div
      className="flex flex-col select-none h-full w-full transition-all duration-200 ease-in-out"
      style={{
        WebkitTapHighlightColor: "transparent",
      }}
    >
      {/* The desktop app header carries the brand and the panel toggle; the
          drawer below that breakpoint keeps its own close control. */}
      {!isDesktop && (
        <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-1">
          <AiServicesMenu compact />
          <ShortcutTooltip
            label={t("sidebar.close_sidebar")}
            position="left"
            enterDelay={150}
          >
            <button
              type="button"
              onClick={onClose}
              aria-label={t("sidebar.close_sidebar")}
              className="btn btn-ghost btn-sm btn-square text-base-content/60 hover:text-base-content"
            >
              <ChevronLeft size={18} />
            </button>
          </ShortcutTooltip>
        </div>
      )}

      <div className="flex flex-col gap-0.5 px-3 pt-3 pb-1">
        <NewChatButton
          topicId={localState?.folderId}
          variant={"sidebar"}
          onNewConversation={handleNewConversation}
        />
        <button
          type="button"
          onClick={openSearch}
          data-guide="search-chats"
          aria-label={t("folders.search_label")}
          className={NAV_ROW_CLASS}
        >
          <Search size={16} className="shrink-0 text-base-content/60" />
          <span className="truncate">{t("shell.search_chats")}</span>
        </button>
        {isFeatureEnabled("meta_chat") && (
          <Tooltip text={t("meta_chat.help_tooltip")}>
            <button
              type="button"
              onClick={() => navigate("/meta")}
              data-guide="meta-chat"
              className={`${NAV_ROW_CLASS} ${
                location.pathname === "/meta" ? "bg-accent/10 !text-accent" : ""
              }`}
            >
              <ChattyLogo className="h-4 w-4 shrink-0" />
              <span className="min-w-0 truncate">{t("meta_chat.help_label")}</span>
            </button>
          </Tooltip>
        )}
      </div>

      <div className="flex-1 flex flex-col overflow-hidden">
        {isFeatureEnabled("tutorials") && (
          <div className="px-3 pb-1">
            <TutorialStatus />
          </div>
        )}
        <div
          ref={scrollContainerRef}
          onScroll={syncChatsHeaderShadow}
          data-guide="sidebar-list"
          className="flex-1 overflow-y-auto overflow-x-hidden"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {!hasSearch && (
            <PinnedSection
              chatCount={pinnedTopics.length + pinnedConversations.length}
              showAgents={showAgents}
            >
              <TopicList {...topicListProps} variant="pinned" />
              {isFeatureEnabled("workspaces") && (
                <WorkspaceList
                  variant="pinned"
                  draggingConversationId={draggingConversationId}
                  onChatDragStart={handleWorkspaceChatDragStart}
                  onChatDragEnd={handleConversationDragEnd}
                  onChatDrop={handleWorkspaceDrop}
                  onSessionDrop={handleWorkspaceSessionDrop}
                />
              )}
              {showAgents && <AgentList variant="pinned" />}
            </PinnedSection>
          )}
          <div
            className={`sticky top-0 z-20 bg-base-200 px-3 ${SECTION_TOP} ${
              chatsCollapsed && !hasSearch ? SECTION_BOTTOM : "pb-0"
            } ${
              chatsHeaderElevated
                ? "shadow-[0_2px_6px_rgba(15,23,42,0.08)] dark:shadow-[0_2px_6px_rgba(0,0,0,0.5)]"
                : ""
            }`}
          >
          <div className="-mx-2 mb-0.5 flex min-h-8 items-center gap-1 rounded-lg px-2 py-1">
            <button
              type="button"
              onClick={() => dispatch(toggleTopic("__chats__"))}
              className="flex min-w-0 flex-1 cursor-pointer items-center gap-1 rounded-md text-left text-xs font-medium text-base-content/50 transition hover:text-base-content"
              aria-expanded={!chatsCollapsed}
            >
              <ChevronDown
                size={12}
                className={`shrink-0 transition-transform ${chatsCollapsed ? "-rotate-90" : ""}`}
              />
              <span className="truncate">{t("shell.recent_chats")}</span>
            </button>
            <span className="text-[11px] font-normal tabular-nums text-base-content/35">
              {conversations.length}
            </span>
            {!(chatsCollapsed && !hasSearch) && (
            <div className="flex items-center gap-1">
              <Popover className="relative">
                <PopoverButton
                  aria-label={t("folders.sort_label")}
                  title={t("folders.sort_label")}
                  data-guide="sort-chats"
                  className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-base-content/60 transition hover:bg-base-300/50 hover:text-base-content"
                >
                  {conversationGrouping === "date" ? (
                    <Calendar size={16} />
                  ) : conversationGrouping === "created" ? (
                    <SortAscending size={16} />
                  ) : (
                    <FolderTree size={16} />
                  )}
                </PopoverButton>
                <PopoverPanel
                  anchor={{ to: "bottom end", gap: 4, padding: 8 }}
                  role="menu"
                  aria-label={t("folders.sort_label")}
                  data-guide="sort-menu"
                  className="z-50 w-64 rounded-xl border border-base-300 bg-base-100 p-1 shadow-lg"
                >
                  {({ close }) => (
                    <>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={conversationGrouping === "topic"}
                        onClick={() => {
                          handleGroupingChange("topic");
                          close();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-base-content/80 transition hover:bg-base-300/50"
                      >
                        <FolderTree size={14} className="shrink-0" />
                        <span className="flex-1 truncate">
                          {t("folders.sort_by_topic")}
                        </span>
                        {conversationGrouping === "topic" && (
                          <Checkmark
                            size={14}
                            className="shrink-0 text-accent"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={conversationGrouping === "date"}
                        onClick={() => {
                          handleGroupingChange("date");
                          close();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-base-content/80 transition hover:bg-base-300/50"
                      >
                        <Calendar size={14} className="shrink-0" />
                        <span className="flex-1 truncate">
                          {t("folders.sort_by_date")}
                        </span>
                        {conversationGrouping === "date" && (
                          <Checkmark
                            size={14}
                            className="shrink-0 text-accent"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={conversationGrouping === "created"}
                        onClick={() => {
                          handleGroupingChange("created");
                          close();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-base-content/80 transition hover:bg-base-300/50"
                      >
                        <SortAscending size={14} className="shrink-0" />
                        <span className="flex-1 truncate">
                          {t("folders.sort_by_created")}
                        </span>
                        {conversationGrouping === "created" && (
                          <Checkmark
                            size={14}
                            className="shrink-0 text-accent"
                          />
                        )}
                      </button>
                      <button
                        type="button"
                        role="menuitemradio"
                        aria-checked={conversationGrouping === "size"}
                        onClick={() => {
                          handleGroupingChange("size");
                          close();
                        }}
                        className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs text-base-content/80 transition hover:bg-base-300/50"
                      >
                        <DataBase size={14} className="shrink-0" />
                        <span className="flex-1 truncate">
                          {t("folders.sort_by_size")}
                        </span>
                        {conversationGrouping === "size" && (
                          <Checkmark
                            size={14}
                            className="shrink-0 text-accent"
                          />
                        )}
                      </button>
                    </>
                  )}
                </PopoverPanel>
              </Popover>
              <button
                type="button"
                onClick={() =>
                  openModal("organizeChats", {
                    conversations,
                    folders,
                    localState,
                    setLocalState,
                  })
                }
                data-guide="sort-organize"
                className="flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md text-base-content/60 transition hover:bg-base-300/50 hover:text-base-content"
                aria-label={t("sorter.button")}
                title={t("sorter.button")}
              >
                <ArrangeHorizontal size={16} />
              </button>
            </div>
            )}
          </div>
        </div>

          {/* Conversations, grouped by topic */}
          {(!chatsCollapsed || hasSearch) && (
          <div className="pl-3 pr-2 pb-1 space-y-1">
            {hasSearch ? (
              <div className="space-y-1">
                {noSearchResults ? (
                  <div className="text-center text-xs text-base-content/70 py-4">
                    <Trans
                      i18nKey="folders.search_no_results"
                      values={{ query: searchQuery }}
                    />
                  </div>
                ) : (
                  visibleConversations.map((conv) => renderConversationRow(conv))
                )}
              </div>
            ) : (
              <TopicList {...topicListProps} />
            )}
          </div>
          )}
          {!hasSearch && (
            <div className={`px-3 ${SECTION_TOP}`} data-guide="workspace-tools">
              <div className="mb-2 border-t border-base-300" />
              <button
                type="button"
                onClick={() => dispatch(toggleTopic(WORKSPACE_TOOLS_ID))}
                aria-expanded={!workspaceToolsCollapsed}
                className={NAV_ROW_CLASS}
              >
                <Grid size={16} className="shrink-0 text-base-content/60" />
                <span className="min-w-0 flex-1 truncate">{t("shell.workspace_tools")}</span>
                <ChevronDown
                  size={14}
                  className={`shrink-0 text-base-content/50 transition-transform ${
                    workspaceToolsCollapsed ? "-rotate-90" : ""
                  }`}
                />
              </button>
            </div>
          )}
          {!hasSearch && !workspaceToolsCollapsed && (
            <>
              {isFeatureEnabled("workspaces") && (
                <WorkspaceList
                  draggingConversationId={draggingConversationId}
                  onChatDragStart={handleWorkspaceChatDragStart}
                  onChatDragEnd={handleConversationDragEnd}
                  onChatDrop={handleWorkspaceDrop}
                  onSessionDrop={handleWorkspaceSessionDrop}
                />
              )}
              {showMcpServers &&
                isFeatureEnabled("mcp_servers") &&
                isBrandExternalAllowed("mcp") && (
                <>
                  {showAgents && <AgentList />}
                  <McpServerList />
                </>
              )}
              <div className="flex flex-col gap-0.5 px-3 pt-2 pb-2">
                <ImportPersonaButton
                  topicId={localState?.folderId}
                  workspaceId={activeWorkspaceId}
                  variant={"row"}
                />
                <ImportChatButton
                  topicId={localState?.folderId}
                  workspaceId={activeWorkspaceId}
                  variant={"row"}
                />
              </div>
            </>
          )}
        </div>

        {/* Pinned footer: the user block */}
        <div className="mx-2 my-1.5 border-t border-base-300" />
        <div className="pb-3">
          <div className="mx-1 flex flex-col gap-1.5">
            {showUsageInSidebar && userData && (
              <SidebarUsageSummary
                data={userData}
                onOpenUsage={() =>
                  openModal("userSettings", {
                    localState,
                    userData,
                    modelsData,
                    initialTab: "usage",
                  })
                }
              />
            )}
            <SidebarUserCard
              localState={localState}
              userData={userData}
              modelsData={modelsData}
            />
          </div>
        </div>
      </div>

      <TopicCreateBubble
        isOpen={createTopicAnchor !== null}
        onClose={() => setCreateTopicAnchor(null)}
        anchor={createTopicAnchor ?? { x: 0, y: 0 }}
      />

      {/* MENU RENDERED OUTSIDE - PORTAL STYLE */}
      {activeMenu && (
        <div
          ref={menuRef}
          className="fixed w-40 rounded-lg shadow-2xl ring-1 ring-black/10 dark:ring-white/10 border border-base-300"
          style={{
            left: `${menuPosition.x}px`,
            top: `${menuPosition.y}px`,
            zIndex: 999999,
            backgroundColor: "rgb(255, 255, 255)",
          }}
        >
          {/* Solid background overlay to hide text */}
          <div
            className="absolute inset-0 bg-base-100 rounded-lg"
            style={{ zIndex: -1 }}
          />

          <div className="p-1 bg-base-100 rounded-lg relative">
            {/* Pin/unpin chat menu item */}
            {activeConversation && (
              <button
                data-guide="pin-chat-menu-item"
                onClick={(e) => {
                  e.stopPropagation();
                  handleTogglePinned(activeConversation);
                  closeMenu();
                }}
                className="group flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs font-medium text-base-content transition-colors hover:bg-base-300"
              >
                {activeConversation.pinned ? (
                  <PinFilled size={14} />
                ) : (
                  <Pin size={14} />
                )}
                {activeConversation.pinned
                  ? t("folders.unpin_action")
                  : t("folders.pin_action")}
              </button>
            )}
            {/* Rename chat menu item */}
            <RenameChatButton
              localState={localState}
              setLocalState={setLocalState}
              variant={"menu"}
              closeMenu={closeMenu}
              convId={activeMenu}
              conversations={orderedConversations}
            />
            {/* Move chat menu item */}
            <button
              onClick={(e) => {
                e.stopPropagation();
                const conv = orderedConversations.find((c) => c.id === activeMenu);
                if (conv) {
                  handleMoveConversation(conv);
                  closeMenu();
                }
              }}
              className="group flex w-full cursor-pointer items-center gap-2 rounded-md px-2 py-2 text-xs font-medium text-base-content transition-colors hover:bg-base-300"
            >
              <FolderMoveTo size={14} />
              <Trans i18nKey="folders.move_action" />
            </button>

            {/* Export chat menu item */}
            <ExportChatButton
              localState={localState}
              setLocalState={setLocalState}
              variant={"menu"}
              closeMenu={closeMenu}
              convId={activeMenu}
            />

            {/* Summarize chat menu item - only if active chat */}
            {localState.id == activeMenu && (
              <SummarizeChatButton
                variant={"menu"}
                localState={localState}
                setLocalState={setLocalState}
                closeMenu={closeMenu}
              />
            )}
            
            {/* Delete chat menu item */}
            <DeleteChatButton
              localState={localState}
              setLocalState={setLocalState}
              variant={"menu"}
              closeMenu={closeMenu}
              convId={activeMenu}
              conversations={orderedConversations}
            />
          </div>
        </div>
      )}
    </div>
  );
}
