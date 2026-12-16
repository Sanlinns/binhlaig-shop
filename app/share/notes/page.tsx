import type { Metadata } from "next";

import PublicNoteForm from "@/components/notes/PublicNoteForm";

export const metadata: Metadata = {
  title: "Binhlaig | Shared Notes",

  robots: {
    index: false,
    follow: false,
  },

  referrer: "no-referrer",
};

export default function PublicNotesPage() {
  return <PublicNoteForm />;
}