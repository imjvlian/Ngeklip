import { userMessage } from "../user-message";
import type { Section } from "../editor-groups";
import { alignJoins, beatCuts, visibleBeats } from "../beats";
import { useEffect, useMemo, useRef, useState } from "react";
import { previewClock } from "../preview-sync";
import { Text, View } from "react-native";
import { useVideoPlayer, type VideoPlayer } from "expo-video";
import { useEvent } from "expo";
import { clock, type ProjectDocument } from "../clip";
import {
  audioSource,
  analyzeBeats,
  importAudio,
  deleteAudio,
  supportsExtraction,
} from "../audio-files";
import {
  trackLength,
  defaults,
  audioTracks,
  withTracks,
  MAX_TRACKS,
  trackGain,
  type Audio,
  sourceGain,
  type Levels,
  type Track,
} from "../audio";
import { outputDuration } from "../video-layers";
import { Button, useAppearance } from "./ui";
import { VoiceRecorder } from "./voice-recorder";
import { AudioLibrary } from "./creator-library";
import { canProcessSound, filtered, SoundPreview } from "./sound-preview";
import { soundClock } from "../sound-clock";
import { dry, soundPresets, type SoundPreset, type Sound } from "../audio";

function TrackPlayer({
  audio,
  track,
  time,
  playing,
  duration,
}: {
  audio: Audio;
  track: Track;
  time: number;
  playing: boolean;
  duration: number;
}) {
  const [uri] = useState(() => audioSource(track.uri));
  const player = useVideoPlayer(uri, (p) => {
    p.audioMixingMode = "mixWithOthers";
    p.bufferOptions = {
      preferredForwardBufferDuration: 4,
      maxBufferBytes: 2097152,
    };
  });
  const initialStatus = useMemo(() => ({ status: player.status }), [player]);
  const { status } = useEvent(player, "statusChange", initialStatus);
  const sync = useMemo(previewClock, [player]);
  const gain = trackGain(audio, track, time, duration);
  useEffect(() => {
    player.volume = gain;
  }, [player, gain]);
  const elapsed = time - track.start;
  const length = Math.min(trackLength(track), duration - track.start);
  const target = Math.max(0, elapsed) + (track.inPoint ?? 0);
  const active = playing && elapsed >= 0 && elapsed < length && !track.muted;
  useEffect(() => {
    const position = target / 1000;
    if (!active || !uri || status !== "readyToPlay") sync.reset();
    if (!uri || !active) {
      if (player.playing) player.pause();
      if (
        uri &&
        status === "readyToPlay" &&
        Math.abs(player.currentTime - position) > 0.1
      )
        player.currentTime = position;
      return;
    }
    if (status !== "readyToPlay" || !sync.due(target, 1, performance.now()))
      return;
    const running = player.playing;
    if (Math.abs(player.currentTime - position) > (running ? 0.18 : 0.03))
      player.currentTime = position;
    if (!running) player.play();
  }, [player, active, target, sync, status, uri]);
  return null;
}
export function AudioPreview({
  player,
  doc,
  time,
  playing,
}: {
  player: VideoPlayer;
  doc: ProjectDocument;
  time: number;
  playing: boolean;
}) {
  const duration = outputDuration(doc);
  const gain = sourceGain(doc.audio, time, duration);
  const source = filtered(doc.audio?.source) ? soundClock(doc, time) : null;
  const volume = source ? 0 : gain;
  useEffect(() => {
    player.volume = volume;
  }, [player, volume]);
  const audio = doc.audio;
  if (!audio) return null;
  // Prepare shortly before each entry without holding decoders for distant clips.
  return (
    <>
      {source && (
        <SoundPreview
          key={source.uri}
          slot="video"
          {...source}
          gain={gain}
          levels={audio.source}
          playing={playing && time < duration}
        />
      )}
      {audioTracks(audio).map((track) =>
        !track.muted &&
        track.volume > 0 &&
        track.start < duration &&
        time >= track.start - 1000 &&
        time < track.start + trackLength(track) &&
        time < duration ? (
          filtered(track) ? (
            <SoundPreview
              key={track.uri}
              slot={track.uri}
              uri={track.uri}
              rate={1}
              gain={trackGain(audio, track, time, duration)}
              position={(track.inPoint ?? 0) + Math.max(0, time - track.start)}
              playing={playing && time >= track.start}
              levels={track}
            />
          ) : (
            <TrackPlayer
              key={track.uri}
              audio={audio}
              track={track}
              time={time}
              duration={duration}
              playing={playing}
            />
          )
        ) : null,
      )}
    </>
  );
}

