import { requireOptionalNativeModule } from "expo";
import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { createVideoPlayer } from "expo-video";
import { Platform } from "react-native";
import { audioKey, defaults, type Audio, type Track } from "./audio";
import { imports } from "./gallery";

type Inspection = {
  beats?: number[];
  duration: number;
  peaks: number[];
  uri: string;
};
const native = requireOptionalNativeModule<{
  inspectAudio?: (uri: string, extract: boolean) => Promise<Inspection>;
}>("NativeVideo");
export const supportsExtraction = !!native?.inspectAudio;

function audioFile(key: string) {
  return new File(imports(), audioKey.parse(key).slice(6));
}

export function deleteAudio(key: string) {
  const file = audioFile(key);
  if (file.exists) file.delete();
}

function localUri(file: File) {
  return Platform.OS === "android" ? file.contentUri : file.uri;
}
export function audioSource(key: string) {
  const file = audioFile(key);
  if (!file.exists) return null;
  return localUri(file);
}
export async function analyzeBeats(key: string) {
  const uri = audioSource(key);
  if (!uri) throw new Error("Salinan audio tidak ditemukan.");
  if (!native?.inspectAudio)
    throw new Error("Perbarui APK Ngeklip untuk mendeteksi ketukan.");
  const info = await native.inspectAudio(uri, false);
  if (!info.beats)
    throw new Error("Perbarui APK Ngeklip untuk mendeteksi ketukan.");
  return info.beats;
}
export function exportAudio(audio?: Audio) {
  const track = audio?.track;
  if (!track || track.muted || !track.volume)
    return audio ? { source: audio.source } : undefined;
  const uri = audioSource(track.uri);
  if (!uri) throw new Error("Salinan audio tidak ditemukan.");
  return {
    source: audio.source,
    track: {
      ...track,
      uri,
      beats: undefined,
      beatsHidden: undefined,
      peaks: undefined,
    },
  };
}

async function inspect(file: File, extract: boolean): Promise<Inspection> {
  const uri = localUri(file);
  if (native?.inspectAudio) return native.inspectAudio(uri, extract);
  if (extract)
    throw new Error("Gunakan build Android Ngeklip untuk mengekstrak audio.");
  // Expo Go can preview and measure imported audio, but has no PCM decoder.
  const player = createVideoPlayer({ uri, contentType: "progressive" });
  try {
    const duration = await new Promise<number>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error("Audio tidak dapat dibuka.")),
        12000,
      );
      player.addListener("sourceLoad", (event) => {
        clearTimeout(timer);
        if (
          !event.availableAudioTracks.length ||
          !Number.isFinite(event.duration) ||
          event.duration <= 0
        ) {
          reject(new Error("Trek audio tidak tersedia."));
          return;
        }
        resolve(Math.round(event.duration * 1000));
      });
      player.addListener("statusChange", (event) => {
        if (event.status !== "error") return;
        clearTimeout(timer);
        reject(new Error("Format audio belum didukung."));
      });
    });
    return { uri, duration, peaks: [] };
  } finally {
    player.release();
  }
}

export async function importAudio(
  extract: boolean,
): Promise<Track | undefined> {
  const result = await getDocumentAsync({
    type: extract ? "video/*" : "audio/*",
    multiple: false,
    copyToCacheDirectory: true,
  });
  if (result.canceled) return;
  const asset = result.assets[0];
  const temp = new File(asset.uri);
  const cache = Paths.cache.uri.replace(/\/+$/, "") + "/";
  if (!temp.uri.startsWith(cache) || !temp.exists)
    throw new Error("Salinan sementara tidak tersedia.");
  let imported = temp;
  try {
    const info = await inspect(temp, extract);
    if (extract) {
      imported = new File(info.uri);
      if (!imported.uri.startsWith(cache) || !imported.exists)
        throw new Error("Ekstraksi gagal.");
    }
    const suffix = asset.name.toLowerCase().split(".").pop();
    const ext = extract
      ? "wav"
      : suffix && /^(m4a|mp3|wav|flac|aac|ogg|opus|webm|mp4)$/.test(suffix)
        ? suffix
        : "m4a";
    const key =
      "audio:" +
      Date.now() +
      "-" +
      Math.random().toString(36).slice(2) +
      "." +
      ext;
    imports().create({ idempotent: true, intermediates: true });
    const target = audioFile(key);
    if (target.exists) throw new Error("Berkas audio sudah ada.");
    const track: Track = {
      ...defaults,
      volume: 0.6,
      uri: key,
      name: (asset.name || "Audio").slice(0, 255),
      start: 0,
      duration: info.duration,
      peaks: info.peaks,
      beats: info.beats,
    };
    await imported.move(target);
    return track;
  } finally {
    // move() updates the File instance's URI. Clean up only private picker copies.
    for (const file of new Set([temp, imported])) {
      if (file.uri.startsWith(cache) && file.exists) file.delete();
    }
  }
}
