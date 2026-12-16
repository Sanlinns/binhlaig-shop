import { NextResponse } from "next/server";

import {
  getShareToken,
  getPublicNoteInfo,
} from "@/lib/notes/public-server";

import {
  verifyPOSOrigin,
  POSApiError,
} from "@/lib/pos/server";

import {
  notesErrorResponse,
} from "@/lib/notes/server";

export async function POST(
  request: Request
) {
  let stage = "ORIGIN_VALIDATION";

  try {
    /* VALIDATE FRONTEND ORIGIN */

    verifyPOSOrigin(request);

    /* VALIDATE SHARE TOKEN */

    stage = "SHARE_TOKEN_VALIDATION";

    const token = getShareToken(request);

    /* SPRING BOOT REQUEST */

    stage = "SPRING_SHARE_INFO";

    const result =
      await getPublicNoteInfo(token);

    return NextResponse.json(result, {
      status: 200,

      headers: {
        "Cache-Control":
          "private, no-store",
      },
    });
  } catch (error) {
    console.error(
      "[Public Notes Info Error]",
      {
        stage,

        status:
          error instanceof POSApiError
            ? error.status
            : 500,

        code:
          error instanceof POSApiError
            ? error.code
            : "UNKNOWN_ERROR",

        origin:
          request.headers.get("origin"),

        configuredOrigin:
          process.env.SHOP_APP_ORIGIN,

        hasShareToken:
          request.headers.has(
            "X-Note-Share-Token"
          ),
      }
    );

    return notesErrorResponse(error);
  }
}