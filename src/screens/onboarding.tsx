import Ionicons from "@expo/vector-icons/Ionicons";
import { requireOptionalNativeModule } from "expo";
import { router, useIsFocused } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useEffect, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { create } from "zustand";
import { account, useAccount } from "../account";
import { useAccountKeys } from "../account-keys";
import { api } from "../ai-client";
import { openCodeId } from "../ai-models";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { momentDestination } from "../moments";
import { usePreferences } from "../preferences-store";
import { previewMemory } from "../preview-player";
import {
  profiles,
  recommendProfile,
  setupAnalysis,
  type StartPath,
} from "../setup";
import { Button, useAppearance } from "./ui";

const key = "onboarding-v1";
const useGuide = create<{ open: boolean }>(() => {
  try {
    return { open: Storage.getItemSync(key) !== "done" };
  } catch {
    return { open: false };
  }
});

export function replayGuide() {
  useGuide.setState({ open: true });
  router.navigate("/");
}

const paths = {
  gallery: [
    "images-outline",
    "Edit video sendiri",
    "Pilih satu video di galeri, potong, lalu tambahkan teks.",
  ],
  youtube: [
    "sparkles-outline",
    "Cari klip dari YouTube",
    "Sambungkan AI untuk menemukan momen dari tautan.",
  ],
  demo: [
    "play-circle-outline",
    "Latihan dengan Senja",
    "Coba editor dengan video bawaan tanpa membuka galeri.",
  ],
} as const;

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

type Launch = (path: StartPath) => void;
export function FirstVisit({ launch }: { launch: Launch }) {
  const open = useGuide((s) => s.open);
  if (!open) return null;
  return <Guide launch={launch} />;
}

