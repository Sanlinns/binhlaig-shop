import { faceStatusResponse } from "@/lib/face/server";
export async function GET(request: Request) { return faceStatusResponse(request); }
