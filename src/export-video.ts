import { UserMessage } from "./user-message";
import { animationPlan } from "./subtitle-animation";
import { currentSubtitles } from "./subtitles";
import { audioTracks, processesSound } from "./audio";
import { cameraPlan, activeCamera } from "./camera";
import { hasPipEffect } from "./pip-style";
import { colorValues } from "./color-grade";
import { speedMap } from "./speed";
import { imageFile } from "./image-files";
import { exportAudio } from "./audio-files";
import { requireOptionalNativeModule } from "expo";
import { Asset } from "expo-asset";
import { PermissionsAndroid, Platform } from "react-native";
import { demo, localSource, projectSchema, type ProjectDocument } from "./clip";
import { playbackSource } from "./gallery";
import { textLayers } from "./presets";
import type { Preferences } from "./preferences";
import { clipDuration, sections } from "./timeline";
import { transitionPlan } from "./joins";
import { renderEffects } from "./effects";
import { hasLayerMotion, layerBeats } from "./layer-motion";
import { captionRange } from "./tracks";
import { outputDuration } from "./video-layers";

export type ExportSettings = Pick<
  Preferences,
  "resolution" | "fps" | "bitrate"
>;
export type ExportStatus = {
  state: "idle" | "running" | "error" | "cancelled" | "done";
  progress: number;
  uri?: string;
  error?: string;
};
export const engine = requireOptionalNativeModule<{
  analyzeMotion?: (
    request: string,
  ) => Promise<{ preview?: string; points?: number[][]; lost?: number }>;
  supportsMultitrack?: boolean;
  supportsSound?: boolean;
  supportsJoins?: boolean;
  supportsVideoEffects?: boolean;
  supportsLayerMotion?: boolean;
  supportsCutout?: boolean;
  supportsPipBlend?: boolean;
  scanFacecam?: unknown;
  scanSpeakers?: (
    key: string,
    start: number,
    end: number,
    token: string,
  ) => Promise<import("./speaker").SpeakerScan>;
  stopSpeakers?: (token: string) => Promise<void>;
  supportsColor?: boolean;
  supportsMotionSpeed?: boolean;
  supportsAnimatedSubtitles?: boolean;
  supportsSubtitles?: boolean;
  supportsImages?: boolean;
  creatorImage?: unknown;
  supportsOutputTiming?: boolean;
  interrupted: () => Promise<boolean>;
  retryExport: () => Promise<void>;
  discardExport: () => Promise<void>;
  startExport: (json: string) => Promise<void>;
  exportStatus: () => Promise<ExportStatus>;
  cancelExport: () => Promise<void>;
}>("NativeVideo");

