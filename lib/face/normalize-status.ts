import { FACE_UNAVAILABLE, type FaceStatus } from "./types";
import { faceMessage } from "./messages";

type RecordValue = Record<string, unknown>;
export const asRecord = (value: unknown): RecordValue | null => value !== null && typeof value === "object" && !Array.isArray(value) ? value as RecordValue : null;
const bool = (value: unknown) => typeof value === "boolean" ? value : null;
const count = (value: unknown) => typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
const timestamp = (value: unknown) => typeof value === "string" && /^\d{4}-\d{2}-\d{2}T/.test(value) && Number.isFinite(Date.parse(value)) ? value : null;
const model = (value: unknown) => typeof value === "string" && /^[A-Z][A-Z0-9_]{0,79}$/.test(value) ? value : null;
export const faceErrorCode = (value: unknown) => typeof value === "string" && /^[A-Z][A-Z0-9_]{0,99}$/.test(value) ? value : null;

export type FaceSettingsSnapshot = {
  supported: boolean | null; shopEnabled: boolean | null; version: number | null; errorCode: string | null;
};

/** Only a read from the actual settings endpoint establishes the persistent preference. */
export function normalizeFaceSettings(input: unknown): FaceSettingsSnapshot {
  const data = asRecord(input);
  const shopEnabled = bool(data?.shopEnabled) ?? bool(data?.enabled);
  if (!data || data.ok === false || shopEnabled === null || (data.version !== undefined && data.version !== null && count(data.version) === null)) throw new Error("FACE_INVALID_RESPONSE");
  return { supported: data.settingsSupported === false ? false : true, shopEnabled,
    version: count(data.version), errorCode: null };
}

export function isFaceStatusResponse(input: unknown): boolean {
  const data = asRecord(input);
  return !!data && data.ok !== false &&
    (typeof data.serverEnabled === "boolean" || typeof data.backendEnabled === "boolean" || typeof data.enabled === "boolean") && typeof data.available === "boolean";
}

