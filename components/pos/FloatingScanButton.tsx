"use client";

import { useEffect, useState } from "react";
import { Camera, ScanBarcode } from "lucide-react";

interface FloatingScanButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export default function FloatingScanButton({
  onClick,
  disabled = false,
}: FloatingScanButtonProps) {
  const [showCamera, setShowCamera] = useState(true);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setShowCamera((previous) => !previous);
    }, 10000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label="Scan product barcode"
      className="
        group
        relative isolate
        inline-flex shrink-0
        h-[52px] min-w-[120px]
        items-center justify-center
        gap-2 px-5
        overflow-hidden
        rounded-full
        border border-white/20
        bg-gradient-to-br
        from-blue-500
        via-blue-600
        to-indigo-600
        text-white
        shadow-[0_4px_24px_rgba(37,99,235,0.40)]
        transition-all duration-300
        hover:shadow-[0_6px_30px_rgba(37,99,235,0.55)]
        active:scale-95
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-blue-400
        focus-visible:ring-offset-2
        dark:focus-visible:ring-offset-slate-900
        disabled:pointer-events-none
        disabled:opacity-50
        motion-reduce:transition-none
      "
    >
      {/* Glass highlight */}
      <span
        aria-hidden="true"
        className="
          pointer-events-none
          absolute inset-x-1 top-0
          h-1/2 rounded-full
          bg-gradient-to-b
          from-white/20 to-transparent
        "
      />

      {/* Animated Icon */}
      <span
        aria-hidden="true"
        className="relative h-6 w-6 shrink-0"
      >
        <Camera
          size={24}
          strokeWidth={1.9}
          className={`
            absolute inset-0
            transition-all duration-300
            ease-in-out
            motion-reduce:transition-none
            ${
              showCamera
                ? "translate-y-0 scale-100 opacity-100"
                : "-translate-y-2 scale-75 opacity-0"
            }
          `}
        />

        <ScanBarcode
          size={24}
          strokeWidth={1.9}
          className={`
            absolute inset-0
            transition-all duration-300
            ease-in-out
            motion-reduce:transition-none
            ${
              showCamera
                ? "translate-y-2 scale-75 opacity-0"
                : "translate-y-0 scale-100 opacity-100"
            }
          `}
        />
      </span>

      {/* Fixed Label */}
      <span className="relative text-sm font-semibold tracking-wide">
        Scan
      </span>
    </button>
  );
}