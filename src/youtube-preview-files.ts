import { downloadClips, type Result } from "./youtube-clips.ts";
import type { LinkResult } from "./youtube-ai";
type ClipFile<T> = {
  readonly name: string;
  readonly exists: boolean;
  readonly uri: string;
  delete(): void;
  move(target: T): Promise<void>;
};
// One panel owns these files. Import takes ownership before moving a clip
// so closing the sheet cannot delete media committed to an existing project.
export class PreviewFiles<T extends ClipFile<T>> {
  private local: (uri: string) => T;
  private cache: (name: string) => T;
  private remove: (uri: string) => void;
  constructor(
    local: (uri: string) => T,
    cache: (name: string) => T,
    remove: (uri: string) => void,
  ) {
    this.local = local;
    this.cache = cache;
    this.remove = remove;
  }
  private clips = new Map<number, { file: T; uri: string; duration: number }>();
  clear() {
    for (const { file } of this.clips.values()) {
      try {
        if (file.exists) file.delete();
      } catch {
        /* Android can evict private cache. */
      }
    }
    this.clips.clear();
  }
  async prepare(
    result: LinkResult,
    index: number,
    get: () => Promise<Result>,
    stopped: () => boolean,
  ) {
    const cached = this.clips.get(index);
    if (cached?.file.exists) return cached.file.uri;
    const m = result.items[index];
    const doc = await downloadClips(
      { ref: result.plan.ref, ranges: [{ startMs: m.start, endMs: m.end }] },
      m.hook,
      get,
      this.remove,
      stopped,
    );
    const source = this.local(doc.uri);
    const file = this.cache(source.name);
    try {
      await source.move(file);
      if (stopped()) throw new Error("cancelled");
      this.clips.set(index, { file, uri: doc.uri, duration: doc.duration });
      return file.uri;
    } catch (e) {
      if (file.exists) file.delete();
      this.remove(doc.uri);
      throw e;
    }
  }
  ready(index: number) {
    return this.clips.get(index)?.file.exists === true;
  }

  async stage(
    result: LinkResult,
    indices: number[],
    fetch: (index: number) => Promise<Result>,
    stopped: () => boolean,
    progress: (position: number, cached: boolean) => void,
  ) {
    for (const [position, index] of indices.entries()) {
      if (stopped()) throw new Error("cancelled");
      progress(position, this.ready(index));
      await this.prepare(result, index, () => fetch(index), stopped);
    }
  }

  async take(index: number, fetch: () => Promise<Result>): Promise<Result> {
    const clip = this.clips.get(index);
    if (!clip?.file.exists) return fetch();
    this.clips.delete(index);
    const { uri, duration, file } = clip;
    try {
      await file.move(this.local(uri));
      return { status: "ok", uri, duration };
    } catch (e) {
      this.remove(uri);
      if (file.exists) file.delete();
      throw e;
    }
  }
}
