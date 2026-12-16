import "server-only";

import {
  getPOSSession,
  springRequest,
  POSApiError,
} from "@/lib/pos/server";

import {
  validateNoteId,
} from "@/lib/notes/server";

import type {
  CreateNoteShareRequest,
  CreatedNoteShareLink,
  NoteShareLink,
} from "./share-types";

const SHARE_API = "/api/notes/shares";

/* =========================================
   GET SHARE LINKS
========================================= */

export async function loadNoteShares():
  Promise<NoteShareLink[]> {
  const session = await getPOSSession();

  const result = await springRequest(
    SHARE_API,
    session.token,
    {
      method: "GET",
    }
  );

  if (!Array.isArray(result)) {
    throw new POSApiError(
      "Share response မှားနေပါသည်။",
      502,
      "INVALID_SHARE_RESPONSE"
    );
  }

  return result as NoteShareLink[];
}

/* =========================================
   CREATE SHARE LINK
========================================= */

export async function createNoteShare(
  input: CreateNoteShareRequest
): Promise<CreatedNoteShareLink> {
  const session = await getPOSSession();

  if (
    typeof input?.linkName !== "string" ||
    !input.linkName.trim() ||
    input.linkName.length > 160
  ) {
    throw new POSApiError(
      "Share Link အမည် ထည့်ပါ။",
      400,
      "INVALID_LINK_NAME"
    );
  }

  if (
    !Number.isInteger(input.maxImages) ||
    input.maxImages < 1 ||
    input.maxImages > 10
  ) {
    throw new POSApiError(
      "Image limit မှားနေပါသည်။",
      400,
      "INVALID_IMAGE_LIMIT"
    );
  }

  if (
    !Number.isInteger(
      input.maxSubmissions
    ) ||
    input.maxSubmissions < 1 ||
    input.maxSubmissions > 10000
  ) {
    throw new POSApiError(
      "Submission limit မှားနေပါသည်။",
      400,
      "INVALID_SUBMISSION_LIMIT"
    );
  }

  if (
    ![1, 7, 30].includes(
      input.expiresInDays
    )
  ) {
    throw new POSApiError(
      "သက်တမ်း မှားနေပါသည်။",
      400,
      "INVALID_EXPIRATION"
    );
  }

  const result = await springRequest(
    SHARE_API,
    session.token,
    {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        linkName: input.linkName.trim(),
        allowImages:
          input.allowImages === true,
        maxImages: input.maxImages,
        maxSubmissions:
          input.maxSubmissions,
        expiresInDays:
          input.expiresInDays,
      }),
    }
  );

  const data =
    result as CreatedNoteShareLink;

  if (
    !data?.token ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(
      data.token
    )
  ) {
    throw new POSApiError(
      "Share token မရရှိပါ။",
      502,
      "INVALID_SHARE_TOKEN"
    );
  }

  return data;
}

/* =========================================
   REVOKE SHARE LINK
========================================= */

export async function revokeNoteShare(
  id: string
) {
  validateNoteId(id);

  const session = await getPOSSession();

  return springRequest(
    `${SHARE_API}/${id}/revoke`,
    session.token,
    {
      method: "PATCH",
    }
  );
}

/* =========================================
   ROTATE SHARE LINK
========================================= */

export async function rotateNoteShare(
  id: string
) {
  validateNoteId(id);

  const session = await getPOSSession();

  const result = await springRequest(
    `${SHARE_API}/${id}/rotate`,
    session.token,
    {
      method: "POST",
    }
  );

  const data = result as {
    token: string;
  };

  if (
    !data?.token ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(
      data.token
    )
  ) {
    throw new POSApiError(
      "Share token အသစ် မရရှိပါ။",
      502,
      "INVALID_SHARE_TOKEN"
    );
  }

  return data;
}