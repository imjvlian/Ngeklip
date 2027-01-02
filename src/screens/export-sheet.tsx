import { requireNativeView, requireOptionalNativeModule } from "expo";
import type { ViewProps } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { mediaQueue, waitingForMedia } from "../media-queue";
import { userMessage } from "../user-message";
import { count } from "../usage-client";
import { useEffect, useRef, useState } from "react";
import {
  useWindowDimensions,
  Linking,
  AppState,
  Modal,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import { exportAd, exportReminder, reminderDue } from "../ad-policy";
import { exportAds } from "../ads-test";
import { useContent } from "../content-store";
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

const Banner =
  exportAds &&
  requireOptionalNativeModule<{ exportBannerEnabled?: boolean }>("NgeklipAds")
    ?.exportBannerEnabled
    ? requireNativeView<ViewProps & { unit: string }>("NgeklipAds")
    : null;
const reminder = exportReminder(
  process.env.EXPO_PUBLIC_NGEKLIP_PLAY_LIVE === "true",
);
function showReminder() {
  try {
    const now = Date.now();
    if (!reminderDue(Storage.getItemSync(reminder.key), now)) return false;
    Storage.setItemSync(reminder.key, String(now));
    return true;
  } catch {
    return false;
  }
}
const supportHint =
  "Izinkan banner dan iklan layar penuh setelah video tersimpan. Unity Ads dan ironSource dapat menerima informasi perangkat.";

export function ExportSheet({
  doc,
  close,
}: {
  doc: ProjectDocument;
  close: () => void;
}) {
  const { s, colors } = useAppearance();
  const { width } = useWindowDimensions();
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
  const queued = useRef(false);
  const [waiting, setWaiting] = useState(false);
  useEffect(
    () => () => {
      queued.current = false;
    },
    [],
  );
  const [starting, setStarting] = useState(false);
  const [notice, setNotice] = useState("");
  const [foreground, setForeground] = useState(
    AppState.currentState !== "background",
  );
  const running = status.state === "running";
  const busy = starting || running;
  const done = status.state === "done";
  const available = !!engine?.startExport;
  const plan = useAccount((a) => a.plan);
  const allowed = useContent((c) => c.interstitial);
  const owner = useAccount((a) => a.user?.id ?? "guest");
  const [support, setSupport] = useState(false);
  const [prompt, setPrompt] = useState(false);
  const [adReady, setAdReady] = useState(false);
  const ad = useRef<ReturnType<typeof exportAd> | null>(null);
  useEffect(() => {
    const stop = () => {
      ad.current?.stop();
      ad.current = null;
      setAdReady(false);
      setSupport(false);
    };
    const sub = AppState.addEventListener("change", (state) => {
      setForeground(state === "active");
      if (state !== "active") stop();
    });
    return () => {
      sub.remove();
      stop();
    };
  }, [owner, plan, allowed]);
  useEffect(() => {
    if (!running || !foreground || !engine) return;
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await engine!.exportStatus();
        if (!active) return;
        setStatus((previous) =>
          next.state === "running" &&
          previous.state === "running" &&
          Math.round(next.progress * 100) ===
            Math.round(previous.progress * 100)
            ? previous
            : next,
        );
        setNotice("");
        if (next.state !== "running") {
          if (pending.current && next.state === "done") count("exportOk");
          if (pending.current && next.state === "error") count("exportFailed");
          pending.current = false;
          if (
            next.state === "done" &&
            next.uri?.startsWith("content://") &&
            showReminder()
          ) {
            setPrompt(true);
          } else ad.current?.complete(next);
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
  }, [running, foreground]);
  function prepareAd() {
    if (exportAds && allowed && !pending.current && plan === "clipper") {
      const eligible = () => {
        const account = useAccount.getState();
        return (
          AppState.currentState === "active" &&
          account.ready &&
          account.plan === "clipper" &&
          useContent.getState().interstitial &&
          (account.user?.id ?? "guest") === owner
        );
      };
      if (!eligible()) return;
      setSupport(true);
      ad.current = exportAd(exportAds, eligible, setAdReady);
      ad.current.start();
    }
  }
  async function start() {
    if (pending.current) return;
    pending.current = true;
    setStarting(true);
    setNotice("");
    setSupport(false);
    let release: (() => void) | undefined;
    queued.current = true;
    try {
      release = await mediaQueue.acquire(
        () => queued.current,
        () => setWaiting(true),
      );
      if (!release || !queued.current) {
        pending.current = false;
        ad.current?.stop();
        return;
      }
      queued.current = false;
      setWaiting(false);
      await startExport(doc, options);
      setStatus({ state: "running", progress: 0 });
    } catch (err) {
      count("exportStart");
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
      queued.current = false;
      release?.();
      setWaiting(false);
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
          <Text style={s.title}>
            {done ? "Ekspor selesai" : "Ekspor video"}
          </Text>
          <Text style={s.hint}>MP4 · 9:16 · {clock(outputDuration(doc))}</Text>
          {!done && !busy && (
            <>
              {group("resolution", "Resolusi", ["720p", "1080p"])}
              {group("fps", "Laju bingkai (fps)", ["24", "30", "60"])}
              {group("bitrate", "Bitrate video", [
                "Otomatis",
                "4 Mbps",
                "8 Mbps",
                "12 Mbps",
              ])}
              <Text style={s.hint}>
                720p lebih ringan untuk perangkat. Laju bingkai mengikuti video
                asli jika lebih rendah.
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
                {waiting
                  ? waitingForMedia
                  : starting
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
              <Text style={s.hint}>{options.resolution}</Text>
            </View>
          )}
          {done && prompt && (
            <View style={s.card}>
              <Text style={s.section}>{reminder.title}</Text>
              <Text style={s.hint}>{reminder.body}</Text>
              <Button
                active
                label={reminder.action}
                onPress={() => {
                  ad.current?.stop();
                  setAdReady(false);
                  setPrompt(false);
                  void Linking.openURL(reminder.url).catch(() => {
                    setPrompt(true);
                    setNotice("Tautan belum bisa dibuka. Coba lagi nanti.");
                  });
                }}
              />
              <Button
                label={adReady ? "Nanti saja · Tonton iklan" : "Nanti saja"}
                onPress={() => {
                  setPrompt(false);
                  if (adReady) ad.current?.complete(status);
                  else ad.current?.stop();
                }}
              />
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
          {exportAds &&
            allowed &&
            available &&
            !busy &&
            !done &&
            plan === "clipper" && (
              <View style={s.row}>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={s.label}>Dukung Ngeklip</Text>
                  <Text style={s.hint}>{supportHint}</Text>
                </View>
                <Switch
                  accessibilityLabel="Dukung Ngeklip"
                  accessibilityHint={supportHint}
                  trackColor={{ false: colors.track, true: colors.accent }}
                  value={support}
                  onValueChange={(enabled) => {
                    if (enabled) return prepareAd();
                    setAdReady(false);
                    ad.current?.stop();
                    setSupport(false);
                  }}
                />
              </View>
            )}
          {waiting && (
            <Button
              label="Batalkan antrean"
              onPress={() => {
                queued.current = false;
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
        {Banner &&
          width >= 320 &&
          foreground &&
          done &&
          prompt &&
          adReady &&
          allowed &&
          plan === "clipper" && (
            <View
              style={{ alignItems: "center", paddingTop: 18, paddingBottom: 8 }}
            >
              <Banner
                style={{ width: 320, height: 50 }}
                unit="dixevf3161kuoguz"
              />
            </View>
          )}
      </SafeAreaView>
    </Modal>
  );
}
