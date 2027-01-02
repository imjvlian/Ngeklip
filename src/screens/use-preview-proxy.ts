import { mediaQueue } from "../media-queue";
import {
  createContext,
  useSyncExternalStore,
  useEffect,
  useRef,
  useState,
} from "react";
import { requireOptionalNativeModule, useEventListener } from "expo";
import type { VideoPlayer } from "expo-video";
import { localSource } from "../clip";
import { usePreferences } from "../preferences-store";
import { previewMemory } from "../preview-player";
import { previewLimit } from "../preview-resolution";
import {
  canUsePreview,
  requestPreview,
  type ProxyEngine,
} from "../preview-proxy";

const native = requireOptionalNativeModule<Partial<ProxyEngine>>("NativeVideo");
type Preview = { key: string; uri: string };
export const SharedPreview = createContext<Preview | null>(null);

// The editor is mounted once per source. Read metadata and initialize edits from
// the original before substituting a temporary playback source.
export function usePreviewProxy(
  player: VideoPlayer,
  key: string,
  original: string,
  active: boolean,
  layered: boolean,
) {
  const busy = useSyncExternalStore(mediaQueue.subscribe, mediaQueue.busy);
  const mode = usePreferences((s) => s.values.proxyMode);
  const quality = usePreferences((s) => s.values.previewQuality);
  const [memory] = useState(previewMemory);
  const [edge, setEdge] = useState<number>();
  const [candidate, setCandidate] = useState<string | null>();
  const [applied, setApplied] = useState<Preview | null>(null);
  const pending = useRef<{ uri: string; position: number } | null>(null);
  const usingProxy = useRef(false);
  const position = useRef(0);

  useEffect(() => {
    if (
      !active ||
      edge !== undefined ||
      mode !== "Otomatis" ||
      !localSource.safeParse(key).success ||
      !native?.preparePreviewProxy ||
      !native.cancelPreviewProxy
    )
      return;
    const size = player.availableVideoTracks.find(
      (t) => t.isSupported !== false,
    )?.size;
    const target = previewLimit(quality, memory, layered);
    if (size && canUsePreview(size.width, size.height, target)) setEdge(target);
  }, [active, key, mode, edge, player, quality, memory, layered]);

  useEffect(() => {
    if (busy || !active || !edge || candidate !== undefined) return;
    const timer = setTimeout(() => {
      cancel = requestPreview(native as ProxyEngine, key, edge, setCandidate);
    }, 1200);
    let cancel: (() => void) | undefined;
    return () => {
      clearTimeout(timer);
      cancel?.();
    };
  }, [key, active, edge, candidate, busy]);

  useEffect(() => {
    if (!candidate || !active || usingProxy.current) return;
    let alive = true;
    const apply = () => {
      if (
        !alive ||
        usingProxy.current ||
        player.playing ||
        player.status !== "readyToPlay"
      )
        return;
      position.current = player.currentTime;
      pending.current = { uri: candidate, position: position.current };
      usingProxy.current = true;
      void player
        .replaceAsync({ uri: candidate, contentType: "progressive" })
        .catch(() => {
          if (alive) restore();
        });
    };
    const subscription = player.addListener(
      "playingChange",
      ({ isPlaying }) => {
        if (!isPlaying) apply();
      },
    );
    apply();
    return () => {
      alive = false;
      subscription.remove();
    };
  }, [player, candidate, active]);

  function restore() {
    if (!usingProxy.current) return;
    usingProxy.current = false;
    setCandidate(null);
    setApplied(null);
    pending.current = {
      uri: original,
      position: pending.current?.position ?? position.current,
    };
    void player
      .replaceAsync({ uri: original, contentType: "progressive" })
      .catch(() => {
        pending.current = null;
      });
  }
  useEventListener(player, "statusChange", ({ status }) => {
    if (status === "error") restore();
  });
  useEventListener(player, "timeUpdate", ({ currentTime }) => {
    if (!pending.current && usingProxy.current) position.current = currentTime;
  });
  useEventListener(player, "sourceLoad", ({ videoSource }) => {
    const target = pending.current;
    if (
      !target ||
      typeof videoSource !== "object" ||
      videoSource?.uri !== target.uri
    )
      return;
    pending.current = null;
    player.currentTime = target.position;
    if (usingProxy.current) setApplied({ key, uri: target.uri });
  });
  return applied;
}
