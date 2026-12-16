import { NextResponse } from "next/server";

import {
  getNoteImage,
  deleteNoteImage,
} from "@/lib/notes/images-server";

import {
  notesErrorResponse,
} from "@/lib/notes/server";

import {
  verifyPOSOrigin,
} from "@/lib/pos/server";

type Context = {
  params: Promise<{
    id: string;
    imageId: string;
  }>;
};

/* DISPLAY IMAGE */

export async function GET(
  request: Request,
  context: Context
) {
  try {
    const { id, imageId } =
      await context.params;

    return await getNoteImage(
      id,
      imageId
    );
  } catch (error) {
    return notesErrorResponse(error);
  }
}

/* DELETE IMAGE */

export async function DELETE(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id, imageId } =
      await context.params;

    const result = await deleteNoteImage(
      id,
      imageId
    );

    return NextResponse.json(result);
  } catch (error) {
    return notesErrorResponse(error);
  }
}