import { useEffect } from "react";
import { AppState } from "react-native";
import { fetch } from "expo/fetch";
import { usePreferences } from "./preferences-store";
import { createCounters } from "./usage";

const endpoint =
  "https://os2rf6crma.execute-api.ap-southeast-2.amazonaws.com/v1/counts";
const totals = createCounters();
export const count = totals.record;
let last = 0;
function flush() {
  if (Date.now() - last < 60000) return;
  void totals.flush(async (batch, signal) => {
    last = Date.now();
    const controller = new AbortController();
    const abort = () => controller.abort();
    const timeout = setTimeout(abort, 7000);
    signal.addEventListener("abort", abort);
    try {
      await fetch(endpoint, {
        method: "POST",
        credentials: "omit",
        redirect: "error",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(batch),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
    }
  });
}

export function useUsageSync() {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;
    function sync() {
      const { usageStats, errorStats } = usePreferences.getState().values;
      totals.setConsent({ usageStats, errorStats });
      if (usageStats || errorStats) {
        timer ??= setInterval(flush, 15 * 60000);
      } else {
        clearInterval(timer);
        timer = undefined;
      }
    }
    sync();
    const stop = usePreferences.subscribe(sync);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") flush();
    });
    return () => {
      stop();
      sub.remove();
      clearInterval(timer);
      totals.setConsent({ usageStats: false, errorStats: false });
    };
  }, []);
}