function Mixer({
  value,
  update,
}: {
  value: Levels;
  update: (patch: Partial<Levels>) => void;
}) {
  const { s } = useAppearance();
  const volume = Math.round(value.volume * 100);
  const fx = value.sound ?? dry;
  function setSound(patch: Partial<Sound>) {
    const next = { ...fx, ...patch };
    update({
      sound: next.preset === "clean" && next.noise === "off" ? undefined : next,
    });
  }
  return (
    <>
      <View style={s.row}>
        <Button
          label="−10%"
          disabled={!volume}
          onPress={() => update({ volume: Math.max(0, volume - 10) / 100 })}
        />
        <Button
          label={value.muted ? "Bisu" : volume + "%"}
          icon={value.muted ? "volume-mute" : "volume-high"}
          active={!value.muted}
          onPress={() => update({ muted: !value.muted })}
        />
        <Button
          label="+10%"
          disabled={volume >= 100}
          onPress={() => update({ volume: Math.min(100, volume + 10) / 100 })}
        />
      </View>
      <Text style={s.label}>Efek audio</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(Object.keys(soundPresets) as SoundPreset[]).map((preset) => (
          <Button
            key={preset}
            label={soundPresets[preset]}
            active={preset === fx.preset}
            onPress={() => setSound({ preset })}
          />
        ))}
      </View>
      {fx.preset !== "clean" && (
        <View style={[s.row, { flexWrap: "wrap" }]}>
          <Text style={s.hint}>Intensitas</Text>
          {[0, 25, 50, 75, 100].map((pct) => (
            <Button
              key={pct}
              label={pct + "%"}
              active={fx.mix === pct / 100}
              onPress={() => setSound({ mix: pct / 100 })}
            />
          ))}
        </View>
      )}
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Text style={s.hint}>Redam bising</Text>
        {(["off", "soft", "strong"] as const).map((noise, i) => (
          <Button
            key={noise}
            label={["Mati", "Ringan", "Kuat"][i]}
            active={noise === fx.noise}
            onPress={() => setSound({ noise })}
          />
        ))}
      </View>
      {!canProcessSound ? (
        <Text style={s.hint}>
          Perbarui Ngeklip untuk mendengar dan mengekspor efek audio.
        </Text>
      ) : (
        fx.noise !== "off" && (
          <Text style={s.hint}>
            Meredam dengung rendah dan bising saat jeda. Pilih Ringan bila suara
            pelan ikut melemah.
          </Text>
        )
      )}
      {(["fadeIn", "fadeOut"] as const).map((key) => (
        <View key={key} style={[s.row, { flexWrap: "wrap" }]}>
          <Text style={s.hint}>
            {key === "fadeIn" ? "Fade in" : "Fade out"}
          </Text>
          {[0, 500, 1000, 2000, 5000].map((ms) => (
            <Button
              key={ms}
              label={ms / 1000 + "s"}
              active={value[key] === ms}
              onPress={() => update({ [key]: ms })}
            />
          ))}
        </View>
      ))}
    </>
  );
}

