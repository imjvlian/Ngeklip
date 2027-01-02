import { localSpeech, deviceSpeechProfile } from "../local-speech";
import { mediaQueue, waitingForMedia } from "../media-queue";
import { count as countUsage } from "../usage-client";
import {
  localModels,
  needsSpeechWarning,
  type LocalModel,
} from "../speech-profile";
import {
  freeSpeechRoutes,
  groqWhisper,
  runSpeech,
  speechSession,
  type SpeechRoute,
  type SpeechSession,
} from "../speech-routing";
import { providerLabel } from "../analysis-routing";
import { limitMessage } from "../ai-limit";
import { openCodeId, usesAudioChat, audioNotice } from "../ai-models";
import { SubtitleControls } from "./subtitle-controls";
import { api, errors, accountModels } from "../ai-client";
import { MomentPanel } from "./moment-panel";
import Storage from "expo-sqlite/kv-store";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Modal,
  ScrollView,
  Text,
  View,
  Pressable,
  Switch,
} from "react-native";
import { localSource, clock, type ProjectDocument } from "../clip";
import type { ModelChoice } from "../model-preferences";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { describeModel, type Model } from "../ai-models";
import {
  speechEstimate,
  speechPlan,
  transcriptSchema,
  phrases,
  speechDestination,
} from "../transcript";
import { Button, useAppearance } from "./ui";

const testAttention = process.env.EXPO_PUBLIC_WHISPER_AB === "1";

