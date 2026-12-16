/* =========================================
   NOTE SOURCE
========================================= */

export type NoteSource =
  | "PRIVATE"
  | "PUBLIC_SHARE";

/* =========================================
   NOTE
========================================= */

export type Note = {
  id: string;

  title: string;

  content: string;

  createdAt: number;

  updatedAt: number;

  revision: number;

  source?: NoteSource;

  submittedBy?: string | null;

  submittedAt?: number | null;

  shareLinkId?: string | null;
};

/* =========================================
   CREATE NOTE
========================================= */

export type CreateNoteRequest = {
  title: string;

  content?: string;
};

/* =========================================
   UPDATE NOTE
========================================= */

export type UpdateNoteRequest = {
  title?: string;

  content?: string;

  revision: number;
};

/* =========================================
   DELETE NOTE
========================================= */

export type DeleteNoteResponse = {
  ok: boolean;

  id: string;
};

/* =========================================
   NOTE IMAGE
========================================= */

export type NoteImage = {
  id: string;

  noteId: string;

  originalFilename: string;

  contentType: string;

  fileSize: number;

  width: number;

  height: number;

  url: string;

  createdAt: number;
};

/* =========================================
   NOTE VIEW
========================================= */

export type NoteViewMode =
  | "editor"
  | "result";

/* =========================================
   SAVE STATUS
========================================= */

export type SaveStatus =
  | "idle"
  | "pending"
  | "saving"
  | "saved"
  | "error"
  | "conflict";