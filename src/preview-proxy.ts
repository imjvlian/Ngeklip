export type ProxyEngine = {
  preparePreviewProxy(
    key: string,
    shortEdge: number,
    token: string,
  ): Promise<string | null>;
  cancelPreviewProxy(token: string): Promise<void>;
};
let sequence = 0;

// The native cache is optional. Never let an old request publish into a new session.
export function requestPreview(
  engine: ProxyEngine,
  key: string,
  edge: number,
  accept: (uri: string | null) => void,
) {
  const token = "preview-" + Date.now() + "-" + ++sequence;
  let active = true;
  let finished = false;
  const finish = (uri: string | null) => {
    finished = true;
    if (active)
      accept(uri?.startsWith("file:///") && uri.endsWith(".mp4") ? uri : null);
  };
  try {
    engine
      .preparePreviewProxy(key, edge, token)
      .then(finish, () => finish(null));
  } catch {
    finish(null);
  }
  return () => {
    if (!active) return;
    active = false;
    if (!finished) void engine.cancelPreviewProxy(token).catch(() => {});
  };
}

export function canUsePreview(width: number, height: number, edge: number) {
  return Math.max(width, height) >= 1920 && Math.min(width, height) > edge;
}