function preference() {
  try {
    return readModels(Storage.getItemSync(modelPreferenceKey)).transcription;
  } catch {
    return undefined;
  }
}
type Props = {
  suspendPreview: (paused: boolean) => void;
  panel: "Transkrip" | "Subtitle" | "AI";
  go: (section: "Transkrip" | "Subtitle" | "Animasi" | "AI") => void;
  cueIndex: number;
  selectCue: (index: number) => void;
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  seek: (ms: number) => void;
  pause: () => void;
};
export function TranscriptPanel({
  suspendPreview,
  panel,
  go,
  cueIndex,
  selectCue,
  doc,
  change,
  seek,
  pause,
}: Props) {
  const { s, colors } = useAppearance();
  const [manual] = useState(preference);
  const [mode, setMode] = useState<"Lokal" | "Groq" | "Auto Free" | "Manual">(
    "Lokal",
  );
  const local = mode === "Lokal",
    auto = mode === "Auto Free",
    groq = mode === "Groq";
  const [turbo, setTurbo] = useState(false);
  const [flash, setFlash] = useState(false);
  const [measurement, setMeasurement] = useState("");
  const [profile, setProfile] = useState(deviceSpeechProfile);
  const [localModel, setLocalModel] = useState<LocalModel>(profile.recommended);
  const [candidate, setCandidate] = useState<ProjectDocument["transcript"]>();
  const [language, setLanguage] = useState("id");
  const halt = useRef<(() => Promise<void>) | undefined>(undefined);
  const [routes, setRoutes] = useState<SpeechRoute[]>([]);
  const [memoryWarning, setMemoryWarning] = useState<{
    decide: (proceed: boolean) => void;
  }>();
  const [activeModel, setActiveModel] = useState("");
  const session = useRef<SpeechSession | null>(null);
  const choice: ModelChoice | undefined = groq
    ? groqWhisper(turbo)
    : auto
      ? routes[0]?.choice
      : local
        ? undefined
        : manual;
  function switchMode(value: typeof mode) {
    if (value === "Lokal") setProfile(deviceSpeechProfile());
    setMode(value);
    setRoutes([]);
    setError("");
    approve(false);
  }
  const [stage, setStage] = useState<
    "idle" | "checking" | "consent" | "sending"
  >("idle");
  useEffect(() => {
    if (!local || stage !== "sending") return;
    suspendPreview(true);
    return () => suspendPreview(false);
  }, [local, stage, suspendPreview]);
  const [approved, approve] = useState(false);
  const [model, setModel] = useState<Model>();
  const [error, setError] = useState("");
  const [page, setPage] = useState(0);
  const current = useRef("");
  const plan = useMemo(() => {
    try {
      return speechPlan(doc, local ? "local" : auto || choice?.audioChat);
    } catch {
      return null;
    }
  }, [doc, local, auto, choice?.audioChat]);
  const sessionKey = plan
    ? JSON.stringify([
        plan.timeline,
        plan.parts.length,
        mode,
        auto ? null : choice?.model,
      ])
    : "";
  useEffect(() => {
    if (session.current?.timeline !== sessionKey) session.current = null;
  }, [sessionKey]);
  const pending =
    session.current?.timeline === sessionKey ? session.current : null;
  const rows = useMemo(
    () => phrases(doc.transcript?.cues ?? []),
    [doc.transcript],
  );
  const stale = doc.transcript?.timeline !== plan?.timeline;
  const pages = Math.max(1, Math.ceil(rows.length / 8));
  const at = Math.min(page, pages - 1);
  const ready =
    !!plan &&
    plan.parts.length > 0 &&
    plan.parts.every((p) => localSource.safeParse(p.uri).success);
  const provider = choice?.provider ?? "";
  const url = choice ? speechDestination(choice) : "";
  const fee =
    plan && model ? speechEstimate(provider, model, plan.parts) : null;
  function stop() {
    const id = current.current;
    current.current = "";
    setMemoryWarning(undefined);
    if (halt.current) void halt.current().catch(() => {});
    halt.current = undefined;
    if (id && !id.startsWith("local-"))
      void api?.cancelSpeech(id).catch(() => {});
  }
  function cancel() {
    stop();
    setStage("idle");
    if (stage === "sending" && !local)
      setError(
        "Dibatalkan. Bagian yang sudah dikirim mungkin tetap dikenakan biaya.",
      );
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background" && current.current) {
        const idLocal = current.current.startsWith("local-");
        stop();
        setStage("idle");
        setError(
          idLocal
            ? "Transkripsi lokal dihentikan."
            : "Transkripsi dihentikan karena aplikasi ditinggalkan. Bagian yang sudah terkirim mungkin ditagih.",
        );
      }
    });
    return () => {
      listener.remove();
      stop();
    };
  }, []);
  function fail(id: string, code: string, detail?: string) {
    if (current.current !== id) return;
    current.current = "";
    setStage("idle");
    setError(
      detail
        ? detail
        : code === "credit"
          ? "Transkripsi · " +
            choice?.model +
            " meminta kredit. Tarif analisis teks terpisah."
          : (errors[code] ??
            "Transkripsi belum berhasil. Periksa penyedia dan coba lagi."),
    );
  }
  async function runLocal() {
    if (current.current || !plan || !ready) return;
    const id = "local-" + Date.now();
    current.current = id;
    const active = () => current.current === id;
    pause();
    setError("");
    setActiveModel("Memeriksa model lokal…");
    setStage("sending");
    try {
      let started = 0;
      if (testAttention) setMeasurement("");
      const transcript = await localSpeech(
        localModel,
        plan,
        language,
        active,
        (msg, abort) => {
          if (active()) {
            halt.current = abort;
            setActiveModel(msg);
          }
        },
        async (latest, warning) => {
          if (!active()) return false;
          setProfile(latest);
          if (!warning) return true;
          return new Promise<boolean>((resolve) => {
            halt.current = async () => resolve(false);
            setMemoryWarning({
              decide(proceed) {
                if (!active()) return;
                if (!proceed) setLocalModel(latest.recommended);
                setMemoryWarning(undefined);
                resolve(proceed);
              },
            });
          });
        },
        testAttention
          ? {
              flash,
              onLoad: () => {
                started = performance.now();
              },
            }
          : undefined,
      );
      if (active() && transcript) {
        if (!testAttention) countUsage("localOk");
        if (testAttention && started)
          setMeasurement(
            (flash ? "Flash" : "Standar") +
              " · " +
              Math.round(performance.now() - started) +
              " ms",
          );
        if (doc.transcript) setCandidate(transcript);
        else change({ transcript });
        setPage(0);
      }
    } catch (e) {
      const code = e instanceof Error ? e.message : "";
      if (active() && !testAttention && code !== "cancelled")
        countUsage(code === "download" ? "localDownload" : "localFailed");
      if (active())
        setError(
          code === "localBusy"
            ? "Transkripsi sebelumnya masih ditutup. Tunggu sebentar lalu coba lagi."
            : code === "download"
              ? "Model belum berhasil diunduh atau diverifikasi. Periksa koneksi dan ruang penyimpanan."
              : (errors[code] ??
                "Transkripsi lokal gagal. Periksa audio atau perbarui aplikasi."),
        );
    } finally {
      if (active()) {
        current.current = "";
        halt.current = undefined;
        setStage("idle");
      }
    }
  }
  async function check() {
    if (!api?.transcribe || !ready || current.current) return;
    pause();
    setError("");
    approve(false);
    setModel(undefined);
    const id = Date.now() + "-" + Math.random().toString(36).slice(2);
    current.current = id;
    setStage("checking");
    try {
      if (auto) {
        setRoutes([]);
        const catalogs = [];
        let failed = false;
        for (const p of ["openrouter", openCodeId]) {
          if (current.current !== id) return;
          try {
            const status =
              p === openCodeId
                ? await api.customStatus(p)
                : (await api.statuses())[p];
            if (status !== "saved") continue;
            const r = await accountModels(p, "transcription");
            if (r.status === "ok")
              catalogs.push({ provider: p, models: r.models });
            else failed = true;
          } catch {
            failed = true;
          }
        }
        if (current.current !== id) return;
        const options = freeSpeechRoutes(catalogs);
        if (!options.length)
          return fail(
            id,
            "noFree",
            failed
              ? "Katalog audio belum berhasil dimuat. Coba lagi."
              : "Tidak ada model audio gratis yang terverifikasi dan siap. Periksa koneksi AI atau coba lagi nanti.",
          );
        setRoutes(options);
        setModel(options[0].model);
        setStage("consent");
        return;
      }
      if (!choice) return fail(id, "missing");
      const state = provider.startsWith("custom:")
        ? await api.customStatus(provider)
        : (await api.statuses())[provider];
      if (current.current !== id) return;
      if (state !== "saved")
        return fail(
          id,
          "locked",
          groq
            ? "Simpan kunci Groq di Pengaturan → Penyedia AI → Groq, lalu kembali ke proyek."
            : undefined,
        );
      const result = await accountModels(provider, "transcription");
      if (current.current !== id) return;
      if (result.status !== "ok")
        return fail(
          id,
          result.status,
          result.status === "limited"
            ? limitMessage(result, "Katalog model")
            : undefined,
        );
      const entry = result.models.find(
        (m) => m.id === choice.model && m.route === choice.route,
      );
      if (
        entry &&
        choice.freeOnly &&
        describeModel(provider, entry, "transcription").price !== "Gratis"
      )
        return fail(id, "priceChanged");
      if (
        !entry ||
        entry.protocol !== choice.protocol ||
        usesAudioChat(provider, entry) !== !!choice.audioChat ||
        !describeModel(provider, entry, "transcription").supported
      )
        return fail(id, "missing");
      setModel(entry);
      setStage("consent");
    } catch {
      fail(id, "failed");
    }
  }
  const sending = useRef(false);
  async function send() {
    const id = current.current;
    if (
      !id ||
      !choice ||
      !plan ||
      !ready ||
      !model ||
      !api?.transcribe ||
      !approved ||
      stage !== "consent" ||
      sending.current
    )
      return;
    sending.current = true;
    setActiveModel("");
    setStage("sending");
    const state = pending ?? speechSession(sessionKey, plan.parts);
    session.current = state;
    let partNumber = state.completed + 1;
    let release: (() => void) | undefined;
    try {
      release = await mediaQueue.acquire(
        () => current.current === id,
        () => setActiveModel(waitingForMedia),
      );
      if (!release || current.current !== id) return;
      const result = await runSpeech(
        state,
        auto ? routes : [{ choice, model }],
        auto,
        id,
        (raw) => api!.transcribe!(raw),
        () => current.current === id,
        (n, total, r) => {
          partNumber = n;
          setActiveModel(
            providerLabel(r.choice.provider) +
              " · " +
              r.model.id +
              " · " +
              n +
              "/" +
              total,
          );
        },
      );
      if (current.current !== id) return;
      if (result.status !== "ok") {
        if (result.status !== "silent") countUsage("speechFailed");
        if (result.status === "silent") session.current = null;
        const label = "Bagian " + partNumber + "/" + state.parts.length;
        return fail(
          id,
          result.status,
          result.status === "limited"
            ? limitMessage(result, label)
            : result.status === "credit" || !errors[result.status]
              ? undefined
              : label + " · " + errors[result.status],
        );
      }
      const via = Array.from(state.via.values());
      const transcript = transcriptSchema.parse({
        provider: via.length === 1 ? via[0].provider : "Auto Free",
        model:
          via.length === 1
            ? via[0].model
            : via
                .map((c) => c.model)
                .join(", ")
                .slice(0, 192),
        duration: plan.duration,
        timeline: plan.timeline,
        timing: state.kinds.has(undefined)
          ? undefined
          : state.kinds.size > 1
            ? "mixed"
            : [...state.kinds][0],
        cues: state.cues,
      });
      change({ transcript });
      session.current = null;
      countUsage("speechOk");
      setPage(0);
      setStage("idle");
      current.current = "";
    } catch {
      if (current.current === id) countUsage("speechFailed");
      fail(
        id,
        state.completed === state.parts.length ? "speechTimeline" : "failed",
      );
    } finally {
      release?.();
      sending.current = false;
    }
  }
  const valid =
    !stale && doc.transcript && doc.transcript.duration === plan?.duration;
  const needsTranscript = (
    <>
      <Text style={s.hint}>
        {doc.transcript
          ? "Potongan atau kecepatan berubah. Buat ulang transkrip di Teks."
          : "Buat transkrip di Teks untuk mulai."}
      </Text>
      <Button
        label="Buka Teks"
        icon="text-outline"
        onPress={() => go("Transkrip")}
      />
    </>
  );
  if (panel === "AI")
    return valid && doc.transcript ? (
      <MomentPanel
        doc={doc}
        transcript={doc.transcript}
        rows={rows}
        change={(transcript) => change({ transcript })}
        seek={seek}
        pause={pause}
      />
    ) : (
      <>
        <Text style={s.label}>Cari momen menarik</Text>
        {needsTranscript}
      </>
    );
  if (panel === "Subtitle")
    return (
      <>
        {!valid && needsTranscript}
        <SubtitleControls
          index={cueIndex}
          setIndex={selectCue}
          onGallery={() => go("Animasi")}
          timeline={plan?.timeline}
          duration={plan?.duration}
          doc={doc}
          change={change}
          seek={seek}
          pause={pause}
        />
      </>
    );
  return (
    <>
      <Text style={s.label}>Transkripsi otomatis</Text>
      {ready && api?.transcribe && (
        <View style={[s.row, { gap: 4 }]}>
          {(["Lokal", "Groq", "Auto Free", "Manual"] as const).map((m) => (
            <Pressable
              key={m}
              accessibilityRole="button"
              accessibilityState={{ selected: mode === m }}
              disabled={stage !== "idle"}
              style={{
                flex: 1,
                alignItems: "center",
                justifyContent: "center",
                minHeight: 44,
                borderRadius: 12,
                backgroundColor: mode === m ? colors.button : colors.page,
              }}
              onPress={() => switchMode(m)}
            >
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  color: mode === m ? colors.accent : colors.text,
                  fontWeight: "700",
                  fontSize: 13,
                }}
              >
                {m}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {pending && pending.completed > 0 && (
        <Text style={s.hint}>
          {pending.completed}/{pending.parts.length} bagian tersimpan sementara
          selama panel terbuka. Lanjutkan dari bagian berikutnya.
        </Text>
      )}
      {!api?.transcribe ? (
        <Text style={s.hint}>Perbarui Ngeklip untuk transkripsi.</Text>
      ) : !plan ? (
        <Text style={s.error}>Rentang terlalu panjang. Pangkas video.</Text>
      ) : !ready ? (
        <Text style={s.hint}>
          Gunakan video utama dan klip tambahan dari galeri. Video contoh Senja
          tidak memiliki trek suara.
        </Text>
      ) : local ? (
        <>
          <Text style={s.label}>
            Disarankan untuk HP ini · {profile.recommended.name}
            {profile.availableMiB
              ? ` · RAM tersedia ${(profile.availableMiB / 1024).toFixed(1).replace(".", ",")} GB`
              : ""}
          </Text>
          <View style={s.row}>
            {localModels.map((m) => (
              <Button
                key={m.id}
                label={m.name}
                active={localModel.id === m.id}
                onPress={() => {
                  setProfile(deviceSpeechProfile());
                  setMeasurement("");
                  setLocalModel(m);
                }}
              />
            ))}
          </View>
          {testAttention && (
            <>
              <Button
                label={flash ? "Flash aktif" : "Mode standar"}
                active={flash}
                disabled={stage !== "idle"}
                onPress={() => setFlash((value) => !value)}
              />
              {measurement && <Text style={s.hint}>{measurement}</Text>}
            </>
          )}
          <Text style={s.hint}>
            Unduhan awal {localModel.size} · Audio tetap di HP.
            {localModel.name === "Tiny"
              ? " Tiny paling hemat RAM."
              : localModel.name === "Small"
                ? " Lebih ringan daripada Large V3. Jika HP terasa lambat, coba Tiny."
                : " Large V3 masih eksperimental. Sebaiknya gunakan HP dengan RAM 12 GB atau lebih."}
          </Text>
          {needsSpeechWarning(localModel, profile) && (
            <Text style={s.error}>
              Editor bisa melambat atau tertutup. Untuk HP ini, pilih{" "}
              {profile.recommended.name}.
            </Text>
          )}
          {(localModel.name === "Large V3" ||
            needsSpeechWarning(localModel, profile)) && (
            <Text style={s.hint}>
              Untuk memakai Large V3 secara daring, pilih Groq di atas. Perlu
              kunci API. Audio hanya dikirim dengan persetujuanmu.
            </Text>
          )}
          <View style={s.row}>
            <Button
              label="Indonesia"
              active={language === "id"}
              onPress={() => setLanguage("id")}
            />
            <Button
              label="Deteksi bahasa"
              active={language === "auto"}
              onPress={() => setLanguage("auto")}
            />
          </View>
          {candidate &&
          candidate.timeline === plan.timeline &&
          candidate.duration === plan.duration ? (
            <>
              <Text style={s.label}>Pratinjau · {candidate.model}</Text>
              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled>
                {candidate.cues.slice(0, 30).map(([start, , text], i) => (
                  <Pressable key={i} onPress={() => seek(start)}>
                    <Text style={s.hint}>
                      {clock(start)} · {text}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
              <View style={s.row}>
                <Button
                  label="Buang hasil"
                  onPress={() => setCandidate(undefined)}
                />
                <Button
                  active
                  label="Ganti transkrip"
                  onPress={() => {
                    change({ transcript: candidate });
                    setCandidate(undefined);
                    setPage(0);
                  }}
                />
              </View>
            </>
          ) : (
            <Button
              active
              label="Transkripsi di HP"
              disabled={stage !== "idle"}
              onPress={() => void runLocal()}
            />
          )}
        </>
      ) : auto ? (
        <>
          <Text style={s.hint}>
            Cek model audio gratis langsung dari OpenRouter dan OpenCode. Audio
            hanya dikirim setelah persetujuan.
          </Text>

          <Button
            active
            label={
              pending?.completed ? "Periksa dan lanjutkan" : "Periksa Auto Free"
            }
            disabled={stage !== "idle"}
            onPress={() => void check()}
          />
        </>
      ) : !choice ? (
        <Text style={s.hint}>
          Di Pengaturan, tambahkan kunci di Penyedia AI dan pilih model
          transkripsi di Model AI sebelum membuka editor.
        </Text>
      ) : (
        <>
          {groq && (
            <>
              <View style={s.row}>
                <Button
                  label="Large V3"
                  active={!turbo}
                  onPress={() => {
                    setTurbo(false);
                    setError("");
                  }}
                />
                <Button
                  label="V3 Turbo"
                  active={turbo}
                  onPress={() => {
                    setTurbo(true);
                    setError("");
                  }}
                />
              </View>
              <Text style={s.hint}>
                Whisper di Groq ·{" "}
                {turbo ? "Prioritas kecepatan" : "Prioritas akurasi"}. Perlu
                kunci Groq. Audio dikirim setelah persetujuan. Kuota dan biaya
                mengikuti akunmu.
              </Text>
            </>
          )}
          <Text style={s.hint}>
            {choice.model} · {clock(plan.ms)} audio asli · {plan.parts.length}{" "}
            bagian
          </Text>
          <Text style={s.hint}>
            Periksa katalog{" "}
            {provider.startsWith("custom:") ? provider.slice(7) : provider}{" "}
            untuk mengecek model dan tarif. Pemeriksaan ini tidak mengirim
            audio.
          </Text>
          <Button
            icon="mic-outline"
            label={
              pending?.completed ? "Periksa dan lanjutkan" : "Periksa model"
            }
            active
            disabled={stage !== "idle"}
            onPress={() => {
              if (
                provider.startsWith("custom:") &&
                !(provider === openCodeId && api?.workspaceCatalog)
              )
                Alert.alert(
                  "Periksa katalog kustom?",
                  "Kunci akan dikirim ke " +
                    provider.slice(7) +
                    "/models tanpa media.",
                  [
                    { text: "Batal" },
                    { text: "Periksa", onPress: () => void check() },
                  ],
                );
              else void check();
            }}
          />
        </>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      {valid && (
        <View style={s.row}>
          <Button label="Buka subtitle" onPress={() => go("Subtitle")} />
          <Button label="Cari momen" onPress={() => go("AI")} />
        </View>
      )}
      {doc.transcript && (
        <>
          <Text style={s.label}>Transkrip proyek</Text>
          <Text style={s.hint}>
            {doc.transcript.provider} · {doc.transcript.model} ·{" "}
            {doc.transcript.timing === "word"
              ? "Waktu per kata"
              : doc.transcript.timing === "segment"
                ? "Waktu per segmen"
                : doc.transcript.timing === "mixed"
                  ? "Waktu per kata dan segmen"
                  : "Dengan penanda waktu"}
          </Text>
          {stale && (
            <Text style={s.error}>
              Potongan atau kecepatan berubah. Transkripsikan ulang untuk
              menyelaraskan waktu.
            </Text>
          )}
          {rows.slice(at * 8, at * 8 + 8).map(([start, end, text], i) => (
            <Pressable
              key={i}
              disabled={stale}
              accessibilityRole="button"
              onPress={() => seek(start)}
              style={{ gap: 5, paddingVertical: 6 }}
            >
              <Text style={[s.time, { color: colors.accent }]}>
                {clock(start)} – {clock(end)}
              </Text>
              <Text style={s.label}>{text}</Text>
            </Pressable>
          ))}
          {pages > 1 && (
            <View style={s.row}>
              <Button
                label="Sebelum"
                disabled={at === 0}
                onPress={() => setPage(at - 1)}
              />
              <Text style={s.hint}>
                {at + 1}/{pages}
              </Text>
              <Button
                label="Lanjut"
                disabled={at >= pages - 1}
                onPress={() => setPage(at + 1)}
              />
            </View>
          )}
          <Button
            label="Hapus transkrip"
            onPress={() =>
              Alert.alert(
                "Hapus transkrip proyek?",
                "Rekomendasi momen juga akan dihapus. Salinan di penyedia mengikuti kebijakan mereka.",
                [
                  { text: "Batal" },
                  {
                    text: "Hapus",
                    style: "destructive",
                    onPress: () => change({ transcript: undefined }),
                  },
                ],
              )
            }
          />
        </>
      )}
      {stage !== "idle" && plan && (
        <Modal visible transparent onRequestClose={cancel}>
          <View
            style={{
              flex: 1,
              backgroundColor: local ? colors.page : "#0009",
              justifyContent: "center",
              padding: 18,
            }}
          >
            <ScrollView
              style={{ flexGrow: 0, borderRadius: 18 }}
              contentContainerStyle={s.card}
            >
              <Text style={s.title}>
                {memoryWarning
                  ? "Model ini membutuhkan banyak RAM"
                  : stage === "consent"
                    ? "Kirim audio?"
                    : stage === "sending"
                      ? "Memproses audio"
                      : "Memeriksa model…"}
              </Text>
              {local ? (
                <Text style={s.hint}>
                  Whisper {localModel.name} · Audio tetap di HP
                </Text>
              ) : auto ? (
                <>
                  <Text style={s.label}>Auto Free</Text>
                  {routes.map((r) => (
                    <Text style={s.hint} key={r.choice.provider + r.model.id}>
                      {providerLabel(r.choice.provider)} · {r.model.id}
                    </Text>
                  ))}
                  {stage === "consent" && (
                    <Text style={s.hint}>
                      Model yang berhasil dipakai lagi. Jika gagal, bagian yang
                      sama dapat dikirim ke model lain di daftar ini. Bagian
                      terpotong bisa dibagi ulang.
                    </Text>
                  )}
                </>
              ) : (
                <>
                  <Text style={s.label}>{choice?.model}</Text>
                  <Text style={s.hint}>{url}</Text>
                </>
              )}
              {stage === "consent" && (
                <>
                  <Text style={s.hint}>
                    Kirim suara asli dari potongan video utama dan klip tambahan
                    sebelum efek kecepatan dan pengaturan volume, termasuk suara
                    yang dibisukan. Video, PiP, musik tambahan dan narasi
                    terpisah tetap di perangkat.
                  </Text>
                  {(provider === "openrouter" ||
                    (auto &&
                      routes.some(
                        (r) => r.choice.provider === "openrouter",
                      ))) && (
                    <Text style={s.hint}>
                      OpenRouter dapat meneruskan audio ke penyedia model.
                    </Text>
                  )}
                  <Text style={s.label}>
                    {clock(plan.ms)} · {plan.parts.length} bagian · WAV mono 16
                    kHz
                  </Text>
                  {auto && routes.some((r) => r.choice.audioChat) && (
                    <Text style={s.hint}>
                      {audioNotice(
                        routes.find((r) => /nemotron/i.test(r.model.id))?.model
                          .id ?? "",
                      )}
                    </Text>
                  )}
                  {!auto && choice?.audioChat && (
                    <Text style={s.hint}>{audioNotice(choice.model)}</Text>
                  )}
                  <Text style={s.hint}>
                    {fee === null
                      ? "Tarif belum tersedia."
                      : "Perkiraan US$" + fee.toFixed(6)}{" "}
                    Biaya mengikuti akun dan kebijakan penyedia. Pastikan kamu
                    berhak membagikan rekaman ini.
                  </Text>
                  <Text style={s.hint}>
                    Transkrip disimpan di proyek setelah seluruh proses berhasil
                    dan menggantikan transkrip serta rekomendasi momen
                    sebelumnya. Tetap buka aplikasi hingga selesai.
                  </Text>
                  <View style={s.row}>
                    <Switch
                      value={approved}
                      onValueChange={approve}
                      accessibilityLabel="Izinkan pengiriman audio"
                      trackColor={{ true: colors.accent }}
                    />
                    <Text style={[s.label, { flex: 1 }]}>
                      Saya mengizinkan pengiriman audio ke penyedia yang
                      tercantum.
                    </Text>
                  </View>
                  <Button
                    active={approved}
                    disabled={!approved}
                    label="Kirim audio"
                    onPress={() => void send()}
                  />
                </>
              )}
              {memoryWarning && (
                <>
                  <Text style={s.hint}>
                    Saat memakai {localModel.name}, editor bisa melambat atau
                    tertutup sebelum transkrip selesai.
                  </Text>
                  <Button
                    active
                    label={"Pilih " + profile.recommended.name}
                    onPress={() => memoryWarning.decide(false)}
                  />
                  <Button
                    label="Tetap lanjut"
                    onPress={() => memoryWarning.decide(true)}
                  />
                </>
              )}
              {stage === "sending" && !memoryWarning && (
                <Text style={s.hint}>
                  {activeModel || "Menyiapkan audio"}
                  {!local &&
                    ". Bagian yang sudah dikirim tidak bisa ditarik kembali."}
                </Text>
              )}
              <Button label="Batal" onPress={cancel} />
            </ScrollView>
          </View>
        </Modal>
      )}
    </>
  );
}
