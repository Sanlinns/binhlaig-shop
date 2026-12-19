import "server-only";

/** Server configuration, deliberately independent of Spring's flag and shop opt-in. */
export function getFaceFeatureConfig() {
  return { frontendEnabled: process.env.FACE_AUTH_ENABLED === "true" };
}
