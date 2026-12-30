import { router, useNavigation } from "expo-router";
import { fetch } from "expo/fetch";
import { requireOptionalNativeModule } from "expo";
import { useState } from "react";
import { Keyboard } from "react-native";
import { demo, localSource, source } from "../clip";
import type { CaptionStyle } from "../presets";
import { GalleryError, localFile, pickVideo } from "../gallery";
import { editorSession, type Project, type Session } from "../editor-session";
import { probeMP4, issues, type NativeProbe } from "../mp4";
const native = requireOptionalNativeModule<{ probeRange?: NativeProbe }>(
  "NativeVideo",
);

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

  async function importVideo(startInAI = false) {
    if (busy) return;
    Keyboard.dismiss();
    setError("");
    setSheet(null);
    setBusy("gallery");
    try {
      const video = await pickVideo();
      if (video) launchEditor({ ...video, startInAI });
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
      const result = await probeMP4(value.data, fetch, native?.probeRange);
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
    importVideo: () => importVideo(),
    importAI: () => importVideo(true),
    busy,
    error,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl,
  };
}
