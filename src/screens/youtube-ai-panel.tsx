import { gamingSquad } from "../gaming-squad";
import { mediaQueue, waitingForMedia } from "../media-queue";
import { useAccount } from "../account";
import {
  cleanupImports,
  commitImport,
  discardImport,
  expiryMs,
  findImport,
  prepareRemaining,
  readRemaining,
  recoverImport,
  saveImport,
  type Remaining,
} from "../database/import-recovery";
import { count as countUsage } from "../usage-client";
import { router } from "expo-router";
import { useAccountKeys } from "../account-keys";
import { MomentList } from "./moment-list";
import { detectFacecam, scanSquadHost } from "../facecam-import";
import { LinkModelSwitch } from "./link-model-switch";
import { providerLabel } from "../analysis-routing";
import { AnalysisFallback } from "./analysis-fallback";
import { type FallbackMode } from "../analysis-routing";
import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { AppState, Switch, Text, TextInput, View } from "react-native";
import { api, errors, accountModels } from "../ai-client";
import {
  parseWindow,
  replayBars,
  replayLevel,
  type Signals,
  type CaptionLanguage,
} from "../youtube-signals";
import { clock } from "../clip";
import { localFile } from "../gallery";
import { CandidateVideo } from "./youtube-preview";
import { MomentOptions, EstimateCard, Processing } from "./youtube-analysis-ui";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { momentDestination } from "../moments";
import { audioNotice } from "../ai-models";
import { speechDestination } from "../transcript";
import type { VODReference } from "../vod";
import {
  analyzeLink,
  readYoutubeSignals,
  localHighlights,
  sampleEstimate,
  type ResumePoint,
  importYoutubeProjects,
  FlowError,
  LimitError,
  CatalogError,
  type LinkResult,
} from "../youtube-ai";
import { clipErrors, type Result } from "../youtube-clips";
import { Button, useAppearance } from "./ui";
import { projectsChanged } from "./use-projects";

