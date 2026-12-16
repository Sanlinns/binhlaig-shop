import "server-only";

import {
  getPOSSession,
  getSpringBase,
  POSApiError,
  springRequest,
} from "@/lib/pos/server";

import { validateNoteId } from "./server";

import type { NoteImage } from "./types";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

/* =========================================
   UPLOAD IMAGE
========================================= */

export async function uploadNoteImage(
  noteId: string,
  file: File
): Promise<NoteImage> {
  validateNoteId(noteId);

  const session = await getPOSSession();

  if (!file || file.size === 0) {
    throw new POSApiError(
      "Image ရွေးချယ်ပေးပါ။",
      400,
      "INVALID_IMAGE"
    );
  }

  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new POSApiError(
      "JPG, PNG, WebP သာ အသုံးပြုနိုင်ပါသည်။",
      400,
      "UNSUPPORTED_IMAGE_TYPE"
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    throw new POSApiError(
      "Image size 10 MB ထက် မကျော်ရပါ။",
      413,
      "IMAGE_TOO_LARGE"
    );
  }

  const formData = new FormData();

  formData.append("file", file);

  const result = await springRequest(
    `/api/notes/${noteId}/images`,
    session.token,
    {
      method: "POST",
      body: formData,
    }
  );

  const image = result as NoteImage;

  if (
    !image ||
    typeof image.id !== "string" ||
    image.noteId !== noteId
  ) {
    throw new POSApiError(
      "Image response မှားနေပါသည်။",
      502,
      "INVALID_IMAGE_RESPONSE"
    );
  }

  validateNoteId(image.id);

  return {
    ...image,
    url: `/api/notes/${noteId}/images/${image.id}`,
  };
}

/* =========================================
   GET IMAGE LIST
========================================= */

export async function loadNoteImages(
  noteId: string
): Promise<NoteImage[]> {
  validateNoteId(noteId);

  const session = await getPOSSession();

  const result = await springRequest(
    `/api/notes/${noteId}/images`,
    session.token,
    {
      method: "GET",
    }
  );

  if (!Array.isArray(result)) {
    throw new POSApiError(
      "Image list response မှားနေပါသည်။",
      502,
      "INVALID_IMAGE_RESPONSE"
    );
  }

  return result as NoteImage[];
}

/* =========================================
   GET IMAGE BINARY
========================================= */

export async function getNoteImage(
  noteId: string,
  imageId: string
) {
  validateNoteId(noteId);
  validateNoteId(imageId);

  const session = await getPOSSession();

  const url = new URL(
    `/api/notes/${noteId}/images/${imageId}`,
    getSpringBase()
  );

  const response = await fetch(url, {
    method: "GET",

    headers: {
      Authorization: `Bearer ${session.token}`,
      Accept: "image/jpeg,image/png,image/webp",
    },

    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new POSApiError(
      "Image ရယူ၍မရပါ။",
      response.status,
      "IMAGE_LOAD_FAILED"
    );
  }

  const contentType =
    response.headers
      .get("content-type")
      ?.split(";")[0]
      .trim()
      .toLowerCase() ?? "";

  if (!ALLOWED_TYPES.includes(contentType)) {
    throw new POSApiError(
      "Image format မှားနေပါသည်။",
      502,
      "INVALID_IMAGE_RESPONSE"
    );
  }

  return new Response(response.body, {
    status: 200,

    headers: {
      "Content-Type": contentType,
      "Content-Disposition": "inline",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/* =========================================
   DELETE IMAGE
========================================= */

export async function deleteNoteImage(
  noteId: string,
  imageId: string
) {
  validateNoteId(noteId);
  validateNoteId(imageId);

  const session = await getPOSSession();

  const url = new URL(
    `/api/notes/${noteId}/images/${imageId}`,
    getSpringBase()
  );

  const response = await fetch(url, {
    method: "DELETE",

    headers: {
      Authorization: `Bearer ${session.token}`,
      Accept: "application/json",
    },

    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });

  if (!response.ok) {
    throw new POSApiError(
      response.status === 409
        ? "မှတ်စုထဲမှ ပုံကို အရင်ဖယ်ရှားပြီး Save လုပ်ပါ။"
        : "Image ဖျက်၍မရပါ။",
      response.status,
      "IMAGE_DELETE_FAILED"
    );
  }

  return {
    ok: true,
    id: imageId,
  };
}