# Self-hosted MediaPipe assets

- `wasm/vision*`: unmodified from `@mediapipe/tasks-vision` **1.5.0**. Both runtime variants are kept for FilesetResolver compatibility. Mask tracker files are not needed for face detection.
- `blaze_face_short_range.tflite`: Google BlazeFace short-range float16 model, version **1**, 229746 bytes.
- Model source: https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite
- SHA-256: `b4578f35940bf5a1a655214a1cce5cab13eba73c1297cd78e1a04c2380b0152f`
- `model-card.pdf`: https://storage.googleapis.com/mediapipe-assets/MediaPipe%20BlazeFace%20Model%20Card%20%28Short%20Range%29.pdf
- Model card identifies the model as Apache License 2.0. `LICENSE.txt` and `NOTICE` preserve the package's license and third-party notices.

These are public inference assets, never staff images. No model credentials are required. Runtime only requests same-origin `/face/*`; no CDN is used. Keep the package and copied WASM versions synchronized when upgrading. Copy `vision*` files from the installed package's `wasm` directory and retain license/notice files. Do not copy mask tracker assets.

Official documentation: https://ai.google.dev/edge/mediapipe/solutions/vision/face_detector/web_js
