import { NextResponse } from "next/server";

import { updateStaff } from "@/lib/staff/server";

import {
  POSApiError,
  verifyPOSOrigin,
} from "@/lib/pos/server";

const headers = {
  "Cache-Control": "private, no-store",
};

interface Context {
  params: Promise<{
    id: string;
  }>;
}

export async function PUT(
  request: Request,
  { params }: Context
) {
  try {
    verifyPOSOrigin(request);

    const { id } = await params;

    const input = await request.json()
      .catch(() => null);

    const staff = await updateStaff(
      Number(id),
      input
    );

    return NextResponse.json(
      { staff },
      { headers }
    );
  } catch (error) {
    if (error instanceof POSApiError) {
      return NextResponse.json(
        {
          message: error.message,
          code: error.code,
        },
        {
          status: error.status,
          headers,
        }
      );
    }

    return NextResponse.json(
      {
        message: "ဝန်ထမ်းအချက်အလက် ပြင်ဆင်၍ မရပါ။",
      },
      {
        status: 500,
        headers,
      }
    );
  }
}