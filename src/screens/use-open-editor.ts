import { router, useNavigation } from "expo-router";
import { fetch } from "expo/fetch";
import { requireOptionalNativeModule } from "expo";
import { useState } from "react";
import { Keyboard } from "react-native";
import { demo, localSource, source } from "../clip";
import type { CaptionStyle } from "../presets";
import { GalleryError, localFile, pickVideo } from "../gallery";
import { editorSession, type Project, type Session } from "../editor-session";
const native = requireOptionalNativeModule<{
  probe: (url: string) => Promise<"ok" | "range" | "format" | "http">;
}>("NativeVideo");
async function probe(uri: string) {
  if (native) return native.probe(uri);
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const response = await fetch(uri, {
      headers: { Range: "bytes=0-11" },
      signal: controller.signal,
      redirect: "error",
    });
    if (response.status === 200) return "range";
    if (response.status !== 206) return "http";
    if (!response.headers.get("content-range")?.startsWith("bytes 0-11/"))
      return "range";
    const bytes = await response
      .arrayBuffer()
      .then((buffer) => new Uint8Array(buffer));
    return String.fromCharCode(...bytes.slice(4, 8)) === "ftyp"
      ? "ok"
      : "format";
  } finally {
    clearTimeout(timeout);
    controller.abort();
  }
}
const issues = {
  range: "Server tidak mendukung akses sebagian. Coba tautan lain.",
  format: "Format video tidak dikenali. Gunakan MP4 langsung.",
  http: "Tautan tidak bisa diakses. Gunakan URL langsung tanpa pengalihan.",
};

export function useOpenEditor(preset?: CaptionStyle) {
  const navigation = useNavigation();

  function launchEditor(session: Session) {
    if (!navigation.isFocused() || editorSession.getState().current) {
      if (!session.project && localSource.safeParse(session.uri).success) {
        const file = localFile(session.uri);
        if (file.exists) file.delete();
      }
      return;
    }
    setSheet(null);
    editorSession.setState({ current: { ...session, preset } });
    router.push("/editor");
  }
  const [sheet, setSheet] = useState<"create" | "link" | null>(null);

  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<"gallery" | "link" | null>(null);
  const [error, setError] = useState("");

  async function importVideo() {
    if (busy) return;
    Keyboard.dismiss();
    setError("");
    setSheet(null);
    setBusy("gallery");
    try {
      const video = await pickVideo();
      if (video) launchEditor(video);
    } catch (err) {
      setError(
        err instanceof GalleryError
          ? err.message
          : "Video gagal diimpor. Periksa ruang penyimpanan atau pilih video lain.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function open(project?: Project) {
    if (busy) return;
    Keyboard.dismiss();
    setError("");
    if (project?.data.uri === demo) return launchEditor({ uri: demo, project });
    if (project && localSource.safeParse(project.data.uri).success) {
      if (!localFile(project.data.uri).exists)
        return setError(
          "Salinan video tidak ditemukan. Impor ulang video dari galeri.",
        );
      return launchEditor({ uri: project.data.uri, project });
    }
    const value = source.safeParse(project?.data.uri ?? url);
    if (!value.success)
      return setError("Masukkan tautan HTTPS langsung ke video MP4.");
    setBusy("link");
    setError("");
    try {
      const result = await probe(value.data);
      if (result !== "ok") return setError(issues[result]);
      launchEditor({ uri: value.data, project });
    } catch {
      setError("Gagal terhubung ke video. Periksa jaringan dan tautan.");
    } finally {
      setBusy(null);
    }
  }

  function showSheet(screen: "create" | "link") {
    setError("");
    setSheet(screen);
  }
  function playDemo() {
    setError("");
    launchEditor({ uri: demo });
  }

  function closeSheet() {
    if (!busy) {
      setError("");
      setSheet(null);
    }
  }
  return {
    open,
    playDemo,
    importVideo,
    busy,
    error,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl,
  };
}
