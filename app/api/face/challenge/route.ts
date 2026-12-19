import { faceMutationResponse } from "@/lib/face/server";
export async function POST(request: Request) { return faceMutationResponse(request, "challenge"); }