type Props = {
  section: Section;
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  onImport: (uri: string) => void;
  pause: () => void;
  seek: (ms: number) => void;
  current: () => number;
  selectedUri?: string;
  onSelect: (uri: string) => void;
};
export function AudioPanel({
  section,
  doc,
  change,
  pause,
  onImport,
  seek,
  current,
  selectedUri,
  onSelect,
}: Props) {
  const { s, colors } = useAppearance();
  const [busy, setBusy] = useState(false);
  const recordingStart = useRef(0);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const audio: Audio = doc.audio ?? { source: defaults };
  const tracks = audioTracks(audio);
  const track = tracks.find((t) => t.uri === selectedUri);
  const full = tracks.length >= MAX_TRACKS;
  const duration = outputDuration(doc);
  const [every, setEvery] = useState<1 | 2 | 4>(1);
  const beats = visibleBeats(track, duration);
  const cuts = beatCuts(doc, beats, every);
  const joins = alignJoins(doc, beats);
  const latest = useRef({ audio, duration });
  latest.current = { audio, duration };
  function updateTrack(patch: Partial<Track>) {
    if (!track) return;
    const mix = latest.current.audio;
    const items = audioTracks(mix);
    if (!items.some((t) => t.uri === track.uri)) return;
    change({
      audio: withTracks(
        mix,
        items.map((t) => (t.uri === track.uri ? { ...t, ...patch } : t)),
      ),
    });
  }
  function addTrack(added: Track, at: number, replace?: string) {
    const { audio: mix, duration: total } = latest.current;
    const items = audioTracks(mix);
    if (
      !mounted.current ||
      (replace
        ? !items.some((t) => t.uri === replace)
        : items.length >= MAX_TRACKS)
    ) {
      deleteAudio(added.uri);
      if (mounted.current) setError("Trek berubah. Coba tambahkan audio lagi.");
      return;
    }
    const previous = items.find((t) => t.uri === replace);
    const entry = {
      ...added,
      ...(previous && {
        kind: previous.kind,
        sound: previous.sound,
        volume: previous.volume,
        muted: previous.muted,
        fadeIn: previous.fadeIn,
        fadeOut: previous.fadeOut,
      }),
      start: Math.max(0, Math.min(total - 1, Math.round(at))),
    };
    const next = replace
      ? items.map((t) => (t.uri === replace ? entry : t))
      : [...items, entry];
    onImport(entry.uri);
    change({ audio: withTracks(mix, next) });
    onSelect(entry.uri);
    seek(entry.start);
  }
  function handleRecording(active: boolean) {
    if (!active) return;
    pause();
    setError("");
    recordingStart.current = current();
  }
  async function pick(extract: boolean, replace?: Track) {
    if (busy || (full && !replace)) return;
    pause();
    setBusy(true);
    setError("");
    try {
      const added = await importAudio(extract);
      if (!added) return;
      addTrack(added, replace?.start ?? 0, replace?.uri);
    } catch {
      if (mounted.current)
        setError(
          "Audio tidak dapat dibuka. Periksa trek suara, format dan ruang kosong.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function detect() {
    if (!track || busy) return;
    pause();
    setBusy(true);
    setError("");
    try {
      const values = await analyzeBeats(track.uri);
      if (mounted.current) {
        updateTrack({
          beats: values.filter((t) => t < track.duration),
          beatsHidden: false,
        });
      }
    } catch (e) {
      if (mounted.current)
        setError(
          userMessage(e, "Ketukan tidak dapat dibaca. Periksa salinan audio."),
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function shift(ms: number) {
    if (!track) return;
    const start = Math.min(duration - 1, Math.max(0, ms));
    updateTrack({ start });
    seek(start);
  }
  return (
    <>
      {section === "Tambah" && (
        <>
          <Text style={s.label}>
            Trek tambahan · {tracks.length}/{MAX_TRACKS}
          </Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Impor musik"
              icon="musical-notes-outline"
              disabled={busy || full}
              onPress={() => pick(false)}
            />
            <Button
              label="Ekstrak dari video"
              disabled={busy || full || !supportsExtraction}
              onPress={() => pick(true)}
            />
          </View>
          <AudioLibrary
            disabled={busy || full}
            pause={pause}
            add={(track) => addTrack(track, current())}
          />
          <VoiceRecorder
            disabled={busy || full}
            onBusy={handleRecording}
            onRecorded={(added) => addTrack(added, recordingStart.current)}
          />
          {full && (
            <Text style={s.hint}>Hapus satu trek untuk menambah audio.</Text>
          )}
          {!supportsExtraction && (
            <Text style={s.hint}>
              Ekstraksi dan bentuk gelombang memerlukan aplikasi Android
              Ngeklip.
            </Text>
          )}
        </>
      )}
      {track?.origin && <Text style={s.hint}>Sumber · {track.origin}</Text>}
      {busy && <Text style={s.hint}>Membaca audio…</Text>}
      {!!error && <Text style={s.error}>{error}</Text>}
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          label="Audio video"
          active={!track}
          onPress={() => onSelect("")}
        />
        {tracks.map((item, index) => (
          <Button
            key={item.uri}
            icon={
              item.muted
                ? "volume-mute"
                : item.kind === "voice"
                  ? "mic"
                  : "musical-notes"
            }
            label={
              String(index + 1) +
              " · " +
              (item.name.length > 15 ? item.name.slice(0, 14) + "…" : item.name)
            }
            active={track === item}
            onPress={() => onSelect(item.uri)}
          />
        ))}
      </View>
      {section === "Mixer" && (
        <>
          {tracks.some((item) => item.kind === "voice") && (
            <>
              <Button
                label={audio.ducking ? "Ducking aktif" : "Aktifkan ducking"}
                active={!!audio.ducking}
                onPress={() =>
                  change({ audio: { ...audio, ducking: !audio.ducking } })
                }
              />
              <Text style={s.hint}>
                Turunkan musik dan audio video ke 30% dari volumenya selama trek
                narasi diputar.
              </Text>
            </>
          )}
          {!track && (
            <Mixer
              value={audio.source}
              update={(patch) =>
                change({
                  audio: { ...audio, source: { ...audio.source, ...patch } },
                })
              }
            />
          )}
        </>
      )}
      {track && (
        <>
          <Text style={s.label} numberOfLines={2}>
            {track.name}
          </Text>
          {section === "Mixer" && (
            <>
              <View style={s.row}>
                <Button
                  label="Musik"
                  active={track.kind !== "voice"}
                  onPress={() => updateTrack({ kind: "music" })}
                />
                <Button
                  label="Narasi"
                  active={track.kind === "voice"}
                  onPress={() => updateTrack({ kind: "voice" })}
                />
              </View>
            </>
          )}
          {section === "Waktu" && (
            <>
              {track.peaks.length > 0 && (
                <View
                  style={{
                    height: 48,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 2,
                  }}
                >
                  {track.peaks.map((peak, i) => (
                    <View
                      key={i}
                      style={{
                        height: Math.max(2, peak * 46),
                        flex: 1,
                        backgroundColor: colors.accent,
                        opacity:
                          ((i + 1) * track.duration) / track.peaks.length <=
                            (track.inPoint ?? 0) ||
                          (i * track.duration) / track.peaks.length >=
                            (track.outPoint ?? track.duration)
                            ? 0.2
                            : 1,
                        borderRadius: 2,
                      }}
                    />
                  ))}
                </View>
              )}
              <Text style={s.hint}>
                Mulai {clock(track.start)} · Durasi {clock(trackLength(track))}
              </Text>
              {(track.inPoint !== undefined ||
                track.outPoint !== undefined) && (
                <Button
                  label="Pulihkan potongan audio"
                  onPress={() => {
                    updateTrack({ inPoint: undefined, outPoint: undefined });
                    seek(track.start);
                  }}
                />
              )}
              {track.start >= duration && (
                <Text style={s.error}>
                  Trek berada di luar klip. Atur ulang waktu mulai.
                </Text>
              )}
              <View style={[s.row, { flexWrap: "wrap" }]}>
                {[-1000, -100, 100, 1000].map((delta) => (
                  <Button
                    key={delta}
                    label={(delta > 0 ? "+" : "") + delta / 1000 + "s"}
                    onPress={() => shift(track.start + delta)}
                  />
                ))}
              </View>
            </>
          )}
          {section === "Mixer" && (
            <>
              <Mixer value={track} update={updateTrack} />
            </>
          )}
          {section === "Beat" && (
            <>
              <Text style={s.label}>Beat Sync</Text>
              {track.beats === undefined ? (
                <Button
                  label="Deteksi ketukan"
                  disabled={busy}
                  onPress={detect}
                />
              ) : !track.beats.length ? (
                <Text style={s.hint}>
                  Tidak ada ketukan yang cukup jelas pada trek ini.
                </Text>
              ) : (
                <>
                  <Button
                    label={
                      track.beatsHidden
                        ? "Tampilkan ketukan"
                        : "Sembunyikan ketukan"
                    }
                    active={!track.beatsHidden}
                    onPress={() =>
                      updateTrack({ beatsHidden: !track.beatsHidden })
                    }
                  />
                  {track.beats.length === 20000 && (
                    <Text style={s.hint}>
                      Hanya 20.000 ketukan pertama yang disimpan.
                    </Text>
                  )}
                  {!track.beatsHidden && (
                    <>
                      <Text style={s.hint}>
                        {beats.length} ketukan dalam hasil. Aktifkan magnet
                        untuk menarik tepi klip ke penanda ketukan.
                      </Text>
                      {beats.length > 0 && (
                        <>
                          <View style={[s.row, { flexWrap: "wrap" }]}>
                            {([1, 2, 4] as const).map((n) => (
                              <Button
                                key={n}
                                label={n + " ketuk"}
                                active={every === n}
                                onPress={() => setEvery(n)}
                              />
                            ))}
                          </View>
                          <Button
                            label={
                              "Bagi video utama · " + cuts.count + " titik"
                            }
                            disabled={!cuts.count}
                            onPress={() => {
                              pause();
                              change({ segments: cuts.segments });
                            }}
                          />
                          <Text style={s.hint}>
                            Mulai dari ketukan pertama dalam hasil. Durasi video
                            tetap.
                            {cuts.truncated ? " Batas 64 bagian tercapai." : ""}
                          </Text>
                          {!!doc.clips?.length && (
                            <>
                              <Button
                                label={
                                  "Selaraskan " + joins.count + " sambungan"
                                }
                                disabled={!joins.count}
                                onPress={() => {
                                  pause();
                                  change(joins.patch);
                                  seek(0);
                                }}
                              />
                              <Text style={s.hint}>
                                Pangkas akhir klip hingga 0,5 detik agar klip
                                berikutnya mulai pada ketukan sebelumnya. Durasi
                                hasil akan berkurang.
                              </Text>
                            </>
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              )}
            </>
          )}
          {section === "Waktu" && (
            <>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                <Button label="Mulai dari nol" onPress={() => shift(0)} />
                <Button
                  label="Mulai di kursor"
                  onPress={() => shift(Math.round(current()))}
                />
                <Button
                  label="Ganti audio"
                  disabled={busy}
                  onPress={() => pick(false, track)}
                />
                <Button
                  label="Ganti dari video"
                  disabled={busy || !supportsExtraction}
                  onPress={() => pick(true, track)}
                />
                <Button
                  label="Hapus trek"
                  disabled={busy}
                  onPress={() => {
                    const next = tracks.filter(
                      (item) => item.uri !== track.uri,
                    );
                    change({ audio: withTracks(audio, next) });
                    onSelect(next[0]?.uri ?? "");
                  }}
                />
              </View>
            </>
          )}
        </>
      )}
    </>
  );
}
