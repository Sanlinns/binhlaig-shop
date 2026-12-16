"use client";

/* eslint-disable @next/next/no-img-element */

import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ImagePlus,
  Camera,
  LoaderCircle,
  X,
  UploadCloud,
  Plus,
  Trash2,
  ImageIcon,
} from "lucide-react";

import type {
  NoteImage,
} from "@/lib/notes/types";

/* =========================================
   TYPES
========================================= */

type Props = {
  noteId: string;
  disabled?: boolean;
  remainingCharacters: number;

  onUploaded: (
    images: NoteImage[]
  ) => void;

  onUploadingChange: (
    uploading: boolean
  ) => void;
};

type PreviewImage = {
  id: string;
  file: File;
  url: string;
};

/* =========================================
   CONFIGURATION
========================================= */

const MAX_SIZE = 10 * 1024 * 1024;

const MAX_IMAGES = 10;

const MAX_IMAGE_WIDTH = 1920;

const IMAGE_QUALITY = 0.85;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/* =========================================
   FORMAT FILE SIZE
========================================= */

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${
    (bytes / 1024 / 1024).toFixed(2)
  } MB`;
}

/* =========================================
   CAMERA IMAGE COMPRESSION
========================================= */

async function compressCameraImage(
  file: File
): Promise<File> {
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
        "Invalid image dimensions."
      );
    }

    const ratio = Math.min(
      1,
      MAX_IMAGE_WIDTH /
        Math.max(
          originalWidth,
          originalHeight
        )
    );

    const width = Math.max(
      1,
      Math.round(originalWidth * ratio)
    );

    const height = Math.max(
      1,
      Math.round(originalHeight * ratio)
    );

    const canvas =
      document.createElement("canvas");

    canvas.width = width;
    canvas.height = height;

    const context =
      canvas.getContext("2d");

    if (!context) {
      throw new Error(
        "Image processing unavailable."
      );
    }

    context.fillStyle = "#ffffff";

    context.fillRect(
      0,
      0,
      width,
      height
    );

    context.imageSmoothingEnabled = true;

    context.imageSmoothingQuality = "high";

    context.drawImage(
      image,
      0,
      0,
      width,
      height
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
      `camera-${Date.now()}.jpg`,
      {
        type: "image/jpeg",
        lastModified: Date.now(),
      }
    );
  } finally {
    URL.revokeObjectURL(url);
  }
}

/* =========================================
   MAIN COMPONENT
========================================= */

export default function NoteImageUploader({
  noteId,
  disabled = false,
  remainingCharacters,
  onUploaded,
  onUploadingChange,
}: Props) {
  /* =========================================
     INPUT REFS
  ========================================= */

  const galleryRef =
    useRef<HTMLInputElement>(null);

  const cameraRef =
    useRef<HTMLInputElement>(null);

  const uploadingRef = useRef(false);

  const processingRef = useRef(false);

  const urlsRef = useRef(
    new Set<string>()
  );

  /* =========================================
     STATE
  ========================================= */

  const [images, setImages] =
    useState<PreviewImage[]>([]);

  const [uploading, setUploading] =
    useState(false);

  const [processing, setProcessing] =
    useState(false);

  const [progress, setProgress] =
    useState(0);

  const [error, setError] =
    useState("");

  const busy = uploading || processing;

  /* =========================================
     CLEANUP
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
     OPEN CAMERA
  ========================================= */

  function openCamera() {
    if (disabled || busy) return;

    if (images.length >= MAX_IMAGES) {
      setError(
        "တစ်ကြိမ်လျှင် 10 ပုံအထိသာ ထည့်နိုင်ပါသည်။"
      );

      return;
    }

    setError("");

    cameraRef.current?.click();
  }

  /* =========================================
     OPEN GALLERY
  ========================================= */

  function openGallery() {
    if (disabled || busy) return;

    if (images.length >= MAX_IMAGES) {
      setError(
        "တစ်ကြိမ်လျှင် 10 ပုံအထိသာ ထည့်နိုင်ပါသည်။"
      );

      return;
    }

    setError("");

    galleryRef.current?.click();
  }

  /* =========================================
     ADD IMAGES
  ========================================= */

  async function addFiles(
    files: File[],
    fromCamera = false
  ) {
    if (
      disabled ||
      uploadingRef.current ||
      processingRef.current ||
      !files.length
    ) {
      return;
    }

    processingRef.current = true;

    setProcessing(true);
    setError("");

    onUploadingChange(true);

    const result: PreviewImage[] = [];

    try {
      for (const originalFile of files) {
        if (
          images.length + result.length >=
          MAX_IMAGES
        ) {
          setError(
            "တစ်ကြိမ်လျှင် 10 ပုံအထိသာ ထည့်နိုင်ပါသည်။"
          );

          break;
        }

        if (
          !originalFile.size ||
          originalFile.size >
            30 * 1024 * 1024
        ) {
          setError(
            "မူလဓာတ်ပုံသည် 30 MB ထက် မကျော်ရပါ။"
          );

          continue;
        }

        let file = originalFile;

        /* CAMERA PHOTO */

        if (fromCamera) {
          try {
            file =
              await compressCameraImage(
                originalFile
              );
          } catch {
            if (
              !ALLOWED_TYPES.includes(
                originalFile.type
              )
            ) {
              setError(
                "ဓာတ်ပုံကို ဖတ်၍မရပါ။ JPG သို့ ပြောင်းပြီး ပြန်ရွေးပါ။"
              );

              continue;
            }

            file = originalFile;
          }
        }

        /* VALIDATE FORMAT */

        if (
          !ALLOWED_TYPES.includes(
            file.type
          )
        ) {
          setError(
            "JPG၊ PNG၊ WebP ပုံများသာ အသုံးပြုနိုင်ပါသည်။"
          );

          continue;
        }

        /* VALIDATE FILE SIZE */

        if (file.size > MAX_SIZE) {
          setError(
            "ဓာတ်ပုံတစ်ပုံလျှင် 10 MB ထက် မကျော်ရပါ။"
          );

          continue;
        }

        const url =
          URL.createObjectURL(file);

        urlsRef.current.add(url);

        result.push({
          id: crypto.randomUUID(),
          file,
          url,
        });
      }

      setImages((previous) => [
        ...previous,
        ...result,
      ]);
    } catch {
      setError(
        "ဓာတ်ပုံပြင်ဆင်မှု မအောင်မြင်ပါ။"
      );
    } finally {
      processingRef.current = false;

      setProcessing(false);

      onUploadingChange(false);
    }
  }

  /* =========================================
     REMOVE PREVIEW IMAGE
  ========================================= */

  function removeImage(id: string) {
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
     CLEAR ALL
  ========================================= */

  function clearImages() {
    if (busy) return;

    images.forEach((image) => {
      URL.revokeObjectURL(image.url);

      urlsRef.current.delete(image.url);
    });

    setImages([]);
    setError("");
    setProgress(0);
  }

  /* =========================================
     CLIPBOARD & DRAG DROP
  ========================================= */

  useEffect(() => {
    function handlePaste(
      event: ClipboardEvent
    ) {
      if (disabled || busy) return;

      const files = Array.from(
        event.clipboardData?.files ?? []
      ).filter((file) =>
        file.type.startsWith("image/")
      );

      if (!files.length) return;

      event.preventDefault();

      void addFiles(files);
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

      if (disabled || busy) return;

      const files = Array.from(
        event.dataTransfer.files
      );

      void addFiles(files);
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
     UPLOAD IMAGES
  ========================================= */

  async function uploadImages() {
    if (
      !images.length ||
      disabled ||
      uploadingRef.current ||
      processingRef.current
    ) {
      return;
    }

    if (
      remainingCharacters <
      images.length * 150
    ) {
      setError(
        "မှတ်စုထဲတွင် ပုံထည့်ရန် နေရာမလုံလောက်ပါ။"
      );

      return;
    }

    uploadingRef.current = true;

    setUploading(true);

    onUploadingChange(true);

    setError("");
    setProgress(0);

    const uploaded: NoteImage[] = [];

    try {
      for (
        let index = 0;
        index < images.length;
        index++
      ) {
        const image = images[index];

        const formData = new FormData();

        formData.append(
          "file",
          image.file,
          image.file.name
        );

        const response = await fetch(
          `/api/notes/${noteId}/images`,
          {
            method: "POST",
            body: formData,
          }
        );

        const data = await response
          .json()
          .catch(() => null);

        if (!response.ok) {
          if (response.status === 413) {
            throw new Error(
              "ပုံအရွယ်အစားသည် Server လက်ခံနိုင်သည့် ပမာဏထက် ကြီးနေပါသည်။"
            );
          }

          throw new Error(
            data?.message ??
              `Upload failed (${response.status})`
          );
        }

        if (
          !data?.id ||
          data.noteId !== noteId
        ) {
          throw new Error(
            "Image response မှားနေပါသည်။"
          );
        }

        uploaded.push(
          data as NoteImage
        );

        removeImage(image.id);

        setProgress(
          Math.round(
            ((index + 1) /
              images.length) *
              100
          )
        );
      }
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "ဓာတ်ပုံတင်၍ မရပါ။"
      );
    } finally {
      try {
        if (uploaded.length > 0) {
          onUploaded(uploaded);
        }
      } finally {
        uploadingRef.current = false;

        setUploading(false);

        onUploadingChange(false);
      }
    }
  }

  /* =========================================
     TOTAL FILE SIZE
  ========================================= */

  const totalSize = images.reduce(
    (total, image) =>
      total + image.file.size,
    0
  );

  /* =========================================
     USER INTERFACE
  ========================================= */

  return (
    <>
      {/* =====================================
          GALLERY INPUT
      ===================================== */}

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

          void addFiles(files);
        }}
      />

      {/* =====================================
          TABLET / MOBILE CAMERA INPUT
      ===================================== */}

      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(event) => {
          const file =
            event.target.files?.[0];

          event.target.value = "";

          if (!file) return;

          void addFiles([file], true);
        }}
      />

      {/* =====================================
          GALLERY BUTTON
      ===================================== */}

      <button
        type="button"
        title="Choose from Gallery"
        aria-label="Choose from Gallery"
        onClick={openGallery}
        disabled={disabled || busy}
        className="
          flex size-10 shrink-0
          items-center justify-center
          rounded-full
          text-zinc-600
          transition-all duration-200
          hover:bg-blue-500/10
          hover:text-blue-500
          active:scale-90
          disabled:opacity-40
          dark:text-zinc-300
          dark:hover:text-blue-400
          md:size-11
        "
      >
        <ImagePlus size={21} />
      </button>

      {/* =====================================
          TABLET CAMERA BUTTON
      ===================================== */}

      <button
        type="button"
        title="Take Photo"
        aria-label="Take Photo"
        onClick={openCamera}
        disabled={disabled || busy}
        className="
          flex size-10 shrink-0
          items-center justify-center
          rounded-full
          bg-blue-500/10
          text-blue-600
          transition-all duration-200
          hover:bg-blue-500/20
          hover:shadow-[0_0_18px_rgba(59,130,246,0.25)]
          active:scale-90
          disabled:opacity-40
          dark:bg-blue-500/15
          dark:text-blue-400
          md:size-11
        "
      >
        {processing ? (
          <LoaderCircle
            size={21}
            className="animate-spin"
          />
        ) : (
          <Camera size={22} />
        )}
      </button>

      {/* =====================================
          IMAGE PREVIEW PANEL
      ===================================== */}

      {(images.length > 0 ||
        error ||
        processing ||
        uploading) && (
        <div
          className="
            absolute inset-x-0 bottom-full
            z-30 mb-3
            max-h-[55dvh]
            overflow-y-auto
            rounded-3xl
            border border-zinc-200
            bg-white/95 p-4
            shadow-[0_10px_45px_rgba(0,0,0,0.12)]
            backdrop-blur-xl
            dark:border-white/10
            dark:bg-zinc-900/95
            dark:shadow-black/30
            md:p-5
          "
        >
          {/* HEADER */}

          <div
            className="
              mb-4 flex items-center
              justify-between gap-3
            "
          >
            <div className="flex items-center gap-3">
              <div
                className="
                  flex size-10
                  items-center justify-center
                  rounded-2xl
                  bg-blue-500/10
                "
              >
                <ImageIcon
                  size={20}
                  className="text-blue-500"
                />
              </div>

              <div>
                <h3 className="text-sm font-semibold">
                  Photo Preview
                </h3>

                <p className="text-xs text-zinc-400">
                  {images.length} Images
                  {" · "}
                  {formatFileSize(totalSize)}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={clearImages}
              disabled={busy}
              title="Close"
              className="
                flex size-9
                items-center justify-center
                rounded-full
                text-zinc-400
                transition
                hover:bg-zinc-100
                dark:hover:bg-white/10
                disabled:opacity-40
              "
            >
              <X size={19} />
            </button>
          </div>

          {/* PROCESSING */}

          {processing && (
            <div
              className="
                mb-4 flex items-center
                justify-center gap-3
                rounded-2xl
                bg-blue-500/5
                p-5 text-blue-500
              "
            >
              <LoaderCircle
                size={22}
                className="animate-spin"
              />

              <span className="text-sm">
                ဓာတ်ပုံ ပြင်ဆင်နေသည်...
              </span>
            </div>
          )}

          {/* IMAGE LIST */}

          <div
            className="
              flex gap-3
              overflow-x-auto
              pb-3
            "
          >
            {images.map((image) => (
              <div
                key={image.id}
                className="
                  group relative
                  size-28 shrink-0
                  overflow-hidden
                  rounded-2xl border
                  border-zinc-200
                  bg-zinc-100
                  dark:border-white/10
                  dark:bg-white/5
                  md:size-36
                "
              >
                <img
                  src={image.url}
                  alt={image.file.name}
                  className="
                    h-full w-full
                    object-cover
                    transition-transform
                    duration-300
                    group-hover:scale-105
                  "
                />

                {/* REMOVE IMAGE */}

                <button
                  type="button"
                  onClick={() =>
                    removeImage(image.id)
                  }
                  disabled={busy}
                  title="Remove image"
                  className="
                    absolute right-2 top-2
                    flex size-8
                    items-center justify-center
                    rounded-full
                    bg-black/60 text-white
                    backdrop-blur-md
                    transition
                    hover:bg-red-500
                    disabled:opacity-40
                  "
                >
                  <Trash2 size={15} />
                </button>

                {/* IMAGE SIZE */}

                <span
                  className="
                    absolute bottom-2 left-2
                    rounded-lg
                    bg-black/60
                    px-2 py-1
                    text-[10px] text-white
                    backdrop-blur-sm
                  "
                >
                  {formatFileSize(
                    image.file.size
                  )}
                </span>
              </div>
            ))}

            {/* TAKE ANOTHER PHOTO */}

            {images.length < MAX_IMAGES &&
              !busy && (
                <button
                  type="button"
                  onClick={openCamera}
                  disabled={disabled}
                  className="
                    flex size-28 shrink-0
                    flex-col items-center
                    justify-center gap-2
                    rounded-2xl
                    border-2 border-dashed
                    border-blue-500/30
                    bg-blue-500/5
                    text-blue-500
                    transition
                    hover:bg-blue-500/10
                    active:scale-95
                    md:size-36
                  "
                >
                  <Camera size={28} />

                  <span className="text-xs font-medium">
                    Take Photo
                  </span>

                  <Plus size={15} />
                </button>
              )}
          </div>

          {/* ERROR MESSAGE */}

          {error && (
            <div
              role="alert"
              className="
                mt-3 rounded-xl
                bg-red-500/10
                px-4 py-3
                text-sm leading-7
                text-red-500
              "
            >
              {error}
            </div>
          )}

          {/* UPLOAD PROGRESS */}

          {uploading && (
            <div className="mt-4">
              <div
                className="
                  mb-2 flex items-center
                  justify-between
                  text-xs text-zinc-400
                "
              >
                <span>
                  Uploading images...
                </span>

                <span>{progress}%</span>
              </div>

              <div
                className="
                  h-2 overflow-hidden
                  rounded-full
                  bg-zinc-200
                  dark:bg-white/10
                "
              >
                <div
                  className="
                    h-full rounded-full
                    bg-gradient-to-r
                    from-blue-500
                    to-cyan-400
                    transition-all
                    duration-300
                  "
                  style={{
                    width: `${progress}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* FOOTER ACTIONS */}

          <div
            className="
              mt-4 flex flex-wrap
              items-center justify-between
              gap-3 border-t
              border-zinc-200/70
              pt-4
              dark:border-white/10
            "
          >
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={openGallery}
                disabled={busy || disabled}
                className="
                  flex items-center gap-2
                  rounded-xl
                  bg-zinc-100
                  px-3 py-2.5
                  text-sm font-medium
                  transition
                  hover:bg-zinc-200
                  disabled:opacity-40
                  dark:bg-white/5
                  dark:hover:bg-white/10
                "
              >
                <ImagePlus size={18} />

                <span className="hidden sm:inline">
                  Gallery
                </span>
              </button>

              <button
                type="button"
                onClick={openCamera}
                disabled={busy || disabled}
                className="
                  flex items-center gap-2
                  rounded-xl
                  bg-blue-500/10
                  px-3 py-2.5
                  text-sm font-medium
                  text-blue-500
                  transition
                  hover:bg-blue-500/20
                  disabled:opacity-40
                "
              >
                <Camera size={18} />

                <span className="hidden sm:inline">
                  Camera
                </span>
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                void uploadImages()
              }
              disabled={
                busy ||
                disabled ||
                !images.length
              }
              className="
                flex items-center
                justify-center gap-2
                rounded-xl bg-blue-600
                px-5 py-3
                text-sm font-medium
                text-white
                shadow-[0_0_20px_rgba(59,130,246,0.2)]
                transition-all
                hover:bg-blue-700
                active:scale-95
                disabled:cursor-not-allowed
                disabled:opacity-40
              "
            >
              {uploading ? (
                <>
                  <LoaderCircle
                    size={17}
                    className="animate-spin"
                  />

                  Uploading...
                </>
              ) : (
                <>
                  <UploadCloud size={18} />

                  Insert Images
                  ({images.length})
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </>
  );
}