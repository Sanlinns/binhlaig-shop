import { NextResponse } from "next/server";

import {
  loadNote,
  updateNote,
  deleteNote,
  notesErrorResponse,
} from "@/lib/notes/server";

import {
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(
  request: Request,
  context: Context
) {
  try {
    const { id } = await context.params;

    const note = await loadNote(id);

    return NextResponse.json(note, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}

export async function PATCH(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await context.params;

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

    const note = await updateNote(id, {
      title: body.title,
      content: body.content,
      revision: body.revision,
    });

    return NextResponse.json(note, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}

export async function DELETE(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await context.params;

    const url = new URL(request.url);

    const revision =
      url.searchParams.get("revision");

    if (
      revision === null ||
      !/^\d+$/.test(revision)
    ) {
      throw new POSApiError(
        "Revision မှားနေပါသည်။",
        400,
        "NOTE_INVALID_REVISION"
      );
    }

    const result = await deleteNote(
      id,
      Number(revision)
    );

    return NextResponse.json(result);
  } catch (error) {
    return notesErrorResponse(error);
  }
}