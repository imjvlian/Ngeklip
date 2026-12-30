// The Android bridge expects a list of timestamps, even for a single frame.
export function coverTimes(durationMs: number) {
  return [Math.min(1, durationMs / 2000)];
}

export function createCoverQueue() {
  let tail = Promise.resolve();
  const pending = new Map<string, Promise<void>>();
  return (uri: string, work: () => Promise<void>) => {
    const existing = pending.get(uri);
    if (existing) return existing;
    const job = tail.then(work).finally(() => pending.delete(uri));
    pending.set(uri, job);
    tail = job.catch(() => undefined);
    return job;
  };
}
