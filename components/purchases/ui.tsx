import BinhlaigLogo from "@/components/branding/BinhlaigLogo";
import Link from "next/link";

import {
  ArrowLeft,
  AlertCircle,
} from "lucide-react";

import type {
  ReactNode,
} from "react";

/* ========================================
   COMMON STYLES
======================================== */

export const panel = `
  rounded-xl
  bg-white p-4
  shadow-sm ring-1 ring-black/5
  dark:bg-neutral-900
  dark:ring-white/10
`;

export const input = `
  min-h-11 w-full min-w-0
  rounded-lg
  border border-neutral-200
  bg-transparent px-3 py-2
  text-sm outline-none
  focus:border-blue-500
  dark:border-white/15
`;

export const button = `
  inline-flex min-h-11
  touch-manipulation
  items-center justify-center
  gap-2 rounded-lg
  bg-neutral-100 px-4
  text-sm font-semibold
  hover:bg-neutral-200
  disabled:opacity-40
  dark:bg-white/10
  dark:hover:bg-white/15
`;

export const primary = `
  inline-flex min-h-11
  touch-manipulation
  items-center justify-center
  gap-2 rounded-lg
  bg-blue-600 px-4
  text-sm font-semibold text-white
  hover:bg-blue-700
  disabled:opacity-40
`;

/* ========================================
   PAGE HEADING
======================================== */

export function Heading({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <header
      className="
        flex flex-wrap items-center
        justify-between gap-3
      "
    >
      <div className="flex items-center gap-3">

        <BinhlaigLogo
          alt="Binhlaig"
          width={44}
          height={44}
          className="
            rounded-xl object-contain
          "
        />

        <div>
          <h1 className="text-xl font-bold">
            {title}
          </h1>

          <p className="mt-1 text-xs text-neutral-500">
            {description}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {children}
      </div>
    </header>
  );
}

/* ========================================
   ERROR BOX
======================================== */

export function ErrorBox({
  message,
}: {
  message: string;
}) {
  if (!message) return null;

  return (
    <div
      role="alert"
      className="
        flex items-start gap-2
        rounded-lg bg-red-500/10
        p-3 text-sm text-red-600
        dark:text-red-300
      "
    >
      <AlertCircle
        className="size-5 shrink-0"
      />

      <p className="whitespace-pre-wrap break-words">
        {message}
      </p>
    </div>
  );
}

/* ========================================
   BACK BUTTON
======================================== */

export function Back() {
  return (
    <Link
      href="/dashboard/purchases"
      className={button}
    >
      <ArrowLeft size={17} />

      ဝယ်ယူစာရင်း
    </Link>
  );
}