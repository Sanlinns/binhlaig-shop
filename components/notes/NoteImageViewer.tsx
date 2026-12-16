"use client";

import {
  useEffect,
  useState,
} from "react";

import {
  X,
  ZoomIn,
  ZoomOut,
  Download,
  RotateCcw,
} from "lucide-react";

type Props = {
  src: string;
  alt?: string;
  onClose: () => void;
};

export default function NoteImageViewer({
  src,
  alt,
  onClose,
}: Props) {
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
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
  }, [onClose]);

  const button = `
    flex size-10
    items-center justify-center
    rounded-full bg-white/10
    text-white transition
    hover:bg-white/20
  `;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Image preview"
      className="
        fixed inset-0 z-[200]
        flex flex-col
        bg-black/95
        backdrop-blur-xl
      "
    >
      <div
        className="
          flex items-center justify-between
          gap-3 px-4 py-4
          md:px-8
        "
      >
        <span className="min-w-0 truncate text-sm text-white/70">
          {alt || "Image Preview"}
        </span>

        <div className="flex items-center gap-2">
          <button
            aria-label="Zoom out"
            onClick={() =>
              setZoom((v) =>
                Math.max(0.5, v - 0.25)
              )
            }
            className={button}
          >
            <ZoomOut size={18} />
          </button>

          <span className="w-12 text-center text-xs text-white">
            {Math.round(zoom * 100)}%
          </span>

          <button
            aria-label="Zoom in"
            onClick={() =>
              setZoom((v) =>
                Math.min(4, v + 0.25)
              )
            }
            className={button}
          >
            <ZoomIn size={18} />
          </button>

          <button
            aria-label="Reset zoom"
            onClick={() => setZoom(1)}
            className={`${button} hidden sm:flex`}
          >
            <RotateCcw size={17} />
          </button>

          <a
            href={src}
            download
            title="Download"
            className={button}
          >
            <Download size={18} />
          </a>

          <button
            aria-label="Close"
            onClick={onClose}
            className={button}
          >
            <X size={20} />
          </button>
        </div>
      </div>

      <div
        className="
          min-h-0 flex-1
          overflow-auto p-4
        "
      >
        <div
          className="grid min-h-full place-items-center"
          style={{
            width: `${Math.max(100, zoom * 100)}%`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt={alt || "Note image"}
            style={{
              width: `${Math.min(100, zoom * 100)}%`,
              maxHeight: `${80 * zoom}dvh`,
              objectFit: "contain",
            }}
            className="rounded-xl"
          />
        </div>
      </div>
    </div>
  );
}