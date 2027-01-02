export type AdPlan = "clipper" | "nova" | "unknown";

// The internal build treats existing free accounts and guests as Clipper.
export function adPlan(ready: boolean, value: unknown): AdPlan {
  if (!ready) return "unknown";
  if (value === undefined) return "clipper";
  const plan = typeof value === "string" ? value.toLowerCase() : "";
  return plan === "clipper" || plan === "nova" ? plan : "unknown";
}

export type ExportAdPort = {
  prepare: () => Promise<void>;
  finish: (show: boolean) => Promise<void>;
};

export function exportAd(
  port: ExportAdPort,
  eligible: () => boolean,
  onLoad?: (loaded: boolean) => void,
) {
  let pending = false;
  let ready = false;
  function finish(saved = false) {
    if (!pending) return;
    pending = false;
    try {
      void port.finish(saved && ready && eligible()).catch(() => {});
    } catch {
      // A missing native method must never change an export result.
    }
  }
  return {
    start() {
      if (pending || !eligible()) return;
      ready = false;
      pending = true;
      try {
        void port.prepare().then(
          () => {
            if (!pending) return;
            ready = true;
            onLoad?.(true);
          },
          () => {
            if (!pending) return;
            finish();
            onLoad?.(false);
          },
        );
      } catch {
        finish();
        onLoad?.(false);
      }
    },
    stop: () => finish(),
    complete(status: { state: string; uri?: string }) {
      if (status.state !== "running")
        finish(
          status.state === "done" && !!status.uri?.startsWith("content://"),
        );
    },
  };
}

export function exportReminder(live: boolean) {
  return live
    ? {
        key: "export-play-v1",
        title: "Bagaimana pengalamanmu memakai Ngeklip?",
        body: "Bagikan penilaianmu di Google Play untuk membantu kami memperbaiki Ngeklip.",
        action: "Beri penilaian",
        url: "https://play.google.com/store/apps/details?id=com.devbyjvlian.ngeklip",
      }
    : {
        key: "export-beta-v1",
        title: "Suka Ngeklip?",
        body: "Yuk, dukung tim Ngeklip lewat Trakteer!",
        action: "Dukung lewat Trakteer",
        url: "https://trakteer.id/devbyjvlian",
      };
}
export function reminderDue(saved: string | null, now: number) {
  return !saved || now - Number(saved) >= 7 * 86400000;
}
