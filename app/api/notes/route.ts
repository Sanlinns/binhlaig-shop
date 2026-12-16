import { NextResponse } from "next/server";

import {
  loadNotes,
  createNote,
  notesErrorResponse,
} from "@/lib/notes/server";

import {
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

export async function GET() {
  try {
    const notes = await loadNotes();

    return NextResponse.json(notes, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    verifyPOSOrigin(request);

    const body = await request.json();

    if (
      !body ||
      typeof body !== "object" ||
      Array.isArray(body)
    ) {
      throw new POSApiError(
        "Request မှားနေပါသည်။",
        400,
        "NOTE_INVALID_REQUEST"
      );
    }

    const note = await createNote({
      title: body.title,
      content: body.content,
    });

    return NextResponse.json(note, {
      status: 201,
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}