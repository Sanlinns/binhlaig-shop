"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  ArrowUp,
  Check,
  Cloud,
  CloudAlert,
  Copy,
  Eye,
  FileText,
  LayoutDashboard,
  LoaderCircle,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Search,
  Smile,
  Trash2,
  X,
  NotebookPen,
  RefreshCw,
  ImagePlus,
  Share2,
  UserRound,
  LockKeyhole,
  CalendarDays,
  Inbox,
} from "lucide-react";

import NoteMarkdown from "./NoteMarkdown";

import NoteImageUploader from "./NoteImageUploader";

import NoteShareDialog from "./NoteShareDialog";

import type {
  Note,
  NoteImage,
  NoteViewMode,
  SaveStatus,
} from "@/lib/notes/types";

/* =========================================
   TYPES
========================================= */

type Props = {
  initialNotes: Note[];
};

type DialogMode =
  | "create"
  | "rename"
  | "delete"
  | null;

type NoteFilter =
  | "ALL"
  | "PRIVATE"
  | "PUBLIC_SHARE";

/* =========================================
   CONFIGURATION
========================================= */

const SIDEBAR_KEY =
  "binhlaig_notes_sidebar_v3";

const VIEW_KEY =
  "binhlaig_notes_view_v3";

const MAX_CONTENT_LENGTH = 100000;

const AUTO_SAVE_DELAY = 400;

const AUTO_REFRESH_INTERVAL = 30000;

const EMOJIS = [
  "✅", "❌", "⭐", "🔥", "❤️",
  "📌", "📍", "📝", "📚", "📊",
  "💰", "💵", "💳", "🏦", "🪙",
  "📦", "🛒", "🏪", "🚚", "🧾",
  "💡", "🚀", "🎯", "⚠️", "🔒",
  "👍", "😊", "😍", "🤝", "🙏",
  "➡️", "⬅️", "⬆️", "⬇️", "✔️",
];

/* =========================================
   STYLES
========================================= */

const buttonStyle = `
  inline-flex items-center justify-center
  gap-2 rounded-xl px-3 py-2
  text-sm font-medium
  transition-all duration-200
  hover:bg-zinc-100
  dark:hover:bg-white/10
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

const iconButton = `
  flex size-10 shrink-0
  items-center justify-center
  rounded-full
  transition-all duration-200
  hover:bg-zinc-100
  dark:hover:bg-white/10
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

const primaryButton = `
  inline-flex items-center justify-center
  gap-2 rounded-xl bg-blue-600
  px-5 py-2.5 text-sm font-medium
  text-white transition-all
  hover:bg-blue-700
  active:scale-95
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

/* =========================================
   DATE FORMAT
========================================= */

function formatDate(value?: number | null) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value)
  ) {
    return "";
  }

  return new Date(value).toLocaleString(
    "en-GB",
    {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }
  );
}

/* =========================================
   NOTE PREVIEW
========================================= */

function getNotePreview(content: string) {
  return content
    .replace(
      /!\[[^\]]*\]\([^)]+\)/g,
      "📷 Image"
    )
    .replace(
      /```[\s\S]*?```/g,
      " Code "
    )
    .replace(/[#*_>`~]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

/* =========================================
   IMAGE COUNT
========================================= */

function getImageCount(content: string) {
  return (
    content.match(
      /!\[[^\]]*\]\(\/api\/notes\/[^)]+\)/g
    )?.length ?? 0
  );
}

/* =========================================
   API ERROR
========================================= */

class NoteApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string
  ) {
    super(message);

    this.name = "NoteApiError";
  }
}

/* =========================================
   API REQUEST
========================================= */

