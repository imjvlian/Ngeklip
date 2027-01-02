import { userMessage } from "../user-message";
import { useEffect, useRef, useState } from "react";
import { Alert, AppState, Modal, ScrollView, Text, View } from "react-native";
import { exportAd } from "../ad-policy";
import { exportAds } from "../ads-test";
import { useAccount } from "../account";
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
  const plan = useAccount((a) => a.plan);
  const owner = useAccount((a) => a.user?.id ?? "guest");
  const [adState, setAdState] = useState<"idle" | "loading" | "ready" | "failed">("idle");
  const adEnabled = adState === "loading" || adState === "ready";
  const ad = useRef<ReturnType<typeof exportAd> | null>(null);
  useEffect(() => {
    const stop = () => {
      ad.current?.stop();
      ad.current = null;
      setAdState("idle");
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") stop();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, [owner, plan]);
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
          ad.current?.complete(next);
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
  function prepareAd() {
    if (exportAds && !pending.current && plan === "clipper") {
      const eligible = () => {
        const account = useAccount.getState();
        return (
          AppState.currentState === "active" &&
          account.ready &&
          account.plan === "clipper" &&
          (account.user?.id ?? "guest") === owner
        );
      };
      if (!eligible()) return;
      setAdState("loading");
      ad.current = exportAd(exportAds, eligible, (loaded) => {
        if (!pending.current)
          setAdState(loaded ? "ready" : "failed");
      });
      ad.current.start();
    }
  }
  async function start() {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    setNotice("");
    setAdState("idle");
    try {
      await startExport(doc, options);
      setStatus({ state: "running", progress: 0 });
    } catch (err) {
      ad.current?.stop();
      pending.current = false;
      setStatus({
        state: "error",
        progress: 0,
        error: userMessage(
          err,
          "Ekspor gagal dimulai. Periksa sumber dan ruang kosong.",
        ),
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
              galeri.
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
          {exportAds && available && !busy && !done && plan === "clipper" && (
            <Button
              label={{
                idle: "Uji iklan setelah ekspor",
                loading: "Memuat iklan · Matikan",
                ready: "Iklan siap · Matikan",
                failed: "Iklan tidak tersedia · Coba lagi",
              }[adState]}
              active={adEnabled}
              onPress={() => {
                if (adEnabled) {
                  ad.current?.stop();
                  return setAdState("idle");
                }
                Alert.alert(
                  "Uji iklan setelah ekspor?",
                  "Aktifkan hanya jika pengujian Interstitial sudah aktif untuk perangkat ini di LevelPlay. Jika belum, iklan nyata bisa tampil. Unity Ads dan ironSource dapat menerima informasi perangkat. Berlaku untuk satu ekspor.",
                  [
                    { text: "Batal", style: "cancel" },
                    { text: "Aktifkan", onPress: prepareAd },
                  ],
                );
              }}
            />
          )}
          {running && (
            <Button
              label="Batalkan ekspor"
              onPress={() => {
                ad.current?.stop();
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
