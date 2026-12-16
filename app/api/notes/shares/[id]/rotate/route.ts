import { NextResponse } from "next/server";

import {
  rotateNoteShare,
} from "@/lib/notes/share-server";

import {
  verifyPOSOrigin,
} from "@/lib/pos/server";

import {
  notesErrorResponse,
} from "@/lib/notes/server";

type Context = {
  params: Promise<{
    id: string;
  }>;
};

export async function POST(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await context.params;

    const result =
      await rotateNoteShare(id);

    return NextResponse.json(result, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}