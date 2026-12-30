import { ScrollView, Text, View } from "react-native";
import {
  channels,
  neutral,
  presets,
  type Channel,
  type Grade,
} from "../color-grade";
import type { ProjectDocument } from "../clip";
import { clipOffset } from "../video-layers";
import { canGrade } from "./color-video";
import { Adjust, type Target } from "./video-layers";
import { Button, useAppearance } from "./ui";

const labels: Record<Channel, string> = {
  brightness: "Kecerahan",
  contrast: "Kontras",
  saturation: "Saturasi",
  exposure: "Eksposur",
  temperature: "Suhu",
  tint: "Tint",
  highlights: "Sorotan",
  shadows: "Bayangan",
};
type Props = {
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  target: Target;
  select: (target: Target) => void;
  seek: (ms: number) => void;
};

export function ColorPanel({ doc, change, target, select, seek }: Props) {
  const { s } = useAppearance();
  if (!canGrade)
    return (
      <Text style={s.hint}>
        Gunakan APK Android Ngeklip terbaru untuk melihat dan mengekspor filter
        warna.
      </Text>
    );
  const { clips = [], pip = [] } = doc;
  const { group, index } = target;
  const selected = group === "primary" ? undefined : doc[group]?.[index];
  const grade = (selected ?? doc).grade ?? neutral;
  function update(next?: Grade) {
    if (selected && group === "clips")
      change({
        clips: clips.map((c, i) => (i === index ? { ...c, grade: next } : c)),
      });
    else if (selected && group === "pip")
      change({
        pip: pip.map((c, i) => (i === index ? { ...c, grade: next } : c)),
      });
    else change({ grade: next });
  }
  return (
    <>
      <Text style={s.label}>Warna video</Text>
      {(clips.length > 0 || pip.length > 0) && (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          <Button
            label="Utama"
            active={!selected}
            onPress={() => {
              select({ group: "primary", index: 0 });
              seek(0);
            }}
          />
          {clips.map((c, i) => (
            <Button
              key={"clip" + i}
              label={"Klip " + (i + 1)}
              active={selected === c}
              onPress={() => {
                select({ group: "clips", index: i });
                seek(clipOffset(doc, i));
              }}
            />
          ))}
          {pip.map((c, i) => (
            <Button
              key={"pip" + i}
              label={"PiP " + (i + 1)}
              active={selected === c}
              onPress={() => {
                select({ group: "pip", index: i });
                seek(c.offset);
              }}
            />
          ))}
        </ScrollView>
      )}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
        {presets.map((preset) => (
          <Button
            key={preset}
            label={preset}
            active={grade.preset === preset}
            onPress={() => update({ ...grade, preset })}
          />
        ))}
      </View>
      {grade.preset !== "Asli" && (
        <Adjust
          title="Intensitas filter"
          value={grade.intensity}
          min={0}
          max={100}
          step={5}
          show={(v) => v + "%"}
          apply={(intensity) => update({ ...grade, intensity })}
        />
      )}
      <Text style={s.hint}>
        Koreksi manual tetap berlaku saat filter diganti.
      </Text>
      {channels.map((key) => (
        <Adjust
          key={key}
          title={labels[key]}
          value={grade.adjustments[key] ?? 0}
          min={-100}
          max={100}
          step={5}
          show={(v) =>
            (v > 0 ? "+" : "") +
            (key === "exposure" ? (v / 50).toFixed(1) + " EV" : v)
          }
          apply={(v) =>
            update({
              ...grade,
              adjustments: { ...grade.adjustments, [key]: v },
            })
          }
        />
      ))}
      <Button
        label="Atur ulang warna"
        icon="refresh-outline"
        onPress={() => update()}
      />
    </>
  );
}
