import { scanSquadHost } from "../facecam-import";
import { useState, useMemo, useRef, useEffect } from "react";
import { Modal, View, Text, ScrollView } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useSQLiteContext } from "expo-sqlite";
import { Button, useAppearance } from "./ui";
import { TemplatePreview } from "./template-preview";
import { demo, clock, type ProjectDocument } from "../clip";
import { sampleVideo } from "../project-presets";
import {
  restoreProjectEdit,
  type ProjectEdit,
  type TemplateMedia,
} from "../edit-template";
import { releaseAssets } from "../project-assets";
import { pickVideo } from "../gallery";
import { readDuration } from "./video-layers";
import { pickImage } from "../image-files";
import { importAudio } from "../audio-files";

type Slot = { key: keyof TemplateMedia; title: string; end?: number };
type Media = TemplateMedia[keyof TemplateMedia][number];
function slotsFor(edit: ProjectEdit): Slot[] {
  return [
    ...edit.timeline.lastUsedEnd.map((end, i) => ({
      key: "videos" as const,
      title:
        "Video " +
        (i + 1) +
        (edit.visual.pip.some((p) => p.sourceSlot === i)
          ? " · PiP tertaut"
          : ""),
      end,
    })),
    ...edit.visual.pip
      .filter((p) => p.sourceSlot === undefined)
      .map((p, i) => ({
        key: "pip" as const,
        title: "PiP " + (i + 1),
        end: p.end,
      })),
    ...edit.visual.images.map((_, i) => ({
      key: "images" as const,
      title: "Gambar " + (i + 1),
    })),
    ...(edit.mix?.tracks ?? []).map((t, i) => ({
      key: "tracks" as const,
      title: "Audio " + (i + 1),
      end: t.outPoint,
    })),
  ];
}
export function TemplateMediaPicker({
  edit,
  close,
  ready,
}: {
  edit: ProjectEdit;
  close: () => void;
  ready: (doc: ProjectDocument) => boolean;
}) {
  const { s } = useAppearance();
  const db = useSQLiteContext();
  const owned = useRef(new Set<string>());
  const live = useRef(true);
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const gaming = edit.layout === "gaming-cam";
  const slots = useMemo<Slot[]>(
    () =>
      gaming
        ? [{ key: "videos", title: "Gameplay dengan kamera pemain" }]
        : slotsFor(edit),
    [gaming, edit],
  );
  const [host, setHost] = useState<import("../clip").FrameCrop>();
  const [choices, update] = useState<Record<number, Media>>({});
  const complete = slots.every((_, i) => !!choices[i]) && (!gaming || !!host);
  const restored = useMemo(() => {
    if (!complete) return;
    const input: TemplateMedia = {
      videos: [],
      pip: [],
      images: [],
      tracks: [],
    };
    for (const [i, slot] of slots.entries()) {
      const m = choices[i];
      if (slot.key === "tracks" && "peaks" in m)
        input.tracks = [...input.tracks, m];
      else if (slot.key === "images" && "aspect" in m)
        input.images = [...input.images, m];
      else if ((slot.key === "videos" || slot.key === "pip") && "duration" in m)
        input[slot.key].push(m);
    }
    try {
      return restoreProjectEdit(edit, input, host);
    } catch {
      return null;
    }
  }, [edit, slots, choices, complete, host]);
  function discard(uri?: string) {
    if (!uri || !owned.current.delete(uri)) return;
    void releaseAssets(db, [uri]).catch(() => {
      if (live.current) setError("Salinan sementara belum dapat dibersihkan.");
    });
  }
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      for (const uri of owned.current) discard(uri);
    };
  }, [db]);
  async function choose(i: number, sample = false) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    let pending: string | undefined;
    try {
      const { key } = slots[i];
      let item: Media | undefined;
      if (sample) item = sampleVideo;
      else if (key === "images") item = await pickImage();
      else if (key === "tracks") item = await importAudio(false);
      else {
        const video = await pickVideo();
        if (!video) return;
        pending = video.uri;
        owned.current.add(pending);
        item = { ...video, duration: await readDuration(video.uri) };
      }
      if (!item) return;
      if (
        (gaming ||
          edit.layout === "gaming-squad-auto" ||
          edit.layout === "speaker-call") &&
        key === "videos" &&
        "duration" in item
      ) {
        const area = await scanSquadHost(
          item.uri,
          0,
          item.duration,
          edit.layout === "speaker-call",
        );
        if (live.current) setHost(area);
      }
      if (item.uri !== demo) owned.current.add(item.uri);
      if (!live.current) {
        discard(item.uri);
        return;
      }
      discard(choices[i]?.uri);
      update((old) => ({ ...old, [i]: item }));
    } catch {
      discard(pending);
      if (live.current)
        setError(
          "Media gagal dibaca. Pilih file lain untuk " + slots[i].title + ".",
        );
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  }
  function submit() {
    if (lock.current || !restored) return;
    lock.current = true;
    if (ready(restored)) owned.current.clear();
    else {
      lock.current = false;
      setError("Editor sedang digunakan. Coba lagi.");
    }
  }
  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (!lock.current) close();
      }}
    >
      <SafeAreaView style={s.page}>
        <View style={[s.row, { padding: 12 }]}>
          <Button label="Batal" disabled={busy} onPress={close} />
          <Text style={[s.label, { flex: 2, textAlign: "center" }]}>
            Media · {Object.keys(choices).length}/{slots.length}
          </Text>
        </View>
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.section}>
            {gaming ? "Sumber facecam" : "Pilih media per slot"}
          </Text>
          <Text style={s.hint}>
            {gaming
              ? "Ngeklip mencari wajah pemain di rekaman gameplay pada perangkat ini."
              : "Potongan berulang memakai video yang sama. Periksa kembali posisi facecam dan gerak kamera di editor."}
          </Text>
          {slots.map((slot, i) => {
            const media = choices[i];
            const video = slot.key === "videos" || slot.key === "pip";
            return (
              <View style={s.card} key={i}>
                <Text style={s.label}>
                  {slot.title}
                  {slot.end ? " · sampai " + clock(slot.end) : ""}
                </Text>
                {media && (
                  <Text style={s.hint}>
                    {media.uri === demo
                      ? "Video contoh Senja"
                      : "name" in media
                        ? media.name
                        : "fileName" in media
                          ? String(media.fileName)
                          : "Gambar terpilih"}
                    {"duration" in media ? " · " + clock(media.duration) : ""}
                  </Text>
                )}
                {media &&
                "duration" in media &&
                slot.end &&
                media.duration < slot.end ? (
                  <Text style={s.hint}>
                    {video
                      ? "Video lebih pendek. Waktu potongan disesuaikan."
                      : "Audio lebih pendek. Trim disesuaikan."}
                  </Text>
                ) : null}
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  <Button
                    label={
                      gaming
                        ? media
                          ? "Ganti gameplay"
                          : "Pilih gameplay"
                        : media
                          ? "Ganti media"
                          : video
                            ? "Pilih video"
                            : slot.key === "images"
                              ? "Pilih gambar"
                              : "Pilih audio"
                    }
                    disabled={busy}
                    onPress={() => choose(i)}
                  />
                  {video && !gaming && (
                    <Button
                      label="Video contoh Senja"
                      disabled={busy}
                      onPress={() => choose(i, true)}
                    />
                  )}
                </View>
              </View>
            );
          })}
          {busy && <Text style={s.hint}>Memeriksa media…</Text>}
          {!!error && <Text style={s.error}>{error}</Text>}
          {gaming && choices[0] && !busy && (
            <Text style={host ? s.hint : s.error}>
              {host
                ? "Facecam ditemukan. Periksa wajah pemain di pratinjau."
                : "Facecam belum ditemukan. Pilih rekaman gameplay horizontal dengan wajah pemain yang terlihat jelas di tepi layar."}
            </Text>
          )}
          {restored === null && (
            <Text style={s.error}>
              Media tidak cocok. Coba file yang lebih panjang.
            </Text>
          )}
          {restored &&
            !busy &&
            (edit.layout === "gaming-squad-auto" ||
              edit.layout === "speaker-call") && (
              <Text style={s.hint}>
                {host
                  ? "Facecam ditemukan. Periksa hasil di pratinjau."
                  : "Posisi belum pasti. Sesuaikan facecam di Visual → Bingkai."}
              </Text>
            )}
          {restored && !busy && (
            <TemplatePreview doc={restored} edit={edit} canvasHeight={220} />
          )}
        </ScrollView>
        <View style={{ padding: 12 }}>
          <Button
            label="Buat proyek"
            active
            disabled={busy || !restored}
            onPress={submit}
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}
