import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { VideoPlayer } from "expo-video";
import { localSource } from "./clip";
import { imports } from "./gallery";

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
  if (target.exists) return;
  const [frame] = await player.generateThumbnailsAsync(
    Math.min(1, durationMs / 2000),
    { maxWidth: 384, maxHeight: 384 },
  );
  if (!frame) return;
  try {
    const context = ImageManipulator.manipulate(frame);
    try {
      const image = await context.renderAsync();
      try {
        const jpeg = await image.saveAsync({
          format: SaveFormat.JPEG,
          compress: 0.78,
        });
        await new File(jpeg.uri).move(target);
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
