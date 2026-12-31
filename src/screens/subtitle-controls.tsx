import { useMemo, useState } from "react";
import {
  checkReading,
  manualConflicts,
  maxCps,
  maxLine,
} from "../subtitle-quality";
import { Alert, Text, TextInput, View } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { buildSubtitles, adjustCue } from "../subtitles";
import type { Cue } from "../transcript";
import { CaptionControls } from "./caption-controls";
import { Button, useAppearance } from "./ui";

export function SubtitleControls({
  doc,
  change,
  seek,
  pause,
  timeline,
  duration,
  index,
  setIndex,
  onGallery,
}: {
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  seek: (ms: number) => void;
  pause: () => void;
  timeline?: string;
  duration?: number;
  index: number;
  setIndex: (index: number) => void;
  onGallery?: () => void;
}) {
  const { s, colors } = useAppearance();
  const [style, showStyle] = useState(false);
  const { transcript, subtitles: track } = doc;
  const i = Math.min(index, (track?.cues.length ?? 1) - 1);
  const cue = track?.cues[i];
  const review = useMemo(
    () =>
      track ? checkReading(track.cues, manualConflicts(doc, track)) : undefined,
    [doc, track],
  );
  const flagged = review?.indices ?? [];
  const nextIssue = flagged.find((n) => n > i) ?? flagged[0];
  const warnings = review?.issues.get(i);
  const stale =
    track && (track.timeline !== timeline || track.duration !== duration);
  const ready =
    transcript &&
    transcript.timeline === timeline &&
    transcript.duration === duration;
  if (!track && !ready) return null;
  function generate() {
    if (!transcript || !ready) return;
    try {
      const next = buildSubtitles(transcript);
      if(!track&&doc.subtitleDefaults)Object.assign(next,doc.subtitleDefaults);
      if (track) {
        next.style = track.style;
        next.animation = track.animation;
      }
      change({ subtitles: next });
      setIndex(0);
      pause();
      seek(next.cues[0][0]);
    } catch {
      Alert.alert(
        "Waktu subtitle tidak valid",
        "Periksa segmen yang terlalu pendek atau bertumpuk. Transkrip tetap tersimpan.",
      );
    }
  }
  function update(row: Cue) {
    if (!track) return;
    const cues = track.cues.slice();
    cues[i] = row;
    change({ subtitles: { ...track, cues } });
  }
  function jump(n: number) {
    if (!track) return;
    pause();
    setIndex(n);
    seek(track.cues[n][0]);
  }
  return (
    <>
      <Text style={s.label}>Auto Caption</Text>
      {ready && (
        <Button
          active={!track}
          label={track ? "Buat ulang subtitle" : "Buat subtitle dari transkrip"}
          onPress={() =>
            track
              ? Alert.alert(
                  "Buat ulang subtitle?",
                  "Koreksi teks dan waktu akan diganti. Gaya tetap sama.",
                  [
                    { text: "Batal" },
                    { text: "Buat ulang", onPress: generate },
                  ],
                )
              : generate()
          }
        />
      )}
      {stale && (
        <Text style={s.error}>
          Waktu video berubah. Subtitle disembunyikan. Buat ulang dari transkrip
          terbaru atau hapus sebelum ekspor.
        </Text>
      )}
      {track && cue && !stale && (
        <>
          <View style={s.row}>
            <Text style={[s.label, { flex: 1 }]}>
              {flagged.length
                ? flagged.length + " subtitle perlu dicek"
                : "Tidak ada peringatan baca"}
            </Text>
            {!!flagged.length && (
              <Button
                label={nextIssue === i ? "Lihat waktu" : "Cek berikutnya"}
                onPress={() => jump(nextIssue)}
              />
            )}
          </View>
          {warnings && (
            <Text style={s.hint} accessibilityLiveRegion="polite">
              {warnings
                .map((w) =>
                  w === "Cepat"
                    ? "Lebih dari " + maxCps + " karakter/detik"
                    : w === "Panjang"
                      ? "Lebih dari dua baris atau " +
                        maxLine +
                        " karakter sebaris"
                      : w === "Bertumpuk"
                        ? "Waktu subtitle bertumpuk"
                        : "Periksa posisi teks manual di area yang sama",
                )
                .join(" · ")}
            </Text>
          )}
          {onGallery && (
            <Button
              active
              label="Galeri gaya dan animasi"
              icon="color-palette-outline"
              onPress={() => {
                jump(i);
                onGallery();
              }}
            />
          )}
          <Text style={s.hint}>
            Subtitle {i + 1} dari {track.cues.length} · Koreksi tidak mengubah
            transkrip.
          </Text>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Sebelumnya"
              disabled={!i}
              onPress={() => jump(i - 1)}
            />
            <Button label="Lihat" onPress={() => jump(i)} />
            <Button
              label="Berikutnya"
              disabled={i + 1 >= track.cues.length}
              onPress={() => jump(i + 1)}
            />
          </View>
          <TextInput
            style={s.input}
            accessibilityLabel="Teks subtitle"
            multiline
            maxLength={80}
            value={cue[2]}
            placeholder="Kosongkan untuk menyembunyikan"
            placeholderTextColor={colors.muted}
            onFocus={() => jump(i)}
            onChangeText={(text) => update([cue[0], cue[1], text])}
          />
          {([0, 1] as const).map((edge) => (
            <View style={[s.row, { flexWrap: "wrap" }]} key={edge}>
              <Text style={s.time}>
                {edge ? "Akhir" : "Mulai"} {clock(cue[edge])}
              </Text>
              {[-100, 100].map((delta) => {
                const next = adjustCue(track, i, edge, delta);
                return (
                  <Button
                    key={delta}
                    label={(delta > 0 ? "+" : "") + delta + " ms"}
                    disabled={cue[edge] === next[edge]}
                    onPress={() => {
                      pause();
                      update(next);
                      seek(edge ? next[1] - 1 : next[0]);
                    }}
                  />
                );
              })}
            </View>
          ))}
          <Button
            label="Gaya semua subtitle"
            active={style}
            onPress={() => showStyle(!style)}
          />
          {style && (
            <CaptionControls
              styleOnly
              doc={{ ...track.style, caption: "" }}
              change={(patch) =>
                change({
                  subtitles: { ...track, style: { ...track.style, ...patch } },
                })
              }
            />
          )}
        </>
      )}
      {track && (
        <Button
          label="Hapus subtitle"
          onPress={() =>
            Alert.alert(
              "Hapus semua subtitle?",
              "Transkrip dan teks manual tetap tersimpan.",
              [
                { text: "Batal" },
                {
                  text: "Hapus",
                  style: "destructive",
                  onPress: () => change({ subtitles: undefined }),
                },
              ],
            )
          }
        />
      )}
    </>
  );
}
