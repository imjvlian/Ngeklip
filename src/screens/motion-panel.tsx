import { useMemo, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import {
  edgeNames,
  loopNames,
  motionBeats,
  type LayerMotion,
} from "../layer-motion";
import { trackRows } from "../tracks";
import { outputDuration } from "../video-layers";
import { textLayers, layerPatch } from "../presets";
import { Button, useAppearance } from "./ui";
import { Adjust } from "./video-layers";

const phases = { enter: "Masuk", exit: "Keluar", loop: "Ulang" };
type Phase = keyof typeof phases;
type Props = {
  target: string;
  choose: (target: string) => void;
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  seek: (ms: number) => void;
  play: (ms: number) => void;
  pause: () => void;
};
export function MotionPanel({
  doc,
  change,
  seek,
  play,
  pause,
  target,
  choose,
}: Props) {
  const { s } = useAppearance();
  const [phase, setPhase] = useState<Phase>("enter");
  const total = outputDuration(doc);
  const options = useMemo(
    () =>
      trackRows(doc)
        .flat()
        .filter(
          (b) =>
            ["primary", "clips", "pip", "images", "text"].includes(b.group) &&
            b.start < total,
        ),
    [doc, total],
  );
  const current =
    options.find((b) => b.group + b.index === target) ?? options[0];
  const { group, index, start } = current;
  const end = Math.min(total, current.end);
  const rows = textLayers(doc);
  const motion = (
    group === "text"
      ? rows[index]
      : group === "clips" || group === "pip" || group === "images"
        ? doc[group]?.[index]
        : doc
  )?.layerMotion;
  const value = motion?.[phase];
  const names = phase === "loop" ? loopNames : edgeNames;
  const beats = useMemo(() => motionBeats(doc), [doc]);
  const first = beats.find((b) => b >= start && b < end);
  function apply(item: LayerMotion[Phase]) {
    pause();
    const next = { ...motion, [phase]: item };
    const layerMotion = next.enter || next.exit || next.loop ? next : undefined;
    const update = <T extends object>(v: T, i: number) =>
      i === index ? { ...v, layerMotion } : v;
    if (group === "text") change(layerPatch(rows.map(update)));
    else if (group === "clips") change({ clips: doc.clips?.map(update) });
    else if (group === "pip") change({ pip: doc.pip?.map(update) });
    else if (group === "images") change({ images: doc.images?.map(update) });
    else change({ layerMotion });
    seek(
      phase === "exit"
        ? Math.max(start, end - 100)
        : phase === "loop" && item?.kind === "beat"
          ? (first ?? start)
          : start,
    );
  }
  return (
    <>
      <Text style={s.label}>
        Pilih lapisan · {clock(start)} – {clock(end)}
      </Text>
      <ScrollView horizontal contentContainerStyle={{ gap: 6 }}>
        {options.map((b) => (
          <Button
            key={b.group + b.index}
            label={b.label.slice(0, 22)}
            active={b === current}
            onPress={() => {
              pause();
              choose(b.group + b.index);
              seek(b.start);
            }}
          />
        ))}
      </ScrollView>
      <View style={s.row}>
        {(Object.keys(phases) as Phase[]).map((key) => (
          <Button
            key={key}
            label={phases[key] + (motion?.[key] ? " ✓" : "")}
            active={key === phase}
            onPress={() => setPhase(key)}
          />
        ))}
      </View>
      <View style={[s.row, { flexWrap: "wrap", gap: 6 }]}>
        <Button
          label="Tanpa"
          active={!value}
          onPress={() => apply(undefined)}
        />
        {Object.entries(names).map(([kind, label]) => (
          <Button
            key={kind}
            label={
              phase === "exit" && kind === "rise"
                ? "Ke bawah"
                : phase === "exit" && kind === "fall"
                  ? "Ke atas"
                  : label
            }
            active={value?.kind === kind}
            disabled={kind === "beat" && first === undefined}
            onPress={() =>
              apply({
                kind: kind as keyof typeof edgeNames | keyof typeof loopNames,
                intensity: value?.intensity ?? 1,
                duration:
                  kind === "beat"
                    ? 300
                    : (value?.duration ?? (phase === "loop" ? 1200 : 400)),
              })
            }
          />
        ))}
      </View>
      {phase === "loop" && (
        <Text style={s.hint}>
          {first === undefined
            ? "Untuk Ketukan, deteksi dan tampilkan beat di Audio → Beat pada trek aktif dalam rentang lapisan ini."
            : "Ketukan mengikuti penanda trek aktif pertama yang memiliki beat."}
        </Text>
      )}
      {value && (
        <>
          <Adjust
            title={
              phase === "loop" && value.kind !== "beat" ? "Periode" : "Durasi"
            }
            value={value.duration}
            min={100}
            max={3000}
            step={100}
            show={(v) => (v / 1000).toFixed(1) + " dtk"}
            apply={(duration) => apply({ ...value, duration })}
          />
          <Adjust
            title="Intensitas"
            value={value.intensity}
            min={0.1}
            max={1}
            step={0.1}
            apply={(intensity) => apply({ ...value, intensity })}
          />
          <Button
            label="Putar animasi"
            icon="play-outline"
            onPress={() =>
              play(
                phase === "exit"
                  ? Math.max(start, end - value.duration - 200)
                  : value.kind === "beat"
                    ? Math.max(start, (first ?? start) - 200)
                    : start,
              )
            }
          />
        </>
      )}
    </>
  );
}