const native = requireOptionalNativeModule<{
  youtubeSignals?: (
    id: string,
    video: string,
    language: CaptionLanguage,
  ) => Promise<Signals | string>;
  youtubeSectionAudio?: (
    id: string,
    video: string,
    start: number,
    end: number,
  ) => Promise<Result>;
  youtubeAudio?: (id: string, video: string) => Promise<Result>;
  fetchYoutube: (
    id: string,
    video: string,
    start: number,
    end: number,
  ) => Promise<Result>;
  cancelYoutube: (id: string) => Promise<boolean>;
}>("NativeVideo");
function preferences() {
  try {
    return readModels(Storage.getItemSync(modelPreferenceKey));
  } catch {
    return {};
  }
}
function problem(e: unknown, stage: number) {
  if (e instanceof CatalogError)
    return "Periksa model · Auto Free\n" + e.description;
  if (e instanceof LimitError) return e.description;
  if (e instanceof FlowError) {
    const code = e.message;
    if (code === "singleTooLarge")
      return "Teks melebihi 240.000 karakter. Pilih Per bagian atau persempit rentang. Belum ada teks yang dikirim ke model.";
    if (code === "cancelled")
      return "Dibatalkan. Permintaan yang sudah terkirim mungkin tetap ditagih.";
    if (code === "range")
      return "Periksa waktu mulai dan selesai terhadap durasi video.";
    if (code === "captions")
      return "Teks dengan penanda waktu tidak tersedia di rentang ini. Coba bahasa lain atau izinkan transkripsi audio.";
    if (code === "empty") return "Belum ada momen yang bisa diimpor.";
    if (code === "missing")
      return "Pilih ulang model transkripsi dan analisis di Pengaturan.";
    if (code === "yt-audio" || code === "audio")
      return "Audio tidak tersedia atau melebihi batas 1 jam atau 128 MB.";
    if (code.startsWith("yt-"))
      return (
        clipErrors[code.slice(3) as keyof typeof clipErrors] ??
        clipErrors.failed
      );
    if (Object.hasOwn(errors, code)) return errors[code];
  }
  if (e instanceof Error && Object.values(clipErrors).includes(e.message))
    return e.message;
  switch (stage) {
    case 1:
      return "Pemeriksaan model gagal. Coba pilih satu model gratis untuk memeriksa penyedia secara terpisah.";
    case 2:
      return "Sumber YouTube tidak dapat dibaca. Periksa ketersediaan caption dan koneksi.";
    case 3:
      return "Transkrip tidak dapat disiapkan. Periksa bahasa dan rentang video.";
    case 4:
      return "Analisis momen gagal. Coba lanjutkan dari bagian terakhir atau ganti model.";
    default:
      return "Pemrosesan gagal. Periksa koneksi dan ruang penyimpanan.";
  }
}
export function YoutubeAiPanel({
  video,
  back,
  done,
}: {
  video: VODReference;
  back: () => void;
  done: () => void;
}) {
  const { s, colors } = useAppearance();
  const db = useSQLiteContext();
  const owner = useAccount((a) => (a.ready ? (a.user?.id ?? "guest") : null));
  const videoId = video.providerVideoId;
  const [remember, setRemember] = useState(false);
  const [pending, setPending] = useState<Remaining | null>(null);
  const [continued, setContinued] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const restoring = useAccountKeys((state) => state.phase === "loading");
  const [{ transcription, analysis }, setModels] = useState(preferences);
  const [language, setLanguage] = useState<CaptionLanguage>("auto");
  const [audioFallback, setFallback] = useState(false);
  const [from, setFrom] = useState(""),
    [to, setTo] = useState("");
  let range: ReturnType<typeof parseWindow>;
  let invalid = false;
  try {
    range = parseWindow(from, to);
  } catch {
    invalid = true;
  }
  function resetSource() {
    resume.current = undefined;
    approve(false);
    report("");
  }
  const [backup, setBackup] =
    useState<import("../model-preferences").ModelChoice>();
  const [autoFree, setAutoFree] = useState<string[]>();
  const [fallback, setModelFallback] = useState<FallbackMode>("family");
  const [squad, setSquad] = useState(false);
  const [target, setTarget] = useState(30);
  const [limit, setLimit] = useState(0);
  const [focus, setFocus] = useState("");
  const [mode, setMode] = useState<"single" | "parts" | "shortlist">("parts");
  const shortlist = mode === "shortlist";
  const singleRequest = mode === "single";
  const [step, setStep] = useState(0);
  const [preview, view] = useState<{ index: number }>();
  const resume = useRef<ResumePoint | undefined>(undefined);
  const [resuming, setResuming] = useState(false);
  const [approved, approve] = useState(false);
  const [result, setResult] = useState<LinkResult>();
  const [selected, select] = useState<number[]>([]);
  const [progress, show] = useState("");
  const [retryAt, setRetryAt] = useState(0);
  const [remaining, setRemaining] = useState(0);
  useEffect(() => {
    if (!retryAt) return;
    function update() {
      const seconds = Math.max(0, Math.ceil((retryAt - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) setRetryAt(0);
    }
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  const [error, report] = useState("");
  const [saved, setSaved] = useState<number[]>([]);
  const [importing, setImporting] = useState<{
    position: number;
    total: number;
  }>();
  const [count, setCount] = useState(0);
  const current = useRef("");
  const mounted = useRef(true);
  const committing = useRef(false);
  useEffect(() => {
    let live = true;
    setPending(null);
    setRemember(false);
    if (!owner) return;
    async function load(user: string) {
      const now = Date.now();
      await db.runAsync(cleanupImports, now);
      const row = await db.getFirstAsync<{ remaining: string }>(
        findImport,
        user,
        videoId,
        now,
      );
      if (row && live && !current.current)
        setPending(readRemaining(row.remaining));
    }
    void load(owner).catch(() => {});
    return () => {
      live = false;
      cancel();
    };
  }, [db, owner, videoId]);
  function cancel() {
    const id = current.current;
    current.current = "";
    // A transaction already in flight finishes atomically. Do not start another clip.
    if (committing.current) return;
    if (id) {
      void native?.cancelYoutube(id).catch(() => {});
      void api?.cancelSpeech(id).catch(() => {});
    }
  }
  useEffect(() => {
    mounted.current = true;
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") cancel();
    });
    return () => {
      mounted.current = false;
      sub.remove();
      cancel();
      resume.current = undefined;
    };
  }, []);
  const checked = useRef<{ key: string; data: Signals } | undefined>(undefined);
  const [captionNotice, setCaptionNotice] = useState("");
  const [checking, setChecking] = useState(false);
  const captionKey = video.providerVideoId + "/" + language;
  async function checkCaption() {
    if (!native?.youtubeSignals || current.current || progress || checking)
      return;
    const id = "caption-" + Date.now();
    current.current = id;
    checked.current = undefined;
    approve(false);
    setChecking(true);
    setCaptionNotice("");
    report("");
    try {
      const data = await readYoutubeSignals(() =>
        native.youtubeSignals!(id, video.providerVideoId, language),
      );
      if (current.current !== id) return;
      if (data.status !== "ok") throw new FlowError("yt-" + data.status);
      if (!data.cues?.length) {
        setCaptionNotice("Tidak ada caption yang terbaca. Coba bahasa lain.");
        return;
      }
      checked.current = { key: captionKey, data };
      setCaptionNotice(
        data.cues.length +
          " baris caption · " +
          (data.language ?? language) +
          ". Siap digunakan untuk analisis.",
      );
    } catch (error) {
      if (current.current === id) setCaptionNotice(problem(error, 2));
    } finally {
      current.current = "";
      if (mounted.current) setChecking(false);
    }
  }
  async function run(retry?: Remaining) {
    const client = api;
    if (
      current.current ||
      checking ||
      progress ||
      !owner ||
      (!retry && (restoring || !approved || retryAt > Date.now() || invalid)) ||
      !native?.youtubeSignals ||
      !native.youtubeSectionAudio ||
      !native?.youtubeAudio
    )
      return;
    const id = "ytai-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    current.current = id;
    const active = () => mounted.current && current.current === id;
    report("");
    setStep(0);
    let lastStage = 0;
    let release: (() => void) | undefined;
    setContinued(!!retry);
    try {
      release = await mediaQueue.acquire(active, () => {
        setWaiting(true);
        show(waitingForMedia);
      });
      if (!release || !active()) throw new FlowError("cancelled");
      setWaiting(false);
      show(retry || result ? "Menyiapkan impor…" : "Menyiapkan analisis…");
      const source = retry ? recoverImport(video, retry) : result;
      if (!source) {
        if (!analysis || !client?.transcribe || !client.analyzeMoments) return;
        setResuming(!!resume.current);
        const output = await analyzeLink(
          {
            ref: video,
            transcription,
            analysis,
            target,
            limit,
            focus: focus.trim(),
            shortlist,
            singleRequest,
            autoFree,
            language,
            range,
            audioFallback,
            fallback,
            backup,
          },
          approved,
          {
            statuses: () => client.statuses(),
            customStatus: (p) => client.customStatus(p),
            models: accountModels,
            transcribe: (spec) => client.transcribe!(spec),
            analyzeMoments: (spec) => client.analyzeMoments!(spec),
          },
          {
            id,
            active,
            resume: resume.current,
            checkpoint: (point) => {
              if (active()) resume.current = point;
            },
            progress: (message, stage) => {
              lastStage = stage;
              show(message);
              setStep(stage);
            },
            signals: async (lang) =>
              checked.current?.key === video.providerVideoId + "/" + lang
                ? checked.current.data
                : native.youtubeSignals!(id, video.providerVideoId, lang),
            audio: (section) =>
              section
                ? native.youtubeSectionAudio!(
                    id,
                    video.providerVideoId,
                    section.startMs,
                    section.endMs,
                  )
                : native.youtubeAudio!(id, video.providerVideoId),
            removeAudio: (uri) => {
              const file = new File(
                Paths.cache,
                "ngeklip-speech",
                uri.slice(7),
              );
              if (file.exists) file.delete();
            },
          },
        );
        if (!active()) throw new FlowError("cancelled");
        resume.current = undefined;
        setResult(output);
        countUsage("analysisOk");
        select(output.items.map((_, i) => i));
      } else {
        const get = (m: LinkResult["items"][number]) =>
          native.fetchYoutube(id, video.providerVideoId, m.start, m.end);
        const indices = retry ? retry.items.map((_, i) => i) : selected;
        const total = indices.length;
        let remaining =
          retry ??
          (remember && result
            ? prepareRemaining(result, indices, squad)
            : null);
        if (remember && !retry && !remaining)
          throw new Error(clipErrors.storage);
        if (remaining && !retry) {
          await db.runAsync(
            saveImport,
            owner,
            videoId,
            Date.now() + expiryMs,
            JSON.stringify(remaining),
          );
          if (mounted.current) setPending(remaining);
        } else if (retry) {
          const row = await db.getFirstAsync<{ remaining: string }>(
            findImport,
            owner,
            videoId,
            Date.now(),
          );
          if (row?.remaining !== JSON.stringify(retry)) {
            setPending(null);
            throw new Error(clipErrors.storage);
          }
        }
        let position = 0;
        await importYoutubeProjects(
          source,
          indices,
          {
            prepare: async (doc) => {
              if (active()) show("Memeriksa facecam…");
              return (retry?.squad ?? squad)
                ? gamingSquad(
                    doc,
                    await scanSquadHost(doc.uri, doc.start, doc.end),
                  )
                : detectFacecam(doc);
            },
            stopped: () => !active(),
            get: (m) => {
              setImporting({ position: ++position, total });
              show("Mengambil klip…");
              return get(m);
            },
            remove: (uri) => {
              const file = localFile(uri);
              if (file.exists) file.delete();
            },
            save: async (sql, params) => {
              committing.current = true;
              show("Menyimpan proyek…");
              try {
                const before = remaining;
                if (before) {
                  let next: Remaining | null = null;
                  await db.withExclusiveTransactionAsync(async (tx) => {
                    next = await commitImport(
                      (q, p) => tx.runAsync(q, p),
                      owner,
                      videoId,
                      before,
                      sql,
                      params,
                    );
                  });
                  remaining = next;
                  if (mounted.current) setPending(next);
                } else await db.runAsync(sql, params);
              } catch {
                throw new Error(clipErrors.storage);
              } finally {
                committing.current = false;
              }
            },
          },
          (index) => {
            if (mounted.current && !retry) {
              setSaved((old) => [...old, index]);
              select((old) => old.filter((i) => i !== index));
            }
            projectsChanged();
          },
        );
        if (mounted.current) setCount(saved.length + total);
      }
    } catch (e) {
      if (mounted.current) {
        if (
          !result &&
          !retry &&
          active() &&
          !(e instanceof FlowError && e.message === "cancelled")
        )
          countUsage(
            e instanceof LimitError
              ? "analysisLimit"
              : e instanceof CatalogError
                ? "analysisCatalog"
                : "analysisFailed",
          );
        if (active() && e instanceof FlowError && e.message === "speechCredit")
          report(
            "Transkripsi · " +
              transcription?.model +
              " meminta kredit. Analisis teks belum dimulai. Cek kuota audio atau pilih penyedia lain.",
          );
        else if (
          active() &&
          e instanceof FlowError &&
          e.message === "analysisCredit"
        )
          report(
            "Analisis teks · " +
              analysis?.model +
              " memerlukan kredit. Periksa kuota atau pilih model gratis.",
          );
        else
          report(problem(active() ? e : new FlowError("cancelled"), lastStage));
        if (
          active() &&
          (e instanceof LimitError || e instanceof CatalogError) &&
          e.retrySeconds > 0
        )
          setRetryAt(Date.now() + 1000 * e.retrySeconds);
        if (!result) approve(false);
      }
    } finally {
      release?.();
      committing.current = false;
      current.current = "";
      if (mounted.current) {
        setImporting(undefined);
        setWaiting(false);
        show("");
      }
    }
  }
  function openProjects() {
    done();
    router.navigate("/projects");
  }
  if (count)
    return (
      <>
        <Text style={s.title}>{count} proyek diimpor</Text>
        <Text style={s.hint}>
          {continued || result?.transcript.provider === "youtube"
            ? "Buka klip di Proyek. Transkripsikan audio klip di editor, lalu pilih Buat subtitle dari transkrip."
            : "Klip dan subtitle dari transkrip Ngeklip sudah bisa diedit di tab Proyek."}
        </Text>
        <Button active label="Buka Proyek" onPress={openProjects} />
        <Button label="Selesai" onPress={done} />
      </>
    );
  if (checking)
    return (
      <>
        <Text style={s.label}>Memeriksa caption YouTube…</Text>
        <Text style={s.hint}>
          Hanya mengambil caption dan metadata publik. Tidak menghubungi
          penyedia AI.
        </Text>
        <Button label="Batalkan" onPress={cancel} />
      </>
    );
  if (waiting)
    return (
      <>
        <Text style={s.hint}>{waitingForMedia}</Text>
        <Button label="Batalkan antrean" onPress={cancel} />
      </>
    );
  if (progress)
    return (
      <>
        {importing && (
          <Text style={s.label}>
            Impor klip {importing.position}/{importing.total} · {saved.length}{" "}
            tersimpan
          </Text>
        )}
        <Processing step={step} message={progress} resuming={resuming} />
        {!continued && !result && step < 4 && analysis && (
          <Text style={s.hint}>
            {autoFree
              ? "Auto Free · " + autoFree.map(providerLabel).join(" + ")
              : providerLabel(analysis.provider) + " · " + analysis.model}
          </Text>
        )}
        {autoFree && step === 4 && (
          <Text style={s.hint}>
            Auto Free · {resume.current?.candidates.length ?? 0} kandidat
            terkumpul
          </Text>
        )}
        {step === 4 && !!resume.current?.candidates.length && (
          <View style={s.card}>
            <Text style={s.label}>
              Kandidat sementara · {resume.current.candidates.length}
            </Text>
            {resume.current.candidates.slice(-3).map((m, i) => (
              <Text style={s.hint} key={i}>
                {clock(m.start)} · {m.hook}
              </Text>
            ))}
          </View>
        )}
        <Text style={s.hint}>
          {continued || result
            ? "Tetap buka Ngeklip. Proyek yang sudah tersimpan tetap tersedia jika dibatalkan."
            : "Tetap buka Ngeklip. Permintaan yang sudah dikirim mungkin tetap ditagih jika dibatalkan."}
        </Text>
        <Button
          label="Batalkan"
          disabled={committing.current}
          onPress={cancel}
        />
      </>
    );
  if (result && preview) {
    const m = result.items[preview.index];
    return (
      <>
        <Text style={s.label}>{m.hook}</Text>
        <Text style={s.time}>
          {clock(m.start)} – {clock(m.end)} · {m.score}/100
        </Text>
        <CandidateVideo video={video} start={m.start} end={m.end} />
        <Text style={s.hint}>
          Klip sumber sebelum subtitle dan penyesuaian editor.
        </Text>
        <Text style={s.hint}>{m.reason}</Text>
        <Button
          label={
            selected.includes(preview.index) ? "Batalkan pilihan" : "Pilih klip"
          }
          active={!selected.includes(preview.index)}
          onPress={() => {
            toggle(preview.index);
            view(undefined);
          }}
        />
        <Button label="Kembali ke hasil" onPress={() => view(undefined)} />
      </>
    );
  }
  function toggle(i: number) {
    select((old) =>
      old.includes(i) ? old.filter((n) => n !== i) : [...old, i],
    );
  }
  return (
    <>
      <Text style={s.label}>
        {result ? "Pilih momen" : "Izin klip dan analisis AI"}
      </Text>
      <Text style={s.hint}>{video.canonicalUrl}</Text>
      {!result && pending && owner && (
        <View style={s.card}>
          <Text style={s.label}>
            Impor belum selesai · {pending.items.length} klip tersisa
          </Text>
          <Text style={s.hint}>
            Berikutnya · {pending.items[0].hook}. Lanjutkan hanya jika kamu
            masih memiliki izin. Tidak ada analisis AI baru.
          </Text>
          <Button
            active
            label="Lanjutkan impor"
            onPress={() => void run(pending)}
          />
          <Button
            label="Hapus antrean"
            onPress={() => {
              void db
                .runAsync(
                  discardImport,
                  owner,
                  videoId,
                  JSON.stringify(pending),
                )
                .then(() => setPending(null))
                .catch(() => report("Antrean belum bisa dihapus."));
            }}
          />
        </View>
      )}
      {result ? (
        <>
          {!!saved.length && (
            <View style={s.card}>
              <Text style={s.label}>
                {saved.length} klip tersimpan di Proyek
              </Text>
              <Text style={s.hint}>
                Lanjutkan untuk mengimpor sisa pilihan tanpa menggandakan
                proyek.
              </Text>
              <Button
                label="Buka Proyek dan tutup hasil"
                onPress={openProjects}
              />
            </View>
          )}
          <Text style={s.hint}>
            {result.items.length} momen · Target{" "}
            {result.plan.target ? result.plan.target + " detik" : "otomatis"} ·{" "}
            {selected.length} dipilih
          </Text>
          <View style={s.card}>
            <Text style={s.label}>
              {result.transcript.provider === "youtube"
                ? "Caption YouTube · " + result.transcript.model.slice(8)
                : "Transkripsi audio · " + result.transcript.model}
            </Text>
            <Text style={s.time}>
              {clock(result.plan.range?.startMs ?? 0)} –{" "}
              {clock(result.plan.range?.endMs ?? result.transcript.duration)}
            </Text>
            {result.heat.length ? (
              <>
                <Text style={s.label}>Most Replayed</Text>
                <View
                  accessible
                  accessibilityLabel="Minat putar ulang per bagian video"
                  style={{
                    flexDirection: "row",
                    alignItems: "flex-end",
                    height: 44,
                    gap: 2,
                  }}
                >
                  {replayBars(
                    result.heat,
                    result.plan.range?.startMs ?? 0,
                    result.plan.range?.endMs ?? result.transcript.duration,
                  ).map((v, i) => (
                    <View
                      key={i}
                      style={{
                        flex: 1,
                        borderRadius: 2,
                        height: 3 + 40 * (v ?? 0),
                        backgroundColor:
                          v === undefined ? colors.border : colors.accent,
                      }}
                    />
                  ))}
                </View>
                <Text style={s.hint}>
                  Batang tinggi menandai bagian yang lebih sering diputar ulang.
                  AI tetap menilai konteks percakapan.
                </Text>
              </>
            ) : (
              <Text style={s.hint}>
                Most Replayed tidak tersedia. Analisis memakai transkrip saja.
              </Text>
            )}
          </View>
          <Text style={s.hint}>
            Pratinjau diputar lewat YouTube dan memakai internet. Video klip
            diambil saat impor.
          </Text>
          <Button
            label={
              selected.length + saved.length === result.items.length
                ? "Kosongkan pilihan"
                : "Pilih semua"
            }
            onPress={() =>
              select(
                selected.length + saved.length === result.items.length
                  ? []
                  : result.items
                      .map((_, i) => i)
                      .filter((i) => !saved.includes(i)),
              )
            }
          />
          <MomentList items={result.items} selected={selected}>
            {(m, i) =>
              saved.includes(i) ? (
                <Text key={i} style={s.hint}>
                  ✓ Tersimpan · {m.hook}
                </Text>
              ) : (
                <View
                  style={[
                    s.card,
                    {
                      backgroundColor: colors.page,
                      borderWidth: 1,
                      borderColor: selected.includes(i)
                        ? colors.accent
                        : colors.border,
                    },
                  ]}
                  key={i}
                >
                  <Text style={s.label}>
                    <Text style={{ color: colors.accent }}>{m.score}/100</Text>{" "}
                    · {m.hook}
                  </Text>
                  <Text style={s.time}>
                    {clock(m.start)} – {clock(m.end)} ·{" "}
                    {Math.round((m.end - m.start) / 1000)} dtk
                  </Text>
                  {replayLevel(result.heat, m.start, m.end) !== undefined && (
                    <Text style={s.time}>
                      Puncak putar ulang relatif ·{" "}
                      {Math.round(
                        100 * replayLevel(result.heat, m.start, m.end)!,
                      )}
                      /100
                    </Text>
                  )}
                  {m.analyzedBy && (
                    <Text style={s.time}>
                      {m.analyzedVia
                        ? providerLabel(m.analyzedVia) + " · "
                        : ""}
                      {m.analyzedBy}
                      {m.byok ? " · BYOK" : ""}
                    </Text>
                  )}
                  <Text style={s.hint}>{m.reason}</Text>
                  <View style={[s.row, { flexWrap: "wrap" }]}>
                    <Button
                      label="Pratinjau"
                      icon="play"
                      onPress={() => view({ index: i })}
                    />
                    <Button
                      active={selected.includes(i)}
                      label={selected.includes(i) ? "Dipilih" : "Pilih"}
                      onPress={() => toggle(i)}
                    />
                  </View>
                </View>
              )
            }
          </MomentList>
          <EstimateCard estimate={result.estimate} />
          <Text style={s.hint}>
            {result.transcript.provider === "youtube"
              ? "Setiap klip menjadi proyek terpisah. Caption YouTube hanya untuk analisis. Buat subtitle dari transkripsi audio klip di editor."
              : "Setiap klip menjadi proyek dengan subtitle dari transkrip Ngeklip."}
          </Text>
          <Text style={s.hint}>
            Setiap klip langsung disimpan sebagai proyek setelah selesai
            diambil.
          </Text>
          <View style={s.row}>
            <Switch
              accessibilityLabel="Gaming Squad"
              value={squad}
              onValueChange={setSquad}
            />
            <Text style={[s.label, { flex: 1 }]}>Gaming Squad</Text>
          </View>
          <Text style={s.hint}>
            Cari facecam utama di perangkat untuk setiap klip 16:9. Sesuaikan
            potongan di Bingkai.
          </Text>
          {result.transcript.provider === "youtube" && (
            <>
              <View style={s.row}>
                <Switch
                  accessibilityLabel="Ingat sisa impor"
                  disabled={!!pending}
                  value={remember}
                  onValueChange={setRemember}
                />
                <Text style={[s.label, { flex: 1 }]}>
                  Ingat sisa impor di perangkat ini
                </Text>
              </View>
              <Text style={s.hint}>
                Buka kembali tautan ini untuk melanjutkan dalam 24 jam. Daftar
                momen dan waktu dihapus saat selesai.
                {pending
                  ? " Melanjutkan akan mengganti antrean dengan pilihan di atas."
                  : ""}
              </Text>
            </>
          )}
          <Button
            label={
              (saved.length ? "Lanjutkan impor (" : "Impor jadi proyek (") +
              selected.length +
              ")"
            }
            active
            disabled={!owner || !selected.length}
            onPress={() => void run()}
          />
        </>
      ) : !native?.youtubeSignals ||
        !native.youtubeSectionAudio ||
        !native.youtubeAudio ||
        !api?.transcribe ||
        !api.analyzeMoments ? (
        <Text style={s.hint}>Perbarui Ngeklip untuk menganalisis tautan.</Text>
      ) : !analysis || !momentDestination(analysis) ? (
        <>
          <Text style={s.hint}>
            Hubungkan penyedia AI di Pengaturan, lalu pilih model untuk sesi
            ini.
          </Text>
          <LinkModelSwitch
            choose={(next, providers) => {
              setAutoFree(providers);
              setModels({ transcription, analysis: next });
              approve(false);
            }}
          />
        </>
      ) : (
        <>
          <View style={s.card}>
            <Text style={s.label}>Rentang analisis</Text>
            <View style={s.row}>
              <TextInput
                accessibilityLabel="Mulai"
                placeholder="Mulai 00:00"
                placeholderTextColor={colors.muted}
                style={[s.input, { flex: 1 }]}
                value={from}
                autoCorrect={false}
                maxLength={12}
                onChangeText={(v) => {
                  setFrom(v);
                  resetSource();
                }}
              />
              <TextInput
                accessibilityLabel="Selesai"
                placeholder="Selesai"
                placeholderTextColor={colors.muted}
                style={[s.input, { flex: 1 }]}
                value={to}
                autoCorrect={false}
                maxLength={12}
                onChangeText={(v) => {
                  setTo(v);
                  resetSource();
                }}
              />
            </View>
            <Text style={invalid ? s.error : s.hint}>
              {invalid
                ? "Isi waktu selesai setelah mulai."
                : range
                  ? "Durasi pilihan · " + clock(range.endMs - range.startMs)
                  : "Kosongkan untuk semua caption video. Transkripsi audio maksimal 1 jam. Gunakan mm:ss atau hh:mm:ss."}
            </Text>
            <Text style={s.label}>Caption YouTube</Text>
            <View style={[s.row, { flexWrap: "wrap" }]}>
              {(["auto", "id", "en"] as const).map((l) => (
                <Button
                  key={l}
                  active={l === language}
                  label={
                    { auto: "Otomatis", id: "Indonesia", en: "Inggris" }[l]
                  }
                  onPress={() => {
                    setCaptionNotice("");
                    setLanguage(l);
                    resetSource();
                  }}
                />
              ))}
            </View>
            <Text style={s.hint}>
              Caption hanya untuk mencari momen. Jika tersedia, hanya teks,
              waktu dan data putar ulang dalam rentang yang dikirim ke model
              analisis.
            </Text>
            <Button
              label="Cek caption tanpa AI"
              onPress={() => void checkCaption()}
            />
            {!!captionNotice && <Text style={s.hint}>{captionNotice}</Text>}
            {transcription ? (
              <View style={s.row}>
                <Switch
                  accessibilityLabel="Izinkan transkripsi audio jika caption tidak tersedia"
                  value={audioFallback}
                  onValueChange={(v) => {
                    setFallback(v);
                    resetSource();
                  }}
                />
                <Text style={[s.label, { flex: 1 }]}>
                  Izinkan transkripsi audio jika caption tidak tersedia
                </Text>
              </View>
            ) : (
              <Text style={s.hint}>
                Tanpa caption, pilih model transkripsi di Pengaturan untuk
                memakai audio.
              </Text>
            )}
          </View>
          <Text style={s.label}>Cari momen tertentu (opsional)</Text>
          <TextInput
            style={s.input}
            placeholder="Contoh, reaksi lucu saat membuka kartu"
            placeholderTextColor={colors.muted}
            maxLength={160}
            value={focus}
            onChangeText={(v) => {
              setFocus(v);
              approve(false);
            }}
          />
          <Text style={s.label}>Cara mencari momen</Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Per bagian"
              active={mode === "parts"}
              onPress={() => {
                setMode("parts");
                approve(false);
              }}
            />
            <Button
              label="Sorotan"
              active={shortlist}
              onPress={() => {
                setMode("shortlist");
                approve(false);
              }}
            />
            <Button
              label="Sekali kirim"
              active={singleRequest}
              onPress={() => {
                setMode("single");
                approve(false);
              }}
            />
          </View>
          <Text style={s.hint}>
            {singleRequest
              ? "Seluruh teks dalam rentang dikirim sekali ke model pilihan, tanpa cadangan otomatis. Video panjang memerlukan model dengan konteks besar."
              : shortlist
                ? "HP memeriksa seluruh rentang dan memilih hingga 24 kandidat berdasarkan isi, topik dan minat putar ulang. AI hanya menerima cuplikan teks kandidat."
                : "AI membaca seluruh teks secara berurutan, lalu Ngeklip menggabungkan dan mengurutkan momen berdasarkan skor. Jika terputus, lanjutkan dari bagian yang gagal selama panel tetap terbuka."}
          </Text>
          <MomentOptions
            auto
            target={target}
            limit={limit}
            onTarget={(n) => {
              setTarget(n);
              approve(false);
            }}
            onLimit={(n) => {
              setLimit(n);
              approve(false);
            }}
          />
          <Text style={s.hint}>
            {resume.current
              ? "Transkrip tersedia selama layar ini terbuka. Mengubah topik, metode, target atau jumlah akan mengulang analisis teks."
              : "Most Replayed membantu memilih momen jika datanya tersedia."}
          </Text>
          <EstimateCard
            sample
            estimate={sampleEstimate(
              audioFallback ? transcription : undefined,
              analysis,
            )}
            resuming={!!resume.current || !audioFallback}
          />
          {audioFallback && transcription && (
            <>
              {!resume.current && (
                <Text style={s.hint}>
                  Transkripsi audio dapat memakai kredit meski analisis teks
                  gratis.
                </Text>
              )}
              {transcription.audioChat && (
                <Text style={s.hint}>{audioNotice(transcription.model)}</Text>
              )}
              <Text style={s.label}>Audio · {transcription.model}</Text>
              <Text style={s.hint}>{speechDestination(transcription)}</Text>
            </>
          )}
          {resume.current && (
            <View style={s.card}>
              <Text style={s.label}>
                Progres sesi · {resume.current.completed}/
                {resume.current.total ?? "?"} bagian selesai
              </Text>
              <Text style={s.hint}>
                {resume.current.plan.target === target &&
                resume.current.plan.limit === limit &&
                resume.current.plan.focus === focus.trim() &&
                !!resume.current.plan.shortlist === shortlist &&
                !!resume.current.plan.singleRequest === singleRequest
                  ? "Lanjut dari bagian " +
                    (resume.current.completed + 1) +
                    ". Mengganti model tetap mempertahankan bagian yang selesai."
                  : "Pilihan analisis berubah. Teks akan dianalisis ulang."}
              </Text>
              {resume.current.candidates.slice(-3).map((m, i) => (
                <Text key={i} style={s.hint}>
                  {clock(m.start)} · {m.hook}
                </Text>
              ))}
            </View>
          )}
          {!!error && resume.current && (
            <Button
              label="Lihat kandidat lokal tanpa mengirim ulang"
              onPress={() => {
                const local = localHighlights(resume.current!);
                if (!local.items.length) {
                  report("Belum ada kandidat lokal yang cukup panjang.");
                  return;
                }
                report("");
                setResult(local);
                select(local.items.map((_, i) => i));
                approve(true);
                setRetryAt(0);
              }}
            />
          )}
          <LinkModelSwitch
            choose={(next, providers) => {
              setAutoFree(providers);
              setRetryAt(0);
              setModels({ transcription, analysis: next });
              setBackup(undefined);
              setModelFallback("family");
              approve(false);
              report("");
            }}
          />
          {!singleRequest && !autoFree && (
            <AnalysisFallback
              choice={analysis}
              mode={fallback}
              backup={backup}
              choose={(v) => {
                setBackup(v);
                approve(false);
              }}
              set={(v) => {
                setBackup(undefined);
                setModelFallback(v);
                approve(false);
              }}
            />
          )}
          {autoFree ? (
            <View style={s.card}>
              <Text style={s.label}>
                Auto Free · {autoFree.map(providerLabel).join(" + ")}
              </Text>
              <Text style={s.hint}>
                Hanya model gratis langsung.{" "}
                {singleRequest
                  ? "Satu permintaan tanpa cadangan."
                  : "Model yang berhasil dipakai lagi. Maksimal tiga model per bagian. Jawaban terpotong dapat memicu pembagian ulang."}{" "}
                {autoFree.map(providerLabel).join(" dan ")} dapat menerima teks,
                waktu dan data putar ulang.
              </Text>
            </View>
          ) : (
            <>
              <Text style={s.label}>
                {providerLabel(analysis.provider)} · {analysis.model}
              </Text>
              <Text style={s.hint}>{momentDestination(analysis)}</Text>
            </>
          )}
          {momentDestination(analysis) ===
            "https://openrouter.ai/api/v1/responses" && (
            <Text style={s.hint}>
              Fusion dapat menagih beberapa panggilan model per analisis.
            </Text>
          )}
          <Text style={s.hint}>
            Setelah disetujui, Ngeklip memeriksa model dan menggunakan kunci
            masing-masing penyedia. Perantara seperti OpenRouter dapat
            meneruskan data ke penyedia model. Biaya mengikuti durasi dan jumlah
            token. Total belum diketahui.
          </Text>
          <View style={s.row}>
            <Switch
              accessibilityLabel="Saya memiliki izin klip"
              value={approved}
              onValueChange={approve}
            />
            <Text style={[s.label, { flex: 1 }]}>
              Saya memiliki hak atau izin untuk mengambil dan membuat klip video
              ini serta mengirim{" "}
              {audioFallback ? "audio bila diperlukan, " : ""}transkrip, waktu,
              data putar ulang{focus.trim() ? " dan fokus pencarian" : ""} ke
              penyedia AI di atas.
            </Text>
          </View>
          <Button
            active
            label={
              restoring
                ? "Memulihkan kunci akun…"
                : remaining > 0
                  ? "Coba lagi dalam " + remaining + " dtk"
                  : resume.current
                    ? "Setuju dan lanjutkan"
                    : "Setuju dan analisis"
            }
            disabled={
              !!pending ||
              !owner ||
              restoring ||
              !approved ||
              invalid ||
              remaining > 0
            }
            onPress={() => void run()}
          />
        </>
      )}
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
          {!result && resume.current
            ? "\nTranskrip masih tersedia. Setujui lagi untuk melanjutkan pencarian momen."
            : ""}
        </Text>
      )}
      <Button
        label={
          result
            ? saved.length
              ? "Kembali ke sumber"
              : "Tutup tanpa impor"
            : "Kembali"
        }
        onPress={back}
      />
    </>
  );
}
