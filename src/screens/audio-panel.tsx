import { alignJoins, beatCuts, visibleBeats } from "../beats";
import { useEffect, useRef, useState } from "react";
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
  gain,
  sourceGain,
  type Levels,
  type Track,
} from "../audio";
import { outputDuration } from "../video-layers";
import { Button, useAppearance } from "./ui";

function TrackPlayer({
  track,
  time,
  playing,
  duration,
}: {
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
  const { status } = useEvent(player, "statusChange", {
    status: player.status,
  });
  useEffect(() => {
    const elapsed = time - track.start;
    const length = Math.min(trackLength(track), duration - track.start);
    if (!uri || !playing || elapsed < 0 || elapsed >= length || track.muted) {
      if (player.playing) player.pause();
      return;
    }
    if (status !== "readyToPlay") return;
    player.volume = gain(track, elapsed, length);
    const position = (elapsed + (track.inPoint ?? 0)) / 1000;
    if (!player.playing || Math.abs(player.currentTime - position) > 0.22)
      player.currentTime = position;
    if (!player.playing) player.play();
  }, [player, track, time, playing, duration, status, uri]);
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
  const volume = sourceGain(doc.audio, time, duration);
  useEffect(() => {
    player.volume = volume;
  }, [player, volume]);
  const track = doc.audio?.track;
  return track && !track.muted ? (
    <TrackPlayer
      key={track.uri}
      track={track}
      time={time}
      duration={duration}
      playing={playing}
    />
  ) : null;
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
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  onImport: (uri: string) => void;
  pause: () => void;
  seek: (ms: number) => void;
};
export function AudioPanel({ doc, change, pause, onImport, seek }: Props) {
  const { s, colors } = useAppearance();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const audio = doc.audio ?? { source: defaults };
  const track = audio.track;
  const duration = outputDuration(doc);
  const [every, setEvery] = useState<1 | 2 | 4>(1);
  const beats = visibleBeats(track, duration);
  const cuts = beatCuts(doc, beats, every);
  const joins = alignJoins(doc, beats);
  const latest = useRef(audio);
  latest.current = audio;
  async function pick(extract: boolean) {
    if (busy) return;
    pause();
    setBusy(true);
    setError("");
    try {
      const added = await importAudio(extract);
      if (!added) return;
      if (!mounted.current) {
        deleteAudio(added.uri);
        return;
      }
      onImport(added.uri);
      change({ audio: { ...latest.current, track: added } });
      seek(0);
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
      const current = latest.current.track;
      if (mounted.current && current?.uri === track.uri) {
        change({
          audio: {
            ...latest.current,
            track: {
              ...current,
              beats: values.filter((t) => t < current.duration),
              beatsHidden: false,
            },
          },
        });
      }
    } catch (e) {
      if (mounted.current)
        setError(
          e instanceof Error && e.message.startsWith("Perbarui")
            ? e.message
            : "Ketukan tidak dapat dibaca. Periksa salinan audio.",
        );
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  function shift(ms: number) {
    if (!track) return;
    const start = Math.min(duration - 1, Math.max(0, ms));
    change({ audio: { ...audio, track: { ...track, start } } });
    seek(start);
  }
  return (
    <>
      <Text style={s.label}>Audio video</Text>
      <Mixer
        value={audio.source}
        update={(patch) =>
          change({ audio: { ...audio, source: { ...audio.source, ...patch } } })
        }
      />
      <Text style={s.label}>
        {track ? "Ganti trek tambahan" : "Trek tambahan"}
      </Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          label="Impor musik"
          icon="musical-notes-outline"
          disabled={busy}
          onPress={() => pick(false)}
        />
        <Button
          label="Ekstrak dari video"
          disabled={busy || !supportsExtraction}
          onPress={() => pick(true)}
        />
      </View>
      {!supportsExtraction && (
        <Text style={s.hint}>
          Ekstraksi dan bentuk gelombang memerlukan aplikasi Android Ngeklip.
        </Text>
      )}
      {busy && <Text style={s.hint}>Membaca audio…</Text>}
      {!!error && <Text style={s.error}>{error}</Text>}
      {track && (
        <>
          <Text style={s.label} numberOfLines={2}>
            {track.name}
          </Text>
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
          <Text style={s.label}>Beat Sync</Text>
          {track.beats === undefined ? (
            <Button label="Deteksi ketukan" disabled={busy} onPress={detect} />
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
                  change({
                    audio: {
                      ...audio,
                      track: { ...track, beatsHidden: !track.beatsHidden },
                    },
                  })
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
                    {beats.length} ketukan dalam hasil. Aktifkan magnet untuk
                    menarik tepi klip ke penanda ketukan.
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
                        label={"Bagi video utama · " + cuts.count + " titik"}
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
                            label={"Selaraskan " + joins.count + " sambungan"}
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
          {(track.inPoint !== undefined || track.outPoint !== undefined) && (
            <Button
              label="Pulihkan potongan musik"
              onPress={() => {
                change({
                  audio: {
                    ...audio,
                    track: {
                      ...track,
                      inPoint: undefined,
                      outPoint: undefined,
                    },
                  },
                });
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
          <Mixer
            value={track}
            update={(patch) =>
              change({ audio: { ...audio, track: { ...track, ...patch } } })
            }
          />
          <View style={s.row}>
            <Button label="Mulai dari nol" onPress={() => shift(0)} />
            <Button
              label="Hapus trek"
              onPress={() => change({ audio: { source: audio.source } })}
            />
          </View>
        </>
      )}
    </>
  );
}
