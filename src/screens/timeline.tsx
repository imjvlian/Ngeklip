import { textLayers } from "../presets";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import type { VideoPlayer, VideoThumbnail } from "expo-video";
import { memo, useEffect, useRef, useState } from "react";
import {
  StyleSheet,
  Pressable,
  Text,
  View,
  type GestureResponderEvent,
} from "react-native";
import { clock, demo, localSource, type ProjectDocument } from "../clip";
import {
  dragTarget,
  dragTime,
  sampleTimes,
  type DragTarget,
  type Segment,
  windowStart,
} from "../timeline";
import { brand, Button, useAppearance } from "./ui";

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
  doc: ProjectDocument & { segments?: Segment[] };
  now: number;
  trim: boolean;
  compact?: boolean;
  tracks?: {
    selectLayer: (id: string) => void;
    audio: () => void;
    activeId?: string;
  };
  seek: (ms: number) => void;
  change: (patch: Partial<ProjectDocument>) => void;
};
type Drag = {
  target: DragTarget;
  pageX: number;
  origin: number;
  lastSeek: number;
};

export function Timeline({
  player,
  doc,
  now,
  trim,
  compact = false,
  tracks,
  seek,
  change,
}: Props) {
  const { colors, s } = useAppearance();
  const [viewport, setViewport] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [start, setStart] = useState(0);
  const span = doc.duration / zoom;
  const width = viewport * zoom;
  const offset = (width * start) / doc.duration;
  const segments = doc.segments;
  const drag = useRef<Drag | null>(null);
  const [preview, setPreview] = useState<{
    target: DragTarget;
    ms: number;
  } | null>(null);
  useEffect(() => {
    if (drag.current) return;
    if (now < start || now > start + span)
      setStart(windowStart(now, doc.duration, zoom));
  }, [now, start, span, doc.duration, zoom]);
  function magnify(value: number) {
    setZoom(value);
    setStart(windowStart(now, doc.duration, value));
  }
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
    const x = event.nativeEvent.locationX - gutter + offset;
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
    <View style={{ gap: 6 }}>
      {trim && !compact && (
        <View style={[s.row, { gap: 6 }]}>
          <Button
            label="−"
            icon="search-outline"
            onPress={() => magnify(zoom / 2)}
            disabled={zoom <= 1}
          />
          <Text style={s.time}>{zoom}×</Text>
          <Button
            label="+"
            icon="search-outline"
            onPress={() => magnify(zoom * 2)}
            disabled={zoom >= 8}
          />
          {zoom > 1 && (
            <>
              <Button
                label="‹"
                disabled={start <= 0}
                onPress={() => seek(Math.round(Math.max(0, start - span / 2)))}
              />
              <Button
                label="›"
                disabled={start + span >= doc.duration}
                onPress={() =>
                  seek(Math.round(Math.min(doc.duration, start + 1.5 * span)))
                }
              />
            </>
          )}
        </View>
      )}
      {zoom > 1 && (
        <Text style={[s.time, { textAlign: "center" }]}>
          {clock(Math.round(start))} – {clock(Math.round(start + span))}
        </Text>
      )}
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
          setViewport(Math.max(1, e.nativeEvent.layout.width - 2 * gutter))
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
          overflow: "hidden",
        }}
      >
        <View
          pointerEvents="none"
          style={{ height, width, transform: [{ translateX: -offset }] }}
        >
          <View
            style={[
              StyleSheet.absoluteFill,
              { overflow: "hidden", borderRadius: trim ? 0 : 6 },
            ]}
          >
            {compact ? (
              <LinearGradient
                colors={brand.gradient}
                style={StyleSheet.absoluteFill}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              />
            ) : (
              <Frames
                player={player}
                duration={doc.duration}
                enabled={
                  doc.uri === demo || localSource.safeParse(doc.uri).success
                }
              />
            )}
            {segments?.map((part, i) => {
              const previous = segments[i - 1]?.end ?? doc.start;
              const gap = position(part.start - previous);
              return (
                <View
                  key={part.start}
                  style={{
                    position: "absolute",
                    left: position(previous),
                    height,
                    width: Math.max(2, gap),
                    backgroundColor: gap > 0 ? "#100C19E8" : "#FFB18F",
                    borderRightWidth: 2,
                    borderColor: "#FFB18F",
                  }}
                />
              );
            })}
            {segments?.length && segments[segments.length - 1].end < doc.end ? (
              <View
                style={{
                  position: "absolute",
                  left: position(segments[segments.length - 1].end),
                  height,
                  width: position(doc.end - segments[segments.length - 1].end),
                  backgroundColor: "#100C19E8",
                }}
              />
            ) : null}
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
      {tracks && (
        <View style={{ marginHorizontal: gutter, gap: 4, overflow: "hidden" }}>
          {textLayers(doc)
            .filter(
              (layer) =>
                layer.caption &&
                layer.end > start &&
                layer.start < start + span,
            )
            .map((layer) => {
              const left = Math.max(0, position(layer.start) - offset);
              const end = Math.min(viewport, position(layer.end) - offset);
              const active = layer.id === tracks.activeId;
              return (
                <Pressable
                  key={layer.id}
                  accessibilityRole="button"
                  accessibilityLabel={"Edit teks " + layer.caption}
                  onPress={() => {
                    seek(layer.start);
                    tracks.selectLayer(layer.id);
                  }}
                  style={{
                    height: 30,
                    borderRadius: 6,
                    backgroundColor: colors.button,
                  }}
                >
                  <View
                    style={{
                      position: "absolute",
                      height: "100%",
                      borderRadius: 6,
                      backgroundColor: active ? "#8432B6" : "#65399A",
                      left,
                      width: Math.max(3, end - left),
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        fontWeight: "600",
                        color: "white",
                        fontSize: 12,
                        paddingHorizontal: 7,
                      }}
                    >
                      T · {layer.caption}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Audio sumber"
            onPress={tracks.audio}
            style={{
              height: 30,
              borderRadius: 6,
              backgroundColor: "#22495D",
              paddingHorizontal: 7,
              justifyContent: "center",
            }}
          >
            <Text style={{ fontSize: 12, fontWeight: "600", color: "white" }}>
              ♫ Audio sumber {doc.audio?.source.muted ? "· Bisu" : ""}
            </Text>
          </Pressable>
          {doc.audio?.track && (
            <Pressable
              accessibilityRole="button"
              onPress={tracks.audio}
              style={{
                backgroundColor: "#235653",
                padding: 6,
                borderRadius: 6,
              }}
            >
              <Text numberOfLines={1} style={{ color: "white", fontSize: 12 }}>
                ♫ {doc.audio.track.name} · {clock(doc.audio.track.start)}
              </Text>
            </Pressable>
          )}
          <View
            pointerEvents="none"
            style={{
              position: "absolute",
              top: 0,
              bottom: 0,
              left: position(time) - offset,
              width: 2,
              backgroundColor: "#FFB18F",
            }}
          />
        </View>
      )}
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
