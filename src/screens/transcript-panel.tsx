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
import { modelPreferenceKey, readModels } from "../model-preferences";
import { describeModel, type Model } from "../ai-models";
import {
  speechEstimate,
  speechPlan,
  transcriptSchema,
  timedCues,
  phrases,
  speechDestination,
  nimAudio,
  type Cue,
} from "../transcript";
import { Button, useAppearance } from "./ui";

function preference() {
  try {
    return readModels(Storage.getItemSync(modelPreferenceKey)).transcription;
  } catch {
    return undefined;
  }
}
type Props = {
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  seek: (ms: number) => void;
  pause: () => void;
};
export function TranscriptPanel({ doc, change, seek, pause }: Props) {
  const { s, colors } = useAppearance();
  const [choice] = useState(preference);
  const [stage, setStage] = useState<
    "idle" | "checking" | "consent" | "sending"
  >("idle");
  const [approved, approve] = useState(false);
  const [model, setModel] = useState<Model>();
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [page, setPage] = useState(0);
  const current = useRef("");
  const plan = useMemo(() => {
    try {
      return speechPlan(doc, choice?.audioChat);
    } catch {
      return null;
    }
  }, [doc, choice?.audioChat]);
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
    if (id) void api?.cancelSpeech(id).catch(() => {});
  }
  function cancel() {
    stop();
    setStage("idle");
    if (stage === "sending")
      setError(
        "Dibatalkan. Bagian yang sudah dikirim mungkin tetap dikenakan biaya.",
      );
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background" && current.current) {
        stop();
        setStage("idle");
        setError(
          "Transkripsi dihentikan karena aplikasi ditinggalkan. Bagian yang sudah terkirim mungkin ditagih.",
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
            " meminta kredit (402). Tarif analisis teks terpisah."
          : (errors[code] ??
            "Transkripsi belum berhasil. Periksa penyedia dan coba lagi."),
    );
  }
  async function check() {
    if (!api?.transcribe || !choice || !ready || current.current) return;
    pause();
    setError("");
    approve(false);
    setModel(undefined);
    const id = Date.now() + "-" + Math.random().toString(36).slice(2);
    current.current = id;
    setStage("checking");
    try {
      const state = provider.startsWith("custom:")
        ? await api.customStatus(provider)
        : (await api.statuses())[provider];
      if (current.current !== id) return;
      if (state !== "saved") return fail(id, "locked");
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
    setProgress(0);
    setStage("sending");
    const cues: Cue[] = [];
    const timing =
      model.methods?.includes("segment") && !model.methods.includes("word")
        ? "segment"
        : "word";
    const kinds = new Set<"word" | "segment" | undefined>();
    let budget = 0;
    try {
      for (const [index, part] of plan.parts.entries()) {
        if (current.current !== id) return;
        setProgress(index + 1);
        const response = await api.transcribe(
          JSON.stringify({
            id,
            provider,
            route: choice.route,
            protocol: choice.protocol,
            freeOnly: choice.freeOnly,
            audioChat: choice.audioChat,
            nimAudio: nimAudio(choice, model),
            model: model.id,
            destination: url,
            timing,
            uri: part.uri,
            start: part.start,
            end: part.end,
          }),
        );
        if (current.current !== id) return;
        if (response.status === "silent") continue;
        if (response.status !== "ok")
          return fail(
            id,
            response.status,
            response.status === "limited"
              ? limitMessage(response, "Transkripsi audio")
              : undefined,
          );
        const batch = timedCues(part, response.rows);
        if (batch.length) kinds.add(response.timing);
        budget += JSON.stringify(batch).length;
        if (cues.length + batch.length > 40000 || budget > 550000)
          return fail(id, "large");
        cues.push(...batch);
      }
      if (!cues.length) return fail(id, "silent");
      const transcript = transcriptSchema.parse({
        provider,
        model: model.id,
        duration: plan.duration,
        timeline: plan.timeline,
        timing: kinds.has(undefined)
          ? undefined
          : kinds.size > 1
            ? "mixed"
            : [...kinds][0],
        cues,
      });
      change({ transcript });
      setPage(0);
      setStage("idle");
      current.current = "";
    } catch {
      fail(id, "response");
    } finally {
      sending.current = false;
    }
  }
  return (
    <>
      <Text style={s.label}>Transkripsi otomatis</Text>
      {!api?.transcribe ? (
        <Text style={s.hint}>Perbarui APK Android untuk transkripsi.</Text>
      ) : !plan ? (
        <Text style={s.error}>Rentang terlalu panjang. Pangkas video.</Text>
      ) : !ready ? (
        <Text style={s.hint}>
          Gunakan video utama dan klip tambahan dari galeri. Demo Senja tidak
          memiliki trek suara.
        </Text>
      ) : !choice ? (
        <Text style={s.hint}>
          Pilih model transkripsi dan tambahkan kunci melalui Pengaturan →
          Penyedia AI sebelum membuka editor.
        </Text>
      ) : (
        <>
          <Text style={s.hint}>
            {choice.model} · {clock(plan.ms)} audio asli · {plan.parts.length}{" "}
            bagian
          </Text>
          <Text style={s.hint}>
            Periksa katalog{" "}
            {provider.startsWith("custom:") ? provider.slice(7) : provider}{" "}
            untuk mengecek model dan tarif. Audio belum dikirim.
          </Text>
          <Button
            icon="mic-outline"
            label="Periksa model"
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
      {doc.transcript &&
        !stale &&
        doc.transcript.duration === plan?.duration && (
          <MomentPanel
            doc={doc}
            transcript={doc.transcript}
            rows={rows}
            change={(transcript) => change({ transcript })}
            seek={seek}
            pause={pause}
          />
        )}
      <SubtitleControls
        timeline={plan?.timeline}
        duration={plan?.duration}
        doc={doc}
        change={change}
        seek={seek}
        pause={pause}
      />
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
                  : "Bertiming"}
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
              backgroundColor: "#0009",
              justifyContent: "center",
              padding: 18,
            }}
          >
            <ScrollView
              style={{ flexGrow: 0, borderRadius: 18 }}
              contentContainerStyle={s.card}
            >
              <Text style={s.title}>
                {stage === "consent"
                  ? "Kirim audio?"
                  : stage === "sending"
                    ? "Memproses audio"
                    : "Memeriksa model…"}
              </Text>
              <Text style={s.label}>{choice?.model}</Text>
              <Text style={s.hint}>{url}</Text>
              {stage === "consent" && (
                <>
                  <Text style={s.hint}>
                    Kirim suara asli dari potongan video utama dan klip tambahan
                    sebelum efek kecepatan dan pengaturan volume, termasuk suara
                    yang dibisukan. Video, PiP, musik tambahan dan narasi
                    terpisah tetap di perangkat.
                  </Text>
                  {provider === "openrouter" && (
                    <Text style={s.hint}>
                      OpenRouter dapat meneruskan audio ke penyedia model.
                    </Text>
                  )}
                  <Text style={s.label}>
                    {clock(plan.ms)} · {plan.parts.length} bagian · WAV mono 16
                    kHz
                  </Text>
                  {choice?.audioChat && (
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
                      Saya mengizinkan pengiriman audio ke penyedia ini.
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
              {stage === "sending" && (
                <Text style={s.hint}>
                  Bagian {progress} dari {plan.parts.length}. Bagian yang sudah
                  dikirim tidak bisa ditarik kembali.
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
