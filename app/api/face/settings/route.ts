import { faceSettingsResponse } from "@/lib/face/server";
export async function GET(request: Request) { return faceSettingsResponse(request); }
export async function PUT(request: Request) { return faceSettingsResponse(request); }
