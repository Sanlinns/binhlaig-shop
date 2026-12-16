export type ShareStatus =
  | "ACTIVE"
  | "EXPIRED"
  | "REVOKED"
  | "LIMIT_REACHED";

export type NoteShareLink = {
  id: string;
  linkName: string;

  active: boolean;

  allowImages: boolean;

  maxImages: number;
  maxSubmissions: number;

  submissionCount: number;

  expiresAt: number;
  createdAt: number;

  status?: ShareStatus;
};

export type CreatedNoteShareLink =
  NoteShareLink & {
    token: string;
  };

export type CreateNoteShareRequest = {
  linkName: string;

  allowImages: boolean;

  maxImages: number;
  maxSubmissions: number;

  expiresInDays: number;
};

export type PublicNoteShareInfo = {
  linkName: string;

  allowImages: boolean;

  maxImages: number;

  expiresAt: number;
};

export type PublicNoteSubmissionResponse = {
  ok: boolean;

  message: string;

  submittedAt: number;
};