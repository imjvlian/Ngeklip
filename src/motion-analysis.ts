import { Asset } from "expo-asset";
import { engine } from "./export-video";
import { demo, localSource } from "./clip";
import { playbackSource } from "./gallery";
import { cameraSchema } from "./camera";

export type MotionSource = {
  uri: string;
  start: number;
  end: number;
  fit: "cover" | "contain";
};
async function request(
  source: MotionSource,
  mode: "frame" | "track" | "steady",
  x: number,
  y: number,
) {
  if (!engine?.analyzeMotion)
    throw new Error("Perbarui APK Ngeklip untuk menganalisis gerakan.");
  let uri = source.uri;
  if (uri === demo) {
    const asset = await Asset.fromModule(
      require("../assets/senja.mp4"),
    ).downloadAsync();
    uri = asset.localUri ?? "";
  } else if (localSource.safeParse(uri).success) uri = playbackSource(uri);
  if (!/^(content|file):/.test(uri)) throw new Error("Gunakan video lokal.");
  return engine.analyzeMotion(JSON.stringify({ ...source, uri, mode, x, y }));
}
export async function firstFrame(source: MotionSource) {
  const result = await request(source, "frame", 0.5, 0.5);
  if (!result.preview) throw new Error("Bingkai tidak tersedia.");
  return result.preview;
}
export async function measureMotion(
  source: MotionSource,
  mode: "track" | "steady",
  x = 0.5,
  y = 0.5,
) {
  const result = await request(source, mode, x, y);
  return cameraSchema.parse({ ...source, ...result, mode, x, y, strength: 1 });
}
