import { gamingSquad, speakerCall } from "../gaming-squad";
import { count } from "../usage-client";
import { applyEdit, slotSummary } from "../edit-template";
import { resolveYouTube, type LocalSelection } from "../vod";
import type { ProjectDocument } from "../clip";
import { router, useNavigation } from "expo-router";
import { fetch } from "expo/fetch";
import { requireOptionalNativeModule } from "expo";
import { useState } from "react";
import { Keyboard } from "react-native";
import { demo, localSource, source } from "../clip";
import type { CaptionStyle } from "../presets";
import { GalleryError, localFile, pickVideo } from "../gallery";
import { galleryFacecam, scanSquadHost } from "../facecam-import";
import { editorSession, type Project, type Session } from "../editor-session";
import { probeMP4, issues, type NativeProbe } from "../mp4";
const native = requireOptionalNativeModule<{ probeRange?: NativeProbe }>(
  "NativeVideo",
);

export function useOpenEditor(
  preset?: CaptionStyle,
  editTemplate?: Session["editTemplate"],
  startWithSource = false,
) {
  const navigation = useNavigation();

  const call =
    !!editTemplate &&
    "timeline" in editTemplate &&
    editTemplate.layout === "speaker-call";
  const gaming =
    editTemplate &&
    "timeline" in editTemplate &&
    editTemplate.layout === "gaming-cam";
  const autoSquad =
    call ||
    (editTemplate &&
      "timeline" in editTemplate &&
      editTemplate.layout === "gaming-squad-auto");
  function launchEditor(
    session: Session,
    detected?: import("../clip").FrameCrop,
  ) {
    if (!navigation.isFocused() || editorSession.getState().current) {
      if (!session.project && localSource.safeParse(session.uri).success) {
        for (const uri of [
          session.uri,
          ...(session.downloaded?.clips ?? []).map((c) => c.uri),
        ]) {
          const file = localFile(uri);
          if (file.exists) file.delete();
        }
      }
      return;
    }
    if (session.project && editTemplate && "timeline" in editTemplate) {
      try {
        const downloaded = applyEdit(
          session.project.data,
          editTemplate,
          detected,
        );
        if (gaming && !downloaded.pip?.length) {
          setError(
            "Facecam belum ditemukan. Pilih proyek gameplay dengan wajah pemain yang jelas di tepi layar.",
          );
          return;
        }
        editorSession.setState({
          current: { uri: downloaded.uri, downloaded },
        });
      } catch {
        setError(
          "Media proyek tidak cocok. Dibutuhkan " +
            slotSummary(editTemplate) +
            ".",
        );
        return;
      }
    } else if (autoSquad && session.downloaded?.pip?.some((p) => p.discord)) {
      editorSession.setState({ current: session });
    } else
      editorSession.setState({ current: { ...session, preset, editTemplate } });
    setSheet(null);
    router.push("/editor");
  }
  const [sheet, setSheet] = useState<"create" | "link" | "youtube" | null>(
    startWithSource ? "create" : null,
  );

  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState<"gallery" | "link" | null>(null);
  const [error, setError] = useState("");

  async function importVideo(startInAI = false, selection?: LocalSelection) {
    if (busy) return;
    Keyboard.dismiss();
    setError("");
    if (sheet !== "youtube") setSheet(null);
    setBusy("gallery");
    try {
      const video = await pickVideo(selection?.ranges.at(-1)?.endMs);
      if (video) {
        const downloaded = await galleryFacecam(
          video,
          selection,
          autoSquad,
          call,
        );
        launchEditor({ ...video, startInAI, selection, downloaded });
        count("galleryOk");
      }
    } catch (err) {
      count(err instanceof GalleryError ? "galleryFormat" : "galleryFailed");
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
      if (autoSquad || gaming) {
        setBusy("gallery");
        try {
          const { uri, start, end } = project.data;
          const detected = await scanSquadHost(uri, start, end, call);
          return launchEditor({ uri, project }, detected);
        } finally {
          setBusy(null);
        }
      }
      return launchEditor({ uri: project.data.uri, project });
    }
    if (!project) {
      try {
        const ref = resolveYouTube(url);
        setUrl(ref.canonicalUrl);
        setSheet("youtube");
        return;
      } catch {
        /* direct MP4 below */
      }
    }
    const value = source.safeParse(project?.data.uri ?? url.trim());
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

  function showSheet(screen: "create" | "link" | "youtube") {
    setError("");
    if (screen === "youtube" || sheet === "youtube") setUrl("");
    setSheet(screen);
  }
  function playDemo() {
    setError("");
    launchEditor({ uri: demo });
  }

  function closeSheet() {
    if (!busy) {
      if (sheet === "youtube") setUrl("");
      setError("");
      setSheet(null);
    }
  }
  return {
    open,
    openPrepared: (downloaded: ProjectDocument) => {
      if (!navigation.isFocused() || editorSession.getState().current)
        return false;
      editorSession.setState({ current: { uri: downloaded.uri, downloaded } });
      router.push("/editor");
      return true;
    },
    playDemo,
    importVideo: () => importVideo(),
    importAI: () => importVideo(true),
    openDownload: async (downloaded: ProjectDocument) => {
      if (autoSquad) {
        const { uri, start, end } = downloaded;
        const detected = await scanSquadHost(uri, start, end, call);
        downloaded = (call ? speakerCall : gamingSquad)(downloaded, detected);
      }
      launchEditor({ uri: downloaded.uri, downloaded });
    },
    importSelection: (selection: LocalSelection) =>
      importVideo(false, selection),
    busy,
    error,
    sheet,
    showSheet,
    closeSheet,
    url,
    setUrl: (value: string) => {
      setError("");
      setUrl(value);
    },
  };
}
