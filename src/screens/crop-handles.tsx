import { useGestureFrame } from "./use-gesture-frame";
import { useRef, useState } from "react";
import { View, StyleSheet } from "react-native";
import { whole, adjustCrop } from "../canvas-transform";
import type { FrameCrop } from "../clip";

export function CropHandles({
  crop,
  preview,
  commit,
}: {
  crop?: FrameCrop;
  preview: (crop?: FrameCrop) => void;
  commit: (crop: FrameCrop) => void;
}) {
  const [{ width, height }, layout] = useState({ width: 0, height: 0 });
  const frame = useGestureFrame();
  const start = useRef<{
    x: number;
    y: number;
    crop: FrameCrop;
    next?: FrameCrop;
  } | null>(null);
  const rect = crop ?? whole;
  const x = width * rect.left,
    y = height * rect.top,
    w = width * (rect.right - rect.left),
    h = height * (rect.bottom - rect.top);
  return (
    <View
      pointerEvents="box-none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => layout(e.nativeEvent.layout)}
    >
      <View
        pointerEvents="none"
        style={{
          position: "absolute",
          borderWidth: 1,
          borderColor: "white",
          left: x,
          top: y,
          width: w,
          height: h,
        }}
      >
        {[1, 2].map((n) => (
          <View
            key={n}
            style={{
              position: "absolute",
              left: `${(100 * n) / 3}%`,
              height: "100%",
              width: 1,
              backgroundColor: "#ffffff77",
            }}
          />
        ))}
        {[1, 2].map((n) => (
          <View
            key={n}
            style={{
              position: "absolute",
              top: `${(100 * n) / 3}%`,
              width: "100%",
              height: 1,
              backgroundColor: "#ffffff77",
            }}
          />
        ))}
      </View>
      {!!width &&
        !!height &&
        ["t", "b", "l", "r", "lt", "rt", "lb", "rb"].map((edge) => (
          <View
            key={edge}
            accessibilityLabel={"Crop " + edge}
            style={{
              position: "absolute",
              justifyContent: "center",
              alignItems: "center",
              width: 34,
              height: 34,
              left:
                x -
                17 +
                (edge.includes("l") ? 0 : edge.includes("r") ? w : w / 2),
              top:
                y -
                17 +
                (edge.includes("t") ? 0 : edge.includes("b") ? h : h / 2),
            }}
            onStartShouldSetResponder={() => true}
            onResponderGrant={(e) => {
              start.current = {
                x: e.nativeEvent.pageX,
                y: e.nativeEvent.pageY,
                crop: rect,
              };
            }}
            onResponderMove={(e) => {
              const s = start.current;
              if (!s) return;
              s.next = adjustCrop(
                s.crop,
                edge,
                (e.nativeEvent.pageX - s.x) / width,
                (e.nativeEvent.pageY - s.y) / height,
              );
              const next = s.next;
              frame.queue(() => preview(next));
            }}
            onResponderRelease={() => {
              const s = start.current;
              frame.cancel();
              start.current = null;
              if (s?.next) commit(s.next);
              preview();
            }}
            onResponderTerminationRequest={() => false}
            onResponderTerminate={() => {
              frame.cancel();
              start.current = null;
              preview();
            }}
          >
            <View
              pointerEvents="none"
              style={{
                backgroundColor: "#ff489b",
                borderWidth: 1,
                borderColor: "white",
                borderRadius: 3,
                width: edge === "t" || edge === "b" ? 20 : 11,
                height: edge === "l" || edge === "r" ? 20 : 11,
              }}
            />
          </View>
        ))}
    </View>
  );
}
