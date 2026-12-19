import { faceMutationResponse } from "@/lib/face/server";
export async function DELETE(request: Request) { return faceMutationResponse(request, "delete"); }
