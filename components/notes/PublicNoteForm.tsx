"use client";

/* eslint-disable @next/next/no-img-element */

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ArrowUp,
  Camera,
  Check,
  CircleCheck,
  Eye,
  FileText,
  ImagePlus,
  LoaderCircle,
  Menu,
  NotebookPen,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  Send,
  Share2,
  Smile,
  Trash2,
  TriangleAlert,
  UserRound,
  X,
  CalendarDays,
  Images,
  Clock3,
} from "lucide-react";

import NoteMarkdown from "./NoteMarkdown";

import NoteImageViewer from "./NoteImageViewer";

import type {
  PublicNoteShareInfo,
} from "@/lib/notes/share-types";

/* =========================================
   TYPES
========================================= */

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

type ViewMode = "result" | "editor";

/* =========================================
   CONFIGURATION
========================================= */

const MAX_CONTENT_LENGTH = 98000;

const MAX_TOTAL_IMAGE_SIZE =
  3.5 * 1024 * 1024;

const MAX_ORIGINAL_SIZE =
  30 * 1024 * 1024;

const MAX_IMAGE_DIMENSION = 1600;

const IMAGE_QUALITY = 0.82;

const EMOJIS = [
  "✅", "❌", "⭐", "🔥", "❤️",
  "📌", "📍", "📝", "📚", "📊",
  "💰", "💵", "💳", "🏦", "🪙",
  "📦", "🛒", "🏪", "🚚", "🧾",
  "💡", "🚀", "🎯", "⚠️", "🔒",
  "👍", "😊", "😍", "🤝", "🙏",
];

/* =========================================
   STYLES
========================================= */

const iconButton = `
  flex size-10 shrink-0
  items-center justify-center
  rounded-full
  transition-all duration-200
  hover:bg-zinc-100
  active:scale-90
  dark:hover:bg-white/10
  disabled:cursor-not-allowed
  disabled:opacity-40
  md:size-11
`;

const primaryButton = `
  inline-flex items-center
  justify-center gap-2
  rounded-xl bg-blue-600
  px-5 py-3 text-sm
  font-medium text-white
  transition-all duration-200
  hover:bg-blue-700
  active:scale-95
  disabled:cursor-not-allowed
  disabled:opacity-40
`;

const inputStyle = `
  w-full rounded-xl
  border border-zinc-200
  bg-white px-3.5 py-3
  text-base leading-7
  outline-none transition-all
  placeholder:text-zinc-400
  focus:border-blue-500/50
  focus:ring-2 focus:ring-blue-500/10
  dark:border-white/10
  dark:bg-white/[0.04]
  md:text-sm
`;

