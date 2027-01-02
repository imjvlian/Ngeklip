import { mediaQueue, waitingForMedia } from "../media-queue";
import { CandidateVideo } from "./youtube-preview";
import { YoutubeAiPanel } from "./youtube-ai-panel";
import { useAccount } from "../account";
import { requireOptionalNativeModule } from "expo";
import type { ProjectDocument } from "../clip";
import { localFile } from "../gallery";
import { clipErrors, downloadClips, type Result } from "../youtube-clips";
import { detectFacecam } from "../facecam-import";
import { fetch } from "expo/fetch";
import { useEffect, useRef, useState } from "react";
import { Alert, Image, Keyboard, Text, TextInput, View } from "react-native";
import {
  resolveYouTube,
  checkCapability,
  type AuthorizedMediaCapability,
  parseTimestamp,
  validateRanges,
  vodErrors,
  VodError,
  youtubeProvider,
  type LocalSelection,
  type VODMetadata,
  type VODReference,
} from "../vod";
import { Button, useAppearance } from "./ui";
import { useContent } from "../content-store";

const engine = requireOptionalNativeModule<{
  supportsYtDlp?: boolean;
  fetchYoutube: (
    id: string,
    video: string,
    start: number,
    end: number,
  ) => Promise<Result>;
  cancelYoutube: (id: string) => Promise<boolean>;
}>("NativeVideo");
const provider = youtubeProvider(fetch);
export function YouTubeSource({
  done,
  openDownload,
  pick,
  gallery,
  busy,
  initialUrl,
}: {
  done: () => void;
  openDownload: (doc: ProjectDocument) => void;
  pick: (s: LocalSelection) => void;
  gallery: () => void;
  busy: boolean;
  initialUrl: string;
}) {
  const { s, colors } = useAppearance();
  const analysisEnabled = useContent((c) => c.youtubeAnalysis);
  const identity = useAccount((a) =>
    a.ready ? (a.user?.id ?? "guest") : "loading",
  );
  const [preview, setPreview] = useState<number>();
  const [analysisVideo, analyze] = useState<VODReference>();
  const [url, setUrl] = useState(initialUrl);
  const [ref, setRef] = useState<VODReference>();
  const [metadata, setMetadata] = useState<VODMetadata>();
  const [capability, setCapability] = useState<AuthorizedMediaCapability>();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [rows, setRows] = useState([{ start: "00:00", end: "" }]);
  const job = useRef("");
  const mounted = useRef(true);
  const [progress, setProgress] = useState("");
  const [downloadError, setDownloadError] = useState("");
  function cancel() {
    const id = job.current;
    job.current = "";
    if (id) void engine?.cancelYoutube(id).catch(() => {});
  }
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      cancel();
    };
  }, []);
  async function download(snapshot: LocalSelection, title: string) {
    if (!engine?.supportsYtDlp || job.current || !mounted.current) return;
    const id = "vod-" + Date.now() + "-" + Math.random().toString(36).slice(2);
    job.current = id;
    setDownloadError("");
    let release: (() => void) | undefined;
    try {
      release = await mediaQueue.acquire(
        () => mounted.current && job.current === id,
        () => setProgress(waitingForMedia),
      );
      if (!release || job.current !== id) return;
      const project = await downloadClips(
        snapshot,
        title,
        async (i) => {
          const range = snapshot.ranges[i];
          setProgress(
            "Mengambil rentang " +
              (i + 1) +
              " dari " +
              snapshot.ranges.length +
              "…",
          );
          return engine.fetchYoutube(
            id,
            snapshot.ref.providerVideoId,
            range.startMs,
            range.endMs,
          );
        },
        (uri) => {
          const file = localFile(uri);
          if (file.exists) file.delete();
        },
        () => job.current !== id,
      );
      setProgress("Memeriksa facecam di perangkat…");
      const prepared = await detectFacecam(project);
      if (!mounted.current || job.current !== id) {
        for (const clip of [project, ...(project.clips ?? [])]) {
          const file = localFile(clip.uri);
          if (file.exists) file.delete();
        }
        return;
      }
      openDownload(prepared);
    } catch (e) {
      const message = e instanceof Error ? e.message : "";
      if (mounted.current)
        setDownloadError(
          Object.values(clipErrors).includes(message)
            ? message
            : clipErrors.failed,
        );
    } finally {
      release?.();
      if (job.current === id) job.current = "";
      if (mounted.current) setProgress("");
    }
  }
  function confirmDownload(snapshot: LocalSelection) {
    const title = metadata?.title ?? "YouTube " + snapshot.ref.providerVideoId;
    Alert.alert(
      "Ambil klip dari YouTube?",
      title +
        "\n\nDengan memilih ‘Saya punya izin’, saya menyatakan memiliki hak atau izin untuk mengambil dan membuat klip video ini. HP akan menghubungi YouTube tanpa login. Klip disimpan dalam proyek. Pengambilan klip dapat memakai kuota internet tambahan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Saya punya izin",
          onPress: () => void download(snapshot, title),
        },
      ],
    );
  }
  const request = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      request.current?.abort();
      request.current = null;
    },
    [],
  );
  function reset(next: string) {
    request.current?.abort();
    request.current = null;
    setUrl(next);
    setDownloadError("");
    setRef(undefined);
    setMetadata(undefined);
    setCapability(undefined);
    setLoading(false);
    setError("");
    setRows([{ start: "00:00", end: "" }]);
  }
  async function inspect() {
    if (request.current) return;
    Keyboard.dismiss();
    setError("");
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const video = await provider.resolve(url);
      if (request.current !== controller) return;
      const cap = await provider.getMediaCapability(video);
      if (request.current !== controller) return;
      setCapability(cap);
      setRef(video);
      const data = await provider.getMetadata(video, controller.signal);
      if (request.current === controller) setMetadata(data);
    } catch (e) {
      if (request.current === controller)
        setError(e instanceof VodError ? e.message : vodErrors.metadata);
    } finally {
      clearTimeout(timer);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }
  const ranges = () => {
    const result = rows.map((r) => ({
      startMs: parseTimestamp(r.start),
      endMs: parseTimestamp(r.end),
    }));
    return validateRanges(result, metadata?.durationMs);
  };
  let selection: LocalSelection | undefined;
  let problem = "";
  if (ref)
    try {
      selection = { ref, ranges: ranges() };
    } catch {
      problem = vodErrors.range;
    }
  let accessMessage = vodErrors.disabled;
  if (selection && capability) {
    try {
      checkCapability(
        selection.ref,
        capability,
        selection.ranges,
        metadata?.durationMs,
      );
    } catch (e) {
      if (e instanceof VodError) accessMessage = e.message;
    }
  }
  if (preview !== undefined && selection?.ranges[preview]) {
    const range = selection.ranges[preview];
    return (
      <>
        <Text style={s.label}>Pratinjau rentang {preview + 1}</Text>
        <CandidateVideo
          video={selection.ref}
          start={range.startMs}
          end={range.endMs}
        />
        <Button
          label="Kembali ke rentang"
          onPress={() => setPreview(undefined)}
        />
      </>
    );
  }
  if (analysisVideo)
    return (
      <YoutubeAiPanel
        key={identity + "/" + analysisVideo.providerVideoId}
        video={analysisVideo}
        back={() => analyze(undefined)}
        done={done}
      />
    );
  if (progress)
    return (
      <>
        <Text style={s.label} accessibilityLiveRegion="polite">
          {progress}
        </Text>
        <Text style={s.hint}>
          Biarkan Ngeklip terbuka sampai selesai. Menutup panel akan membatalkan
          pengambilan.
        </Text>
        <Button label="Batalkan pengambilan" onPress={cancel} />
      </>
    );
  return (
    <>
      <Text style={s.hint}>
        Tempel tautan video atau rekaman siaran publik. Untuk file MP4 langsung,
        gunakan Tautan.
      </Text>
      <TextInput
        accessibilityLabel="Tautan YouTube"
        placeholder="https://youtu.be/…"
        placeholderTextColor={colors.muted}
        value={url}
        onChangeText={reset}
        style={s.input}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="url"
        maxLength={2048}
        onSubmitEditing={() => void inspect()}
      />
      {!!error && (
        <Text accessibilityRole="alert" style={s.error}>
          {error}
        </Text>
      )}
      {engine?.supportsYtDlp && !analysisEnabled && (
        <Text style={s.hint}>
          Analisis AI sedang dijeda. Ketuk Periksa tautan untuk memilih bagian
          video sendiri.
        </Text>
      )}
      {engine?.supportsYtDlp && analysisEnabled && (
        <Button
          active
          icon="sparkles"
          label="Analisis dengan AI"
          disabled={!url.trim() || busy || loading}
          onPress={() => {
            Keyboard.dismiss();
            try {
              analyze(resolveYouTube(url));
              setError("");
            } catch {
              setError(vodErrors.url);
            }
          }}
        />
      )}
      <Text style={s.hint}>
        Saat diperiksa, hanya tautan video tanpa parameter pelacakan yang
        dikirim ke YouTube untuk membaca metadata.
      </Text>
      <Button
        label={
          loading ? "Memeriksa…" : error ? "Periksa lagi" : "Periksa tautan"
        }
        active={!ref && !engine?.supportsYtDlp}
        disabled={busy || loading || !url.trim()}
        onPress={() => void inspect()}
      />

      {ref && (
        <>
          <View style={s.row}>
            {metadata?.thumbnailUrl && (
              <Image
                source={{ uri: metadata.thumbnailUrl }}
                style={{ width: 96, height: 54, borderRadius: 8 }}
              />
            )}
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={s.label}>
                {metadata?.title ?? "YouTube · " + ref.providerVideoId}
              </Text>
              {metadata?.channelName && (
                <Text style={s.hint}>{metadata.channelName}</Text>
              )}
            </View>
          </View>
          <Text style={s.label}>Rentang klip</Text>
          <Text style={s.hint}>
            Gunakan menit:detik atau jam:menit:detik. Contoh 01:05.500. Durasi
            diperiksa saat video dibuka.
          </Text>
          {rows.map((row, i) => (
            <View key={i} style={{ gap: 6 }}>
              <View style={s.row}>
                {(["start", "end"] as const).map((field) => (
                  <View key={field} style={{ flex: 1, gap: 4 }}>
                    <Text style={s.hint}>
                      {field === "start" ? "Mulai" : "Akhir"} {i + 1}
                    </Text>
                    <TextInput
                      value={row[field]}
                      accessibilityLabel={
                        (field === "start" ? "Mulai " : "Akhir ") + (i + 1)
                      }
                      maxLength={16}
                      style={s.input}
                      placeholder={field === "start" ? "00:00" : "00:30"}
                      placeholderTextColor={colors.muted}
                      autoCorrect={false}
                      onChangeText={(v) =>
                        setRows((old) =>
                          old.map((r, j) =>
                            i === j ? { ...r, [field]: v } : r,
                          ),
                        )
                      }
                    />
                  </View>
                ))}
              </View>
              {selection && (
                <Button
                  label={"Pratinjau rentang " + (i + 1)}
                  icon="play"
                  onPress={() => setPreview(i)}
                />
              )}
              {rows.length > 1 && (
                <Button
                  label={"Hapus rentang " + (i + 1)}
                  onPress={() => setRows(rows.filter((_, j) => i !== j))}
                />
              )}
            </View>
          ))}
          {!!problem && rows.every((r) => r.start && r.end) && (
            <Text style={s.error}>{problem}</Text>
          )}
          <Button
            label="Tambah rentang"
            disabled={!selection || rows.length >= 64}
            onPress={() =>
              setRows([...rows, { start: rows[rows.length - 1].end, end: "" }])
            }
          />
          {selection && (
            <Text style={s.label}>
              {selection.ranges.length} rentang ·{" "}
              {(
                selection.ranges.reduce((n, r) => n + r.endMs - r.startMs, 0) /
                1000
              ).toLocaleString("id-ID")}{" "}
              detik
            </Text>
          )}
          {engine?.supportsYtDlp && (
            <>
              <Text style={s.label}>Ambil dari YouTube</Text>
              <Text style={s.hint}>
                Video publik hingga 720p. Maksimal 13 rentang, masing-masing
                sampai 5 menit. Akses dapat dibatasi oleh YouTube.
              </Text>
              <Button
                label="Ambil dan buka di editor"
                active
                icon="download-outline"
                disabled={!selection || loading || busy}
                onPress={() => {
                  if (selection) confirmDownload(selection);
                }}
              />
              {!!downloadError && (
                <Text accessibilityRole="alert" style={s.error}>
                  {downloadError}
                </Text>
              )}
            </>
          )}
          <Text style={s.hint}>
            {!engine?.supportsYtDlp && accessMessage} Jika punya file lengkap
            yang boleh kamu edit, pilih MP4 dengan waktu yang sama. Rentang akan
            digabung sesuai urutan. Tautan tanpa parameter pelacakan disimpan
            dalam proyek.
          </Text>
          <Button
            icon="images-outline"
            active={!engine?.supportsYtDlp}
            disabled={!selection || busy}
            label="Terapkan rentang ke MP4 galeri"
            onPress={() => {
              if (selection) pick(selection);
            }}
          />
        </>
      )}
      <Button
        label="Impor biasa dari galeri"
        disabled={busy}
        onPress={gallery}
      />
    </>
  );
}
