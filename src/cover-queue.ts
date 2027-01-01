// The Android bridge expects a list of timestamps, even for a single frame.
export function coverTimes(durationMs: number) {
  return [Math.min(1, durationMs / 2000)];
}

export function createCoverQueue() {
  let tail = Promise.resolve();
  type Wanted = () => boolean;
  const pending = new Map<
    string,
    { job: Promise<void>; listeners: Set<Wanted> }
  >();
  return (
    uri: string,
    work: () => Promise<void>,
    wanted: Wanted = () => true,
  ) => {
    const existing = pending.get(uri);
    if (existing) {
      existing.listeners.add(wanted);
      return existing.job;
    }
    const listeners = new Set([wanted]);
    const job = tail
      .then(async () => {
        if (!Array.from(listeners).some((active) => active())) return;
        await work();
      })
      .finally(() => pending.delete(uri));
    pending.set(uri, { job, listeners });
    tail = job.catch(() => undefined);
    return job;
  };
}

export function orphanCover(name: string, sources: ReadonlySet<string>) {
  return (
    /^[a-zA-Z0-9_-]{1,128}\.mp4\.jpg$/.test(name) &&
    !sources.has(name.slice(0, -4))
  );
}
