import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import type {
  Note,
  CreateNoteRequest,
  UpdateNoteRequest,
  DeleteNoteResponse,
} from "./types";

const NOTES_API = "/api/notes";

export function validateNoteId(id: string) {
  const uuid =
    /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;

  if (!uuid.test(id)) {
    throw new POSApiError(
      "Note ID မှားနေပါသည်။",
      400,
      "NOTE_INVALID_ID"
    );
  }
}

export function validateRevision(value: unknown) {
  if (
    typeof value !== "number" ||
    !Number.isSafeInteger(value) ||
    value < 0
  ) {
    throw new POSApiError(
      "Note revision မှားနေပါသည်။",
      400,
      "NOTE_INVALID_REVISION"
    );
  }

  return value;
}

export function validateTitle(value: unknown) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > 160 ||
    value.includes("\0")
  ) {
    throw new POSApiError(
      "မှတ်စုခေါင်းစဉ် မှားနေပါသည်။",
      400,
      "NOTE_INVALID_TITLE"
    );
  }

  return value.trim();
}

export function validateContent(value: unknown) {
  if (
    typeof value !== "string" ||
    value.includes("\0")
  ) {
    throw new POSApiError(
      "မှတ်စုစာသား မှားနေပါသည်။",
      400,
      "NOTE_INVALID_CONTENT"
    );
  }

  if (value.length > 100000) {
    throw new POSApiError(
      "စာလုံးရေ 100,000 ထက် မကျော်ရပါ။",
      400,
      "NOTE_CONTENT_TOO_LONG"
    );
  }

  return value;
}

/* GET ALL NOTES */

export async function loadNotes(): Promise<Note[]> {
  const session = await getPOSSession();

  const result = await springRequest(
    NOTES_API,
    session.token,
    {
      method: "GET",
    }
  );

  if (!Array.isArray(result)) {
    throw new POSApiError(
      "Note response မှားနေပါသည်။",
      502,
      "INVALID_NOTES_RESPONSE"
    );
  }

  return result as Note[];
}

/* GET SINGLE NOTE */

export async function loadNote(
  id: string
): Promise<Note> {
  validateNoteId(id);

  const session = await getPOSSession();

  return (await springRequest(
    `${NOTES_API}/${id}`,
    session.token,
    {
      method: "GET",
    }
  )) as Note;
}

/* CREATE NOTE */

export async function createNote(
  input: CreateNoteRequest
): Promise<Note> {
  const session = await getPOSSession();

  const title = validateTitle(input.title);

  const content = validateContent(
    input.content === undefined
      ? ""
      : input.content
  );

  return (await springRequest(
    NOTES_API,
    session.token,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        content,
      }),
    }
  )) as Note;
}

/* UPDATE NOTE */

export async function updateNote(
  id: string,
  input: UpdateNoteRequest
): Promise<Note> {
  validateNoteId(id);

  const session = await getPOSSession();

  const body: UpdateNoteRequest = {
    revision: validateRevision(input.revision),
  };

  if (input.title !== undefined) {
    body.title = validateTitle(input.title);
  }

  if (input.content !== undefined) {
    body.content = validateContent(input.content);
  }

  if (
    body.title === undefined &&
    body.content === undefined
  ) {
    throw new POSApiError(
      "ပြင်ဆင်ရန် အချက်အလက် မရှိပါ။",
      400,
      "NOTE_INVALID_REQUEST"
    );
  }

  return (await springRequest(
    `${NOTES_API}/${id}`,
    session.token,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  )) as Note;
}

/* DELETE NOTE */

export async function deleteNote(
  id: string,
  revision: number
): Promise<DeleteNoteResponse> {
  validateNoteId(id);
  validateRevision(revision);

  const session = await getPOSSession();

  return (await springRequest(
    `${NOTES_API}/${id}?revision=${revision}`,
    session.token,
    {
      method: "DELETE",
    }
  )) as DeleteNoteResponse;
}

/* ERROR RESPONSE */

export function notesErrorResponse(error: unknown) {
  if (error instanceof POSApiError) {
    return Response.json(
      {
        status: error.status,
        code: error.code,
        message: error.message,
      },
      {
        status: error.status,
      }
    );
  }

  if (error instanceof SyntaxError) {
    return Response.json(
      {
        code: "NOTE_INVALID_REQUEST",
        message: "Request မှားနေပါသည်။",
      },
      {
        status: 400,
      }
    );
  }

  return Response.json(
    {
      status: 500,
      code: "NOTE_INTERNAL_ERROR",
      message: "မှတ်စုလုပ်ဆောင်မှု မအောင်မြင်ပါ။",
    },
    {
      status: 500,
    }
  );
}