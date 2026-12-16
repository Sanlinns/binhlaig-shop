import { NextResponse } from "next/server";

import {
  loadNoteShares,
  createNoteShare,
} from "@/lib/notes/share-server";

import {
  verifyPOSOrigin,
} from "@/lib/pos/server";

import {
  notesErrorResponse,
} from "@/lib/notes/server";

export async function GET() {
  try {
    const shares = await loadNoteShares();

    return NextResponse.json(shares, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}

export async function POST(
  request: Request
) {
  try {
    verifyPOSOrigin(request);

    const body = await request.json();

    const result =
      await createNoteShare(body);

    return NextResponse.json(result, {
      status: 201,

      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}