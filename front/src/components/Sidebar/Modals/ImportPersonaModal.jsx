import React, { useState, useEffect } from "react";
import { Trans } from "react-i18next";
import { useNavigate } from "react-router";
import BaseModal from "../../../modals/BaseModal";
import { useImportConversation } from "../../../hooks/useImportConversation";
import i18n from "../../../i18n";
import {
  PERSONA_REPO,
  isIgnoredPersonaFolder,
} from "../../../utils/personaCatalog";
import { useToast } from "../../../hooks/useToast";
import {
  Folder,
  FolderOpen,
  Bot,
  GraduationCap,
  Menu,
} from "lucide-react";

export default function ImportPersonaModal({
  isOpen,
  onClose,
  onFileSelect,
  onError,
  repoOwner = PERSONA_REPO.owner,
  repoName = PERSONA_REPO.name,
  branch = PERSONA_REPO.branch,
  topicId = null,
  workspaceId = null,
}) {
  const [selectedPath, setSelectedPath] = useState(null);
  const [rootContents, setRootContents] = useState({ folders: [], files: [] });
  const [currentFolderContents, setCurrentFolderContents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingFolder, setLoadingFolder] = useState(false);
  const [error, setError] = useState(null);
  const [folderStructure, setFolderStructure] = useState({});
  const [sidebarOpen, setSidebarOpen] = useState(true);

  const { notifySuccess, notifyError } = useToast();
  const importConversation = useImportConversation();
  const navigate = useNavigate();

  // Fetch root contents and organize into folders and files
  const fetchRootContents = async () => {
    setLoading(true);
    setError(null);

    try {
      const url = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/?ref=${branch}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`);
      }

      const data = await response.json();

      // Filter & categorize
      const folders = [];
      const files = [];

      for (const item of data) {
        if (
          item.name.toLowerCase().includes("license") ||
          item.name.toLowerCase().includes("readme")
        )
          continue;

        if (item.type === "dir") {
          if (!isIgnoredPersonaFolder(item.name)) folders.push(item);
        } else if (
          item.type === "file" &&
          item.name.toLowerCase().endsWith(".json")
        ) {
          // Fetch file metadata
          try {
            const resp = await fetch(item.download_url);
            if (resp.ok) {
              const text = await resp.text();
              const cleaned = text.replace(/,(\s*[}$])/g, "$1");
              const parsed = JSON.parse(cleaned);
              const course = parsed?.course && typeof parsed.course === "object";
              files.push({
                ...item,
                course,
                courseId: course ? String(parsed.course.id || "").trim() : "",
                title: parsed.title || item.name.replace(".json", ""),
                subtitle: course
                  ? `${i18n.t("course.badge")} • ${
                      parsed.subtitle || parsed.title || item.name
                    }`
                  : parsed.subtitle ||
                    `Configuration • ${formatFileSize(item.size)}`,
              });
            } else {
              files.push({
                ...item,
                title: item.name.replace(".json", ""),
                subtitle: `Configuration • ${formatFileSize(item.size)}`,
              });
            }
          } catch {
            files.push({
              ...item,
              title: item.name.replace(".json", ""),
              subtitle: `Configuration • ${formatFileSize(item.size)}`,
            });
          }
        }
      }

      // Sort alphabetically
      folders.sort((a, b) => a.name.localeCompare(b.name));
      files.sort((a, b) =>
        (a.title || a.name).localeCompare(b.title || b.name)
      );

      setRootContents({ folders, files });
    } catch (err) {
      setError(err.message);
      setRootContents({ folders: [], files: [] });
    } finally {
      setLoading(false);
    }
  };

  // Fetch folder contents
  const fetchFolderContents = async (path) => {
    setLoadingFolder(true);
    setError(null);

    try {
      const url = `https://api.github.com/repos/${repoOwner}/${repoName}/contents/${path}?ref=${branch}`;
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch: ${response.status}`);
      }

      const data = await response.json();

      // Filter and process files
      const files = [];

      for (const item of data) {
        if (item.type === "file" && item.name.toLowerCase().endsWith(".json")) {
          // Fetch file metadata
          try {
            const resp = await fetch(item.download_url);
            if (resp.ok) {
              const text = await resp.text();
              const cleaned = text.replace(/,(\s*[}$])/g, "$1");
              const parsed = JSON.parse(cleaned);
              const course = parsed?.course && typeof parsed.course === "object";
              files.push({
                ...item,
                course,
                courseId: course ? String(parsed.course.id || "").trim() : "",
                title: parsed.title || item.name.replace(".json", ""),
                subtitle: course
                  ? `${i18n.t("course.badge")} • ${
                      parsed.subtitle || parsed.title || item.name
                    }`
                  : parsed.subtitle ||
                    `Configuration • ${formatFileSize(item.size)}`,
              });
            } else {
              files.push({
                ...item,
                title: item.name.replace(".json", ""),
                subtitle: `Configuration • ${formatFileSize(item.size)}`,
              });
            }
          } catch {
            files.push({
              ...item,
              title: item.name.replace(".json", ""),
              subtitle: `Configuration • ${formatFileSize(item.size)}`,
            });
          }
        }
      }

      files.sort((a, b) =>
        (a.title || a.name).localeCompare(b.title || b.name)
      );
      setCurrentFolderContents(files);

      // Cache the folder contents
      setFolderStructure((prev) => ({
        ...prev,
        [path]: files,
      }));
    } catch (err) {
      setError(err.message);
      setCurrentFolderContents([]);
    } finally {
      setLoadingFolder(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchRootContents();
    }
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) {
      setSelectedPath(null);
      setRootContents({ folders: [], files: [] });
      setCurrentFolderContents([]);
      setFolderStructure({});
      setError(null);
      setSidebarOpen(false);
    }
  }, [isOpen]);

  const handleFolderClick = (folder) => {
    // If clicking the same folder, toggle visibility
    if (selectedPath === folder.path) {
      setSelectedPath(null);
      setCurrentFolderContents([]);
    } else {
      setSelectedPath(folder.path);
      setSidebarOpen(false); // Close sidebar on mobile after selection

      // Fetch contents if not cached
      if (!folderStructure[folder.path]) {
        fetchFolderContents(folder.path);
      } else {
        setCurrentFolderContents(folderStructure[folder.path]);
      }
    }
  };

  const handleFileImport = async (file) => {
    try {
      setLoading(true);
      const resp = await fetch(file.download_url);
      if (!resp.ok) {
        throw new Error(
          resp.status >= 500
            ? "Server Error: Please try again later."
            : "Client Error: The provided link might be incorrect."
        );
      }
      const rawText = await resp.text();
      const cleaned = rawText.replace(/,(\s*[}$])/g, "$1");
      const parsed = JSON.parse(cleaned);

      const courseId = String(parsed?.course?.id || file.courseId || "").trim();
      if (courseId) {
        onClose();
        navigate(`/course/${courseId}`);
        return;
      }

      await importConversation(parsed, false, topicId, {
        workspaceId,
        persona: {
          title: parsed?.title || file.title,
          description:
            parsed?.subtitle || parsed?.description || file.subtitle || "",
          category:
            typeof file.path === "string"
              ? file.path.split("/").slice(0, -1).join("/")
              : "",
          path: file.path,
        },
      });
      onClose();
    } catch (err) {
      console.error("Import error:", err);
      if (onError) onError("Failed to import persona");
    } finally {
      setLoading(false);
    }
  };

  const handleInsertFromClipboard = async () => {
    try {
      if (!navigator?.clipboard?.readText) {
        throw new Error("Clipboard API not available in this context.");
      }
      setLoading(true);
      const raw = await navigator.clipboard.readText();
      if (!raw?.trim()) throw new Error("Clipboard is empty.");

      const cleaned = raw.replace(/,(\s*[}$])/g, "$1");
      let parsed;
      try {
        parsed = JSON.parse(cleaned);
      } catch {
        throw new Error(
          i18n.t("persona.importFromClipboardErrorInvalidJson")
        );
      }
      try {
        await importConversation(parsed, false, topicId, {
          workspaceId,
          persona: {
            title: parsed?.title,
            description: parsed?.subtitle || parsed?.description || "",
          },
        });
      } catch (err) {
        console.error("Import error:", err);
        throw new Error(
          i18n.t("persona.importFromClipboardErrorInvalidPersona")
        );
      }

      onClose();
    } catch (err) {
      console.error("Clipboard import error:", err);
      const msg = err?.message || "Failed to import persona from clipboard.";
      onError
        ? onError(msg)
        : notifyError(
            i18n.t("persona.importFromClipboardErrorInvalidJson")
          );
    } finally {
      setLoading(false);
    }
  };

  const formatFileSize = (bytes) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const renderSidebarFile = (file) => {
    const Icon = file.course ? GraduationCap : Bot;
    return (
      <div
        key={file.sha}
        onClick={() => handleFileImport(file)}
        className="flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 cursor-pointer transition-colors hover:bg-base-300/50 group"
      >
        <Icon
          className="w-4 h-4 flex-shrink-0 text-base-content/50"
        />
        <span className="text-sm text-base-content truncate flex-1">
          {file.title || file.name.replace(".json", "")}
        </span>
      </div>
    );
  };

  const renderContentGrid = () => {
    if (loadingFolder) {
      return (
        <div className="flex items-center justify-center h-full">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-base-content/40"></div>
        </div>
      );
    }

    if (!selectedPath) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-base-content/70">
          <Folder className="w-16 h-16 mb-4 text-base-content/30" />
          <p className="text-sm font-medium">
            <Trans i18nKey="persona.selectFolder" />
          </p>
          <p className="text-xs mt-2 text-center px-4">
            <Trans i18nKey="persona.selectFolderDescription" />
          </p>
        </div>
      );
    }

    if (currentFolderContents.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center h-full text-base-content/70">
          <FolderOpen className="w-16 h-16 mb-4 text-base-content/30" />
          <p className="text-sm">
            <Trans i18nKey="persona.emptyFolder" />
          </p>
        </div>
      );
    }

    return (
      <div
        data-guide="persona-files"
        className="grid grid-cols-1 gap-2 p-4 sm:grid-cols-2 md:grid-cols-3"
      >
        {currentFolderContents.map((file) => (
          <div
            key={file.sha}
            onClick={() => handleFileImport(file)}
            className="flex cursor-pointer items-start gap-3 rounded-xl border border-base-300 p-3 text-left transition-colors hover:border-base-content/20 hover:bg-base-200"
          >
            {file.course ? (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/60"><GraduationCap className="h-4 w-4" /></span>
            ) : (
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-base-200 text-base-content/60"><Bot className="h-4 w-4" /></span>
            )}
            <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-base-content line-clamp-2">
              {file.title}
            </p>
            {file.course && (
              <span
                data-guide="persona-course-badge"
                className="badge badge-ghost badge-sm mt-1"
              >
                {i18n.t("course.badge")}
              </span>
            )}
            <p className="text-xs text-base-content/50 mt-0.5 line-clamp-2">
              {file.subtitle}
            </p>
            </div>
          </div>
        ))}
      </div>
    );
  };

  return (
    <BaseModal
      isOpen={isOpen}
      onClose={onClose}
      titleNode={
        <>
          <Trans i18nKey="persona.personaLibrary" />
          <span className="mt-0.5 block text-xs font-normal text-base-content/50">
            <Trans i18nKey="persona.browsePersonas" />
          </span>
        </>
      }
      maxWidth="max-w-4xl"
      contentClassName="flex flex-col border-t border-base-300"
    >
      {/* Mobile: the category list slides in over the content */}
      <div className="flex items-center border-b border-base-300 px-3 py-2 sm:hidden">
        <button
          type="button"
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="btn btn-ghost btn-sm gap-2 text-base-content/70"
          aria-expanded={sidebarOpen}
        >
          <Menu className="w-4 h-4" />
          <Trans i18nKey="persona.categories" />
        </button>
      </div>

      {/* Main Content Area */}
      <div className="flex h-[400px] sm:h-[450px] relative overflow-hidden">
        {/* Sidebar */}
        <div
          className={`
          ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}
          sm:translate-x-0 transition-transform duration-200 ease-in-out
          absolute sm:relative z-50 sm:z-auto
          w-56 sm:w-60 h-full
          border-r border-base-300
          bg-base-200
          overflow-y-auto
        `}
        >
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-base-content/40"></div>
            </div>
          ) : (
            <div className="p-2">
              {/* Folders Section */}
              <div className="mb-4" data-guide="persona-categories">
                <h3 className="mb-1 px-2.5 text-xs font-medium text-base-content/50">
                  <Trans i18nKey="persona.categories" />
                </h3>
                {rootContents.folders.map((folder) => (
                  <div
                    key={folder.sha}
                    onClick={() => handleFolderClick(folder)}
                    data-guide={
                      folder.name.toLowerCase() === "courses"
                        ? "persona-courses"
                        : undefined
                    }
                    className={`flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 cursor-pointer transition-colors ${
                      selectedPath === folder.path
                        ? "bg-base-300 text-base-content"
                        : "text-base-content/80 hover:bg-base-300/50"
                    }`}
                  >
                    {selectedPath === folder.path ? (
                      <FolderOpen className="w-4 h-4 text-base-content/60 flex-shrink-0" />
                    ) : (
                      <Folder className="w-4 h-4 text-base-content/50 flex-shrink-0" />
                    )}
                    <span className="text-sm capitalize truncate flex-1">
                      {folder.name}
                    </span>
                  </div>
                ))}
              </div>

              {/* Direct Files Section */}
              {rootContents.files.length > 0 && (
                <div data-guide="persona-quick-import">
                  <h3 className="mb-1 px-2.5 text-xs font-medium text-base-content/50">
                    <Trans i18nKey="persona.quickImport" />
                  </h3>
                  {rootContents.files.map(renderSidebarFile)}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Content Area */}
        <div className="flex-1 bg-base-100 overflow-y-auto relative">
          {/* Mobile Sidebar Overlay - only on content area */}
          {sidebarOpen && (
            <div
              className="sm:hidden absolute inset-0 bg-black/30 z-40"
              onClick={() => setSidebarOpen(false)}
            />
          )}
          {renderContentGrid()}
        </div>
      </div>

      {/* Footer */}
      <div className="px-4 sm:px-5 py-3 border-t border-base-300">
        <div className="flex flex-col sm:flex-row justify-between items-center gap-2">
          <div className="flex gap-3">
            <button
              onClick={handleInsertFromClipboard}
              disabled={loading}
              className="btn btn-sm"
            >
              <Trans i18nKey="persona.importFromClipboard" />
            </button>
            <button
              onClick={() =>
                window.open(
                  `https://github.com/${repoOwner}/${repoName}`,
                  "_blank"
                )
              }
              className="btn btn-ghost btn-sm"
            >
              <Trans i18nKey="persona.createOwn" />
            </button>
          </div>
          <p className="text-xs text-base-content/50">
            <Trans
              i18nKey="persona.categoryCount"
              values={{
                folders: rootContents.folders.length,
                files: rootContents.files.length,
              }}
            />
          </p>
        </div>
      </div>
    </BaseModal>
  );
}
