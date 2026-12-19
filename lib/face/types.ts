export const FACE_UNAVAILABLE = "Face Unlock လုပ်ဆောင်မှု အဆင်သင့်မဖြစ်သေးပါ။ Staff ID သို့မဟုတ် Staff Card ကို အသုံးပြုပါ။";

export interface FaceStatus {
  ok: true;
  enabled: boolean;
  available: false;
  backendReady: false;
  enrollmentSupported: false;
  settingsSupported: false;
  registeredCount: null;
  updatedAt: null;
  code: "FACE_DISABLED" | "FACE_BACKEND_UNAVAILABLE";
  message: string;
}

// Proposed contracts only; no upstream endpoints are assumed to exist.
export interface FaceEnrollmentRequest {
  staffId: number;
  consent: true;
  consentVersion: string;
  image: Blob;
}
export interface FaceChallengeRequest { staffId: number }
export interface FaceChallenge { id: string; expiresAt: string; staffId: number }
export interface FaceVerifyRequest { challengeId: string; image: Blob }
export interface FaceEnrollment { staffId: number; registeredAt: string; updatedAt: string }
export type FaceGuidance = "none" | "multiple" | "outside" | "close" | "far" | "dark" | "moving" | "steady" | "ready";
export interface FaceBox { x: number; y: number; width: number; height: number }
