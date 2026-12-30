import { createVideoPlayer } from "expo-video";
import { coverTimes, createCoverQueue } from "./cover-queue";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { VideoPlayer } from "expo-video";
import { localSource } from "./clip";
import { imports, localFile, playbackSource } from "./gallery";

export function coverFile(uri: string) {
  const key = localSource.parse(uri);
  return new File(imports(), key.slice("local:".length) + ".jpg");
}

// Keep a single small JPEG per private source, including duplicated projects.
export async function saveCover(
  player: VideoPlayer,
  uri: string,
  durationMs: number,
) {
  if (!localSource.safeParse(uri).success) return;
  const target = coverFile(uri);
  if (target.exists && target.size > 0) return;
  const [frame] = await player.generateThumbnailsAsync(coverTimes(durationMs), {
    maxWidth: 384,
    maxHeight: 384,
  });
  if (!frame) throw new Error("No video frame");
  try {
    const context = ImageManipulator.manipulate(frame);
    try {
      const image = await context.renderAsync();
      try {
        const jpeg = await image.saveAsync({
          format: SaveFormat.JPEG,
          compress: 0.78,
        });
        const temporary = new File(jpeg.uri);
        if (!localFile(uri).exists || (target.exists && target.size > 0)) {
          temporary.delete();
          return;
        }
        if (target.exists) target.delete();
        await temporary.move(target);
      } finally {
        image.release();
      }
    } finally {
      context.release();
    }
  } finally {
    frame.release();
  }
}

const enqueue = createCoverQueue();

// Older projects can lack a JPEG. Use at most one temporary player for the list.
export function restoreCover(uri: string, durationMs: number) {
  return enqueue(uri, async () => {
    const source = localFile(uri);
    if (!source.exists) throw new Error("Local video unavailable");
    const target = coverFile(uri);
    if (target.exists && target.size > 0) return;
    const player = createVideoPlayer({
      uri: playbackSource(uri),
      contentType: "progressive",
    });
    try {
      await saveCover(player, uri, durationMs);
    } finally {
      player.release();
    }
  });
}
