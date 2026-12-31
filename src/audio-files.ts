import { UserMessage } from "./user-message";
import { requireOptionalNativeModule } from "expo";
import { getDocumentAsync } from "expo-document-picker";
import { File, Paths } from "expo-file-system";
import { createVideoPlayer } from "expo-video";
import { Platform } from "react-native";
import {
  audioTracks,
  audioKey,
  defaults,
  type Audio,
  type Track,
} from "./audio";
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

export function audioFile(key: string) {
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
    throw new UserMessage("Perbarui Ngeklip untuk mendeteksi ketukan.");
  const info = await native.inspectAudio(uri, false);
  if (!info.beats)
    throw new UserMessage("Perbarui Ngeklip untuk mendeteksi ketukan.");
  return info.beats;
}
export function exportAudio(audio?: Audio) {
  if (!audio) return;
  const tracks = audioTracks(audio)
    .filter((t) => !t.muted && t.volume)
    .map((t) => {
      const uri = audioSource(t.uri);
      if (!uri) throw new Error("Salinan audio tidak ditemukan: " + t.name);
      return {
        ...t,
        uri,
        beats: undefined,
        beatsHidden: undefined,
        peaks: undefined,
      };
    });
  return {
    source: audio.source,
    ducking: audio.ducking,
    ...(tracks.length === 1 ? { track: tracks[0] } : { tracks }),
  };
}

async function inspect(file: File, extract: boolean): Promise<Inspection> {
  const uri = localUri(file);
  if (native?.inspectAudio) return native.inspectAudio(uri, extract);
  if (extract)
    throw new Error("Gunakan Ngeklip di Android untuk mengekstrak audio.");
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

export async function importRecording(uri: string): Promise<Track> {
  const temp = new File(uri);
  if (
    !temp.uri.startsWith(Paths.cache.uri.replace(/\/+$/, "") + "/") ||
    !/^voice-[a-zA-Z0-9_-]+\.m4a$/.test(temp.name) ||
    !temp.exists
  )
    throw new Error("Rekaman tidak tersedia.");
  try {
    const info = await inspect(temp, false);
    const key = "audio:" + temp.name;
    const track: Track = {
      ...defaults,
      kind: "voice",
      name: "Sulih suara",
      start: 0,
      uri: key,
      duration: info.duration,
      peaks: info.peaks,
    };
    imports().create({ idempotent: true, intermediates: true });
    const target = audioFile(key);
    if (target.exists || !(info.duration > 0))
      throw new Error("Rekaman tidak dapat disimpan.");
    await temp.move(target);
    return track;
  } finally {
    if (temp.uri === uri && temp.exists) temp.delete();
  }
}