/* =========================================
   FILE SIZE
========================================= */

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${
    (bytes / 1024 / 1024).toFixed(2)
  } MB`;
}

/* =========================================
   DATE FORMAT
========================================= */

function formatDate(value: number) {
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
   IMAGE COMPRESSION
========================================= */

async function compressPhoto(
  file: File
): Promise<File> {
  if (
    !file.size ||
    file.size > MAX_ORIGINAL_SIZE
  ) {
    throw new Error(
      "မူလဓာတ်ပုံသည် 30 MB ထက် မကျော်ရပါ။"
    );
  }

  if (
    !file.type.startsWith("image/") ||
    file.type === "image/svg+xml"
  ) {
    throw new Error(
      "ဓာတ်ပုံ Format မှားနေပါသည်။"
    );
  }

  const url = URL.createObjectURL(file);

  try {
    const image = new Image();

    image.src = url;

    await image.decode();

    const originalWidth =
      image.naturalWidth;

    const originalHeight =
      image.naturalHeight;

    if (
      !originalWidth ||
      !originalHeight
    ) {
      throw new Error(
        "ဓာတ်ပုံဖတ်၍ မရပါ။"
      );
    }

    const ratio = Math.min(
      1,
      MAX_IMAGE_DIMENSION /
        Math.max(
          originalWidth,
          originalHeight
        )
    );

    const canvas =
      document.createElement("canvas");

    canvas.width = Math.max(
      1,
      Math.round(originalWidth * ratio)
    );

    canvas.height = Math.max(
      1,
      Math.round(originalHeight * ratio)
    );

    const context =
      canvas.getContext("2d");

    if (!context) {
      throw new Error(
        "Image processing failed."
      );
    }

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      canvas.width,
      canvas.height
    );

    context.imageSmoothingEnabled = true;

    context.imageSmoothingQuality = "high";

    context.drawImage(
      image,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const blob = await new Promise<Blob>(
      (resolve, reject) => {
        canvas.toBlob(
          (result) => {
            if (!result) {
              reject(
                new Error(
                  "Image compression failed."
                )
              );

              return;
            }

            resolve(result);
          },
          "image/jpeg",
          IMAGE_QUALITY
        );
      }
    );

    return new File(
      [blob],
      `photo-${crypto.randomUUID()}.jpg`,
      {
        type: "image/jpeg",
      }
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* =========================================
   MAIN COMPONENT
========================================= */

export default function PublicNoteForm() {
  /* =========================================
     REFS
  ========================================= */

  const tokenRef = useRef("");

  const requestIdRef = useRef("");

  const submittingRef = useRef(false);

  const processingRef = useRef(false);

  const cameraRef =
    useRef<HTMLInputElement>(null);

  const galleryRef =
    useRef<HTMLInputElement>(null);

  const composerRef =
    useRef<HTMLTextAreaElement>(null);

  const editorRef =
    useRef<HTMLTextAreaElement>(null);

  const contentRef =
    useRef<HTMLDivElement>(null);

  const urlsRef = useRef(
    new Set<string>()
  );

  /* =========================================
     SHARE STATE
  ========================================= */

  const [info, setInfo] =
    useState<PublicNoteShareInfo | null>(
      null
    );

  const [loading, setLoading] =
    useState(true);

  const [busy, setBusy] =
    useState(false);

  const [processing, setProcessing] =
    useState(false);

  const [success, setSuccess] =
    useState(false);

  const [uncertain, setUncertain] =
    useState(false);

  const [error, setError] =
    useState("");

  /* =========================================
     NOTE STATE
  ========================================= */

  const [title, setTitle] =
    useState("");

  const [content, setContent] =
    useState("");

  const [composer, setComposer] =
    useState("");

  const [submittedBy, setSubmittedBy] =
    useState("");

  const [images, setImages] =
    useState<PreviewImage[]>([]);

  const [selectedImage, setSelectedImage] =
    useState<PreviewImage | null>(null);

  /* =========================================
     UI STATE
  ========================================= */

  const [sidebarOpen, setSidebarOpen] =
    useState(true);

  const [mobileOpen, setMobileOpen] =
    useState(false);

  const [iconOpen, setIconOpen] =
    useState(false);

  const [viewMode, setViewMode] =
    useState<ViewMode>("result");

  const [confirmOpen, setConfirmOpen] =
    useState(false);

  const [submittedAt, setSubmittedAt] =
    useState<number | null>(null);

  const locked =
    busy || processing || uncertain;

  const totalImageSize = images.reduce(
    (total, image) =>
      total + image.file.size,
    0
  );

  const hasDraft = Boolean(
    title.trim() ||
    content.trim() ||
    composer.trim() ||
    images.length
  );

  /* =========================================
     VALIDATE SHARE LINK
  ========================================= */

  useEffect(() => {
    const controller =
      new AbortController();

    async function initialize() {
      try {
        const hash =
          window.location.hash.slice(1);

        const params =
          new URLSearchParams(hash);

        const token = params.get("token");

        if (
          !token ||
          !/^[A-Za-z0-9_-]{43,128}$/.test(
            token
          )
        ) {
          throw new Error(
            "Share Link မှားနေပါသည်။"
          );
        }

        tokenRef.current = token;

        const response = await fetch(
          "/api/public/notes/info",
          {
            method: "POST",

            headers: {
              "X-Note-Share-Token": token,
            },

            credentials: "omit",

            cache: "no-store",

            signal: controller.signal,
          }
        );

        const data = await response
          .json()
          .catch(() => null);

        if (!response.ok || !data) {
          throw new Error(
            data?.message ??
              `Share Link Error (${response.status})`
          );
        }

        setInfo(data);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        setError(
          error instanceof Error
            ? error.message
            : "Share Link ဖွင့်၍မရပါ။"
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void initialize();

    return () => {
      controller.abort();
    };
  }, []);

  /* =========================================
     CLEANUP IMAGE URLS
  ========================================= */

  useEffect(() => {
    const urls = urlsRef.current;

    return () => {
      urls.forEach((url) => {
        URL.revokeObjectURL(url);
      });

      urls.clear();
    };
  }, []);

  /* =========================================
     UNSAVED WARNING
  ========================================= */

  useEffect(() => {
    function beforeUnload(
      event: BeforeUnloadEvent
    ) {
      if (
        hasDraft ||
        busy ||
        uncertain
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
  }, [hasDraft, busy, uncertain]);

  /* =========================================
     AUTO RESIZE COMPOSER
  ========================================= */

  useEffect(() => {
    const input = composerRef.current;

    if (!input) return;

    input.style.height = "auto";

    input.style.height = `${
      Math.min(input.scrollHeight, 150)
    }px`;
  }, [composer]);

  /* =========================================
     ESCAPE KEY
  ========================================= */

  useEffect(() => {
    function handleKey(
      event: KeyboardEvent
    ) {
      if (event.key !== "Escape") {
        return;
      }

      setIconOpen(false);
      setMobileOpen(false);
      setSelectedImage(null);

      if (!busy) {
        setConfirmOpen(false);
      }
    }

    window.addEventListener(
      "keydown",
      handleKey
    );

    return () => {
      window.removeEventListener(
        "keydown",
        handleKey
      );
    };
  }, [busy]);

  /* =========================================
     SCROLL TO BOTTOM
  ========================================= */

  function scrollToBottom() {
    requestAnimationFrame(() => {
      const container =
        contentRef.current;

      container?.scrollTo({
        top: container.scrollHeight,
        behavior: "smooth",
      });
    });
  }

  /* =========================================
     ADD IMAGES
  ========================================= */

  async function addImages(
    files: File[]
  ) {
    if (
      !info ||
      !info.allowImages ||
      locked ||
      processingRef.current ||
      submittingRef.current ||
      !files.length
    ) {
      return;
    }

    if (
      images.length + files.length >
      info.maxImages
    ) {
      setError(
        `ဓာတ်ပုံ ${info.maxImages} ပုံအထိသာ ထည့်နိုင်ပါသည်။`
      );

      return;
    }

    processingRef.current = true;

    setProcessing(true);
    setError("");
    setIconOpen(false);

    const result: PreviewImage[] = [];

    try {
      for (const original of files) {
        const file =
          await compressPhoto(original);

        const url =
          URL.createObjectURL(file);

        urlsRef.current.add(url);

        result.push({
          id: crypto.randomUUID(),
          file,
          url,
        });
      }

      const total = [
        ...images,
        ...result,
      ].reduce(
        (sum, item) =>
          sum + item.file.size,
        0
      );

      if (total > MAX_TOTAL_IMAGE_SIZE) {
        throw new Error(
          "ဓာတ်ပုံစုစုပေါင်း 3.5 MB ကျော်နေပါသည်။ ပုံအရေအတွက် လျှော့ပေးပါ။"
        );
      }

      setImages((previous) => [
        ...previous,
        ...result,
      ]);

      setViewMode("result");

      scrollToBottom();
    } catch (error) {
      result.forEach((image) => {
        URL.revokeObjectURL(image.url);

        urlsRef.current.delete(image.url);
      });

      setError(
        error instanceof Error
          ? error.message
          : "ဓာတ်ပုံ ပြင်ဆင်၍မရပါ။"
      );
    } finally {
      processingRef.current = false;

      setProcessing(false);
    }
  }

  /* =========================================
     CLIPBOARD IMAGE & DRAG DROP
  ========================================= */

  useEffect(() => {
    function handlePaste(
      event: ClipboardEvent
    ) {
      if (
        locked ||
        !info?.allowImages ||
        success ||
        confirmOpen
      ) {
        return;
      }

      const files = Array.from(
        event.clipboardData?.files ?? []
      ).filter((file) =>
        file.type.startsWith("image/")
      );

      if (files.length > 0) {
        event.preventDefault();

        void addImages(files);
      }
    }

    function handleDragOver(
      event: DragEvent
    ) {
      if (
        event.dataTransfer?.types.includes(
          "Files"
        )
      ) {
        event.preventDefault();
      }
    }

    function handleDrop(
      event: DragEvent
    ) {
      if (
        !event.dataTransfer?.types.includes(
          "Files"
        )
      ) {
        return;
      }

      event.preventDefault();

      if (
        locked ||
        !info?.allowImages ||
        success ||
        confirmOpen
      ) {
        return;
      }

      void addImages(
        Array.from(event.dataTransfer.files)
      );
    }

    window.addEventListener(
      "paste",
      handlePaste
    );

    window.addEventListener(
      "dragover",
      handleDragOver
    );

    window.addEventListener(
      "drop",
      handleDrop
    );

    return () => {
      window.removeEventListener(
        "paste",
        handlePaste
      );

      window.removeEventListener(
        "dragover",
        handleDragOver
      );

      window.removeEventListener(
        "drop",
        handleDrop
      );
    };
  });

  /* =========================================
     REMOVE IMAGE
  ========================================= */

  function removeImage(id: string) {
    if (locked) return;

    const image = images.find(
      (item) => item.id === id
    );

    if (image) {
      URL.revokeObjectURL(image.url);

      urlsRef.current.delete(image.url);
    }

    setImages((previous) =>
      previous.filter(
        (item) => item.id !== id
      )
    );
  }

  /* =========================================
     CLEAR CURRENT NOTE
  ========================================= */

  function clearDraft() {
    if (locked) return;

    if (
      hasDraft &&
      !window.confirm(
        "လက်ရှိရေးထားသော မှတ်စုနှင့် ဓာတ်ပုံများကို ရှင်းလင်းမည်လား။"
      )
    ) {
      return;
    }

    images.forEach((image) => {
      URL.revokeObjectURL(image.url);

      urlsRef.current.delete(image.url);
    });

    setTitle("");
    setContent("");
    setComposer("");
    setImages([]);
    setError("");

    setViewMode("result");

    setIconOpen(false);
    setMobileOpen(false);

    requestIdRef.current = "";
  }

  /* =========================================
     INSERT EMOJI
  ========================================= */

  function insertEmoji(emoji: string) {
    const input = composerRef.current;

    if (!input || locked) return;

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
     APPEND MESSAGE TO NOTE
  ========================================= */

  function appendMessage() {
    if (locked) return;

    const text = composer.trim();

    if (!text) return;

    const next = content
      ? `${content}\n\n${text}`
      : text;

    if (next.length > MAX_CONTENT_LENGTH) {
      setError(
        "စာလုံးရေ သတ်မှတ်ချက် ကျော်နေပါသည်။"
      );

      return;
    }

    setContent(next);

    setComposer("");
    setError("");
    setIconOpen(false);

    setViewMode("result");

    scrollToBottom();

    composerRef.current?.focus();
  }

  /* =========================================
     OPEN SUBMIT CONFIRMATION
  ========================================= */

  function openConfirmation() {
    if (locked) return;

    if (!title.trim()) {
      setError(
        "မှတ်စုခေါင်းစဉ် ထည့်ပေးပါ။"
      );

      if (
        window.matchMedia(
          "(max-width: 767px)"
        ).matches
      ) {
        setMobileOpen(true);
      } else {
        setSidebarOpen(true);
      }

      return;
    }

    const remaining = composer.trim();

    const finalContent = remaining
      ? content
        ? `${content}\n\n${remaining}`
        : remaining
      : content;

    if (
      !finalContent.trim() &&
      !images.length
    ) {
      setError(
        "စာသား သို့မဟုတ် ဓာတ်ပုံ ထည့်ပါ။"
      );

      setMobileOpen(false);

      return;
    }

    if (
      finalContent.length >
      MAX_CONTENT_LENGTH
    ) {
      setError(
        "စာလုံးရေ သတ်မှတ်ချက် ကျော်နေပါသည်။"
      );

      return;
    }

    setContent(finalContent);

    setComposer("");
    setError("");
    setIconOpen(false);
    setMobileOpen(false);

    setConfirmOpen(true);
  }

  /* =========================================
     SUBMIT PUBLIC NOTE
  ========================================= */

  async function submitNote() {
    if (
      !info ||
      submittingRef.current ||
      processingRef.current
    ) {
      return;
    }

    if (
      !title.trim() ||
      (!content.trim() && !images.length)
    ) {
      return;
    }

    submittingRef.current = true;

    setBusy(true);
    setError("");

    try {
      if (!requestIdRef.current) {
        requestIdRef.current =
          crypto.randomUUID();
      }

      const formData = new FormData();

      formData.append(
        "requestId",
        requestIdRef.current
      );

      formData.append(
        "title",
        title.trim()
      );

      formData.append(
        "content",
        content
      );

      formData.append(
        "submittedBy",
        submittedBy.trim()
      );

      for (const image of images) {
        formData.append(
          "images",
          image.file,
          image.file.name
        );
      }

      const response = await fetch(
        "/api/public/notes/submit",
        {
          method: "POST",

          headers: {
            "X-Note-Share-Token":
              tokenRef.current,
          },

          body: formData,

          credentials: "omit",
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (!response.ok) {
        const mayBeUncertain =
          response.status >= 500 ||
          response.status === 408 ||
          response.status === 429 ||
          data?.code ===
            "IDEMPOTENCY_CONFLICT";

        setUncertain(mayBeUncertain);

        if (!mayBeUncertain) {
          requestIdRef.current = "";
        }

        setError(
          data?.message ??
            `Submit failed (${response.status})`
        );

        setConfirmOpen(false);

        return;
      }

      if (data?.ok !== true) {
        setUncertain(true);

        setError(
          "တင်သွင်းမှု အခြေအနေ မသေချာပါ။ မူလ Request ဖြင့် Retry လုပ်ပါ။"
        );

        setConfirmOpen(false);

        return;
      }

      images.forEach((image) => {
        URL.revokeObjectURL(image.url);

        urlsRef.current.delete(image.url);
      });

      setSubmittedAt(
        typeof data.submittedAt === "number"
          ? data.submittedAt
          : null
      );

      setImages([]);
      setTitle("");
      setContent("");
      setComposer("");

      setConfirmOpen(false);
      setUncertain(false);
      setSuccess(true);

      requestIdRef.current = "";
    } catch {
      setConfirmOpen(false);

      setUncertain(true);

      setError(
        "Server နှင့် ချိတ်ဆက်မှု ပြတ်တောက်နေပါသည်။ မူလ Request ဖြင့် Retry လုပ်ပါ။"
      );
    } finally {
      submittingRef.current = false;

      setBusy(false);
    }
  }

  /* =========================================
     LOADING
  ========================================= */

  if (loading) {
    return (
      <div
        className="
          flex min-h-dvh
          flex-col items-center
          justify-center gap-4
          bg-white dark:bg-[#0b0b0d]
        "
      >
        <div
          className="
            flex size-16
            items-center justify-center
            rounded-3xl
            bg-blue-500/10
          "
        >
          <NotebookPen
            size={32}
            className="text-blue-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <LoaderCircle
            size={17}
            className="animate-spin text-blue-500"
          />

          <span className="text-sm text-zinc-400">
            Opening Notes...
          </span>
        </div>
      </div>
    );
  }

  /* =========================================
     INVALID SHARE LINK
  ========================================= */

  if (!info) {
    return (
      <div
        className="
          flex min-h-dvh
          items-center justify-center
          bg-white p-5
          dark:bg-[#0b0b0d]
        "
      >
        <div className="max-w-sm text-center">
          <div
            className="
              mx-auto flex size-20
              items-center justify-center
              rounded-3xl
              bg-amber-500/10
            "
          >
            <TriangleAlert
              size={37}
              className="text-amber-500"
            />
          </div>

          <h2 className="mt-6 text-xl font-semibold">
            Link Unavailable
          </h2>

          <p className="mt-3 text-sm leading-7 text-zinc-500">
            {error}
          </p>

          <button
            onClick={() =>
              window.location.reload()
            }
            className={`${primaryButton} mt-6`}
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  /* =========================================
     SUCCESS PAGE
  ========================================= */

  if (success) {
    return (
      <div
        className="
          flex min-h-dvh
          items-center justify-center
          bg-white p-5
          dark:bg-[#0b0b0d]
        "
      >
        <div className="w-full max-w-sm text-center">
          <div
            className="
              mx-auto flex size-24
              items-center justify-center
              rounded-full
              bg-emerald-500/10
              shadow-[0_0_50px_rgba(16,185,129,0.15)]
            "
          >
            <CircleCheck
              size={50}
              className="text-emerald-500"
            />
          </div>

          <h2 className="mt-7 text-2xl font-semibold">
            Submitted
          </h2>

          <p className="mt-3 text-sm leading-7 text-zinc-500">
            မှတ်စုကို အောင်မြင်စွာ
            တင်သွင်းပြီးပါပြီ။
          </p>

          {submittedAt && (
            <p className="mt-3 text-xs text-zinc-400">
              {formatDate(submittedAt)}
            </p>
          )}

          <button
            onClick={() => {
              setSuccess(false);
              setViewMode("result");
              setError("");
            }}
            className={`
              ${primaryButton}
              mt-7 h-12 w-full
            `}
          >
            <Plus size={18} />

            နောက်ထပ်မှတ်စု တင်မည်
          </button>
        </div>
      </div>
    );
  }

  /* =========================================
     SIDEBAR
  ========================================= */

  const sidebar = (
    <div className="flex h-full min-h-0 flex-col">
      {/* HEADER */}

      <div className="flex items-center justify-between p-4">
        <div className="flex items-center gap-3">
          <div
            className="
              flex size-10
              items-center justify-center
              rounded-2xl
              bg-blue-500/10
            "
          >
            <NotebookPen
              size={20}
              className="text-blue-500"
            />
          </div>

          <div>
            <h2 className="text-sm font-semibold">
              Code Notes
            </h2>

            <span className="text-[11px] text-zinc-400">
              Public Submission
            </span>
          </div>
        </div>

        <button
          onClick={() =>
            setMobileOpen(false)
          }
          className="p-2 md:hidden"
        >
          <X size={19} />
        </button>
      </div>

      {/* SIDEBAR BODY */}

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-3">
        {/* SHARE INFORMATION */}

        <div
          className="
            rounded-2xl
            border border-emerald-500/15
            bg-emerald-500/[0.06]
            p-4
          "
        >
          <div className="flex items-center gap-2">
            <Share2
              size={16}
              className="text-emerald-500"
            />

            <span className="text-xs font-medium text-emerald-500">
              Shared Workspace
            </span>
          </div>

          <h3 className="mt-3 break-words text-sm font-semibold leading-7">
            {info.linkName}
          </h3>
        </div>

        {/* SUBMITTED BY */}

        <div>
          <label className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-500">
            <UserRound size={15} />

            တင်သွင်းသူအမည်
          </label>

          <input
            value={submittedBy}
            disabled={locked}
            maxLength={100}
            onChange={(event) =>
              setSubmittedBy(
                event.target.value
              )
            }
            placeholder="သင့်အမည်"
            className={inputStyle}
          />
        </div>

        {/* NOTE TITLE */}

        <div>
          <label className="mb-2 flex items-center gap-2 text-xs font-medium text-zinc-500">
            <FileText size={15} />

            မှတ်စုခေါင်းစဉ်

            <span className="text-red-500">
              *
            </span>
          </label>

          <input
            value={title}
            disabled={locked}
            maxLength={160}
            onChange={(event) =>
              setTitle(event.target.value)
            }
            placeholder="မှတ်စုအမည်"
            className={inputStyle}
          />
        </div>

        {/* NOTE INFORMATION */}

        <div
          className="
            space-y-4 rounded-2xl
            bg-zinc-100/80 p-4
            dark:bg-white/[0.04]
          "
        >
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs text-zinc-500">
              <FileText size={15} />

              Characters
            </span>

            <span className="text-xs font-semibold">
              {content.length.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2 text-xs text-zinc-500">
              <Images size={15} />

              Images
            </span>

            <span className="text-xs font-semibold">
              {images.length}
              {" / "}
              {info.allowImages
                ? info.maxImages
                : 0}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-zinc-500">
              Image Size
            </span>

            <span className="text-xs font-semibold">
              {formatSize(totalImageSize)}
            </span>
          </div>
        </div>

        {/* EXPIRATION */}

        <div className="flex items-start gap-3 px-1">
          <CalendarDays
            size={17}
            className="mt-0.5 shrink-0 text-zinc-400"
          />

          <div>
            <p className="text-[11px] text-zinc-400">
              Link Expiration
            </p>

            <p className="mt-1 text-xs font-medium">
              {formatDate(info.expiresAt)}
            </p>
          </div>
        </div>

        {error && mobileOpen && (
          <p className="rounded-xl bg-red-500/10 p-3 text-xs leading-6 text-red-500">
            {error}
          </p>
        )}
      </div>

      {/* SIDEBAR FOOTER */}

      <div
        className="
          space-y-2 border-t
          border-zinc-200/70
          p-4 dark:border-white/5
        "
      >
        <button
          disabled={busy || processing}
          onClick={() => {
            if (uncertain) {
              void submitNote();
            } else {
              openConfirmation();
            }
          }}
          className={`
            ${primaryButton}
            h-12 w-full
          `}
        >
          {busy ? (
            <LoaderCircle
              size={18}
              className="animate-spin"
            />
          ) : (
            <Send size={17} />
          )}

          {busy
            ? "Submitting..."
            : uncertain
              ? "Retry"
              : "မှတ်စုတင်မည်"}
        </button>

        <button
          onClick={clearDraft}
          disabled={locked}
          className="
            flex h-11 w-full
            items-center justify-center
            gap-2 rounded-xl
            text-sm text-red-500
            transition
            hover:bg-red-500/10
            disabled:opacity-40
          "
        >
          <Trash2 size={16} />

          Clear Note
        </button>
      </div>
    </div>
  );

  /* =========================================
     MAIN WORKSPACE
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
      {/* CAMERA INPUT */}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => {
          const files = Array.from(
            event.target.files ?? []
          );

          event.target.value = "";

          void addImages(files);
        }}
      />

      {/* GALLERY INPUT */}

      <input
        ref={galleryRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        multiple
        hidden
        onChange={(event) => {
          const files = Array.from(
            event.target.files ?? []
          );

          event.target.value = "";

          void addImages(files);
        }}
      />

      {/* =====================================
          TOP HEADER
      ===================================== */}

      <header
        className="
          flex h-16 shrink-0
          items-center justify-between
          gap-3 border-b
          border-zinc-200/70
          bg-white/90 px-3
          backdrop-blur-xl
          md:px-6
          dark:border-white/[0.06]
          dark:bg-[#0b0b0d]/90
        "
      >
        <div className="flex min-w-0 items-center gap-3">
          {/* MOBILE MENU */}

          <button
            onClick={() =>
              setMobileOpen(true)
            }
            className="rounded-xl p-2 md:hidden"
          >
            <Menu size={21} />
          </button>

          {/* DESKTOP MENU */}

          <button
            onClick={() =>
              setSidebarOpen((v) => !v)
            }
            className="
              hidden rounded-xl
              p-2 transition
              hover:bg-zinc-100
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
            <h1 className="truncate text-sm font-bold tracking-[0.16em]">
              BINHLAIG
            </h1>

            <p className="text-[10px] text-zinc-400">
              Code Notes
            </p>
          </div>

          <span
            className="
              hidden items-center
              gap-1.5 rounded-full
              bg-emerald-500/10
              px-3 py-1.5 text-xs
              font-medium
              text-emerald-500
              sm:inline-flex
            "
          >
            <Share2 size={13} />

            Shared
          </span>
        </div>

        {/* HEADER ACTIONS */}

        <div className="flex items-center gap-2">
          <button
            disabled={locked}
            onClick={clearDraft}
            className="
              flex items-center
              gap-2 rounded-xl
              p-2 text-sm font-medium
              transition
              hover:bg-zinc-100
              dark:hover:bg-white/10
              disabled:opacity-40
              md:px-3
            "
          >
            <Plus size={18} />

            <span className="hidden sm:inline">
              New Note
            </span>
          </button>

          <button
            disabled={busy || processing}
            onClick={() => {
              if (uncertain) {
                void submitNote();
              } else {
                openConfirmation();
              }
            }}
            className="
              flex items-center gap-2
              rounded-xl bg-blue-600
              px-4 py-2.5
              text-sm font-medium
              text-white transition
              hover:bg-blue-700
              active:scale-95
              disabled:opacity-40
            "
          >
            {busy ? (
              <LoaderCircle
                size={17}
                className="animate-spin"
              />
            ) : (
              <Send size={16} />
            )}

            {uncertain ? "Retry" : "Submit"}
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

        {/* MOBILE DRAWER */}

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
            MAIN CONTENT
        =================================== */}

        <main className="flex min-w-0 flex-1 flex-col">
          {/* TOOLBAR */}

          <div
            className="
              flex shrink-0
              flex-wrap items-center
              justify-between
              gap-3 px-4 py-4
              md:px-8
            "
          >
            <div className="min-w-0 flex-1">
              <input
                value={title}
                disabled={locked}
                maxLength={160}
                onChange={(event) =>
                  setTitle(event.target.value)
                }
                placeholder="မှတ်စုခေါင်းစဉ်..."
                className="
                  w-full bg-transparent
                  text-base font-semibold
                  leading-8 outline-none
                  placeholder:text-zinc-400
                  md:text-lg
                "
              />

              <div className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                {busy || processing ? (
                  <>
                    <LoaderCircle
                      size={13}
                      className="animate-spin text-blue-500"
                    />

                    {processing
                      ? "Processing image..."
                      : "Submitting..."}
                  </>
                ) : (
                  <>
                    <Clock3 size={13} />

                    {hasDraft
                      ? "Draft · Not submitted"
                      : "Ready"}
                  </>
                )}
              </div>
            </div>

            {/* RESULT / EDITOR */}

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
                      ? "bg-white shadow-sm dark:bg-zinc-800"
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
                      ? "bg-white shadow-sm dark:bg-zinc-800"
                      : "text-zinc-400"
                  }
                `}
              >
                <Pencil size={14} />

                Editor
              </button>
            </div>
          </div>

          {/* MOBILE SUBMITTER NAME */}

          <div className="px-4 pb-3 md:hidden">
            <div
              className="
                flex items-center gap-2
                rounded-xl bg-zinc-100
                px-3 py-2
                dark:bg-white/5
              "
            >
              <UserRound
                size={16}
                className="text-zinc-400"
              />

              <input
                value={submittedBy}
                maxLength={100}
                disabled={locked}
                onChange={(event) =>
                  setSubmittedBy(
                    event.target.value
                  )
                }
                placeholder="တင်သွင်းသူအမည်"
                className="
                  min-w-0 flex-1
                  bg-transparent
                  text-base outline-none
                "
              />
            </div>
          </div>

          {/* ERROR MESSAGE */}

          {error && (
            <div
              role="alert"
              className="
                mx-4 mb-3
                flex items-center
                justify-between gap-3
                rounded-2xl
                bg-red-500/10
                px-4 py-3
                text-sm leading-7
                text-red-500
                md:mx-8
              "
            >
              <span>{error}</span>

              {!uncertain && (
                <button
                  onClick={() =>
                    setError("")
                  }
                >
                  <X size={17} />
                </button>
              )}
            </div>
          )}

          {/* =================================
              RESULT / EDITOR CONTENT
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
              {viewMode === "editor" ? (
                <textarea
                  ref={editorRef}
                  value={content}
                  disabled={locked}
                  maxLength={
                    MAX_CONTENT_LENGTH
                  }
                  onChange={(event) =>
                    setContent(
                      event.target.value
                    )
                  }
                  placeholder="Write your Markdown here..."
                  spellCheck={false}
                  className="
                    h-full min-h-52
                    w-full resize-none
                    rounded-2xl
                    border border-zinc-200
                    bg-zinc-50/40
                    p-5 font-mono
                    text-sm leading-8
                    outline-none transition
                    placeholder:text-zinc-400
                    focus:border-blue-500/50
                    focus:ring-2
                    focus:ring-blue-500/5
                    dark:border-white/10
                    dark:bg-white/[0.02]
                  "
                />
              ) : content || images.length ? (
                <div className="pb-10 pt-2">
                  {/* MARKDOWN PREVIEW */}

                  {content && (
                    <NoteMarkdown
                      noteId=""
                      content={content}
                    />
                  )}

                  {/* LOCAL IMAGE PREVIEW */}

                  {images.length > 0 && (
                    <div
                      className="
                        mt-6 space-y-5
                      "
                    >
                      {images.map((image) => (
                        <div
                          key={image.id}
                          className="
                            group relative
                            w-fit max-w-full
                            overflow-hidden
                            rounded-2xl
                            border border-zinc-200
                            bg-zinc-50
                            shadow-sm transition
                            hover:shadow-lg
                            dark:border-white/10
                            dark:bg-zinc-900
                          "
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setSelectedImage(
                                image
                              )
                            }
                            className="
                              block max-w-full
                              cursor-zoom-in
                            "
                          >
                            <img
                              src={image.url}
                              alt={image.file.name}
                              onLoad={
                                scrollToBottom
                              }
                              className="
                                max-h-[480px]
                                max-w-full
                                object-contain
                              "
                            />
                          </button>

                          <button
                            disabled={locked}
                            onClick={() =>
                              removeImage(
                                image.id
                              )
                            }
                            className="
                              absolute right-3
                              top-3 flex size-10
                              items-center
                              justify-center
                              rounded-full
                              bg-black/60
                              text-white
                              backdrop-blur-md
                              transition
                              hover:bg-red-500
                              disabled:opacity-40
                            "
                          >
                            <Trash2 size={17} />
                          </button>

                          <div
                            className="
                              flex items-center
                              justify-between
                              gap-3 px-4 py-2.5
                              text-xs text-zinc-400
                            "
                          >
                            <span className="truncate">
                              {image.file.name}
                            </span>

                            <span className="shrink-0">
                              {formatSize(
                                image.file.size
                              )}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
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
                    <h2 className="text-xl font-semibold leading-9">
                      {info.linkName}
                    </h2>

                    <p className="mt-2 text-sm leading-7 text-zinc-400">
                      မှတ်စုရေးသားပြီး
                      တင်သွင်းနိုင်ပါသည်။
                    </p>
                  </div>

                  <div className="flex flex-wrap justify-center gap-3">
                    <button
                      disabled={locked}
                      onClick={() => {
                        setViewMode("editor");

                        requestAnimationFrame(
                          () => {
                            editorRef.current?.focus();
                          }
                        );
                      }}
                      className="
                        flex items-center gap-2
                        rounded-xl
                        bg-zinc-100
                        px-4 py-3 text-sm
                        dark:bg-white/5
                      "
                    >
                      <Pencil size={17} />

                      Write Note
                    </button>

                    {info.allowImages && (
                      <button
                        disabled={locked}
                        onClick={() =>
                          cameraRef.current?.click()
                        }
                        className="
                          flex items-center
                          gap-2 rounded-xl
                          bg-blue-500/10
                          px-4 py-3 text-sm
                          text-blue-500
                        "
                      >
                        <Camera size={19} />

                        Take Photo
                      </button>
                    )}
                  </div>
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
                    rounded-3xl border
                    border-zinc-200
                    bg-white p-3 shadow-2xl
                    dark:border-white/10
                    dark:bg-zinc-900
                  "
                >
                  {EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() =>
                        insertEmoji(emoji)
                      }
                      className="
                        flex size-10
                        items-center justify-center
                        rounded-xl text-xl
                        transition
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

              {/* UPLOAD PROCESS */}

              {processing && (
                <div
                  className="
                    mb-3 flex items-center
                    justify-center gap-2
                    rounded-xl bg-blue-500/5
                    p-3 text-sm text-blue-500
                  "
                >
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />

                  ဓာတ်ပုံ ပြင်ဆင်နေသည်...
                </div>
              )}

              {/* COMPOSER */}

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
                {/* GALLERY */}

                {info.allowImages && (
                  <>
                    <button
                      type="button"
                      title="Gallery"
                      disabled={
                        locked ||
                        images.length >=
                          info.maxImages
                      }
                      onClick={() =>
                        galleryRef.current?.click()
                      }
                      className={iconButton}
                    >
                      <ImagePlus size={21} />
                    </button>

                    {/* CAMERA */}

                    <button
                      type="button"
                      title="Take Photo"
                      disabled={
                        locked ||
                        images.length >=
                          info.maxImages
                      }
                      onClick={() =>
                        cameraRef.current?.click()
                      }
                      className="
                        flex size-10 shrink-0
                        items-center justify-center
                        rounded-full
                        bg-blue-500/10
                        text-blue-500
                        transition-all
                        hover:bg-blue-500/20
                        hover:shadow-[0_0_18px_rgba(59,130,246,0.25)]
                        active:scale-90
                        disabled:opacity-40
                        md:size-11
                      "
                    >
                      <Camera size={22} />
                    </button>
                  </>
                )}

                {/* EMOJI */}

                <button
                  type="button"
                  disabled={locked}
                  onClick={() =>
                    setIconOpen((v) => !v)
                  }
                  className={iconButton}
                >
                  <Smile size={20} />
                </button>

                {/* TEXT INPUT */}

                <textarea
                  ref={composerRef}
                  rows={1}
                  value={composer}
                  disabled={locked}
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

                      appendMessage();
                    }
                  }}
                  placeholder="Write note text..."
                  className="
                    max-h-40 min-h-10
                    min-w-0 flex-1
                    resize-none overflow-y-auto
                    bg-transparent py-2.5
                    text-base leading-6
                    outline-none
                    placeholder:text-zinc-400
                    md:text-sm
                  "
                />

                {/* ADD TO NOTE */}

                <button
                  type="button"
                  title="Add text to note"
                  onClick={appendMessage}
                  disabled={
                    !composer.trim() ||
                    locked
                  }
                  className="
                    flex size-10 shrink-0
                    items-center justify-center
                    rounded-full
                    bg-zinc-950 text-white
                    transition-all
                    hover:scale-105
                    active:scale-95
                    disabled:opacity-25
                    dark:bg-white
                    dark:text-zinc-950
                  "
                >
                  <ArrowUp size={21} />
                </button>
              </div>

              {/* FOOTER */}

              <div
                className="
                  mt-2 flex items-center
                  justify-between gap-2
                  px-3 text-[10px]
                  text-zinc-400
                "
              >
                <span className="hidden sm:inline">
                  Enter to add · Shift + Enter
                  for new line
                </span>

                <span className="flex items-center gap-1.5">
                  <ImagePlus size={12} />

                  {images.length} Images
                </span>

                <span>
                  {content.length.toLocaleString()}
                  {" / 98,000"}
                </span>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* =====================================
          SUBMIT CONFIRMATION DIALOG
      ===================================== */}

      {confirmOpen && (
        <div
          className="
            fixed inset-0 z-[100]
            flex items-center justify-center
            bg-black/45 p-4
            backdrop-blur-sm
          "
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Confirm submission"
            className="
              w-full max-w-md
              rounded-3xl border
              border-zinc-200
              bg-white p-6 shadow-2xl
              dark:border-white/10
              dark:bg-zinc-900
            "
          >
            <div
              className="
                mb-5 flex size-14
                items-center justify-center
                rounded-2xl bg-blue-500/10
              "
            >
              <Send
                size={24}
                className="text-blue-500"
              />
            </div>

            <h2 className="text-xl font-semibold">
              Submit Note?
            </h2>

            <p className="mt-2 text-sm leading-7 text-zinc-500">
              အောက်ပါမှတ်စုကို ဆိုင်ရှင်ထံ
              တင်သွင်းမည်လား။
            </p>

            <div
              className="
                mt-5 space-y-4
                rounded-2xl bg-zinc-100
                p-4 dark:bg-white/5
              "
            >
              <div>
                <p className="text-xs text-zinc-400">
                  Note Title
                </p>

                <p className="mt-1 break-words text-sm font-semibold leading-7">
                  {title}
                </p>
              </div>

              <div>
                <p className="text-xs text-zinc-400">
                  Submitted By
                </p>

                <p className="mt-1 break-words text-sm">
                  {submittedBy || "Guest"}
                </p>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span>Images</span>

                <span className="font-semibold">
                  {images.length}
                </span>
              </div>

              <div className="flex items-center justify-between text-sm">
                <span>Image Size</span>

                <span>
                  {formatSize(totalImageSize)}
                </span>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                disabled={busy}
                onClick={() =>
                  setConfirmOpen(false)
                }
                className="
                  rounded-xl px-5 py-3
                  text-sm hover:bg-zinc-100
                  dark:hover:bg-white/10
                "
              >
                Cancel
              </button>

              <button
                disabled={busy}
                onClick={() =>
                  void submitNote()
                }
                className={primaryButton}
              >
                {busy ? (
                  <LoaderCircle
                    size={18}
                    className="animate-spin"
                  />
                ) : (
                  <Check size={18} />
                )}

                {busy
                  ? "Submitting..."
                  : "အတည်ပြုမည်"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================
          FULL SCREEN IMAGE VIEWER
      ===================================== */}

      {selectedImage && (
        <NoteImageViewer
          src={selectedImage.url}
          alt={selectedImage.file.name}
          onClose={() =>
            setSelectedImage(null)
          }
        />
      )}
    </div>
  );
}