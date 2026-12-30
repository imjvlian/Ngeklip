import { providerLabel } from "../analysis-routing";
import { AnalysisFallback } from "./analysis-fallback";
import { type FallbackMode, analysisRunner } from "../analysis-routing";
import { limitMessage } from "../ai-limit";
import { openCodeId } from "../ai-models";
import { MomentOptions } from "./youtube-analysis-ui";
import { CreateClips } from "./create-clips";
import type { ProjectDocument } from "../clip";
import { useEffect, useRef, useState } from "react";
import {
  Alert,
  AppState,
  Modal,
  ScrollView,
  Switch,
  Text,
  View,
} from "react-native";
import Storage from "expo-sqlite/kv-store";
import { api, errors, accountModels } from "../ai-client";
import { clock } from "../clip";
import { describeModel, type Model } from "../ai-models";
import { readModels, modelPreferenceKey } from "../model-preferences";
import type { Transcript, Cue } from "../transcript";
import {
  analysisSchema,
  momentBatches,
  momentCost,
  momentDestination,
  decodeMoments,
  rankMoments,
  type Moment,
  type Batch,
} from "../moments";
import { Button, useAppearance } from "./ui";

function selectedModel() {
  try {
    return readModels(Storage.getItemSync(modelPreferenceKey)).analysis;
  } catch {
    return undefined;
  }
}
type Review = {
  catalog: Model[];
  model: Model;
  batches: Batch[];
  fee: number | null;
  source: Transcript;
};
export function MomentPanel({
  doc,
  transcript,
  rows,
  change,
  seek,
  pause,
}: {
  doc: ProjectDocument;
  transcript: Transcript;
  rows: Cue[];
  change: (v: Transcript) => void;
  seek: (ms: number) => void;
  pause: () => void;
}) {
  const { s, colors } = useAppearance();
  const [choice] = useState(selectedModel);
  const provider = choice?.provider ?? "";
  const destination = choice ? momentDestination(choice) : "";
  const analysis = transcript.analysis;
  const [backup, setBackup] =
    useState<import("../model-preferences").ModelChoice>();
  const [fallback, setFallback] = useState<FallbackMode>("family");
  const [target, setTarget] = useState(analysis?.target ?? 30);
  const [limit, setLimit] = useState(analysis?.limit ?? 3);
  const [open, expand] = useState(!!analysis);
  const [error, setError] = useState("");
  const [stage, setStage] = useState<
    "idle" | "checking" | "consent" | "sending"
  >("idle");
  const [approved, approve] = useState(false);
  const [review, setReview] = useState<Review>();
  const [usedName, setUsedName] = useState("");
  const [progress, setProgress] = useState(0);
  const job = useRef("");
  const sending = useRef(false);
  function stop() {
    const id = job.current;
    job.current = "";
    if (id) void api?.cancelSpeech(id).catch(() => {});
  }
  function close(message = "") {
    stop();
    approve(false);
    setReview(undefined);
    setStage("idle");
    setError(message);
  }
  function cancel() {
    close(
      sending.current
        ? "Analisis dihentikan. Bagian yang sudah terkirim mungkin tetap ditagih."
        : "",
    );
  }
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background" && job.current) cancel();
    });
    return () => {
      listener.remove();
      stop();
    };
  }, []);
  function fail(code: string) {
    const reasons: Record<string, string> = {
      invalid: "Kunci atau permintaan ditolak. Periksa model dan akun.",
      busy: "Pemrosesan AI lain masih berjalan.",
      missing: "Model teks tidak tersedia. Pilih ulang di Pengaturan.",
      response:
        "Jawaban atau rentang momen tidak valid. Hasil sebelumnya dipertahankan.",
    };
    if (code === "credit")
      return close(
        "Analisis teks · " +
          choice?.model +
          " ditolak (402). Periksa kuota atau pilih model Gratis.",
      );
    close(reasons[code] ?? errors[code] ?? "Analisis gagal. Coba lagi nanti.");
  }
  async function check() {
    if (
      !api?.analyzeMoments ||
      !choice ||
      !destination ||
      job.current ||
      sending.current
    )
      return;
    pause();
    setError("");
    setUsedName("");
    setStage("checking");
    const id =
      "moment-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    job.current = id;
    try {
      const status = provider.startsWith("custom:")
        ? await api.customStatus(provider)
        : (await api.statuses())[provider];
      if (job.current !== id) return;
      if (status !== "saved") return fail("locked");
      const result = await accountModels(provider, "analysis");
      if (job.current !== id) return;
      if (result.status === "limited")
        return close(limitMessage(result, "Katalog model"));
      if (result.status !== "ok") return fail(result.status);
      const model = result.models.find(
        (m) => m.id === choice.model && m.route === choice.route,
      );
      if (
        model &&
        choice.freeOnly &&
        describeModel(provider, model, "analysis").price !== "Gratis"
      )
        return fail("priceChanged");
      if (
        !model ||
        model.protocol !== choice.protocol ||
        !describeModel(provider, model, "analysis").supported
      )
        return fail("missing");
      const batches = momentBatches(rows, target, limit);
      setReview({
        catalog: result.models,
        model,
        batches,
        fee: momentCost(provider, model, batches),
        source: transcript,
      });
      setStage("consent");
    } catch {
      if (job.current === id) fail("failed");
    }
  }
  async function send() {
    const id = job.current;
    if (
      !id ||
      !choice ||
      !api?.analyzeMoments ||
      !review ||
      !approved ||
      stage !== "consent" ||
      sending.current
    )
      return;
    if (review.source !== transcript)
      return close("Transkrip berubah. Periksa model kembali.");
    sending.current = true;
    setStage("sending");
    const candidates: Moment[] = [];
    const execute = analysisRunner(
      choice,
      review.model,
      review.catalog,
      fallback,
      backup ? { choice: backup, load: accountModels } : undefined,
    );
    try {
      for (const [i, batch] of review.batches.entries()) {
        if (job.current !== id) return;
        setProgress(i + 1);
        const {
          result,
          model: used,
          provider: via,
        } = await execute(
          id,
          batch.prompt,
          (spec) => api!.analyzeMoments!(spec),
          () => job.current === id,
          setUsedName,
        );
        if (job.current !== id) return;
        if (result.status === "limited")
          return close(limitMessage(result, "Analisis momen"));
        if (result.status !== "ok") return fail(result.status);
        candidates.push(
          ...decodeMoments(batch, result.rows, transcript.duration).map(
            (m) => ({
              ...m,
              analyzedBy: used.id,
              analyzedVia: via,
              byok: result.byok,
            }),
          ),
        );
      }
      const items = rankMoments(candidates, limit);
      if (!items.length)
        return close(
          "Tidak ada momen yang disarankan. Coba target durasi lain.",
        );
      const next = analysisSchema.parse({
        provider,
        model: review.model.id,
        target,
        limit,
        items,
      });
      change({ ...transcript, analysis: next });
      close();
    } catch {
      if (job.current === id) fail("response");
    } finally {
      sending.current = false;
    }
  }
  return (
    <>
      <Button
        label={
          analysis
            ? "Momen pilihan · " + analysis.items.length
            : "Cari momen menarik"
        }
        icon="sparkles-outline"
        active={open}
        onPress={() => expand(!open)}
      />
      {open && (
        <>
          {analysis && (
            <>
              <Text style={s.hint}>
                {analysis.provider} · {analysis.model} · Target{" "}
                {analysis.target} detik
              </Text>
              {analysis.items.map((item, i) => (
                <View key={i} style={s.card}>
                  <Text style={s.label}>
                    {item.score}/100 · {item.hook}
                  </Text>
                  {item.analyzedBy && (
                    <Text style={s.time}>
                      {item.analyzedVia
                        ? providerLabel(item.analyzedVia) + " · "
                        : ""}
                      {item.analyzedBy}
                      {item.byok ? " · BYOK" : ""}
                    </Text>
                  )}
                  <Text style={s.hint}>{item.reason}</Text>
                  <Text style={[s.time, { color: colors.accent }]}>
                    {clock(item.start)} – {clock(item.end)}
                  </Text>
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    <Button label="Awal" onPress={() => seek(item.start)} />
                    <Button label="Akhir" onPress={() => seek(item.end - 1)} />
                    <Button
                      label={item.saved ? "Ditandai" : "Tandai"}
                      active={item.saved}
                      onPress={() =>
                        change({
                          ...transcript,
                          analysis: {
                            ...analysis,
                            items: analysis.items.map((v, n) =>
                              n === i ? { ...v, saved: !v.saved } : v,
                            ),
                          },
                        })
                      }
                    />
                  </View>
                </View>
              ))}
              <CreateClips doc={doc} items={analysis.items} pause={pause} />
              <Button
                label="Hapus rekomendasi"
                onPress={() =>
                  Alert.alert(
                    "Hapus rekomendasi?",
                    "Transkrip dan video tetap tersimpan.",
                    [
                      { text: "Batal" },
                      {
                        text: "Hapus",
                        style: "destructive",
                        onPress: () =>
                          change({ ...transcript, analysis: undefined }),
                      },
                    ],
                  )
                }
              />
            </>
          )}
          {!api?.analyzeMoments ? (
            <Text style={s.hint}>
              Perbarui APK Android untuk analisis momen.
            </Text>
          ) : !choice || !destination ? (
            <Text style={s.hint}>
              Pilih model analisis momen di Pengaturan → Penyedia AI.
            </Text>
          ) : (
            <>
              <MomentOptions
                target={target}
                limit={limit}
                onTarget={setTarget}
                onLimit={setLimit}
              />
              <Text style={s.hint}>
                {choice.model} ·{" "}
                {provider.startsWith("custom:") ? provider.slice(7) : provider}
              </Text>
              <Button
                label="Periksa model analisis"
                active
                disabled={stage !== "idle"}
                onPress={() =>
                  provider.startsWith("custom:") &&
                  !(provider === openCodeId && api?.workspaceCatalog)
                    ? Alert.alert(
                        "Periksa katalog kustom?",
                        "Kunci akan dikirim ke " +
                          provider.slice(7) +
                          "/models tanpa transkrip.",
                        [
                          { text: "Batal" },
                          { text: "Periksa", onPress: () => void check() },
                        ],
                      )
                    : void check()
                }
              />
            </>
          )}
          {!!error && <Text style={s.error}>{error}</Text>}
        </>
      )}
      {stage !== "idle" && (
        <Modal transparent onRequestClose={cancel}>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              padding: 18,
              backgroundColor: "#0009",
            }}
          >
            <ScrollView
              style={{ flexGrow: 0, borderRadius: 18 }}
              contentContainerStyle={s.card}
            >
              <Text style={s.title}>
                {stage === "checking"
                  ? "Memeriksa model…"
                  : stage === "sending"
                    ? "Menganalisis " + progress + "/" + review?.batches.length
                    : "Kirim transkrip?"}
              </Text>
              <Text style={s.label}>{usedName || choice?.model}</Text>
              {choice && stage === "consent" && (
                <AnalysisFallback
                  choice={choice}
                  mode={fallback}
                  backup={backup}
                  choose={(v) => {
                    setBackup(v);
                    approve(false);
                  }}
                  set={(v) => {
                    setBackup(undefined);
                    setFallback(v);
                    approve(false);
                  }}
                />
              )}
              <Text style={s.hint}>{destination}</Text>
              {destination === "https://openrouter.ai/api/v1/responses" && (
                <Text style={s.hint}>
                  Fusion dapat menagih beberapa panggilan model per analisis.
                </Text>
              )}
              {stage === "consent" && review && (
                <>
                  <Text style={s.hint}>
                    Kirim seluruh teks transkrip asli, nomor frasa, waktu dan
                    instruksi analisis. Video, audio dan koreksi subtitle tetap
                    di perangkat.
                  </Text>
                  {provider === "openrouter" && (
                    <Text style={s.hint}>
                      OpenRouter dapat meneruskan transkrip ke penyedia model.
                    </Text>
                  )}
                  <Text style={s.label}>
                    {rows.length} frasa · {review.batches.length} permintaan ·{" "}
                    {review.fee === null
                      ? "Tarif belum diketahui"
                      : "Perkiraan US$" + review.fee.toFixed(6)}
                  </Text>
                  <Text style={s.hint}>
                    Perkiraan memakai 1 token per 3 karakter dan hingga 2.048
                    token keluaran per permintaan. Tagihan aktual mengikuti
                    penyedia. Pastikan kamu berhak membagikan transkrip.
                  </Text>
                  <Text style={s.hint}>
                    Hasil baru mengganti rekomendasi dan tanda sebelumnya. Video
                    tetap utuh.
                  </Text>
                  <View style={s.row}>
                    <Switch
                      accessibilityLabel="Izinkan pengiriman transkrip"
                      value={approved}
                      onValueChange={approve}
                    />
                    <Text style={[s.hint, { flex: 1 }]}>
                      Saya setuju mengirim transkrip ke tujuan di atas.
                    </Text>
                  </View>
                  <Button
                    disabled={!approved}
                    label="Kirim dan analisis"
                    active
                    onPress={() => void send()}
                  />
                </>
              )}
              <Button label="Batal" onPress={cancel} />
            </ScrollView>
          </View>
        </Modal>
      )}
    </>
  );
}
