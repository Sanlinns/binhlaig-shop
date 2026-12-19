import { faceUnavailableResponse } from "@/lib/face/server";
export async function DELETE(request: Request) { return faceUnavailableResponse(request, true); }
