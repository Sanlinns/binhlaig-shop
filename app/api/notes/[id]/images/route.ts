import { NextResponse } from "next/server";

import {
  uploadNoteImage,
  loadNoteImages,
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
  }>;
};

/* GET IMAGE LIST */

export async function GET(
  request: Request,
  context: Context
) {
  try {
    const { id } = await context.params;

    const images = await loadNoteImages(id);

    return NextResponse.json(images, {
      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}

/* UPLOAD IMAGE */

export async function POST(
  request: Request,
  context: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await context.params;

    const length = Number(
      request.headers.get("content-length")
    );

    if (length > 11 * 1024 * 1024) {
      return NextResponse.json(
        {
          message: "Image size ကြီးနေပါသည်။",
        },
        {
          status: 413,
        }
      );
    }

    const formData = await request.formData();

    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json(
        {
          message: "Image ရွေးချယ်ပေးပါ။",
        },
        {
          status: 400,
        }
      );
    }

    const image = await uploadNoteImage(
      id,
      file
    );

    return NextResponse.json(image, {
      status: 201,

      headers: {
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return notesErrorResponse(error);
  }
}