async function noteRequest<T>(
  path: string,
  method: string,
  body?: unknown
): Promise<T> {
  const response = await fetch(
    `/api/notes${path}`,
    {
      method,

      cache: "no-store",

      headers:
        body !== undefined
          ? {
              "Content-Type":
                "application/json",
            }
          : undefined,

      body:
        body !== undefined
          ? JSON.stringify(body)
          : undefined,
    }
  );

  const data = await response
    .json()
    .catch(() => null);

  if (!response.ok) {
    throw new NoteApiError(
      data?.message ??
        `Request failed (${response.status})`,
      response.status,
      data?.code
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  if (data === null) {
    throw new NoteApiError(
      "Server response မှားနေပါသည်။",
      502,
      "INVALID_RESPONSE"
    );
  }

  return data as T;
}

/* =========================================
   MAIN COMPONENT
========================================= */

export default function NotesDashboard({
  initialNotes,
}: Props) {
  const router = useRouter();

  /* =========================================
     NOTES STATE
  ========================================= */

  const [notes, setNotes] =
    useState<Note[]>(initialNotes);

  const [activeId, setActiveId] =
    useState<string | null>(
      initialNotes[0]?.id ?? null
    );

  const [query, setQuery] =
    useState("");

  const [filter, setFilter] =
    useState<NoteFilter>("ALL");

  const [viewMode, setViewMode] =
    useState<NoteViewMode>("result");

  const [sidebarOpen, setSidebarOpen] =
    useState(true);

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [
    preferencesReady,
    setPreferencesReady,
  ] = useState(false);

  /* =========================================
     PUBLIC SHARE STATE
  ========================================= */

  const [shareOpen, setShareOpen] =
    useState(false);

  /* =========================================
     REFRESH STATE
  ========================================= */

  const [refreshing, setRefreshing] =
    useState(false);

  const [refreshError, setRefreshError] =
    useState("");

  const [newNoteCount, setNewNoteCount] =
    useState(0);

  /* =========================================
     COMPOSER STATE
  ========================================= */

  const [composer, setComposer] =
    useState("");

  const [iconOpen, setIconOpen] =
    useState(false);

  const [
    uploadingImage,
    setUploadingImage,
  ] = useState(false);

  /* =========================================
     DIALOG STATE
  ========================================= */

  const [dialog, setDialog] =
    useState<DialogMode>(null);

  const [title, setTitle] =
    useState("");

  const [busy, setBusy] =
    useState(false);

  const [error, setError] =
    useState("");

  const [status, setStatus] =
    useState<SaveStatus>("idle");

  const [copied, setCopied] =
    useState(false);

  /* =========================================
     REFS
  ========================================= */

  const timerRef =
    useRef<ReturnType<typeof setTimeout> | null>(
      null
    );

  const pendingRef =
    useRef<Note | null>(null);

  const savingRef = useRef(false);

  const uploadingRef = useRef(false);

  const refreshingRef = useRef(false);

  const mutationRef = useRef(false);

  const changeVersionRef = useRef(0);

  const knownIdsRef = useRef(
    new Set(initialNotes.map((note) => note.id))
  );

  const composerRef =
    useRef<HTMLTextAreaElement>(null);

  const editorRef =
    useRef<HTMLTextAreaElement>(null);

  const contentRef =
    useRef<HTMLDivElement>(null);

  const scrollAfterAppendRef =
    useRef(false);

  /* =========================================
     ACTIVE NOTE
  ========================================= */

  const active = useMemo(() => {
    return (
      notes.find(
        (note) => note.id === activeId
      ) ?? null
    );
  }, [notes, activeId]);

  /* =========================================
     NOTE COUNTS
  ========================================= */

  const privateCount = useMemo(() => {
    return notes.filter(
      (note) =>
        note.source !== "PUBLIC_SHARE"
    ).length;
  }, [notes]);

  const sharedCount = useMemo(() => {
    return notes.filter(
      (note) =>
        note.source === "PUBLIC_SHARE"
    ).length;
  }, [notes]);

  /* =========================================
     FILTER & SEARCH
  ========================================= */

  const filteredNotes = useMemo(() => {
    const keyword =
      query.trim().toLowerCase();

    return notes.filter((note) => {
      if (
        filter === "PRIVATE" &&
        note.source === "PUBLIC_SHARE"
      ) {
        return false;
      }

      if (
        filter === "PUBLIC_SHARE" &&
        note.source !== "PUBLIC_SHARE"
      ) {
        return false;
      }

      if (!keyword) return true;

      return (
        note.title
          .toLowerCase()
          .includes(keyword) ||
        note.content
          .toLowerCase()
          .includes(keyword) ||
        (note.submittedBy ?? "")
          .toLowerCase()
          .includes(keyword)
      );
    });
  }, [notes, query, filter]);

  /* =========================================
     SAVE STATUS
  ========================================= */

  const unsaved =
    status === "pending" ||
    status === "saving" ||
    status === "error" ||
    status === "conflict";

  const locked =
    busy || uploadingImage || unsaved;

  const imageCount = useMemo(() => {
    return getImageCount(
      active?.content ?? ""
    );
  }, [active?.content]);

  /* =========================================
     LOAD PREFERENCES
  ========================================= */

  useEffect(() => {
    try {
      const sidebar =
        localStorage.getItem(SIDEBAR_KEY);

      const mode =
        localStorage.getItem(VIEW_KEY);

      if (sidebar !== null) {
        setSidebarOpen(sidebar === "1");
      }

      if (
        mode === "editor" ||
        mode === "result"
      ) {
        setViewMode(mode);
      }
    } catch {
      // Browser storage unavailable.
    }

    setPreferencesReady(true);
  }, []);

  /* =========================================
     SAVE PREFERENCES
  ========================================= */

  useEffect(() => {
    if (!preferencesReady) return;

    try {
      localStorage.setItem(
        SIDEBAR_KEY,
        sidebarOpen ? "1" : "0"
      );

      localStorage.setItem(
        VIEW_KEY,
        viewMode
      );
    } catch {
      // Keep in-memory preferences.
    }
  }, [
    sidebarOpen,
    viewMode,
    preferencesReady,
  ]);

  /* =========================================
     REFRESH NOTES
  ========================================= */

  const refreshNotes = useCallback(
    async (silent = false) => {
      if (
        refreshingRef.current ||
        pendingRef.current ||
        savingRef.current ||
        uploadingRef.current ||
        mutationRef.current
      ) {
        return;
      }

      const version =
        changeVersionRef.current;

      refreshingRef.current = true;

      if (!silent) {
        setRefreshing(true);
      }

      try {
        const result =
          await noteRequest<Note[]>(
            "",
            "GET"
          );

        if (!Array.isArray(result)) {
          throw new Error(
            "Invalid notes response."
          );
        }

        // Do not overwrite local drafts.
        if (
          version !== changeVersionRef.current ||
          pendingRef.current ||
          savingRef.current ||
          uploadingRef.current ||
          mutationRef.current
        ) {
          return;
        }

        const incoming = result.filter(
          (note) =>
            note.source === "PUBLIC_SHARE" &&
            !knownIdsRef.current.has(note.id)
        );

        if (incoming.length > 0) {
          setNewNoteCount(
            (previous) =>
              previous + incoming.length
          );
        }

        knownIdsRef.current = new Set(
          result.map((note) => note.id)
        );

        setNotes(result);

        setActiveId((currentId) => {
          if (
            currentId &&
            result.some(
              (note) =>
                note.id === currentId
            )
          ) {
            return currentId;
          }

          return result[0]?.id ?? null;
        });

        setRefreshError("");
      } catch (error) {
        setRefreshError(
          error instanceof Error
            ? error.message
            : "Notes ရယူ၍မရပါ။"
        );
      } finally {
        refreshingRef.current = false;

        setRefreshing(false);
      }
    },
    []
  );

  /* =========================================
     AUTO REFRESH EVERY 30 SECONDS
  ========================================= */

  useEffect(() => {
    if (
      locked ||
      dialog !== null ||
      shareOpen
    ) {
      return;
    }

    const interval = window.setInterval(
      () => {
        if (
          document.visibilityState ===
          "visible"
        ) {
          void refreshNotes(true);
        }
      },
      AUTO_REFRESH_INTERVAL
    );

    function handleVisibility() {
      if (
        document.visibilityState ===
        "visible"
      ) {
        void refreshNotes(true);
      }
    }

    document.addEventListener(
      "visibilitychange",
      handleVisibility
    );

    return () => {
      window.clearInterval(interval);

      document.removeEventListener(
        "visibilitychange",
        handleVisibility
      );
    };
  }, [
    locked,
    dialog,
    shareOpen,
    refreshNotes,
  ]);

  /* =========================================
     UNSAVED CHANGES WARNING
  ========================================= */

  useEffect(() => {
    function beforeUnload(
      event: BeforeUnloadEvent
    ) {
      if (
        pendingRef.current ||
        savingRef.current ||
        uploadingRef.current ||
        mutationRef.current
      ) {
        event.preventDefault();

        event.returnValue = "";
      }
    }

    window.addEventListener(
      "beforeunload",
      beforeUnload
    );

    return () => {
      window.removeEventListener(
        "beforeunload",
        beforeUnload
      );
    };
  }, []);

  /* =========================================
     AUTO RESIZE COMPOSER
  ========================================= */

  useEffect(() => {
    const input = composerRef.current;

    if (!input) return;

    input.style.height = "auto";

    input.style.height = `${
      Math.min(input.scrollHeight, 160)
    }px`;
  }, [composer]);

  /* =========================================
     SCROLL TO BOTTOM
  ========================================= */

  useEffect(() => {
    if (!scrollAfterAppendRef.current) {
      return;
    }

    scrollAfterAppendRef.current = false;

    const frame = requestAnimationFrame(
      () => {
        if (viewMode === "editor") {
          const editor = editorRef.current;

          if (editor) {
            editor.scrollTop =
              editor.scrollHeight;
          }
        } else {
          const container =
            contentRef.current;

          container?.scrollTo({
            top: container.scrollHeight,
            behavior: "smooth",
          });
        }
      }
    );

    return () => {
      cancelAnimationFrame(frame);
    };
  }, [active?.content, viewMode]);

  /* =========================================
     RESET SCROLL
  ========================================= */

  useEffect(() => {
    if (contentRef.current) {
      contentRef.current.scrollTop = 0;
    }

    if (editorRef.current) {
      editorRef.current.scrollTop = 0;
    }
  }, [activeId]);

  /* =========================================
     ESCAPE KEY
  ========================================= */

  useEffect(() => {
    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key !== "Escape") {
        return;
      }

      setIconOpen(false);
      setMobileOpen(false);

      if (!busy && !shareOpen) {
        setDialog(null);
      }
    }

    window.addEventListener(
      "keydown",
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKeyDown
      );
    };
  }, [busy, shareOpen]);

  /* =========================================
     AUTO SAVE
  ========================================= */

  async function flushSave() {
    if (
      savingRef.current ||
      !pendingRef.current
    ) {
      return;
    }

    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    savingRef.current = true;

    setStatus("saving");
    setError("");

    try {
      while (pendingRef.current) {
        const draft: Note =
          pendingRef.current;

        const saved =
          await noteRequest<Note>(
            `/${draft.id}`,
            "PATCH",
            {
              title: draft.title,
              content: draft.content,
              revision: draft.revision,
            }
          );

        if (
          saved.id !== draft.id ||
          !Number.isSafeInteger(
            saved.revision
          )
        ) {
          throw new Error(
            "Invalid note save response."
          );
        }

        const latest: Note | null =
          pendingRef.current;

        if (latest === draft) {
          pendingRef.current = null;

          setNotes((previous) => {
            const remaining =
              previous.filter(
                (note) =>
                  note.id !== saved.id
              );

            return [
              {
                ...draft,
                ...saved,
              },
              ...remaining,
            ];
          });
        } else if (latest) {
          pendingRef.current = {
            ...latest,
            revision: saved.revision,
            updatedAt: saved.updatedAt,
          };

          setNotes((previous) =>
            previous.map((note) =>
              note.id === saved.id
                ? {
                    ...note,
                    revision:
                      saved.revision,
                    updatedAt:
                      saved.updatedAt,
                  }
                : note
            )
          );
        }
      }

      setStatus("saved");
    } catch (error) {
      if (
        error instanceof NoteApiError &&
        error.status === 409
      ) {
        setStatus("conflict");

        setError(
          "အခြား Device မှ ပြင်ထားပါသည်။ လက်ရှိစာကို Copy ယူပြီး Reload လုပ်ပါ။"
        );
      } else if (
        error instanceof NoteApiError &&
        error.status === 401
      ) {
        setStatus("error");

        setError(
          "Login သက်တမ်းကုန်ဆုံးပါပြီ။ လက်ရှိစာကို Copy ယူထားပါ။"
        );
      } else {
        setStatus("error");

        setError(
          error instanceof Error
            ? error.message
            : "မှတ်စုသိမ်းဆည်း၍ မရပါ။"
        );
      }
    } finally {
      savingRef.current = false;
    }
  }

  /* =========================================
     UPDATE CONTENT
  ========================================= */

  function updateContent(content: string) {
    if (!active || busy) return;

    if (
      content.length >
      MAX_CONTENT_LENGTH
    ) {
      setError(
        "စာလုံးရေ 100,000 ထက် မကျော်ရပါ။"
      );

      return;
    }

    changeVersionRef.current += 1;

    const updated: Note = {
      ...(pendingRef.current ?? active),
      content,
    };

    pendingRef.current = updated;

    setNotes((previous) =>
      previous.map((note) =>
        note.id === updated.id
          ? updated
          : note
      )
    );

    if (status === "conflict") return;

    setStatus("pending");
    setError("");

    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }

    timerRef.current = setTimeout(() => {
      void flushSave();
    }, AUTO_SAVE_DELAY);
  }

  /* =========================================
     COPY UNSAVED CONTENT
  ========================================= */

  async function copyCurrentContent() {
    if (!active) return;

    try {
      await navigator.clipboard.writeText(
        active.content
      );

      setCopied(true);

      setTimeout(() => {
        setCopied(false);
      }, 2000);
    } catch {
      setError(
        "Editor မှ စာကို ကိုယ်တိုင် Copy ယူပါ။"
      );
    }
  }

  /* =========================================
     SELECT NOTE
  ========================================= */

  function selectNote(id: string) {
    if (
      locked ||
      pendingRef.current ||
      savingRef.current ||
      uploadingRef.current
    ) {
      return;
    }

    if (
      id !== activeId &&
      composer.trim() &&
      !window.confirm(
        "မပို့ရသေးသော စာရှိပါသည်။ Note ပြောင်းမည်လား။"
      )
    ) {
      return;
    }

    setActiveId(id);

    setStatus("idle");
    setError("");

    setMobileOpen(false);
    setIconOpen(false);

    if (id !== activeId) {
      setComposer("");
    }
  }

  /* =========================================
     FILTER NOTES
  ========================================= */

  function changeFilter(
    nextFilter: NoteFilter
  ) {
    if (locked) return;

    setFilter(nextFilter);
    setQuery("");

    if (nextFilter === "PUBLIC_SHARE") {
      setNewNoteCount(0);
    }

    const matching = notes.filter(
      (note) => {
        if (nextFilter === "ALL") {
          return true;
        }

        if (nextFilter === "PRIVATE") {
          return (
            note.source !== "PUBLIC_SHARE"
          );
        }

        return (
          note.source === "PUBLIC_SHARE"
        );
      }
    );

    if (
      !matching.some(
        (note) => note.id === activeId
      ) &&
      !composer.trim()
    ) {
      setActiveId(
        matching[0]?.id ?? null
      );
    }
  }

  /* =========================================
     OPEN SHARE
  ========================================= */

  function openShare() {
    if (locked) return;

    setIconOpen(false);
    setMobileOpen(false);

    setShareOpen(true);
  }

  /* =========================================
     CREATE NOTE DIALOG
  ========================================= */

  function openCreate() {
    if (locked) return;

    setTitle("");
    setError("");

    setDialog("create");

    setMobileOpen(false);
    setIconOpen(false);
  }

  /* =========================================
     CREATE NOTE
  ========================================= */

  async function createNote() {
    if (
      !title.trim() ||
      locked ||
      mutationRef.current
    ) {
      return;
    }

    mutationRef.current = true;

    changeVersionRef.current += 1;

    setBusy(true);
    setError("");

    try {
      const note =
        await noteRequest<Note>(
          "",
          "POST",
          {
            title: title.trim(),
            content: "",
          }
        );

      knownIdsRef.current.add(note.id);

      setNotes((previous) => [
        note,
        ...previous,
      ]);

      setActiveId(note.id);

      setDialog(null);

      setTitle("");
      setQuery("");

      setFilter("ALL");
      setStatus("idle");
      setViewMode("editor");

      requestAnimationFrame(() => {
        editorRef.current?.focus();
      });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "မှတ်စုအသစ် ဖန်တီး၍မရပါ။"
      );
    } finally {
      mutationRef.current = false;

      setBusy(false);
    }
  }

  /* =========================================
     RENAME NOTE
  ========================================= */

  async function renameNote() {
    if (
      !active ||
      !title.trim() ||
      locked ||
      mutationRef.current
    ) {
      return;
    }

    mutationRef.current = true;

    changeVersionRef.current += 1;

    setBusy(true);
    setError("");

    try {
      const saved =
        await noteRequest<Note>(
          `/${active.id}`,
          "PATCH",
          {
            title: title.trim(),
            content: active.content,
            revision: active.revision,
          }
        );

      setNotes((previous) =>
        previous.map((note) =>
          note.id === saved.id
            ? {
                ...note,
                ...saved,
              }
            : note
        )
      );

      setDialog(null);
      setTitle("");

      setStatus("saved");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "မှတ်စုအမည် ပြောင်း၍မရပါ။"
      );
    } finally {
      mutationRef.current = false;

      setBusy(false);
    }
  }

  /* =========================================
     DELETE NOTE
  ========================================= */

  async function removeNote() {
    if (
      !active ||
      locked ||
      mutationRef.current
    ) {
      return;
    }

    mutationRef.current = true;

    changeVersionRef.current += 1;

    setBusy(true);
    setError("");

    try {
      await noteRequest(
        `/${active.id}?revision=${active.revision}`,
        "DELETE"
      );

      knownIdsRef.current.delete(active.id);

      const remaining = notes.filter(
        (note) => note.id !== active.id
      );

      setNotes(remaining);

      const next = remaining.find(
        (note) => {
          if (filter === "ALL") {
            return true;
          }

          if (filter === "PRIVATE") {
            return (
              note.source !== "PUBLIC_SHARE"
            );
          }

          return (
            note.source === "PUBLIC_SHARE"
          );
        }
      );

      setActiveId(next?.id ?? null);

      setDialog(null);
      setMobileOpen(false);
      setComposer("");

      setStatus("idle");
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "မှတ်စုဖျက်၍မရပါ။"
      );
    } finally {
      mutationRef.current = false;

      setBusy(false);
    }
  }

  /* =========================================
     IMAGE UPLOAD STATUS
  ========================================= */

  function handleUploadingChange(
    uploading: boolean
  ) {
    uploadingRef.current = uploading;

    setUploadingImage(uploading);

    if (uploading) {
      changeVersionRef.current += 1;

      setIconOpen(false);
      setError("");
    }
  }

  /* =========================================
     INSERT UPLOADED IMAGES
  ========================================= */

  function insertUploadedImages(
    images: NoteImage[]
  ) {
    if (!active || !images.length) {
      return;
    }

    const validImages = images.filter(
      (image) =>
        image.noteId === active.id &&
        /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(
          image.id
        )
    );

    if (!validImages.length) {
      setError(
        "Image response မှားနေပါသည်။"
      );

      return;
    }

    const markdown = validImages
      .map((image) => {
        const url =
          `/api/notes/${active.id}/images/${image.id}`;

        return `![Image](${url})`;
      })
      .join("\n\n");

    const currentContent =
      pendingRef.current?.content ??
      active.content;

    const nextContent = currentContent
      ? `${currentContent}\n\n${markdown}`
      : markdown;

    if (
      nextContent.length >
      MAX_CONTENT_LENGTH
    ) {
      setError(
        "Image ထည့်ရန် နေရာမလုံလောက်ပါ။"
      );

      return;
    }

    scrollAfterAppendRef.current = true;

    updateContent(nextContent);

    setViewMode("result");
    setIconOpen(false);
  }

  /* =========================================
     SEND COMPOSER
  ========================================= */

  function sendToNote() {
    const text = composer.trim();

    if (
      !text ||
      busy ||
      uploadingImage ||
      status === "conflict"
    ) {
      return;
    }

    if (!active) {
      openCreate();
      return;
    }

    const currentContent =
      pendingRef.current?.content ??
      active.content;

    const next = currentContent
      ? `${currentContent}\n\n${text}`
      : text;

    if (
      next.length > MAX_CONTENT_LENGTH
    ) {
      setError(
        "စာလုံးရေ 100,000 ထက် မကျော်ရပါ။"
      );

      return;
    }

    scrollAfterAppendRef.current = true;

    updateContent(next);

    setComposer("");
    setIconOpen(false);

    composerRef.current?.focus();
  }

  /* =========================================
     INSERT EMOJI
  ========================================= */

  function insertEmoji(emoji: string) {
    const input = composerRef.current;

    if (!input) return;

    const start = input.selectionStart;
    const end = input.selectionEnd;

    const next =
      composer.slice(0, start) +
      emoji +
      composer.slice(end);

    setComposer(next);
    setIconOpen(false);

    requestAnimationFrame(() => {
      input.focus();

      const position =
        start + emoji.length;

      input.setSelectionRange(
        position,
        position
      );
    });
  }

  /* =========================================
     FILTER OPTIONS
  ========================================= */

  const filters: {
    value: NoteFilter;
    label: string;
    count: number;
  }[] = [
    {
      value: "ALL",
      label: "All",
      count: notes.length,
    },
    {
      value: "PRIVATE",
      label: "Private",
      count: privateCount,
    },
    {
      value: "PUBLIC_SHARE",
      label: "Shared",
      count: sharedCount,
    },
  ];

  /* =========================================
     SIDEBAR
  ========================================= */

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      {/* SIDEBAR HEADER */}

      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-2.5">
          <div
            className="
              flex size-9 items-center
              justify-center rounded-xl
              bg-blue-500/10
            "
          >
            <NotebookPen
              size={18}
              className="text-blue-500"
            />
          </div>

          <div>
            <h2 className="text-sm font-semibold">
              Code Notes
            </h2>

            <p className="text-[11px] text-zinc-400">
              {notes.length} notes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={openCreate}
            disabled={locked}
            title="New note"
            className="
              flex size-8 items-center
              justify-center rounded-xl
              bg-blue-500/10 text-blue-500
              transition hover:bg-blue-500/20
              disabled:opacity-40
            "
          >
            <Plus size={17} />
          </button>

          <button
            type="button"
            onClick={() =>
              setMobileOpen(false)
            }
            className="p-2 md:hidden"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* SEARCH */}

      <div className="px-3 pb-3">
        <div
          className="
            flex items-center gap-2
            rounded-xl
            bg-zinc-100
            px-3 py-2.5
            dark:bg-white/[0.06]
          "
        >
          <Search
            size={16}
            className="text-zinc-400"
          />

          <input
            value={query}
            onChange={(event) =>
              setQuery(event.target.value)
            }
            placeholder="Search notes..."
            className="
              min-w-0 flex-1
              bg-transparent
              text-sm outline-none
              placeholder:text-zinc-400
            "
          />

          {query && (
            <button
              onClick={() => setQuery("")}
              className="text-zinc-400"
            >
              <X size={15} />
            </button>
          )}
        </div>
      </div>

      {/* ALL / PRIVATE / SHARED */}

      <div className="px-3 pb-4">
        <div
          className="
            grid grid-cols-3 gap-1
            rounded-xl bg-zinc-100 p-1
            dark:bg-white/[0.05]
          "
        >
          {filters.map((item) => (
            <button
              key={item.value}
              disabled={locked}
              onClick={() =>
                changeFilter(item.value)
              }
              className={`
                flex flex-col items-center
                justify-center gap-1
                rounded-lg px-1 py-2
                transition-all
                ${
                  filter === item.value
                    ? `
                      bg-white shadow-sm
                      dark:bg-zinc-800
                    `
                    : "text-zinc-400"
                }
              `}
            >
              <span
                className={`
                  text-sm font-semibold
                  ${
                    item.value ===
                    "PUBLIC_SHARE"
                      ? "text-emerald-500"
                      : item.value === "PRIVATE"
                        ? "text-blue-500"
                        : ""
                  }
                `}
              >
                {item.count}
              </span>

              <span className="text-[10px] font-medium">
                {item.label}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* NEW SHARED NOTES */}

      {newNoteCount > 0 && (
        <button
          disabled={locked}
          onClick={() =>
            changeFilter("PUBLIC_SHARE")
          }
          className="
            mx-3 mb-3 flex items-center
            justify-center gap-2
            rounded-xl
            bg-emerald-500/10
            px-3 py-3
            text-xs font-medium
            text-emerald-500
          "
        >
          <Inbox size={16} />

          {newNoteCount} New Shared Notes
        </button>
      )}

      {/* NOTES LABEL */}

      <div className="flex items-center justify-between px-5 pb-3">
        <span
          className="
            text-[10px] font-semibold
            uppercase tracking-[0.16em]
            text-zinc-400
          "
        >
          {filter === "PUBLIC_SHARE"
            ? "Shared Notes"
            : filter === "PRIVATE"
              ? "Private Notes"
              : "All Notes"}
        </span>

        <span className="text-[11px] text-zinc-400">
          {filteredNotes.length}
        </span>
      </div>

      {/* NOTES LIST */}

      <div
        className="
          min-h-0 flex-1
          space-y-1 overflow-y-auto
          px-2 pb-4
        "
      >
        {filteredNotes.map((note) => {
          const selected =
            note.id === activeId;

          const count =
            getImageCount(note.content);

          const shared =
            note.source === "PUBLIC_SHARE";

          return (
            <button
              type="button"
              key={note.id}
              disabled={locked}
              onClick={() =>
                selectNote(note.id)
              }
              className={`
                group w-full
                rounded-2xl px-3 py-3
                text-left transition-all
                duration-200
                ${
                  selected
                    ? shared
                      ? `
                        bg-emerald-500/10
                        dark:bg-emerald-500/15
                      `
                      : `
                        bg-blue-500/10
                        dark:bg-blue-500/15
                      `
                    : `
                      hover:bg-zinc-100
                      dark:hover:bg-white/[0.05]
                    `
                }
              `}
            >
              {/* TITLE */}

              <div className="flex items-center gap-2.5">
                {shared ? (
                  <Share2
                    size={16}
                    className="
                      shrink-0
                      text-emerald-500
                    "
                  />
                ) : (
                  <FileText
                    size={16}
                    className="
                      shrink-0 text-blue-500
                    "
                  />
                )}

                <span className="min-w-0 flex-1 truncate text-sm font-medium">
                  {note.title}
                </span>

                {count > 0 && (
                  <span
                    className="
                      flex items-center
                      gap-1 text-[10px]
                      text-zinc-400
                    "
                  >
                    <ImagePlus size={12} />

                    {count}
                  </span>
                )}
              </div>

              {/* SHARED BADGE */}

              {shared && (
                <div className="mt-2 flex items-center gap-2 pl-6">
                  <span
                    className="
                      inline-flex shrink-0
                      items-center gap-1
                      rounded-full
                      bg-emerald-500/10
                      px-2 py-1
                      text-[10px] font-medium
                      text-emerald-500
                    "
                  >
                    <Share2 size={10} />

                    Shared
                  </span>

                  <span className="truncate text-[11px] text-zinc-400">
                    {note.submittedBy ||
                      "Guest"}
                  </span>
                </div>
              )}

              {/* CONTENT PREVIEW */}

              <div
                className="
                  mt-1.5 truncate pl-6
                  text-xs leading-5
                  text-zinc-400
                "
              >
                {getNotePreview(
                  note.content
                ) || "Empty note"}
              </div>

              {/* DATE */}

              <div
                className="
                  mt-2 pl-6
                  text-[10px]
                  text-zinc-400
                "
              >
                {formatDate(
                  note.updatedAt
                )}
              </div>
            </button>
          );
        })}

        {!filteredNotes.length && (
          <div
            className="
              flex flex-col
              items-center justify-center
              gap-3 py-14
            "
          >
            <Inbox
              size={30}
              className="text-zinc-300"
            />

            <p className="text-sm text-zinc-400">
              No notes found
            </p>
          </div>
        )}
      </div>

      {/* SIDEBAR ACTIONS */}

      <div
        className="
          space-y-1 border-t
          border-zinc-200/70 p-3
          dark:border-white/5
        "
      >
        <button
          disabled={locked}
          onClick={openShare}
          className={`
            ${buttonStyle}
            w-full justify-start
            text-emerald-500
          `}
        >
          <Share2 size={16} />

          Share Links
        </button>

        <button
          disabled={!active || locked}
          onClick={() => {
            setTitle(active?.title ?? "");

            setDialog("rename");
            setMobileOpen(false);
            setError("");
          }}
          className={`
            ${buttonStyle}
            w-full justify-start
          `}
        >
          <Pencil
            size={16}
            className="text-zinc-400"
          />

          Rename
        </button>

        <button
          disabled={!active || locked}
          onClick={() => {
            setDialog("delete");
            setMobileOpen(false);
            setError("");
          }}
          className={`
            ${buttonStyle}
            w-full justify-start
            text-red-500
            hover:bg-red-500/10
            dark:hover:bg-red-500/10
          `}
        >
          <Trash2 size={16} />

          Delete Note
        </button>
      </div>
    </div>
  );

  /* =========================================
     PAGE
  ========================================= */

  return (
    <div
      className="
        flex h-dvh min-w-0
        flex-col overflow-hidden
        bg-white text-zinc-950
        dark:bg-[#0b0b0d]
        dark:text-zinc-100
      "
    >
      {/* =====================================
          HEADER
      ===================================== */}

      <header
        className="
          flex h-16 shrink-0
          items-center justify-between
          gap-2 border-b
          border-zinc-200/70
          bg-white/90 px-3
          backdrop-blur-xl
          md:px-6
          dark:border-white/[0.06]
          dark:bg-[#0b0b0d]/90
        "
      >
        <div className="flex min-w-0 items-center gap-2 md:gap-3">
          {/* MOBILE MENU */}

          <button
            onClick={() =>
              setMobileOpen(true)
            }
            className="
              relative rounded-xl
              p-2 md:hidden
            "
          >
            <Menu size={21} />

            {newNoteCount > 0 && (
              <span className="absolute right-1 top-1 size-2 rounded-full bg-emerald-500" />
            )}
          </button>

          {/* DESKTOP SIDEBAR */}

          <button
            onClick={() =>
              setSidebarOpen((v) => !v)
            }
            className="
              hidden rounded-xl p-2
              transition hover:bg-zinc-100
              md:block
              dark:hover:bg-white/10
            "
          >
            {sidebarOpen ? (
              <PanelLeftClose size={19} />
            ) : (
              <PanelLeftOpen size={19} />
            )}
          </button>

          {/* BRAND */}

          <div className="min-w-0 select-none">
            <h1
              className="
                truncate text-sm font-bold
                tracking-[0.12em]
              "
            >
              BINHLAIG
            </h1>

            <p className="text-[10px] tracking-wide text-zinc-400">
              Code Notes
            </p>
          </div>
        </div>

        {/* HEADER ACTIONS */}

        <div className="flex shrink-0 items-center gap-1 md:gap-2">
          {/* REFRESH */}

          <button
            type="button"
            disabled={locked || refreshing}
            onClick={() =>
              void refreshNotes()
            }
            title="Refresh notes"
            className="
              flex size-9 items-center
              justify-center rounded-xl
              text-zinc-500
              transition
              hover:bg-zinc-100
              disabled:opacity-40
              dark:hover:bg-white/10
            "
          >
            <RefreshCw
              size={17}
              className={
                refreshing
                  ? "animate-spin"
                  : ""
              }
            />
          </button>

          {/* NEW NOTE */}

          <button
            onClick={openCreate}
            disabled={locked}
            title="New note"
            className="
              inline-flex items-center
              justify-center gap-2
              rounded-xl p-2
              text-sm font-medium
              transition
              hover:bg-zinc-100
              disabled:opacity-40
              md:px-3
              dark:hover:bg-white/10
            "
          >
            <Plus size={18} />

            <span className="hidden sm:inline">
              New Note
            </span>
          </button>

          {/* SHARE BUTTON */}

          <button
            type="button"
            disabled={locked}
            onClick={openShare}
            title="Manage share links"
            className="
              relative flex items-center
              justify-center gap-2
              rounded-xl bg-emerald-500/10
              p-2.5 text-sm font-medium
              text-emerald-600
              transition-all
              hover:bg-emerald-500/20
              hover:shadow-[0_0_20px_rgba(16,185,129,0.15)]
              disabled:opacity-40
              md:px-4
              dark:text-emerald-400
            "
          >
            <Share2 size={17} />

            <span className="hidden sm:inline">
              Share
            </span>

            {newNoteCount > 0 && (
              <span
                className="
                  absolute -right-1.5
                  -top-1.5 flex
                  min-h-5 min-w-5
                  items-center justify-center
                  rounded-full bg-emerald-500
                  px-1 text-[10px]
                  font-bold text-white
                "
              >
                {newNoteCount > 99
                  ? "99+"
                  : newNoteCount}
              </span>
            )}
          </button>

          {/* DASHBOARD */}

          <button
            disabled={locked}
            title="Dashboard"
            onClick={() =>
              router.push("/dashboard")
            }
            className="
              flex items-center
              justify-center gap-2
              rounded-xl p-2
              text-sm font-medium
              hover:bg-zinc-100
              disabled:opacity-40
              md:px-3
              dark:hover:bg-white/10
            "
          >
            <LayoutDashboard size={17} />

            <span className="hidden lg:inline">
              Dashboard
            </span>
          </button>
        </div>
      </header>

      {/* =====================================
          WORKSPACE
      ===================================== */}

      <div className="flex min-h-0 flex-1">
        {/* DESKTOP SIDEBAR */}

        {sidebarOpen && (
          <aside
            className="
              hidden w-64 shrink-0
              border-r border-zinc-200/60
              bg-zinc-50/80
              md:block lg:w-72
              dark:border-white/[0.06]
              dark:bg-white/[0.02]
            "
          >
            {sidebar}
          </aside>
        )}

        {/* MOBILE SIDEBAR */}

        {mobileOpen && (
          <div className="fixed inset-0 z-50 md:hidden">
            <button
              aria-label="Close sidebar"
              onClick={() =>
                setMobileOpen(false)
              }
              className="
                absolute inset-0
                bg-black/40
                backdrop-blur-sm
              "
            />

            <aside
              className="
                relative h-full
                w-[85%] max-w-80
                bg-white shadow-2xl
                dark:bg-zinc-950
              "
            >
              {sidebar}
            </aside>
          </div>
        )}

        {/* ===================================
            MAIN NOTE AREA
        =================================== */}

        <main className="flex min-w-0 flex-1 flex-col">
          {/* NOTE TOOLBAR */}

          <div
            className="
              flex shrink-0 flex-wrap
              items-center justify-between
              gap-3 px-4 py-4
              md:px-8
            "
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <h2
                  className="
                    truncate text-base
                    font-semibold md:text-lg
                  "
                >
                  {active?.title ??
                    "My Notes"}
                </h2>

                {active && (
                  active.source ===
                  "PUBLIC_SHARE" ? (
                    <span
                      className="
                        hidden shrink-0
                        items-center gap-1
                        rounded-full
                        bg-emerald-500/10
                        px-2.5 py-1
                        text-[10px] font-medium
                        text-emerald-500
                        sm:inline-flex
                      "
                    >
                      <Share2 size={11} />

                      Shared
                    </span>
                  ) : (
                    <span
                      className="
                        hidden shrink-0
                        items-center gap-1
                        rounded-full
                        bg-blue-500/10
                        px-2.5 py-1
                        text-[10px] font-medium
                        text-blue-500
                        sm:inline-flex
                      "
                    >
                      <LockKeyhole size={11} />

                      Private
                    </span>
                  )
                )}
              </div>

              {/* SAVE STATUS */}

              <div
                className="
                  mt-1 flex items-center
                  gap-1.5 text-xs
                  text-zinc-400
                "
              >
                {uploadingImage ? (
                  <>
                    <LoaderCircle
                      size={14}
                      className="animate-spin text-blue-500"
                    />

                    <span className="text-blue-500">
                      Uploading image...
                    </span>
                  </>
                ) : status === "saving" ||
                  status === "pending" ? (
                  <>
                    <LoaderCircle
                      size={13}
                      className="animate-spin text-blue-500"
                    />

                    Saving...
                  </>
                ) : status === "error" ||
                  status === "conflict" ? (
                  <>
                    <CloudAlert
                      size={14}
                      className="text-red-500"
                    />

                    <span className="text-red-500">
                      Not saved
                    </span>
                  </>
                ) : status === "saved" ? (
                  <>
                    <Check
                      size={14}
                      className="text-emerald-500"
                    />

                    <span className="text-emerald-500">
                      Saved
                    </span>
                  </>
                ) : (
                  <>
                    <Cloud size={13} />

                    {active
                      ? formatDate(
                          active.updatedAt
                        )
                      : "Ready"}
                  </>
                )}
              </div>
            </div>

            {/* VIEW MODE */}

            <div
              className="
                flex shrink-0
                rounded-xl bg-zinc-100
                p-1 dark:bg-white/[0.06]
              "
            >
              <button
                onClick={() =>
                  setViewMode("result")
                }
                className={`
                  flex items-center gap-2
                  rounded-lg px-3 py-2
                  text-xs font-medium
                  transition-all
                  ${
                    viewMode === "result"
                      ? `
                        bg-white shadow-sm
                        dark:bg-zinc-800
                      `
                      : "text-zinc-400"
                  }
                `}
              >
                <Eye size={15} />

                Result
              </button>

              <button
                onClick={() =>
                  setViewMode("editor")
                }
                className={`
                  flex items-center gap-2
                  rounded-lg px-3 py-2
                  text-xs font-medium
                  transition-all
                  ${
                    viewMode === "editor"
                      ? `
                        bg-white shadow-sm
                        dark:bg-zinc-800
                      `
                      : "text-zinc-400"
                  }
                `}
              >
                <Pencil size={14} />

                Editor
              </button>
            </div>
          </div>

          {/* =================================
              SHARED NOTE INFORMATION
          ================================= */}

          {active?.source ===
            "PUBLIC_SHARE" && (
            <div
              className="
                mx-4 mb-4 flex flex-wrap
                items-center justify-between
                gap-3 rounded-2xl
                border border-emerald-500/15
                bg-emerald-500/[0.05]
                px-4 py-3 md:mx-8
              "
            >
              <div className="flex min-w-0 items-center gap-3">
                <div
                  className="
                    flex size-10 shrink-0
                    items-center justify-center
                    rounded-full
                    bg-emerald-500/10
                  "
                >
                  <UserRound
                    size={19}
                    className="text-emerald-500"
                  />
                </div>

                <div className="min-w-0">
                  <p className="text-[11px] text-zinc-400">
                    Submitted by
                  </p>

                  <p className="truncate text-sm font-semibold">
                    {active.submittedBy ||
                      "Guest"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-zinc-500">
                <CalendarDays size={15} />

                {formatDate(
                  active.submittedAt ??
                    active.createdAt
                )}
              </div>
            </div>
          )}

          {/* REFRESH ERROR */}

          {refreshError && (
            <div
              className="
                mx-4 mb-3 flex
                items-center justify-between
                gap-3 rounded-xl
                bg-amber-500/10
                px-4 py-3 text-xs
                text-amber-600
                md:mx-8
                dark:text-amber-400
              "
            >
              <span>{refreshError}</span>

              <button
                disabled={locked}
                onClick={() =>
                  void refreshNotes()
                }
                className="font-semibold"
              >
                Retry
              </button>
            </div>
          )}

          {/* SAVE ERROR */}

          {error && !dialog && (
            <div
              role="alert"
              className="
                mx-4 mb-3
                flex flex-wrap
                items-center justify-between
                gap-3 rounded-2xl
                bg-red-500/10
                px-4 py-3
                text-sm leading-7
                text-red-500 md:mx-8
              "
            >
              <div className="flex items-center gap-2">
                <CloudAlert
                  size={18}
                  className="shrink-0"
                />

                <span>{error}</span>
              </div>

              <div className="flex items-center gap-3">
                {status === "error" && (
                  <button
                    onClick={() =>
                      void flushSave()
                    }
                    className="
                      flex items-center gap-1
                      font-semibold
                    "
                  >
                    <RefreshCw size={14} />

                    Retry
                  </button>
                )}

                {(status === "error" ||
                  status === "conflict") && (
                  <button
                    onClick={() =>
                      void copyCurrentContent()
                    }
                    className="
                      flex items-center gap-1
                      font-semibold
                    "
                  >
                    {copied ? (
                      <Check size={14} />
                    ) : (
                      <Copy size={14} />
                    )}

                    {copied
                      ? "Copied"
                      : "Copy"}
                  </button>
                )}

                {status === "conflict" && (
                  <button
                    onClick={() => {
                      if (
                        window.confirm(
                          "မသိမ်းရသေးသော စာများ ပျောက်နိုင်ပါသည်။ Reload လုပ်မည်လား။"
                        )
                      ) {
                        pendingRef.current =
                          null;

                        window.location.reload();
                      }
                    }}
                    className="font-semibold"
                  >
                    Reload
                  </button>
                )}
              </div>
            </div>
          )}

          {/* =================================
              NOTE CONTENT
          ================================= */}

          <div
            ref={contentRef}
            className="
              min-h-0 flex-1
              overflow-y-auto
              overscroll-contain
              px-4 md:px-8
            "
          >
            <div className="mx-auto h-full max-w-4xl">
              {!active ? (
                /* EMPTY STATE */

                <div
                  className="
                    flex h-full
                    flex-col items-center
                    justify-center gap-5
                    text-center
                  "
                >
                  <div
                    className="
                      flex size-20
                      items-center justify-center
                      rounded-3xl
                      bg-blue-500/10
                      shadow-[0_0_40px_rgba(59,130,246,0.10)]
                    "
                  >
                    <NotebookPen
                      size={36}
                      className="text-blue-500"
                    />
                  </div>

                  <div>
                    <h2 className="text-xl font-semibold">
                      Your Notes
                    </h2>

                    <p
                      className="
                        mt-2 text-sm
                        leading-7 text-zinc-400
                      "
                    >
                      မှတ်စုအသစ် ဖန်တီးနိုင်ပြီး
                      Share Link ဖြင့်လည်း
                      မှတ်စုများ လက်ခံနိုင်ပါသည်။
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      onClick={openCreate}
                      className={primaryButton}
                    >
                      <Plus size={18} />

                      New Note
                    </button>

                    <button
                      onClick={openShare}
                      className="
                        flex items-center
                        gap-2 rounded-xl
                        bg-emerald-500/10
                        px-5 py-2.5
                        text-sm font-medium
                        text-emerald-500
                      "
                    >
                      <Share2 size={17} />

                      Share Link
                    </button>
                  </div>
                </div>
              ) : viewMode === "editor" ? (
                /* EDITOR */

                <textarea
                  ref={editorRef}
                  value={active.content}
                  disabled={
                    busy || uploadingImage
                  }
                  maxLength={
                    MAX_CONTENT_LENGTH
                  }
                  onChange={(event) =>
                    updateContent(
                      event.target.value
                    )
                  }
                  placeholder="Write your Markdown here..."
                  spellCheck={false}
                  className="
                    h-full min-h-52 w-full
                    resize-none
                    rounded-2xl border
                    border-zinc-200
                    bg-zinc-50/40
                    p-4 font-mono
                    text-sm leading-8
                    outline-none transition
                    placeholder:text-zinc-400
                    focus:border-blue-500/50
                    focus:ring-2
                    focus:ring-blue-500/5
                    disabled:opacity-60
                    md:p-6
                    dark:border-white/10
                    dark:bg-white/[0.02]
                  "
                />
              ) : active.content ? (
                /* MARKDOWN RESULT */

                <div className="pb-10 pt-2">
                  <NoteMarkdown
                    key={active.id}
                    noteId={active.id}
                    content={active.content}
                  />
                </div>
              ) : (
                /* EMPTY CONTENT */

                <div
                  className="
                    flex h-full flex-col
                    items-center justify-center
                    gap-4
                  "
                >
                  <div
                    className="
                      flex size-16
                      items-center justify-center
                      rounded-3xl
                      bg-zinc-100
                      dark:bg-white/5
                    "
                  >
                    <FileText
                      size={29}
                      className="text-zinc-400"
                    />
                  </div>

                  <p className="text-sm text-zinc-400">
                    Start writing your note...
                  </p>

                  <button
                    onClick={() =>
                      setViewMode("editor")
                    }
                    className="
                      flex items-center gap-2
                      text-sm text-blue-500
                    "
                  >
                    <Pencil size={15} />

                    Open Editor
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* =================================
              BOTTOM COMPOSER
          ================================= */}

          <div
            className="
              shrink-0 px-3 pb-4 pt-3
              md:px-8 md:pb-5
            "
          >
            <div className="relative mx-auto max-w-4xl">
              {/* EMOJI PICKER */}

              {iconOpen && (
                <div
                  className="
                    absolute bottom-full
                    left-0 z-40 mb-3
                    grid max-w-full
                    grid-cols-5 gap-1
                    rounded-3xl
                    border border-zinc-200
                    bg-white p-3
                    shadow-2xl
                    dark:border-white/10
                    dark:bg-zinc-900
                  "
                >
                  {EMOJIS.map((emoji) => (
                    <button
                      type="button"
                      key={emoji}
                      onClick={() =>
                        insertEmoji(emoji)
                      }
                      className="
                        flex size-10
                        items-center justify-center
                        rounded-xl text-xl
                        transition-all
                        hover:scale-110
                        hover:bg-zinc-100
                        dark:hover:bg-white/10
                      "
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              )}

              {/* COMPOSER BOX */}

              <div
                className="
                  flex items-end gap-0.5
                  rounded-[28px]
                  border border-zinc-200
                  bg-white p-2
                  shadow-[0_5px_30px_rgba(0,0,0,0.07)]
                  transition-all
                  focus-within:border-blue-500/40
                  focus-within:shadow-[0_0_24px_rgba(59,130,246,0.08)]
                  md:gap-2
                  dark:border-white/10
                  dark:bg-[#19191c]
                  dark:shadow-black/20
                "
              >
                {/* NEW NOTE BUTTON */}

                <button
                  type="button"
                  onClick={openCreate}
                  disabled={locked}
                  title="New note"
                  className={iconButton}
                >
                  <Plus size={21} />
                </button>

                {/* CAMERA & GALLERY */}

                {active && (
                  <NoteImageUploader
                    key={active.id}
                    noteId={active.id}
                    disabled={
                      busy ||
                      unsaved ||
                      dialog !== null ||
                      mobileOpen ||
                      shareOpen
                    }
                    remainingCharacters={
                      MAX_CONTENT_LENGTH -
                      active.content.length
                    }
                    onUploaded={
                      insertUploadedImages
                    }
                    onUploadingChange={
                      handleUploadingChange
                    }
                  />
                )}

                {/* EMOJI */}

                <button
                  type="button"
                  onClick={() =>
                    setIconOpen((v) => !v)
                  }
                  disabled={
                    busy || uploadingImage
                  }
                  title="Emoji"
                  className={iconButton}
                >
                  <Smile size={20} />
                </button>

                {/* COMPOSER INPUT */}

                <textarea
                  ref={composerRef}
                  value={composer}
                  rows={1}
                  disabled={
                    busy || uploadingImage
                  }
                  onChange={(event) =>
                    setComposer(
                      event.target.value
                    )
                  }
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent
                        .isComposing
                    ) {
                      event.preventDefault();

                      sendToNote();
                    }

                    if (
                      event.key === "Escape"
                    ) {
                      setIconOpen(false);
                    }
                  }}
                  placeholder={
                    uploadingImage
                      ? "Uploading..."
                      : "Write note text..."
                  }
                  className="
                    max-h-40 min-h-10
                    min-w-0 flex-1
                    resize-none
                    overflow-y-auto
                    bg-transparent
                    py-2.5 text-sm
                    leading-6 outline-none
                    placeholder:text-zinc-400
                    disabled:opacity-50
                  "
                />

                {/* SEND */}

                <button
                  type="button"
                  onClick={sendToNote}
                  disabled={
                    !composer.trim() ||
                    busy ||
                    uploadingImage ||
                    status === "conflict"
                  }
                  title="Send"
                  className="
                    flex size-10 shrink-0
                    items-center justify-center
                    rounded-full
                    bg-zinc-950 text-white
                    transition-all
                    hover:scale-105
                    active:scale-95
                    disabled:cursor-not-allowed
                    disabled:opacity-25
                    dark:bg-white
                    dark:text-zinc-950
                  "
                >
                  {uploadingImage ? (
                    <LoaderCircle
                      size={19}
                      className="animate-spin"
                    />
                  ) : (
                    <ArrowUp size={21} />
                  )}
                </button>
              </div>

              {/* COMPOSER FOOTER */}

              <div
                className="
                  mt-2 flex items-center
                  justify-between gap-2
                  px-3 text-[10px]
                  text-zinc-400
                "
              >
                <span className="hidden sm:inline">
                  Enter to send · Shift + Enter
                  for new line
                </span>

                <span className="flex items-center gap-1.5">
                  <ImagePlus size={12} />

                  {imageCount} Images
                </span>

                <span
                  className={
                    (active?.content.length ??
                      0) > 95000
                      ? "text-amber-500"
                      : ""
                  }
                >
                  {(
                    active?.content.length ??
                    0
                  ).toLocaleString()}

                  {" / 100,000"}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* =====================================
          CREATE / RENAME DIALOG
      ===================================== */}

      {(dialog === "create" ||
        dialog === "rename") && (
        <div
          className="
            fixed inset-0 z-[100]
            flex items-center justify-center
            bg-black/40 p-4
            backdrop-blur-sm
          "
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-label={
              dialog === "rename"
                ? "Rename note"
                : "Create note"
            }
            onSubmit={(event) => {
              event.preventDefault();

              if (dialog === "rename") {
                void renameNote();
              } else {
                void createNote();
              }
            }}
            className="
              w-full max-w-md
              rounded-3xl
              border border-zinc-200
              bg-white p-6
              shadow-2xl
              dark:border-white/10
              dark:bg-zinc-900
            "
          >
            <div className="mb-6 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className="
                    flex size-11
                    items-center justify-center
                    rounded-2xl bg-blue-500/10
                  "
                >
                  {dialog === "rename" ? (
                    <Pencil
                      size={20}
                      className="text-blue-500"
                    />
                  ) : (
                    <NotebookPen
                      size={21}
                      className="text-blue-500"
                    />
                  )}
                </div>

                <h2 className="text-lg font-semibold">
                  {dialog === "rename"
                    ? "Rename Note"
                    : "Create New Note"}
                </h2>
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDialog(null);
                  setError("");
                }}
                className={iconButton}
              >
                <X size={19} />
              </button>
            </div>

            <label
              htmlFor="note-title"
              className="
                mb-2 block
                text-sm font-medium
                text-zinc-500
              "
            >
              Note Title
            </label>

            <input
              id="note-title"
              autoFocus
              value={title}
              maxLength={160}
              disabled={busy}
              onChange={(event) =>
                setTitle(event.target.value)
              }
              placeholder="မှတ်စုအမည် ထည့်ပါ..."
              className="
                h-12 w-full
                rounded-xl border
                border-zinc-200
                bg-transparent px-4
                text-sm outline-none
                transition
                focus:border-blue-500
                focus:ring-2
                focus:ring-blue-500/10
                dark:border-white/10
              "
            />

            <div
              className="
                mt-2 flex
                items-center justify-between
                text-xs text-zinc-400
              "
            >
              <span>
                မှတ်စုခေါင်းစဉ်
              </span>

              <span>
                {title.length} / 160
              </span>
            </div>

            {error && (
              <p
                role="alert"
                className="
                  mt-4 rounded-xl
                  bg-red-500/10 p-3
                  text-sm leading-7
                  text-red-500
                "
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setDialog(null);
                  setError("");
                }}
                className={buttonStyle}
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={
                  busy || !title.trim()
                }
                className={primaryButton}
              >
                {busy && (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                )}

                {dialog === "rename"
                  ? "Save Changes"
                  : "Create Note"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =====================================
          DELETE DIALOG
      ===================================== */}

      {dialog === "delete" && (
        <div
          className="
            fixed inset-0 z-[100]
            flex items-center justify-center
            bg-black/40 p-4
            backdrop-blur-sm
          "
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Delete note"
            className="
              w-full max-w-sm
              rounded-3xl
              border border-zinc-200
              bg-white p-6
              shadow-2xl
              dark:border-white/10
              dark:bg-zinc-900
            "
          >
            <div
              className="
                mb-5 flex size-14
                items-center justify-center
                rounded-2xl bg-red-500/10
              "
            >
              <Trash2
                size={25}
                className="text-red-500"
              />
            </div>

            <h2 className="text-lg font-semibold">
              Delete Note?
            </h2>

            <div
              className="
                mt-4 rounded-2xl
                bg-zinc-100 p-4
                dark:bg-white/5
              "
            >
              <div className="flex items-center gap-2">
                <FileText
                  size={17}
                  className="shrink-0 text-blue-500"
                />

                <span className="truncate text-sm font-medium">
                  {active?.title}
                </span>
              </div>

              {active?.source ===
                "PUBLIC_SHARE" && (
                <div className="mt-2 flex items-center gap-2 text-xs text-emerald-500">
                  <Share2 size={13} />

                  {active.submittedBy ||
                    "Guest"}
                </div>
              )}

              {imageCount > 0 && (
                <div
                  className="
                    mt-2 flex items-center
                    gap-2 text-xs
                    text-zinc-400
                  "
                >
                  <ImagePlus size={14} />

                  {imageCount} Images
                </div>
              )}
            </div>

            <p className="mt-4 text-sm leading-7 text-zinc-500">
              ဒီမှတ်စုကို ဖျက်ရန်
              သေချာပါသလား။
              မှတ်စုနှင့်သက်ဆိုင်သော
              ဓာတ်ပုံများလည်း
              ဖျက်သိမ်းခံရနိုင်ပါသည်။
            </p>

            {error && (
              <p
                role="alert"
                className="
                  mt-3 rounded-xl
                  bg-red-500/10 p-3
                  text-sm text-red-500
                "
              >
                {error}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-3">
              <button
                disabled={busy}
                onClick={() => {
                  setDialog(null);
                  setError("");
                }}
                className={buttonStyle}
              >
                Cancel
              </button>

              <button
                disabled={busy}
                onClick={() =>
                  void removeNote()
                }
                className="
                  flex items-center gap-2
                  rounded-xl bg-red-600
                  px-5 py-2.5
                  text-sm font-medium
                  text-white transition
                  hover:bg-red-700
                  disabled:opacity-40
                "
              >
                {busy ? (
                  <LoaderCircle
                    size={16}
                    className="animate-spin"
                  />
                ) : (
                  <Trash2 size={16} />
                )}

                {busy
                  ? "Deleting..."
                  : "Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================
          PUBLIC SHARE DIALOG
      ===================================== */}

      <NoteShareDialog
        open={shareOpen}
        onClose={() => {
          setShareOpen(false);

          void refreshNotes(true);
        }}
      />
    </div>
  );
}