import { useEffect, useRef, useState, type ReactNode } from "react";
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
  const now = usePosition(player, !!target && extra === null);
  const time = target ? extra ?? primaryToOutput(doc, now) : 0;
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
    id: string;
  } | null>(null);
  const crop = !!layer && id === cropMode;
  useEffect(() => {
    setCropMode("");
    setDraft(undefined);
    start.current = null;
    setDrag(null);
  }, [id, !!layer]);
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
  const preview =
    target && layer && pose && (crop || drag?.id === id)
      ? { ...doc, ...canvasPatch(doc, target, layer, pose, liveCrop, crop) }
      : doc;
  const points = (e: GestureResponderEvent) =>
    Array.from(e.nativeEvent.touches)
      .slice(0, 2)
      .map((t) => ({ x: t.locationX, y: t.locationY }));
  function cancel() {
    start.current = null;
    setDrag(null);
  }
  const w = (pose?.scale ?? 1) * width,
    h = w / aspect;
  return (
    <>
      {children(preview)}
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
                      StyleSheet.absoluteFill,
                      { borderWidth: 1, borderColor: "#ff76b5" },
                    ]}
                  />
                )}
              </View>
              {!crop && (
                <View
                  style={StyleSheet.absoluteFill}
                  accessibilityLabel="Geser lapisan, cubit atau putar dengan dua jari"
                  onStartShouldSetResponder={() => true}
                  onResponderGrant={(e) => {
                    pause();
                    start.current = { pose: layer.pose, from: points(e), id };
                  }}
                  onResponderMove={(e) => {
                    const s = start.current;
                    if (!s || s.id !== id) return;
                    const to = points(e);
                    if (!to.length) return;
                    if (to.length !== s.from.length) {
                      s.from = to;
                      s.pose = s.next ?? s.pose;
                      return;
                    }
                    s.next = gesturePose(
                      s.pose,
                      s.from,
                      to,
                      width,
                      height,
                      image,
                    );
                    setDrag({ id, pose: s.next });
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
