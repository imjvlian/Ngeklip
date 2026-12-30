import { useMemo, useState } from "react";
import { View, Text, TextInput, Pressable, Alert } from "react-native";
import Storage from "expo-sqlite/kv-store";
import { z } from "zod";
import {
  effects,
  initialAnimation,
  animationSchema,
  subtitleBeats,
  type Animation,
} from "../subtitle-animation";
import { currentSubtitles } from "../subtitles";
import { subtitleStyleSchema, type ProjectDocument } from "../clip";
import { Button, useAppearance } from "./ui";

const names: Record<Animation["effect"], string> = {
  pop: "Pop",
  bounce: "Pantul",
  type: "Ketik",
  up: "Geser naik",
  down: "Geser turun",
  zoomIn: "Perbesar",
  zoomOut: "Perkecil",
  fade: "Pudar",
  glow: "Neon",
  beat: "Ketukan",
  highlight: "Sorot kata",
  karaoke: "Karaoke",
};
const looks = [
  {
    name: "Kata emas",
    effect: "highlight",
    accent: "#FFD057",
    size: 20,
    background: false,
    stroke: true,
  },
  {
    name: "Pop tebal",
    effect: "pop",
    accent: "#FF76B5",
    size: 24,
    background: true,
    stroke: false,
  },
  {
    name: "Neon ungu",
    effect: "glow",
    accent: "#CD9BFF",
    size: 16,
    background: false,
    stroke: false,
  },
] as const;
const key = "subtitle-motion-v1";
const savedSchema = z
  .array(
    z.object({
      name: z.string().trim().min(1).max(32),
      animation: animationSchema,
      style: subtitleStyleSchema,
    }),
  )
  .max(30);
