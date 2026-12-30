import { useEffect, useRef, useState } from "react";
import { Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { clock, type ProjectDocument } from "../clip";
import {
  engine,
  startExport,
  type ExportSettings,
  type ExportStatus,
} from "../export-video";
import { usePreferences } from "../preferences-store";
import { outputDuration } from "../video-layers";
import { Button, useAppearance } from "./ui";

export function ExportSheet({
  doc,
  close,
}: {
  doc: ProjectDocument;
  close: () => void;
}) {
  const { s, colors } = useAppearance();
  const defaults = usePreferences((state) => state.values);
  const [options, setOptions] = useState<ExportSettings>({
    resolution: defaults.resolution,
    fps: defaults.fps,
    bitrate: defaults.bitrate,
  });
  const [status, setStatus] = useState<ExportStatus>({
    state: "idle",
    progress: 0,
  });
  const pending = useRef(false);
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState("");
  const running = status.state === "running";
  const busy = starting || running;
  const done = status.state === "done";
  const available = !!engine?.startExport;
  useEffect(() => {
    if (!running || !engine) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await engine!.exportStatus();
        if (!active) return;
        setStatus(next);
        setNotice("");
        if (next.state !== "running") {
          pending.current = false;
          return;
        }
      } catch {
        if (active) setNotice("Status belum tersedia. Memeriksa kembali…");
      }
      if (active) timer = setTimeout(poll, 450);
    }
    void poll();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [running]);
  async function start() {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    setNotice("");
    try {
      await startExport(doc, options);
      setStatus({ state: "running", progress: 0 });
    } catch (err) {
      pending.current = false;
      setStatus({
        state: "error",
        progress: 0,
        error:
          err instanceof Error &&
          /^(Izinkan|Perbarui build|Gambar tidak ditemukan)/.test(err.message)
            ? err.message
            : "Ekspor gagal dimulai. Periksa sumber dan ruang kosong.",
      });
    } finally {
      setStarting(false);
    }
  }
  function group<K extends keyof ExportSettings>(
    key: K,
    label: string,
    values: ExportSettings[K][],
  ) {
    return (
      <View style={{ gap: 8 }}>
        <Text style={s.label}>{label}</Text>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {values.map((value) => (
            <Button
              label={value}
              key={value}
              active={value === options[key]}
              disabled={busy}
              onPress={() => setOptions((prev) => ({ ...prev, [key]: value }))}
            />
          ))}
        </View>
      </View>
    );
  }
  const progress = Math.round(status.progress * 100);
  return (
    <Modal
      animationType="slide"
      onRequestClose={() => {
        if (!pending.current) close();
      }}
    >
      <SafeAreaView style={s.page}>
        <ScrollView contentContainerStyle={s.body}>
          <Text style={s.title}>Ekspor video</Text>
          <Text style={s.hint}>
            9:16 · {clock(outputDuration(doc))} · MP4 · H.264 / AAC
          </Text>
          {!done && (
            <>
              {group("resolution", "Resolusi", ["720p", "1080p"])}
              {group("fps", "Batas laju bingkai (fps)", ["24", "30", "60"])}
              {group("bitrate", "Bitrate video", [
                "Otomatis",
                "4 Mbps",
                "8 Mbps",
                "12 Mbps",
              ])}
              <Text style={s.hint}>
                Pilih 720p untuk mengurangi beban perangkat. Video dengan FPS
                lebih rendah mengikuti sumber.
              </Text>
              {doc.uri.startsWith("https:") && (
                <Text style={s.hint}>
                  Ekspor menggunakan jaringan untuk membaca video. Pemakaian
                  data dapat mencapai ukuran video sumber.
                </Text>
              )}
            </>
          )}
          {!available && (
            <Text style={s.hint}>
              Buka proyek di aplikasi Android Ngeklip untuk menyimpan video ke
              galeri. Modul ekspor tidak tersedia di Expo Go.
            </Text>
          )}
          {busy && (
            <View style={s.card}>
              <Text style={s.label}>
                {starting
                  ? "Menyiapkan video…"
                  : progress >= 95
                    ? "Menyimpan ke galeri…"
                    : "Mengekspor · " + progress + "%"}
              </Text>
              <View
                accessibilityRole="progressbar"
                accessibilityValue={{ min: 0, max: 100, now: progress }}
                style={{
                  height: 8,
                  backgroundColor: colors.track,
                  borderRadius: 4,
                }}
              >
                <View
                  style={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: colors.accent,
                    width: (progress + "%") as `${number}%`,
                  }}
                />
              </View>
              <Text style={s.hint}>
                Ekspor dapat berjalan di latar belakang. Progres juga tersedia
                di notifikasi jika diizinkan.
              </Text>
            </View>
          )}
          {done && (
            <View style={s.card}>
              <Text style={s.label}>Video tersimpan di galeri</Text>
              <Text style={s.hint}>
                {options.resolution} · {clock(outputDuration(doc))}
              </Text>
            </View>
          )}
          {status.state === "cancelled" && (
            <Text style={s.hint}>
              Ekspor dibatalkan. Proyek tetap tersimpan di editor.
            </Text>
          )}
          {!!status.error && (
            <Text accessibilityRole="alert" style={s.error}>
              {status.error}
            </Text>
          )}
          {!!notice && <Text style={s.hint}>{notice}</Text>}
          {running && (
            <Button
              label="Batalkan ekspor"
              onPress={() => {
                engine
                  ?.cancelExport()
                  .catch(() => setNotice("Pembatalan gagal. Coba lagi."));
              }}
            />
          )}
          {!busy && available && !done && (
            <Button
              active
              icon="download-outline"
              label={
                status.state === "error" ? "Coba lagi" : "Simpan ke galeri"
              }
              onPress={start}
            />
          )}
          {!busy && <Button label="Kembali ke editor" onPress={close} />}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}