export function normalizeFaceStatus(input: unknown, options: {
  frontendEnabled: boolean; backendConnected: boolean; checkedAt: string;
  staffSelected?: boolean; transportCode?: string | null; settings?: FaceSettingsSnapshot;
}): FaceStatus {
  const data = asRecord(input) ?? {};
  const models = asRecord(data.modelReadiness);
  const backendEnabled = bool(data.serverEnabled) ?? bool(data.backendEnabled) ?? bool(data.enabled);
  const backendAvailable = bool(data.available);
  // Legacy top-level availability is authoritative; generic model loading is not.
  const backendReady = bool(data.backendReady) ?? (backendAvailable === true ? true : null);
  const authenticationReady = bool(data.authenticationReady) ?? (backendAvailable === true ? true : null);
  const settingsSupported = options.settings ? options.settings.supported : bool(data.settingsSupported);
  const shopEnabled = options.settings ? options.settings.shopEnabled : bool(data.shopEnabled);
  const detectionModel = model(models?.detectionModel) ?? model(data.detectionModel);
  const embeddingModel = model(models?.embeddingModel) ?? model(data.embeddingModel);
  const livenessModel = model(models?.livenessModel) ?? model(data.livenessModel);
  const errorCode = faceErrorCode(options.transportCode) ?? faceErrorCode(data.code);
  const settingsErrorCode = options.settings?.errorCode ?? null;
  const modelsReady = [detectionModel, embeddingModel, livenessModel].every(value => value === "READY");
  const canEnableShop = options.frontendEnabled && options.backendConnected && backendEnabled === true && backendReady === true &&
    settingsSupported === true && !settingsErrorCode && modelsReady && (!errorCode || ["FACE_READY", "FACE_SHOP_DISABLED"].includes(errorCode));
  const blockers: FaceStatus["blockers"] = [];
  const add = (code: string) => { if (!blockers.some(item => item.code === code)) blockers.push({ code, message: faceMessage(code) }); };
  if (!options.frontendEnabled) add("FACE_DISABLED");
  if (!options.backendConnected) add(options.transportCode ?? "FACE_BACKEND_UNAVAILABLE");
  if (backendEnabled === false) add("FACE_AUTH_DISABLED");
  const missing = (value: string | null) => value === "MODEL_MISSING" || value === "MISSING" || value === "NOT_CONFIGURED";
  if (missing(detectionModel)) add("FACE_DETECTION_MISSING");
  if (missing(embeddingModel)) add("FACE_EMBEDDING_MISSING");
  if ([detectionModel, embeddingModel].includes("NOT_VALIDATED")) add("FACE_MODEL_NOT_VALIDATED");
  if ([detectionModel, embeddingModel].some(value => value && ["INVALID", "INCOMPATIBLE", "LOAD_FAILED", "FAILED"].includes(value))) add("FACE_MODEL_INVALID");
  if (livenessModel !== null && livenessModel !== "READY" && (livenessModel !== "DISABLED" || backendEnabled === true)) add("FACE_LIVENESS_UNAVAILABLE");
  if (settingsSupported === false) add("FACE_SETTINGS_UNSUPPORTED");
  if (shopEnabled === false) add("FACE_SHOP_DISABLED");
  if (errorCode && errorCode !== "FACE_READY") add(errorCode);
  if (settingsErrorCode && settingsSupported !== false) add(settingsErrorCode);
  const registered = options.staffSelected ? bool(data.registered) : null;
  const readiness = (state: string | null) => state === null ? null : state === "READY";
  const detectionReady = readiness(detectionModel), embeddingReady = readiness(embeddingModel), livenessReady = readiness(livenessModel);
  const enrollmentReady = bool(data.enrollmentSupported);
  // These are frontend implementation capabilities, not claims that a remote
  // boolean can authorize an as-yet unimplemented evidence/session protocol.
  const captureSupported: boolean = false;
  const posHandoffSupported: boolean = false;
  const encryptionReady = errorCode === "FACE_ENCRYPTION_UNAVAILABLE" ? false : null;
  const thresholdReady = errorCode === "FACE_THRESHOLD_UNAVAILABLE" ? false : null;
  const secure = options.frontendEnabled && options.backendConnected && backendEnabled === true && shopEnabled === true &&
    [detectionReady, embeddingReady, livenessReady, encryptionReady, thresholdReady].every(value => value === true);
  const canEnroll = secure && enrollmentReady === true && captureSupported;
  const canUnlock = secure && authenticationReady === true && bool(data.verificationSupported) === true && captureSupported && posHandoffSupported;
  // Backend readiness and frontend workflow compatibility are separate. The current
  // reference contract has neither an approved PAD evidence protocol nor a POS
  // redeem flow compatible with the owner-bound/shared POS sessions in this app.
  return {
    ok: true, frontendEnabled: options.frontendEnabled, enabled: options.frontendEnabled,
    backendConnected: options.backendConnected, backendEnabled, backendReady, backendAvailable, authenticationReady,
    available: options.frontendEnabled && options.backendConnected && backendEnabled === true && backendAvailable === true,
    enrollmentSupported: bool(data.enrollmentSupported), verificationSupported: bool(data.verificationSupported),
    settingsSupported, shopEnabled, settingEnabled: shopEnabled,
    settingsVersion: options.settings ? options.settings.version : count(data.version), settingsErrorCode,
    detectionModel, embeddingModel, livenessModel,
    modelReadiness: models ? { enabled: bool(models.enabled), available: bool(models.available), detectionModel, embeddingModel, livenessModel } : null,
    registeredCount: count(data.registeredCount), updatedAt: timestamp(data.updatedAt), checkedAt: options.checkedAt,
    registered, registeredAt: registered === true ? timestamp(data.registeredAt) : null,
    enrollmentReady, detectionReady, embeddingReady, livenessReady, encryptionReady, thresholdReady, captureSupported, posHandoffSupported,
    code: errorCode, errorCode, blockers, canEnableShop, canEnroll, canUnlock,
    message: blockers[0]?.message ?? (authenticationReady === true ? faceMessage("FACE_POS_HANDOFF_UNSUPPORTED") : FACE_UNAVAILABLE),
  };
}