export async function startExport(
  project: ProjectDocument,
  settings: ExportSettings,
) {
  if (!engine?.startExport)
    throw new UserMessage("Gunakan Ngeklip di Android untuk mengekspor video.");
  const doc = projectSchema.parse(project);
  if (
    !engine.scanSpeakers &&
    [doc, ...(doc.clips ?? [])].some((c) => activeCamera(c)?.mode === "speaker")
  )
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor bingkai pembicara.",
    );
  const joins = transitionPlan(doc);
  if (hasLayerMotion(doc) && !engine.supportsLayerMotion)
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor animasi lapisan.");
  const total = outputDuration(doc);
  const effects = renderEffects(doc.effects, outputDuration(doc));
  if (effects.length && !engine.supportsVideoEffects)
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor efek video.");
  if (joins.length && !engine.supportsJoins)
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor transisi antarklip.",
    );
  if (doc.subtitles && !currentSubtitles(doc))
    throw new UserMessage(
      "Waktu subtitle berubah. Buat ulang atau hapus subtitle di Teks → Subtitle.",
    );
  if (doc.subtitles?.animation && !engine.supportsAnimatedSubtitles)
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor animasi subtitle.",
    );
  if (doc.subtitles && !engine.supportsSubtitles)
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor subtitle.");
  if (!engine.analyzeMotion && [doc, ...(doc.clips ?? [])].some(activeCamera))
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor pelacakan atau stabilisasi.",
    );
  if (!engine.supportsCutout && doc.pip?.some((clip) => clip.cutout))
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor PiP dengan latar yang dihapus.",
    );
  if (!engine.scanFacecam && doc.pip?.some((clip) => clip.facecam))
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor facecam.");
  if (!engine.supportsPipBlend && doc.pip?.some(hasPipEffect))
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor masker dan blend mode PiP.",
    );
  if (
    !engine.supportsColor &&
    [doc, ...(doc.clips ?? []), ...(doc.pip ?? [])].some((c) =>
      colorValues(c.grade),
    )
  ) {
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor filter warna.");
  }
  if (
    !engine.supportsMotionSpeed &&
    ([doc, ...(doc.clips ?? [])].some((c) => c.speed !== undefined) ||
      [doc, ...(doc.clips ?? []), ...(doc.pip ?? [])].some(
        ({ transform: t }) =>
          t?.points?.length ||
          t?.opacity !== undefined ||
          t?.end?.opacity !== undefined,
      ))
  )
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor kecepatan dan keyframe baru.",
    );
  const tracks = audioTracks(doc.audio);
  if (
    !engine.supportsSound &&
    [doc.audio?.source, ...tracks].some(
      (t) => t && !t.muted && t.volume && processesSound(t),
    )
  )
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor efek audio.");
  if (!engine.supportsMultitrack && (tracks.length > 1 || doc.audio?.ducking))
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor beberapa trek atau ducking.",
    );
  if (
    !engine.supportsOutputTiming &&
    (doc.layers?.some((l) => l.timing === "output") ||
      tracks.some((t) => t.inPoint || t.outPoint))
  )
    throw new UserMessage(
      "Perbarui Ngeklip untuk mengekspor teks lintas klip dan potongan musik.",
    );
  if (doc.images?.length && !engine.supportsImages)
    throw new UserMessage("Perbarui Ngeklip untuk mengekspor gambar.");
  const images = doc.images?.map((p) => {
    if (p.sprite && !engine.creatorImage)
      throw new UserMessage("Perbarui Ngeklip untuk mengekspor GIF.");
    const file = imageFile(p.uri);
    if (!file.exists)
      throw new UserMessage(
        "Gambar tidak ditemukan. Impor ulang di tab Gambar.",
      );
    return { ...p, uri: file.uri, end: Math.min(total, p.end) };
  });
  if (Platform.OS === "android" && Platform.Version >= 33) {
    await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
    );
  }
  if (Platform.OS === "android" && Platform.Version < 29) {
    const permission = await PermissionsAndroid.request(
      PermissionsAndroid.PERMISSIONS.WRITE_EXTERNAL_STORAGE,
    );
    if (permission !== "granted")
      throw new UserMessage(
        "Izinkan penyimpanan agar video bisa disimpan ke galeri.",
      );
  }
  async function resolve(uri: string) {
    if (uri === demo) {
      const asset = await Asset.fromModule(
        require("../assets/senja.mp4"),
      ).downloadAsync();
      if (!asset.localUri) throw new UserMessage("Video Senja gagal dimuat.");
      uri = asset.localUri;
    } else if (localSource.safeParse(uri).success) uri = playbackSource(uri);
    return uri;
  }
  const uri = await resolve(doc.uri);
  const clips = await Promise.all(
    (doc.clips ?? []).map(async (clip) => ({
      ...clip,
      colorValues: colorValues(clip.grade),
      camera: undefined,
      cameraPlan: cameraPlan(activeCamera(clip)),
      rates: speedMap(clip.end - clip.start, clip.speed).steps,
      uri: await resolve(clip.uri),
    })),
  );
  const pip = await Promise.all(
    (doc.pip ?? []).map(async (clip) => ({
      ...clip,
      colorValues: colorValues(clip.grade),
      uri: await resolve(clip.uri),
    })),
  );
  await engine.startExport(
    JSON.stringify({
      uri,
      start: doc.start,
      end: doc.end,
      duration: doc.duration,
      cameraPlan: cameraPlan(activeCamera(doc)),
      rates: speedMap(clipDuration(doc), doc.speed).steps,
      colorValues: colorValues(doc.grade),
      fit: doc.fit,
      audio: exportAudio(doc.audio),
      clips,
      images,
      pip,
      transform: doc.transform,
      layerMotion: doc.layerMotion,
      layerBeats: layerBeats(doc),
      transition: doc.transition,
      joins,
      effects: effects.length ? effects : undefined,
      layers: textLayers(doc).flatMap((layer) => {
        if (!layer.layerMotion) return [layer];
        const range = captionRange(doc, layer);
        const end = Math.min(total, range.end);
        return end > range.start
          ? [{ ...layer, timing: "output" as const, start: range.start, end }]
          : [];
      }),
      subtitles: doc.subtitles && {
        style: doc.subtitles.style,
        animation: animationPlan(doc),
        cues: doc.subtitles.cues,
      },
      segments: sections(doc),
      resolution: settings.resolution,
      fps: Number(settings.fps),
      bitrate:
        settings.bitrate === "Otomatis"
          ? 0
          : parseInt(settings.bitrate, 10) * 1000000,
    }),
  );
}