function Guide({ launch }: { launch: Launch }) {
  const { s, colors } = useAppearance();
  const focused = useIsFocused();
  const { user, ready } = useAccount();
  const { phase, ids } = useAccountKeys();
  const { values, save } = usePreferences();
  const [step, setStep] = useState(0);
  const [path, setPath] = useState<StartPath>("gallery");
  const [recommended] = useState(() => recommendProfile(previewMemory()));
  const [result, setResult] =
    useState<Awaited<ReturnType<typeof checkAnalysis>>>();
  const [attempt, setAttempt] = useState(0);
  const leaving = useRef(false);
  const ai = path === "youtube";
  const checking = step === 2 && ai;
  useEffect(() => {
    if (!focused || !checking || phase === "loading" || !ready) {
      setResult(undefined);
      return;
    }
    let active = true;
    setResult(undefined);
    void checkAnalysis().then(
      (next) => {
        if (active) setResult(next);
      },
      () => {
        if (active) setResult({ state: "error" });
      },
    );
    return () => {
      active = false;
    };
  }, [focused, checking, phase, ids, user?.id, attempt, ready]);

  function finish(action?: StartPath) {
    if (leaving.current) return;
    leaving.current = true;
    try {
      Storage.setItemSync(key, "done");
    } catch {
      /* Editing remains available. */
    }
    useGuide.setState({ open: false });
    if (action) requestAnimationFrame(() => launch(action));
  }
  function back() {
    if (step) setStep(step - 1);
    else finish();
  }
  function visit(
    section: "providers" | "models" | "preview" | "export" | "account",
  ) {
    if (section === "account")
      router.push({ pathname: "/account", params: { guide: "1" } });
    else
      router.push({ pathname: "/preference", params: { section, guide: "1" } });
  }
  const configured = result?.state === "selected" || result?.state === "free";
  const titles = [
    "Mau mulai dari mana?",
    "Sesuaikan dengan HP kamu",
    ai ? "Siapkan Klip AI" : "Siap membuat klip",
  ];
  const hint =
    path === "gallery"
      ? "Pilih video, lalu geser ujung klip di lini masa untuk memotongnya."
      : "Coba tambahkan teks di menu Teks, lalu pilih Ekspor untuk menyimpan hasilnya.";
  const profile = profiles[recommended];
  if (!focused) return null;
  return (
    <Modal
      animationType="fade"
      onRequestClose={back}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider style={s.page}>
        <SafeAreaView style={s.page}>
          <ScrollView
            key={step}
            contentContainerStyle={{
              flexGrow: 1,
              padding: 20,
              justifyContent: "center",
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 490,
                alignSelf: "center",
                gap: 18,
              }}
            >
              <View style={s.row}>
                <Image
                  accessible={false}
                  source={require("../../assets/icons/ic_launcher_foreground.png")}
                  style={{ width: 36, height: 36, transform: [{ scale: 2.6 }] }}
                />
                <Text style={[s.section, { flex: 1 }]}>Ngeklip</Text>
                <Pressable
                  accessibilityRole="button"
                  hitSlop={6}
                  style={{ paddingVertical: 14 }}
                  onPress={() => finish()}
                >
                  <Text style={s.label}>Lewati</Text>
                </Pressable>
              </View>
              <View style={{ gap: 10 }}>
                <View style={{ flexDirection: "row", gap: 6 }}>
                  {titles.map((_, i) => (
                    <View
                      key={i}
                      style={{
                        height: 4,
                        borderRadius: 3,
                        flex: 1,
                        backgroundColor:
                          i <= step ? colors.accent : colors.track,
                      }}
                    />
                  ))}
                </View>
                <Text style={[s.hint, { color: colors.accent }]}>
                  Langkah {step + 1} dari 3
                </Text>
                <Text accessibilityRole="header" style={s.title}>
                  {titles[step]}
                </Text>
              </View>
              {step === 0 && (
                <>
                  <View accessibilityRole="radiogroup" style={{ gap: 10 }}>
                    {(Object.keys(paths) as StartPath[]).map((id) => {
                      const [icon, title, info] = paths[id];
                      const selected = path === id;
                      return (
                        <Pressable
                          key={id}
                          accessibilityRole="radio"
                          accessibilityState={{ checked: selected }}
                          onPress={() => setPath(id)}
                          style={({ pressed }) => [
                            s.card,
                            s.row,
                            {
                              borderWidth: 1.5,
                              borderColor: selected
                                ? colors.accent
                                : colors.border,
                              opacity: pressed ? 0.7 : 1,
                            },
                          ]}
                        >
                          <Ionicons
                            name={icon}
                            size={24}
                            color={colors.accent}
                          />
                          <View style={{ flex: 1, gap: 4 }}>
                            <Text style={s.label}>{title}</Text>
                            <Text style={s.hint}>{info}</Text>
                          </View>
                          <Ionicons
                            name={
                              selected ? "radio-button-on" : "radio-button-off"
                            }
                            size={20}
                            color={selected ? colors.accent : colors.muted}
                          />
                        </Pressable>
                      );
                    })}
                  </View>
                  {!!account && ready && !user && (
                    <>
                      <Text style={s.hint}>
                        Akun opsional. Masuk untuk memulihkan kunci AI yang
                        tersimpan di akunmu.
                      </Text>
                      <Button
                        label="Masuk atau daftar"
                        icon="person-outline"
                        onPress={() => visit("account")}
                      />
                    </>
                  )}
                  {user && (
                    <Text style={s.hint}>
                      Kamu sudah masuk ke akun Ngeklip.
                    </Text>
                  )}
                  <Button active label="Lanjutkan" onPress={() => setStep(1)} />
                </>
              )}
              {step === 1 && (
                <>
                  <View style={s.card}>
                    <Text style={[s.label, { color: colors.accent }]}>
                      Rekomendasi · {profile.preview}
                    </Text>
                    <Text style={s.section}>{profile.resolution} · 30 fps</Text>
                    <Text style={s.hint}>
                      {recommended === "light"
                        ? "Pratinjau 360p mengurangi penggunaan memori saat mengedit."
                        : "Kualitas pratinjau otomatis menyesuaikan memori dan jumlah lapisan."}{" "}
                      Bitrate ekspor diatur otomatis.
                    </Text>
                    <Button
                      active
                      label="Pakai rekomendasi"
                      onPress={() => {
                        if (save(profile)) setStep(2);
                      }}
                    />
                  </View>
                  <View style={s.card}>
                    <Text style={s.label}>Pengaturan saat ini</Text>
                    <Button
                      icon="play-circle-outline"
                      label={
                        "Pratinjau · " +
                        values.preview +
                        " · " +
                        values.previewQuality
                      }
                      onPress={() => visit("preview")}
                    />
                    <Button
                      icon="download-outline"
                      label={
                        "Ekspor · " +
                        values.resolution +
                        " · " +
                        values.fps +
                        " fps"
                      }
                      onPress={() => visit("export")}
                    />
                    <Button
                      label="Lanjut dengan pengaturan ini"
                      onPress={() => setStep(2)}
                    />
                  </View>
                </>
              )}
              {step === 2 && (
                <>
                  <View style={s.card}>
                    <Text style={s.section}>{paths[path][1]}</Text>
                    <Text style={s.hint}>
                      Pratinjau {values.previewQuality} · {values.preview}
                    </Text>
                    <Text style={s.hint}>
                      Ekspor MP4 · {values.resolution} · {values.fps} fps
                    </Text>
                    {!ai && <Text style={s.label}>{hint}</Text>}
                  </View>
                  {ai && (
                    <View style={s.card}>
                      <Text accessibilityLiveRegion="polite" style={s.label}>
                        {!result
                          ? "Memeriksa pengaturan AI…"
                          : result.state === "unsupported"
                            ? "Analisis YouTube belum tersedia di perangkat ini."
                            : result.state === "selected"
                              ? "Model analisis · " + result.model
                              : result.state === "free"
                                ? "Kunci tersimpan · Pilih Auto Free di halaman YouTube"
                                : result.state === "error"
                                  ? "Kunci AI belum bisa diperiksa."
                                  : "Hubungkan penyedia AI"}
                      </Text>
                      {result && result.state !== "unsupported" && (
                        <>
                          <Text style={s.hint}>
                            {configured
                              ? "Tempel tautan, ketuk Analisis dengan AI, lalu periksa model dan biaya sebelum menyetujui."
                              : "Simpan kunci OpenRouter atau OpenCode untuk mencoba model gratis. Untuk penyedia lain, pilih juga model analisis."}
                          </Text>
                          <Button
                            label={
                              configured
                                ? "Kelola penyedia AI"
                                : "Hubungkan penyedia AI"
                            }
                            active={!configured}
                            icon="key-outline"
                            onPress={() => visit("providers")}
                          />
                          <Button
                            label="Pilih model analisis"
                            onPress={() => visit("models")}
                          />
                          {result.state === "error" && (
                            <Button
                              label="Periksa lagi"
                              onPress={() => setAttempt(attempt + 1)}
                            />
                          )}
                        </>
                      )}
                    </View>
                  )}
                  {(!ai || configured) && (
                    <Button
                      active
                      icon={paths[path][0]}
                      label={
                        ai
                          ? "Buka YouTube"
                          : path === "gallery"
                            ? "Pilih video dari galeri"
                            : "Buka editor Senja"
                      }
                      onPress={() => finish(path)}
                    />
                  )}
                  {ai && !configured && (
                    <>
                      <Text style={s.hint}>
                        Tanpa AI, tempel tautan dan ketuk Periksa tautan untuk
                        memilih bagian video sendiri.
                      </Text>
                      <Button
                        label="Buka YouTube tanpa AI"
                        icon="logo-youtube"
                        onPress={() => finish("youtube")}
                      />
                      <Button
                        label="Coba Senja tanpa AI"
                        onPress={() => finish("demo")}
                      />
                    </>
                  )}
                </>
              )}
              {step > 0 && (
                <Button icon="arrow-back" label="Kembali" onPress={back} />
              )}
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
