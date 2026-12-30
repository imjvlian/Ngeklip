import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import { api, errors, accountModels } from "../ai-client";
import { clock } from "../clip";
import { CandidateVideo, previewFiles, removeClip } from "./youtube-preview";
import { MomentOptions, EstimateCard, Processing } from "./youtube-analysis-ui";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { momentDestination } from "../moments";
import { audioNotice } from "../ai-models";
import { speechDestination } from "../transcript";
import type { VODReference } from "../vod";
import {
  analyzeLink,
  sampleEstimate,
  type ResumePoint,
  importMoments,
  FlowError,
  type LinkResult,
} from "../youtube-ai";
import { clipErrors, type Result } from "../youtube-clips";
import { Button, useAppearance } from "./ui";
import { projectsChanged } from "./use-projects";

const native = requireOptionalNativeModule<{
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
function problem(e: unknown) {
  if (e instanceof FlowError) {
    const code = e.message;
    if (code === "cancelled")
      return "Dibatalkan. Permintaan yang sudah terkirim mungkin tetap ditagih.";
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
  return "Pemrosesan gagal. Periksa koneksi, model dan ruang penyimpanan.";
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
  const [{ transcription, analysis }] = useState(preferences);
  const [target, setTarget] = useState(30);
  const [limit, setLimit] = useState(3);
  const [step, setStep] = useState(0);
  const [preview, view] = useState<{ index: number; uri: string }>();
  const [files] = useState(previewFiles);
  const resume = useRef<ResumePoint | undefined>(undefined);
  const [resuming, setResuming] = useState(false);
  const [approved, approve] = useState(false);
  const [result, setResult] = useState<LinkResult>();
  const [selected, select] = useState<number[]>([]);
  const [progress, show] = useState("");
  const [error, report] = useState("");
  const [count, setCount] = useState(0);
  const current = useRef("");
  const mounted = useRef(true);
  const committing = useRef(false);
  function cancel() {
    if (committing.current) return;
    const id = current.current;
    current.current = "";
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
      files.clear();
      resume.current = undefined;
    };
  }, [files]);
  async function run(previewIndex?: number) {
    const client = api;
    if (
      current.current ||
      progress ||
      !approved ||
      !transcription ||
      !analysis ||
      !client?.transcribe ||
      !client.analyzeMoments ||
      !native?.youtubeAudio
    )
      return;
    const id = "ytai-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    current.current = id;
    const active = () => current.current === id;
    report("");
    setStep(0);
    try {
      if (!result) {
        setResuming(!!resume.current);
        const output = await analyzeLink(
          { ref: video, transcription, analysis, target, limit },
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
              show(message);
              setStep(stage);
            },
            audio: () => native.youtubeAudio!(id, video.providerVideoId),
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
        select(output.items.map((_, i) => i));
      } else {
        const get = (m: LinkResult["items"][number]) =>
          native.fetchYoutube(id, video.providerVideoId, m.start, m.end);
        if (previewIndex !== undefined) {
          show("Menyiapkan pratinjau klip " + (previewIndex + 1) + "…");
          const uri = await files.prepare(
            result,
            previewIndex,
            () => get(result.items[previewIndex]),
            () => !active(),
          );
          if (!active()) throw new FlowError("cancelled");
          view({ index: previewIndex, uri });
          return;
        }
        await importMoments(result, selected, {
          stopped: () => !active(),
          get: (m, i) => {
            show("Mengambil klip " + (i + 1) + "/" + selected.length + "…");
            return files.take(selected[i], () => get(m));
          },
          remove: removeClip,
          save: async (sql, params) => {
            committing.current = true;
            show("Menyimpan proyek…");
            await db.runAsync(sql, params);
          },
        });
        files.clear();
        projectsChanged();
        if (mounted.current) setCount(selected.length);
      }
    } catch (e) {
      if (mounted.current) {
        if (active() && e instanceof FlowError && e.message === "speechCredit")
          report(
            "Transkripsi · " +
              transcription?.model +
              " meminta kredit (402). Analisis teks belum dimulai. Cek kuota audio atau pilih penyedia lain.",
          );
        else if (
          active() &&
          e instanceof FlowError &&
          e.message === "analysisCredit"
        )
          report(
            "Analisis teks · " +
              analysis?.model +
              " ditolak (402). Periksa kuota atau pilih model Gratis.",
          );
        else report(problem(active() ? e : new FlowError("cancelled")));
        if (!result) approve(false);
      }
    } finally {
      committing.current = false;
      current.current = "";
      if (mounted.current) show("");
    }
  }
  if (count)
    return (
      <>
        <Text style={s.title}>{count} proyek diimpor</Text>
        <Text style={s.hint}>
          Klip dan subtitle sudah bisa diedit di tab Proyek.
        </Text>
        <Button active label="Selesai" onPress={done} />
      </>
    );
  if (progress)
    return (
      <>
        <Processing step={step} message={progress} resuming={resuming} />
        <Text style={s.hint}>
          {result
            ? "Tetap buka Ngeklip sampai klip siap."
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
        <CandidateVideo uri={preview.uri} />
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
      {result ? (
        <>
          <Text style={s.hint}>
            {result.items.length} momen · Target {result.plan.target} detik ·{" "}
            {selected.length} dipilih
          </Text>
          <Text style={s.hint}>
            Pratinjau mengambil potongan video dan memakai kuota. Klip yang
            sudah tersedia dipakai kembali saat impor.
          </Text>
          <Button
            label={
              selected.length === result.items.length
                ? "Kosongkan pilihan"
                : "Pilih semua"
            }
            onPress={() =>
              select(
                selected.length === result.items.length
                  ? []
                  : result.items.map((_, i) => i),
              )
            }
          />
          {result.items.map((m, i) => (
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
                <Text style={{ color: colors.accent }}>{m.score}/100</Text> ·{" "}
                {m.hook}
              </Text>
              <Text style={s.time}>
                {clock(m.start)} – {clock(m.end)}
              </Text>
              <Text style={s.hint}>{m.reason}</Text>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                <Button
                  label="Pratinjau"
                  icon="play"
                  onPress={() => void run(i)}
                />
                <Button
                  active={selected.includes(i)}
                  label={selected.includes(i) ? "Dipilih" : "Pilih"}
                  onPress={() => toggle(i)}
                />
              </View>
            </View>
          ))}
          <EstimateCard estimate={result.estimate} />
          <Text style={s.hint}>
            Setiap pilihan disimpan sebagai proyek terpisah dengan subtitle
            otomatis.
          </Text>
          <Button
            label={"Impor jadi proyek (" + selected.length + ")"}
            active
            disabled={!selected.length}
            onPress={() => void run()}
          />
        </>
      ) : !native?.youtubeAudio || !api?.transcribe || !api.analyzeMoments ? (
        <Text style={s.hint}>
          Perbarui aplikasi Android agar dapat menganalisis tautan.
        </Text>
      ) : !transcription || !analysis || !momentDestination(analysis) ? (
        <Text style={s.hint}>
          Pilih model Transkripsi dan Analisis momen beserta kunci di Pengaturan
          → Penyedia AI.
        </Text>
      ) : (
        <>
          <MomentOptions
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
              ? "Transkrip masih tersedia selama layar ini terbuka. Coba lagi tanpa mengirim ulang audio. Mengubah pilihan akan mengulang analisis teks."
              : "Ngeklip mengambil audio lengkap dari YouTube. Batas video 1 jam dan audio 128 MB. Salinan sementara dihapus setelah transkripsi."}
          </Text>
          <EstimateCard
            sample
            estimate={sampleEstimate(transcription, analysis)}
            resuming={!!resume.current}
          />
          {!resume.current && (
            <Text style={s.hint}>
              Transkripsi audio dapat memakai kredit meski analisis teks gratis.
            </Text>
          )}
          {transcription.audioChat && (
            <Text style={s.hint}>{audioNotice(transcription.model)}</Text>
          )}
          <Text style={s.label}>Audio · {transcription.model}</Text>
          <Text style={s.hint}>{speechDestination(transcription)}</Text>
          <Text style={s.label}>Transkrip dan waktu · {analysis.model}</Text>
          <Text style={s.hint}>{momentDestination(analysis)}</Text>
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
              ini serta mengirim audio dan transkrip ke penyedia AI di atas.
            </Text>
          </View>
          <Button
            active
            label={
              resume.current ? "Setuju dan lanjutkan" : "Setuju dan analisis"
            }
            disabled={!approved}
            onPress={() => void run()}
          />
        </>
      )}
      {!!error && <Text style={s.error}>{error}</Text>}
      <Button label={result ? "Tutup tanpa impor" : "Kembali"} onPress={back} />
    </>
  );
}
