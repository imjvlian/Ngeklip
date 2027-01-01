import { LiveTransform } from "./live-transform";
import { useGestureFrame } from "./use-gesture-frame";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  StyleSheet,
  Pressable,
  View,
  Text,
  type GestureResponderEvent,
} from "react-native";
import type { VideoPlayer } from "expo-video";
import type { FrameCrop, ProjectDocument } from "../clip";
import {
  canvasLayer,
  canvasHandles,
  handlePose,
  type Handle,
  whole,
  canvasPatch,
  gesturePose,
  type Point,
  type Target,
} from "../canvas-transform";
import { primaryToOutput, type Pose } from "../video-layers";
import { usePosition } from "./use-position";
import { CropHandles } from "./crop-handles";

type Props = {
  doc: ProjectDocument;
  player: VideoPlayer;
  extra: number | null;
  target?: Target;
  change: (patch: Partial<ProjectDocument>) => void;
  pause: () => void;
  children: (previewDoc: ProjectDocument) => ReactNode;
};

export function CanvasTools({
  doc,
  player,
  extra,
  target,
  change,
  pause,
  children,
}: Props) {
  const frame = useGestureFrame();
  const now = usePosition(player, !!target && extra === null);
  const time = target ? (extra ?? primaryToOutput(doc, now)) : 0;
  const layer = target && canvasLayer(doc, target, time);
  const id = target?.group + ":" + target?.index;
  const [cropMode, setCropMode] = useState("");
  const [drag, setDrag] = useState<{ id: string; pose: Pose } | null>(null);
  const [draft, setDraft] = useState<FrameCrop>();
  const [box, setBox] = useState({ width: 0, height: 0 });
  const start = useRef<{
    pose: Pose;
    from: Point[];
    next?: Pose;
    mode?: Handle;
    id: string;
  } | null>(null);
  const crop = !!layer && id === cropMode;
  useEffect(() => {
    frame.cancel();
    setCropMode("");
    setDraft(undefined);
    start.current = null;
    setDrag(null);
  }, [id, !!layer, frame]);
  const width = box.width,
    height = box.height;
  const image = target?.group === "images";
  const aspect = layer?.aspect ?? 9 / 16;
  const fit = Math.min(
    0.8,
    Math.max(0.05, ((height - 90) * aspect) / Math.max(1, width)),
  );
  const pose = crop
    ? { x: 0.5, y: 0.47, scale: fit, rotation: 0 }
    : drag?.id === id
      ? drag.pose
      : layer?.pose;
  const liveCrop = crop ? (draft ?? layer?.crop) : layer?.crop;
  const patch =
    target && layer && pose && (crop || drag?.id === id)
      ? canvasPatch(doc, target, layer, pose, liveCrop, crop)
      : undefined;
  // Keep video players, effects and audio mounted with stable props while dragging.
  const images = patch?.images;
  const content = useMemo(
    () => children(images ? { ...doc, images } : doc),
    [children, doc, images],
  );
  const points = (e: GestureResponderEvent) =>
    Array.from(e.nativeEvent.touches)
      .slice(0, 2)
      .map((t) => ({ x: t.locationX, y: t.locationY }));
  function cancel() {
    frame.cancel();
    start.current = null;
    setDrag(null);
  }
  const w = (pose?.scale ?? 1) * width,
    h = w / aspect;
  const rect = liveCrop ?? whole;
  const handles =
    pose && !crop && width && height
      ? canvasHandles(pose, aspect, width, height, rect)
      : [];
  return (
    <>
      <LiveTransform.Provider value={images ? undefined : patch}>
        {content}
      </LiveTransform.Provider>
      {target && layer && pose && (
        <View
          style={StyleSheet.absoluteFill}
          pointerEvents="box-none"
          onLayout={(e) => setBox(e.nativeEvent.layout)}
        >
          {!!width && !!height && (
            <>
              <View
                pointerEvents={crop ? "box-none" : "none"}
                style={{
                  position: "absolute",
                  width: w,
                  height: h,
                  left: pose.x * width - w / 2,
                  top: pose.y * height - h / 2,
                  transform: [{ rotate: pose.rotation + "deg" }],
                }}
              >
                {crop ? (
                  <CropHandles
                    crop={liveCrop}
                    preview={setDraft}
                    commit={(rect) =>
                      change(canvasPatch(doc, target, layer, layer.pose, rect))
                    }
                  />
                ) : (
                  <View
                    style={[
                      {
                        position: "absolute",
                        left: rect.left * w,
                        top: rect.top * h,
                        width: (rect.right - rect.left) * w,
                        height: (rect.bottom - rect.top) * h,
                      },
                      { borderWidth: 1, borderColor: "#ff76b5" },
                    ]}
                  />
                )}
              </View>
              {handles.map((p, i) => (
                <View
                  key={i}
                  pointerEvents="none"
                  style={[styles.handle, { left: p.x - 12, top: p.y - 12 }]}
                >
                  <Text
                    style={{ fontSize: 16, fontWeight: "bold", color: "#fff" }}
                  >
                    {p.mode === "rotate" ? "↻" : i === 3 ? "↗" : "↘"}
                  </Text>
                </View>
              ))}
              {!crop && (
                <View
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel="Geser lapisan, cubit atau putar dengan dua jari"
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={(e) => {
                    pause();
                    const from = points(e);
                    if (!from.length) return;
                    const mode =
                      from.length === 1
                        ? handles.find(
                            (p) =>
                              Math.hypot(from[0].x - p.x, from[0].y - p.y) < 17,
                          )?.mode
                        : undefined;
                    start.current = { pose: layer.pose, from, id, mode };
                  }}
                  onResponderMove={(e) => {
                    const s = start.current;
                    if (!s || s.id !== id) return;
                    const to = points(e);
                    if (!to.length) return;
                    if (to.length !== s.from.length) {
                      s.mode = undefined;
                      s.from = to;
                      s.pose = s.next ?? s.pose;
                      return;
                    }
                    s.next = s.mode
                      ? handlePose(
                          s.pose,
                          s.mode,
                          s.from[0],
                          to[0],
                          width,
                          height,
                          image,
                        )
                      : gesturePose(s.pose, s.from, to, width, height, image);
                    const pose = s.next;
                    frame.queue(() => setDrag({ id, pose }));
                  }}
                  onResponderRelease={() => {
                    const s = start.current;
                    if (s?.id === id && s.next)
                      change(
                        canvasPatch(doc, target, layer, s.next, layer.crop),
                      );
                    cancel();
                  }}
                  onResponderTerminate={cancel}
                />
              )}
              {!crop && drag?.id === id && (
                <View pointerEvents="none" style={StyleSheet.absoluteFill}>
                  {pose.x === 0.5 && (
                    <View
                      style={[
                        styles.axis,
                        { left: "50%", height: "100%", width: 1 },
                      ]}
                    />
                  )}
                  {pose.y === 0.5 && (
                    <View
                      style={[
                        styles.axis,
                        { top: "50%", width: "100%", height: 1 },
                      ]}
                    />
                  )}
                  <View
                    style={[
                      styles.axis,
                      {
                        left: pose.x * width - 46,
                        top: pose.y * height,
                        width: 92,
                        height: 1,
                        transform: [{ rotate: pose.rotation + "deg" }],
                      },
                    ]}
                  />
                  <Text style={styles.readout}>
                    {Math.round(pose.rotation)}° ·{" "}
                    {Math.round(pose.scale * 100)}%
                  </Text>
                </View>
              )}
              <View style={styles.actions}>
                {crop && (
                  <Pressable
                    style={styles.btn}
                    onPress={() => {
                      setDraft(undefined);
                      change(
                        canvasPatch(doc, target, layer, layer.pose, undefined),
                      );
                    }}
                  >
                    <Text style={styles.label}>Reset</Text>
                  </Pressable>
                )}
                <Pressable
                  style={styles.btn}
                  onPress={() => {
                    pause();
                    setDraft(undefined);
                    setCropMode(crop ? "" : id);
                  }}
                >
                  <Text style={styles.label}>{crop ? "Selesai" : "Crop"}</Text>
                </Pressable>
              </View>
            </>
          )}
        </View>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  axis: { position: "absolute", backgroundColor: "#FF76B5" },
  readout: {
    alignSelf: "center",
    marginTop: 10,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    backgroundColor: "#130D20DE",
    color: "#fff",
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  handle: {
    position: "absolute",
    width: 24,
    height: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#201529ed",
    borderRadius: 12,
    borderColor: "#ff76b5",
    borderWidth: 1,
  },
  actions: {
    position: "absolute",
    bottom: 6,
    alignSelf: "center",
    flexDirection: "row",
    gap: 5,
  },
  btn: {
    backgroundColor: "#201529eb",
    borderColor: "#ffffff80",
    borderWidth: 1,
    borderRadius: 18,
    paddingVertical: 7,
    paddingHorizontal: 12,
  },
  label: { color: "white", fontSize: 12, fontWeight: "700" },
});
