import { useCallback, useEffect, useRef } from "react";
import { openMicrophone } from "../audio/input";

export function useMicrophone() {
  const current = useRef<AbortController | null>(null);
  const stop = useCallback(() => {
    current.current?.abort();
    current.current = null;
  }, []);

  const open = useCallback((
    onReading: Parameters<typeof openMicrophone>[1],
    onInterrupt: Parameters<typeof openMicrophone>[2],
  ) => {
    stop();
    const controller = new AbortController();
    current.current = controller;
    return openMicrophone(controller.signal, onReading, (reason) => {
      stop();
      onInterrupt(reason);
    });
  }, [stop]);

  useEffect(() => stop, [stop]);
  return { open, stop };
}
