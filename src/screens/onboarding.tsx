import { requireOptionalNativeModule } from "expo";
import { router, useIsFocused, usePathname } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { createRef, useEffect, useRef, useState } from "react";
import {
  Animated,
  AccessibilityInfo,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { create } from "zustand";
import { api } from "../ai-client";
import { useAccountKeys } from "../account-keys";
import { openCodeId } from "../ai-models";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { momentDestination } from "../moments";
import { initialTourStep, setupAnalysis, type StartPath } from "../setup";
import { Welcome } from "./welcome";
import { Button, useAppearance } from "./ui";
import { DeviceCheck } from "./device-check";

async function checkAnalysis() {
  const video = requireOptionalNativeModule<{
    youtubeSignals?: unknown;
    youtubeSectionAudio?: unknown;
    youtubeAudio?: unknown;
  }>("NativeVideo");
  const client = api;
  if (
    !video?.youtubeSignals ||
    !video.youtubeSectionAudio ||
    !video.youtubeAudio ||
    !client?.analyzeMoments ||
    !client.transcribe
  )
    return { state: "unsupported" } as const;
  const model = readModels(Storage.getItemSync(modelPreferenceKey)).analysis;
  return setupAnalysis(
    model && momentDestination(model) ? model : undefined,
    ["openrouter", openCodeId],
    async (id) =>
      (id.startsWith("custom:")
        ? await client.customStatus(id)
        : (await client.statuses())[id]) === "saved",
  );
}

const key = "onboarding-v1";
const useTour = create<{ step: number }>(() => {
  try {
    return { step: initialTourStep(Storage.getItemSync(key)) };
  } catch {
    return { step: -1 };
  }
});
function startTour() {
  try {
    Storage.setItemSync(key, "started");
  } catch {
    // Continue even if the device cannot save the choice.
  }
  useTour.setState({ step: 0 });
}
export function replayGuide() {
  useTour.setState({ step: 0 });
  router.navigate("/");
}
export const targets: Record<
  string,
  ReturnType<typeof createRef<React.ComponentRef<typeof View>>>
> = Object.fromEntries(
  [
    "create",
    "Galeri",
    "YouTube",
    "projects",
    "templates",
    "settings",
    "account",
    "providers",
    "models",
    "index",
  ].map((k) => [k, createRef<React.ComponentRef<typeof View>>()]),
);
export const tourScroll = {
  settings: createRef<React.ComponentRef<typeof ScrollView>>(),
  offset: 0,
};
type Launch = (path: StartPath) => void;
let launchHome: Launch | undefined;
export function FirstVisit({
  launch,
  scroll,
}: {
  launch: Launch;
  scroll: React.RefObject<React.ComponentRef<typeof ScrollView> | null>;
}) {
  const step = useTour((s) => s.step);
  useEffect(() => {
    launchHome = launch;
    return () => {
      if (launchHome === launch) launchHome = undefined;
    };
  }, [launch]);
  useEffect(() => {
    if (step === 0) scroll.current?.scrollTo({ y: 0, animated: false });
  }, [step, scroll]);
  return null;
}

const steps = [
  ["/", "check", "Pengaturan untuk HP kamu", ""],
  [
    "/",
    "create",
    "Buat klip pertamamu",
    "Ketuk Proyek Baru untuk memilih video atau ikuti tur singkat ini dulu.",
  ],
  [
    "/",
    "projects",
    "Lanjutkan dari editan terakhir",
    "Buka Proyek untuk melihat video yang sudah kamu simpan dan melanjutkan pengeditan.",
  ],
  [
    "/projects",
    "templates",
    "Coba gaya siap pakai",
    "Buka Template untuk menerapkan tata letak, efek, dan teks ke video baru.",
  ],
  [
    "/templates",
    "settings",
    "Sesuaikan Ngeklip",
    "Buka Pengaturan untuk mengatur kualitas video, akun, dan fitur AI.",
  ],
  [
    "/settings",
    "account",
    "Pakai Ngeklip di beberapa HP",
    "Masuk untuk memulihkan kunci AI di HP lain. Kalau ingin langsung mengedit, ketuk Lanjut.",
  ],
  [
    "/settings",
    "providers",
    "Hubungkan penyedia AI",
    "Ingin AI mencarikan momen menarik? Tambahkan kunci API dari penyedia pilihanmu, lalu uji koneksinya.",
  ],
  [
    "/settings",
    "models",
    "Pilih model analisis",
    "Pilih model yang akan mencari momen dalam video. Periksa tarifnya sebelum memulai.",
  ],
  [
    "/settings",
    "index",
    "Kembali ke Beranda",
    "Kamu bisa mengubah kualitas video kapan saja di Pengaturan. Sekarang pilih sumber videomu.",
  ],
  [
    "/",
    "YouTube",
    "Cari momen dari tautan",
    "Tempel tautan YouTube. Gunakan AI untuk mencari momen atau ketuk Periksa tautan untuk memilih sendiri.",
  ],
  [
    "/",
    "Galeri",
    "Siap mengedit",
    "Pilih video dari galeri atau berlatih dengan Senja. Tambahkan judul lewat menu Teks, lalu ketuk Ekspor.",
  ],
] as const;
type Rect = { x: number; y: number; w: number; h: number };
function end(action?: StartPath) {
  try {
    Storage.setItemSync(key, "done");
  } catch {
    /* Keep editing available. */
  }
  useTour.setState({ step: -1 });
  if (action) requestAnimationFrame(() => launchHome?.(action));
}
function go(step: number) {
  if (step >= steps.length) return end();
  const path = steps[step][0];
  const previous = useTour.getState().step;
  useTour.setState({ step });
  if (steps[previous]?.[0] !== path) router.navigate(path);
}
export function Tour() {
  const step = useTour((s) => s.step);
  const path = usePathname();
  const focused = useIsFocused();
  if (!focused || step === -1) return null;
  if (step === -2) return <Welcome next={startTour} />;
  return (
    <Modal
      transparent
      statusBarTranslucent
      navigationBarTranslucent
      animationType="fade"
      onRequestClose={() => (step ? go(step - 1) : end())}
    >
      {steps[step]?.[0] === path ? (
        <Spotlight key={step} step={step} />
      ) : (
        <View style={{ flex: 1, backgroundColor: "#070512B8" }} />
      )}
    </Modal>
  );
}
function Spotlight({ step }: { step: number }) {
  const [page, id, title, detail] = steps[step];
  const { s, colors } = useAppearance();
  const { width, height, fontScale } = useWindowDimensions();
  const inset = useSafeAreaInsets();
  const [rect, setRect] = useState<Rect>();
  const [status, setStatus] = useState("");
  const phase = useAccountKeys((s) => s.phase);
  const busy = useRef(false);
  const check = step === 0;
  const [fallback, setFallback] = useState(false);
  const opacity = useRef(new Animated.Value(check ? 1 : 0)).current;
  const visible = !!rect || fallback;
  useEffect(() => {
    if (check || visible) return;
    const timer = setTimeout(() => setFallback(true), 900);
    return () => clearTimeout(timer);
  }, [check, visible]);
  useEffect(() => {
    if (check || !visible) return;
    let active = true;
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: 175,
      useNativeDriver: true,
    });
    void AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (active) {
          if (reduce) opacity.setValue(1);
          else animation.start();
        }
      })
      .catch(() => {
        if (active) opacity.setValue(1);
      });
    return () => {
      active = false;
      animation.stop();
    };
  }, [visible, check, opacity]);
  const tab = ["projects", "templates", "settings", "index"].includes(id);
  useEffect(() => {
    if (id !== "models" || phase === "loading") return;
    let active = true;
    void checkAnalysis().then(
      (r) => {
        if (active)
          setStatus(
            r.state === "selected"
              ? "Model tersimpan · " + r.model
              : r.state === "free"
                ? "Kunci tersimpan. Cari model gratis lewat Auto Free di halaman YouTube."
                : r.state === "missing"
                  ? "Belum ada kunci untuk analisis."
                  : "Pengaturan AI belum dapat diperiksa.",
          );
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [id, phase]);
  useEffect(() => {
    if (check) return;
    let active = true,
      tries = 0;
    let timer: ReturnType<typeof setTimeout>;
    function measure() {
      if (!active) return;
      const node = targets[id]?.current;
      if (!node) {
        if (++tries < 12) timer = setTimeout(measure, 100);
        return;
      }
      node.measureInWindow((left, top, w, h) => {
        if (!active) return;
        if (!w || !h) {
          if (++tries < 12) timer = setTimeout(measure, 100);
          return;
        }
        if (
          !tab &&
          page === "/settings" &&
          tries < 5 &&
          (top < inset.top + 12 || top + h > height - inset.bottom - 90)
        ) {
          tries++;
          tourScroll.settings.current?.scrollTo({
            y: Math.max(0, tourScroll.offset + top - height * 0.32),
            animated: false,
          });
          timer = setTimeout(measure, 160);
          return;
        }
        const x = Math.max(3, left - 5),
          y = Math.max(inset.top, top - 5);
        const right = Math.min(width - 3, left + w + 5),
          bottom = Math.min(height - inset.bottom, top + h + (tab ? 26 : 5));
        if (right > x && bottom > y)
          setRect({ x, y, w: right - x, h: bottom - y });
      });
    }
    timer = setTimeout(measure, 60);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [width, height, fontScale, id, inset.top, inset.bottom, check, tab, page]);
  function next() {
    if (busy.current) return;
    busy.current = true;
    go(step + 1);
  }
  function target() {
    if (id === "account" || id === "providers" || id === "models") {
      if (busy.current) return;
      busy.current = true;
      useTour.setState({ step: step + 1 });
      if (id === "account")
        router.push({ pathname: "/account", params: { guide: "1" } });
      else
        router.push({
          pathname: "/preference",
          params: { section: id, guide: "1" },
        });
    } else if (id === "Galeri") end("gallery");
    else if (id === "YouTube") end("youtube");
    else if (id === "create") end("create");
    else next();
  }
  const above = rect && rect.y > height - (rect.y + rect.h);
  const top = rect && !above ? rect.y + rect.h + 12 : inset.top + 10;
  const bottom = above ? height - rect.y + 12 : inset.bottom + 10;
  const shade = "#070512B8";
  const openLabel =
    id === "account"
      ? "Buka akun"
      : id === "providers"
        ? "Buka penyedia AI"
        : id === "models"
          ? "Buka model AI"
          : id === "Galeri"
            ? "Pilih video"
            : id === "YouTube"
              ? "Buka YouTube"
              : id === "create"
                ? "Proyek Baru"
                : id === "index"
                  ? "Beranda"
                  : id === "projects"
                    ? "Proyek"
                    : id === "templates"
                      ? "Template"
                      : "Pengaturan";
  return (
    <View style={{ flex: 1 }}>
      {rect ? (
        <>
          {[
            { left: 0, right: 0, top: 0, height: rect.y },
            { left: 0, right: 0, top: rect.y + rect.h, bottom: 0 },
            { top: rect.y, left: 0, width: rect.x, height: rect.h },
            { top: rect.y, left: rect.x + rect.w, right: 0, height: rect.h },
          ].map((style, i) => (
            <View
              key={i}
              style={[{ position: "absolute", backgroundColor: shade }, style]}
            />
          ))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={openLabel}
            onPress={target}
            style={{
              position: "absolute",
              top: rect.y,
              left: rect.x,
              width: rect.w,
              height: rect.h,
              borderRadius: 16,
              borderWidth: 2,
              borderColor: "#FF81BD",
            }}
          />
        </>
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: shade }]} />
      )}
      <Animated.View
        pointerEvents={check || visible ? "box-none" : "none"}
        style={{
          position: "absolute",
          opacity,
          transform: [
            {
              translateY: opacity.interpolate({
                inputRange: [0, 1],
                outputRange: [above ? 6 : -6, 0],
              }),
            },
          ],
          left: 16,
          right: 16,
          top,
          bottom,
          justifyContent: rect ? (above ? "flex-end" : "flex-start") : "center",
          alignItems: "center",
        }}
      >
        <ScrollView
          style={{
            flexGrow: 0,
            width: "100%",
            maxWidth: 430,
            borderRadius: 22,
            backgroundColor: colors.card,
          }}
          contentContainerStyle={{ padding: 18, gap: 12 }}
        >
          <View style={s.row}>
            <Text style={[s.label, { color: colors.accent, flex: 1 }]}>
              {check
                ? "Ngeklip"
                : "Tur Ngeklip · " + step + " / " + (steps.length - 1)}
            </Text>
            <Pressable
              accessibilityRole="button"
              hitSlop={10}
              onPress={() => end()}
            >
              <Text style={s.hint}>Akhiri tur</Text>
            </Pressable>
          </View>
          <Text style={s.section} accessibilityRole="header">
            {title}
          </Text>
          {check ? (
            <DeviceCheck next={next} />
          ) : (
            <>
              <Text style={s.hint}>{detail}</Text>
              {!!status && <Text style={s.label}>{status}</Text>}
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {step > 1 && (
                  <Pressable
                    accessibilityLabel="Sebelumnya"
                    accessibilityRole="button"
                    onPress={() => go(step - 1)}
                    style={{ padding: 10 }}
                  >
                    <Text style={s.label}>‹</Text>
                  </Pressable>
                )}
                {!tab && (
                  <Button
                    label={
                      id === "Galeri"
                        ? "Coba Senja"
                        : id === "create"
                          ? "Mulai tur"
                          : "Lanjut"
                    }
                    active={id === "create"}
                    onPress={() => (id === "Galeri" ? end("demo") : next())}
                  />
                )}
                <Button
                  label={openLabel}
                  active={id !== "create"}
                  onPress={target}
                />
              </View>
            </>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}
