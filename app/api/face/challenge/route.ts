import { faceUnavailableResponse } from "@/lib/face/server";
export async function POST(request: Request) { return faceUnavailableResponse(request, false); }