type Saved = z.infer<typeof savedSchema>;
function read(): Saved {
  try {
    return savedSchema.parse(JSON.parse(Storage.getItemSync(key) ?? "[]"));
  } catch {
    return [];
  }
}
export function SubtitleAnimations({
  doc,
  change,
  ai,
  play,
}: {
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  ai: () => void;
  play: (ms: number) => void;
}) {
  const { s, colors } = useAppearance();
  const [tab, open] = useState("Preset");
  const [name, rename] = useState("");
  const [saved, setSaved] = useState(read);
  const track = useMemo(() => currentSubtitles(doc), [doc]);
  const beats = useMemo(
    () => subtitleBeats(doc),
    [doc.audio, doc.subtitles?.duration],
  );
  if (!track)
    return (
      <>
        <Text style={s.label}>Animasi subtitle</Text>
        <Text style={s.hint}>
          {doc.subtitles
            ? "Waktu video berubah. Buat ulang subtitle dari transkrip terbaru."
            : "Buat subtitle dari transkrip di AI → Auto Caption untuk menerapkan animasi."}
        </Text>
        <Button active label="Buka AI" icon="sparkles-outline" onPress={ai} />
      </>
    );
  const animation = track.animation;
  const word =
    animation?.effect === "karaoke" || animation?.effect === "highlight";
  const first = track.cues.find((c) => c[2].trim());
  const update = (value?: Animation) =>
    change({ subtitles: { ...track, animation: value } });
  const style = track.style;
  function store(list: Saved) {
    try {
      Storage.setItemSync(key, JSON.stringify(savedSchema.parse(list)));
      setSaved(list);
      rename("");
    } catch {
      Alert.alert(
        "Preset tidak tersimpan",
        "Periksa ruang penyimpanan. Maksimal 30 preset.",
      );
    }
  }
  function save() {
    if (!animation || !name.trim()) return;
    const label = name.trim();
    const rest = saved.filter((v) => v.name !== label);
    const write = () => store([{ name: label, animation, style }, ...rest]);
    if (rest.length === saved.length) write();
    else
      Alert.alert("Ganti preset " + label + "?", undefined, [
        { text: "Batal" },
        { text: "Ganti", onPress: write },
      ]);
  }
  const row = [s.row, { flexWrap: "wrap" as const, gap: 6 }];
  return (
    <>
      <View style={row}>
        <Text style={[s.label, { flex: 1 }]}>
          Subtitle · {animation ? names[animation.effect] : "Statis"}
        </Text>
        <Button
          icon="play"
          label="Coba"
          disabled={!first}
          onPress={() => first && play(first[0])}
        />
      </View>
      <View style={row}>
        {["Preset", "Gaya", "Atur", "Milikku"].map((t) => (
          <Button
            key={t}
            label={t}
            active={tab === t}
            onPress={() => open(t)}
          />
        ))}
      </View>
      {tab === "Preset" ? (
        <>
          <View style={row}>
            <Button
              label="Statis"
              active={!animation}
              onPress={() => update()}
            />
            {effects.map((effect) => (
              <Button
                key={effect}
                label={names[effect]}
                active={animation?.effect === effect}
                disabled={effect === "beat" && !beats.length}
                onPress={() =>
                  update({ ...(animation ?? initialAnimation), effect })
                }
              />
            ))}
          </View>
          <Text style={s.hint}>
            Berlaku untuk semua subtitle. Ketukan memakai trek bersuara pertama
            dengan penanda aktif di Audio → Beat.
          </Text>
        </>
      ) : tab === "Gaya" ? (
        <>
          <Text style={s.hint}>
            Kombinasi gaya dan animasi untuk semua subtitle. Posisi teks tetap.
          </Text>
          <View style={row}>
            {looks.map(({ name, effect, accent, size, background, stroke }) => (
              <Button
                key={name}
                label={name}
                onPress={() =>
                  change({
                    subtitles: {
                      ...track,
                      animation: { ...initialAnimation, effect, accent },
                      style: {
                        ...track.style,
                        font: "sans-serif",
                        color: "#FFFFFF",
                        shadow: false,
                        size,
                        background,
                        stroke,
                      },
                    },
                  })
                }
              />
            ))}
          </View>
        </>
      ) : tab === "Atur" ? (
        !animation ? (
          <Text style={s.hint}>
            Pilih animasi di Preset untuk mengatur gerak atau warna.
          </Text>
        ) : (
          <>
            {!word && (
              <>
                <Text style={s.label}>Durasi gerak</Text>
                <View style={row}>
                  {[200, 400, 700, 1000].map((duration) => (
                    <Button
                      key={duration}
                      label={duration + " ms"}
                      active={duration === animation.duration}
                      onPress={() => update({ ...animation, duration })}
                    />
                  ))}
                </View>
                {animation.effect !== "type" && animation.effect !== "fade" && (
                  <>
                    <Text style={s.label}>Intensitas</Text>
                    <View style={row}>
                      {[0.25, 0.5, 0.75, 1].map((intensity) => (
                        <Button
                          key={intensity}
                          label={intensity * 100 + "%"}
                          active={intensity === animation.intensity}
                          onPress={() => update({ ...animation, intensity })}
                        />
                      ))}
                    </View>
                  </>
                )}
                <Text style={s.label}>Kurva gerak</Text>
                <View style={row}>
                  {(["linear", "out", "smooth"] as const).map((easing, i) => (
                    <Button
                      key={easing}
                      label={["Linear", "Melambat", "Halus"][i]}
                      active={easing === animation.easing}
                      onPress={() => update({ ...animation, easing })}
                    />
                  ))}
                </View>
              </>
            )}
            {(word || animation.effect === "glow") && (
              <>
                <Text style={s.label}>Warna aksen</Text>
                <View style={row}>
                  {animationSchema.shape.accent.options.map((accent, i) => (
                    <Pressable
                      accessibilityRole="radio"
                      accessibilityState={{
                        checked: accent === animation.accent,
                      }}
                      accessibilityLabel={
                        ["Merah muda", "Emas", "Ungu", "Persik"][i]
                      }
                      key={accent}
                      onPress={() => update({ ...animation, accent })}
                      style={{
                        width: 44,
                        height: 44,
                        backgroundColor: accent,
                        borderColor: colors.text,
                        borderWidth: accent === animation.accent ? 3 : 0,
                        borderRadius: 22,
                      }}
                    />
                  ))}
                </View>
              </>
            )}
          </>
        )
      ) : (
        <>
          <TextInput
            placeholder="Nama preset animasi"
            placeholderTextColor={colors.muted}
            value={name}
            onChangeText={rename}
            maxLength={32}
            style={s.input}
          />
          <Button
            label="Simpan gaya dan animasi"
            active
            disabled={!animation || !name.trim()}
            onPress={save}
          />
          <Text style={s.hint}>
            Gaya dan animasi disimpan di perangkat tanpa teks atau video.
          </Text>
          {saved.map((p) => (
            <View key={p.name} style={row}>
              <Button
                label={p.name}
                disabled={p.animation.effect === "beat" && !beats.length}
                onPress={() =>
                  change({
                    subtitles: {
                      ...track,
                      animation: p.animation,
                      style: p.style,
                    },
                  })
                }
              />
              <Button
                label="Hapus"
                onPress={() =>
                  Alert.alert("Hapus preset " + p.name + "?", undefined, [
                    { text: "Batal" },
                    {
                      text: "Hapus",
                      style: "destructive",
                      onPress: () => store(saved.filter((v) => v !== p)),
                    },
                  ])
                }
              />
            </View>
          ))}
        </>
      )}
      {word && (
        <Text style={s.hint}>
          Waktu mengikuti transkrip per kata jika cocok. Untuk teks yang berubah
          atau transkrip per segmen, durasi frasa dibagi rata.
        </Text>
      )}
      {animation?.effect === "beat" && !beats.length && (
        <Text style={s.error}>
          Deteksi ketukan di Audio → Beat agar animasi bergerak.
        </Text>
      )}
    </>
  );
}
