import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { appliedLook, looks, previewPlan, withLook } from "../subtitle-gallery";
import { subtitleFrame } from "../subtitle-animation";
import type { Cue } from "../transcript";
import type { Subtitles } from "../subtitles";
import { Button, useAppearance } from "./ui";

function Sample({
  doc,
  track,
  cue,
}: {
  doc: ProjectDocument;
  track: Subtitles;
  cue: Cue;
}) {
  const { InteractiveText } =
    require("./interactive-text") as typeof import("./interactive-text");
  const plan = useMemo(
    () => previewPlan(doc, track, cue),
    [track, cue, doc.transcript],
  );
  const [elapsed, setElapsed] = useState(0);
  const [width, setWidth] = useState(280);
  const length = cue[1] - cue[0];
  useEffect(() => {
    const start = Date.now();
    const timer = setInterval(() => {
      const dt = Date.now() - start;
      if (dt >= length) {
        clearInterval(timer);
        setElapsed(Math.floor(length / 2));
      } else setElapsed(dt);
    }, 50);
    return () => clearInterval(timer);
  }, [length]);
  const frame = plan && subtitleFrame(plan, cue, 0, cue[0] + elapsed);
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{
        backgroundColor: "#211C34",
        overflow: "hidden",
        borderRadius: 12,
        height: 104,
      }}
    >
      <InteractiveText
        width={width}
        height={Math.min((width * 16) / 9, 330)}
        frame={frame}
        doc={{
          ...track.style,
          caption: frame?.caption ?? cue[2],
          x: 0.5,
          y: 0.5,
          rotation: 0,
          scale: 1,
        }}
      />
    </View>
  );
}

export function SubtitleGallery({
  doc,
  track,
  cue,
  apply,
}: {
  doc: ProjectDocument;
  track: Subtitles;
  cue: Cue;
  apply: (track: Subtitles) => void;
}) {
  const { s, colors } = useAppearance();
  const current = useMemo(() => appliedLook(track), [track]);
  const [look, select] = useState(current ?? looks[0]);
  const [revision, replay] = useState(0);
  const next = useMemo(() => withLook(track, look), [track, look]);
  const applied = current === look;
  return (
    <>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 8 }}
      >
        {looks.map((p) => {
          const active = look === p;
          return (
            <Pressable
              key={p.name}
              accessibilityRole="radio"
              accessibilityLabel={p.name}
              accessibilityState={{ checked: active }}
              onPress={() => {
                select(p);
                replay((n) => n + 1);
              }}
              style={{
                backgroundColor: "#211C34",
                borderRadius: 12,
                borderWidth: 2,
                borderColor: active ? colors.accent : "transparent",
                padding: 8,
                alignItems: "center",
                width: 134,
                gap: 3,
              }}
            >
              <Text
                style={{
                  fontSize: 15,
                  textAlign: "center",
                  fontFamily: p.style.font,
                  fontWeight: "900",
                  color: p.style.color ?? p.motion.accent ?? "#FFFFFF",
                  backgroundColor: p.style.background ? "#000C" : "transparent",
                  paddingHorizontal: 4,
                }}
                numberOfLines={2}
              >
                {cue[2]}
              </Text>
              <Text
                style={{ color: "#FFFFFF", fontSize: 12, fontWeight: "600" }}
              >
                {p.name}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <Sample key={cue[0] + "-" + revision} doc={doc} track={next} cue={cue} />
      <View style={s.row}>
        <Button
          icon="refresh-outline"
          label="Ulang"
          onPress={() => replay((n) => n + 1)}
        />
        <Button
          active
          label={applied ? "Sudah diterapkan" : "Terapkan semua"}
          disabled={applied}
          onPress={() => apply(next)}
        />
      </View>
      <Text style={s.hint}>
        {clock(cue[0])} · {look.name} · Posisi dan skala subtitle tetap.
      </Text>
    </>
  );
}
