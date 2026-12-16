import { Suspense } from "react";
import Link from "next/link";

import { redirect } from "next/navigation";
import { connection } from "next/server";

import {
  FileText,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import NotesDashboard from "@/components/notes/NotesDashboard";

import { requireSession } from "@/lib/session";

import { loadNotes } from "@/lib/notes/server";

import { POSApiError } from "@/lib/pos/server";

/* =========================================
   NOTES CONTENT
========================================= */

async function NotesContent() {
  // Wait for an incoming request
  await connection();

  // Validate authenticated session
  await requireSession();

  try {
    const notes = await loadNotes();

    return (
      <NotesDashboard
        initialNotes={notes}
      />
    );
  } catch (error) {
    if (
      error instanceof POSApiError &&
      error.status === 401
    ) {
      redirect("/sign-in?expired=1");
    }

    return (
      <div
        className="
          flex min-h-dvh
          items-center justify-center
          bg-white p-5
          dark:bg-zinc-950
        "
      >
        <div className="max-w-md text-center">
          <TriangleAlert
            size={42}
            className="mx-auto text-amber-500"
          />

          <h2 className="mt-5 text-xl font-semibold">
            Notes unavailable
          </h2>

          <p className="mt-3 text-sm leading-7 text-zinc-500">
            {error instanceof POSApiError
              ? error.message
              : "မှတ်စုများ ရယူ၍မရပါ။"}
          </p>

          {error instanceof POSApiError && (
            <div
              className="
                mt-4 rounded-xl
                bg-red-500/10 p-3
                text-xs text-red-500
              "
            >
              HTTP {error.status}
              {" | "}
              {error.code ?? "UNKNOWN_ERROR"}
            </div>
          )}

          <div className="mt-6 flex justify-center gap-3">
            <Link
              href="/dashboard"
              className="
                rounded-xl border
                px-5 py-3 text-sm
              "
            >
              Dashboard
            </Link>

            <a
              href="/note"
              className="
                rounded-xl bg-blue-600
                px-5 py-3 text-sm
                text-white
                hover:bg-blue-700
              "
            >
              Retry
            </a>
          </div>
        </div>
      </div>
    );
  }
}

/* =========================================
   LOADING
========================================= */

function NotesLoading() {
  return (
    <div
      className="
        flex min-h-dvh
        flex-col items-center
        justify-center gap-4
        bg-white dark:bg-zinc-950
      "
    >
      <div
        className="
          flex size-16
          items-center justify-center
          rounded-2xl bg-blue-500/10
        "
      >
        <FileText
          size={30}
          className="text-blue-500"
        />
      </div>

      <div className="flex items-center gap-2">
        <LoaderCircle
          size={16}
          className="animate-spin text-blue-500"
        />

        <span className="text-sm text-zinc-500">
          Loading notes...
        </span>
      </div>
    </div>
  );
}

/* =========================================
   NOTE PAGE
========================================= */

export default function NotePage() {
  return (
    <Suspense fallback={<NotesLoading />}>
      <NotesContent />
    </Suspense>
  );
}