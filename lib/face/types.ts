export const FACE_UNAVAILABLE = "မျက်နှာဝန်ဆောင်မှု အသုံးမပြုနိုင်သေးပါ။ Staff ID သို့မဟုတ် Staff Card ကို အသုံးပြုပါ။";
export interface FaceModelReadiness {
  enabled: boolean | null; available: boolean | null;
  detectionModel: string | null; embeddingModel: string | null; livenessModel: string | null;
}
export interface SpringFaceStatus {
  enabled: boolean; available: boolean; registered: boolean;
  registeredAt: string | null; modelReadiness: FaceModelReadiness;
}
export interface FaceStatus {
  frontendEnabled: boolean;
  ok: true; enabled: boolean; available: boolean;
  backendReady: boolean | null; backendConnected: boolean; backendEnabled: boolean | null;
  backendAvailable: boolean | null; authenticationReady: boolean | null;
  enrollmentSupported: boolean | null; verificationSupported: boolean | null; settingsSupported: boolean | null;
  shopEnabled: boolean | null; settingsVersion: number | null; settingsErrorCode: string | null;
  detectionModel: string | null; embeddingModel: string | null; livenessModel: string | null;
  canEnableShop: boolean;
  enrollmentReady: boolean | null;
  detectionReady: boolean | null; embeddingReady: boolean | null; livenessReady: boolean | null;
  encryptionReady: boolean | null; thresholdReady: boolean | null;
  captureSupported: boolean; posHandoffSupported: boolean;
  /** These require an approved capture protocol / compatible POS handoff, absent in the current contract. */
  canEnroll: boolean; canUnlock: boolean;
  settingEnabled: boolean | null; registeredCount: number | null; updatedAt: string | null;
  checkedAt: string; registered: boolean | null; registeredAt: string | null;
  modelReadiness: FaceModelReadiness | null; code: string | null; errorCode: string | null; message: string;
  blockers: { code: string; message: string }[];
}
// Spring staffId is staff.id (the database PK), never the Staff ID/barcode.
export interface FaceEnrollmentRequest { staffId: number; consent: true; challenge: string; image: Blob }
export interface FaceChallengeRequest { staffId: number; purpose: "ENROLL" | "VERIFY"; consent: boolean }
export interface FaceChallenge { challenge: string; purpose: "ENROLL" | "VERIFY"; expiresInSeconds: number; staffId: number }
export interface FaceVerifyRequest { staffId: number; challenge: string; image: Blob }
export interface FaceEnrollment { staffId: number; registeredAt: string; updatedAt: string }
export type FaceGuidance = "none" | "multiple" | "outside" | "close" | "far" | "dark" | "moving" | "steady" | "ready";
export interface FaceBox { x: number; y: number; width: number; height: number }
