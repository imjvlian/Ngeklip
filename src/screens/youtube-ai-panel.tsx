import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import Storage from "expo-sqlite/kv-store";
import { useSQLiteContext } from "expo-sqlite";
import { useEffect, useRef, useState } from "react";
import { AppState, Switch, Text, View } from "react-native";
import { api, errors } from "../ai-client";
import { clock } from "../clip";
import { localFile } from "../gallery";
import { modelPreferenceKey, readModels } from "../model-preferences";
import { momentDestination } from "../moments";
import { destination } from "../transcript";
import type { VODReference } from "../vod";
import {
  analyzeLink,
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
  const { s } = useAppearance();
  const db = useSQLiteContext();
  const [{ transcription, analysis }] = useState(preferences);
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
    };
  }, []);
  async function run() {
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
    try {
      if (!result) {
        const output = await analyzeLink(
          { ref: video, transcription, analysis, target: 30, limit: 3 },
          approved,
          {
            statuses: () => client.statuses(),
            customStatus: (p) => client.customStatus(p),
            models: (p, t) => client.models(p, t),
            transcribe: (spec) => client.transcribe!(spec),
            analyzeMoments: (spec) => client.analyzeMoments!(spec),
          },
          {
            id,
            active,
            progress: show,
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
        setResult(output);
        select(output.items.map((_, i) => i));
      } else {
        await importMoments(result, selected, {
          stopped: () => !active(),
          get: (m, i) => {
            show("Mengambil klip " + (i + 1) + "/" + selected.length + "…");
            return native.fetchYoutube(
              id,
              video.providerVideoId,
              m.start,
              m.end,
            );
          },
          remove: (uri) => {
            const file = localFile(uri);
            if (file.exists) file.delete();
          },
          save: async (sql, params) => {
            committing.current = true;
            show("Menyimpan proyek…");
            await db.runAsync(sql, params);
          },
        });
        projectsChanged();
        if (mounted.current) setCount(selected.length);
      }
    } catch (e) {
      if (mounted.current) {
        report(problem(active() ? e : new FlowError("cancelled")));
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
        <Text accessibilityLiveRegion="polite" style={s.label}>
          {progress}
        </Text>
        <Text style={s.hint}>
          Tetap buka Ngeklip. Permintaan yang terkirim mungkin tetap ditagih
          jika dibatalkan.
        </Text>
        <Button
          label="Batalkan"
          disabled={committing.current}
          onPress={cancel}
        />
      </>
    );
  return (
    <>
      <Text style={s.label}>
        {result ? "Pilih momen" : "Izin klip dan analisis AI"}
      </Text>
      <Text style={s.hint}>{video.canonicalUrl}</Text>
      {result ? (
        <>
          {result.items.map((m, i) => (
            <View style={s.card} key={i}>
              <Text style={s.label}>
                {m.score}/100 · {m.hook}
              </Text>
              <Text style={s.time}>
                {clock(m.start)} – {clock(m.end)}
              </Text>
              <Text style={s.hint}>{m.reason}</Text>
              <Button
                active={selected.includes(i)}
                label={selected.includes(i) ? "Dipilih" : "Pilih"}
                onPress={() =>
                  select((old) =>
                    old.includes(i) ? old.filter((n) => n !== i) : [...old, i],
                  )
                }
              />
            </View>
          ))}
          <Text style={s.hint}>
            Setiap klip akan diambil dari YouTube dan disimpan sebagai proyek
            terpisah dengan subtitle otomatis.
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
          Perbarui Ngeklip untuk Android untuk analisis tautan.
        </Text>
      ) : !transcription || !analysis || !momentDestination(analysis) ? (
        <Text style={s.hint}>
          Pilih model Transkripsi dan Analisis momen beserta kunci di Pengaturan
          → Penyedia AI.
        </Text>
      ) : (
        <>
          <Text style={s.hint}>
            Ngeklip mengambil audio lengkap dari YouTube untuk mencari hingga 3
            momen sekitar 30 detik. Batas video 1 jam dan audio 128 MB. Salinan
            audio sementara dihapus setelah transkripsi.
          </Text>
          <Text style={s.label}>Audio · {transcription.model}</Text>
          <Text style={s.hint}>{destination(transcription.provider)}</Text>
          <Text style={s.label}>Transkrip dan waktu · {analysis.model}</Text>
          <Text style={s.hint}>{momentDestination(analysis)}</Text>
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
            label="Setuju dan analisis"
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
