"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { FaceClientError, getFaceStatus } from "./client";
import { FACE_UNAVAILABLE, type FaceStatus } from "./types";

/** One read per mount/manual refresh, with duplicate suppression and stale-result protection. */
export function useFaceStatus(staffId?: number) {
  const [state, setState] = useState<{ status: FaceStatus | null; loading: boolean; error: FaceClientError | null }>({ status: null, loading: true, error: null });
  const pending = useRef<{ controller: AbortController; promise: Promise<void> } | null>(null);
  const refresh = useCallback((): Promise<void> => {
    if (pending.current) return pending.current.promise;
    const controller = new AbortController();
    setState(current => ({ ...current, loading: true, error: null }));
    const promise = getFaceStatus(controller.signal, staffId).then(status => {
      if (!controller.signal.aborted) setState({ status, loading: false, error: null });
    }).catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ status: null, loading: false,
        error: error instanceof FaceClientError ? error : new FaceClientError(FACE_UNAVAILABLE, "FACE_REQUEST_FAILED", 503) });
    }).finally(() => { if (pending.current?.controller === controller) pending.current = null; });
    pending.current = { controller, promise };
    return promise;
  }, [staffId]);
  useEffect(() => {
    const timer = setTimeout(() => void refresh(), 0);
    return () => { clearTimeout(timer); pending.current?.controller.abort(); pending.current = null; };
  }, [refresh]);
  return { ...state, refresh };
}
