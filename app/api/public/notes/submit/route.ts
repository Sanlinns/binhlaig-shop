import { NextResponse } from "next/server";

import {
  getShareToken,
  submitPublicNote,
} from "@/lib/notes/public-server";

import {
  verifyPOSOrigin,
} from "@/lib/pos/server";

import {
  notesErrorResponse,
} from "@/lib/notes/server";

export async function POST(
  request: Request
) {
  try {
    verifyPOSOrigin(request);

    const token = getShareToken(request);

    const length = Number(
      request.headers.get("content-length")
    );

    if (length > 31 * 1024 * 1024) {
      return NextResponse.json(
        {
          message:
            "Upload size ကြီးနေပါသည်။",
        },
        {
          status: 413,
        }
      );
    }

    const formData =
      await request.formData();

    const result =
      await submitPublicNote(
        token,
        formData
      );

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