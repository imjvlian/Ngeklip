import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { VideoPlayer, VideoThumbnail } from "expo-video";
import { memo, useEffect, useRef, useState } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";
import { clock, demo, localSource, type ProjectDocument } from "../clip";
import {
  dragTarget,
  dragTime,
  sampleTimes,
  type DragTarget,
} from "../timeline";
import { brand, useAppearance } from "./ui";

const gutter = 20;
const height = 54;

const Frames = memo(function Frames({
  player,
  duration,
  enabled,
}: {
  player: VideoPlayer;
  duration: number;
  enabled: boolean;
}) {
  const [frames, setFrames] = useState<VideoThumbnail[]>([]);
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    const held: VideoThumbnail[] = [];
    async function load() {
      const times = sampleTimes(duration);
      for (let i = 0; i < times.length && active; i += 2) {
        const batch = await player.generateThumbnailsAsync(
          times.slice(i, i + 2),
          { maxWidth: 144, maxHeight: 144 },
        );
        if (!active) {
          batch.forEach((frame) => frame.release());
          return;
        }
        held.push(...batch);
      }
      if (active) setFrames([...held]);
    }
    load().catch(() => {
      if (active) held.splice(0).forEach((frame) => frame.release());
    });
    return () => {
      active = false;
      held.forEach((frame) => frame.release());
    };
  }, [player, duration, enabled]);
  return (
    <LinearGradient
      style={[StyleSheet.absoluteFill, { flexDirection: "row" }]}
      colors={brand.gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 0 }}
    >
      {frames.length
        ? frames.map((frame, i) => (
            <Image
              key={i}
              source={frame}
              contentFit="cover"
              cachePolicy="none"
              style={{ flex: 1, height: "100%" }}
            />
          ))
        : Array.from({ length: 16 }, (_, i) => (
            <View
              key={i}
              style={{
                flex: 1,
                borderRightWidth: 1,
                borderRightColor: "#ffffff44",
                marginVertical: i % 4 ? 20 : 12,
              }}
            />
          ))}
    </LinearGradient>
  );
});

type Props = {
  player: VideoPlayer;
  doc: ProjectDocument;
  now: number;
  trim: boolean;
  seek: (ms: number) => void;
  change: (patch: Partial<ProjectDocument>) => void;
};
type Drag = {
  target: DragTarget;
  pageX: number;
  origin: number;
  lastSeek: number;
};

export function Timeline({ player, doc, now, trim, seek, change }: Props) {
  const { colors } = useAppearance();
  const [width, setWidth] = useState(1);
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{
    target: DragTarget;
    ms: number;
  } | null>(null);
  const position = (ms: number) => (width * ms) / doc.duration;
  const left = position(preview?.target === "start" ? preview.ms : doc.start);
  const right = position(preview?.target === "end" ? preview.ms : doc.end);
  const time = preview?.ms ?? now;
  function update(event: GestureResponderEvent, finish = false) {
    const current = drag.current;
    if (!current) return;
    const ms = dragTime(
      current.target,
      current.origin,
      event.nativeEvent.pageX - current.pageX,
      width,
      doc,
    );
    if (finish || Date.now() - current.lastSeek >= 90) {
      seek(ms);
      current.lastSeek = Date.now();
    }
    if (!finish) {
      setPreview({ target: current.target, ms });
      return;
    }
    if (current.target === "start" && doc.start !== ms) change({ start: ms });
    if (current.target === "end" && doc.end !== ms) change({ end: ms });
    drag.current = null;
    setPreview(null);
  }
  function begin(event: GestureResponderEvent) {
    const x = event.nativeEvent.locationX - gutter;
    const target = dragTarget(x, width, doc, trim);
    const origin =
      target === "playhead" ? (x * doc.duration) / width : doc[target];
    drag.current = {
      target,
      pageX: event.nativeEvent.pageX,
      origin,
      lastSeek: 0,
    };
    update(event);
    return true;
  }
  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel="Posisi video"
      accessibilityValue={{
        min: 0,
        max: doc.duration,
        now: time,
        text: clock(time),
      }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        seek(time + (e.nativeEvent.actionName === "increment" ? 100 : -100))
      }
      onLayout={(e) =>
        setWidth(Math.max(1, e.nativeEvent.layout.width - 2 * gutter))
      }
      onStartShouldSetResponder={() => true}
      onResponderGrant={begin}
      onResponderMove={(e) => update(e)}
      onResponderRelease={(e) => update(e, true)}
      onResponderTerminationRequest={() => false}
      onResponderTerminate={() => {
        drag.current = null;
        setPreview(null);
      }}
      style={{
        height: height + 18,
        justifyContent: "center",
        paddingHorizontal: gutter,
      }}
    >
      <View pointerEvents="none" style={{ height }}>
        <View
          style={[
            StyleSheet.absoluteFill,
            { overflow: "hidden", borderRadius: trim ? 0 : 6 },
          ]}
        >
          <Frames
            player={player}
            duration={doc.duration}
            enabled={doc.uri === demo || localSource.safeParse(doc.uri).success}
          />
          <View style={[styles.shade, { left: 0, width: left }]} />
          <View style={[styles.shade, { right: 0, width: width - right }]} />
          <View
            style={{
              position: "absolute",
              left,
              width: right - left,
              height,
              borderColor: brand.pink,
              borderTopWidth: 3,
              borderBottomWidth: 3,
            }}
          />
        </View>
        {trim &&
          (["start", "end"] as const).map((target) => (
            <View
              key={target}
              style={[
                styles.handle,
                target === "start"
                  ? {
                      left: left - gutter,
                      borderTopLeftRadius: 7,
                      borderBottomLeftRadius: 7,
                    }
                  : {
                      left: right,
                      borderTopRightRadius: 7,
                      borderBottomRightRadius: 7,
                    },
                {
                  backgroundColor:
                    preview?.target === target ? "white" : brand.pink,
                },
              ]}
            >
              <View
                style={{
                  width: 3,
                  height: 20,
                  borderRadius: 2,
                  backgroundColor: "#45102D",
                }}
              />
            </View>
          ))}
        <View
          style={{
            position: "absolute",
            left: position(time) - 2,
            top: -6,
            bottom: -6,
            width: 4,
            backgroundColor: "white",
            borderWidth: 1,
            borderColor: "#271335",
            borderRadius: 3,
          }}
        >
          <View
            style={{
              alignSelf: "center",
              top: -3,
              width: 12,
              height: 8,
              borderRadius: 3,
              backgroundColor: colors.text,
            }}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  shade: { position: "absolute", height, backgroundColor: "#090611AC" },
  handle: {
    position: "absolute",
    height,
    width: gutter,
    alignItems: "center",
    justifyContent: "center",
  },
});
