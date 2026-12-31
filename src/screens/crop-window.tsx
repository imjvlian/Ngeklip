import { View } from "react-native";
import type { ReactNode } from "react";
import type { FrameCrop } from "../clip";

// Keep the original layout and transform pivot when clipping the content.
export function CropWindow({
  crop,
  children,
}: {
  crop?: FrameCrop;
  children: ReactNode;
}) {
  const { left, top, right, bottom } = crop ?? {
    left: 0,
    top: 0,
    right: 1,
    bottom: 1,
  };
  const w = right - left,
    h = bottom - top;
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        overflow: "hidden",
        width: `${100 * w}%`,
        height: `${100 * h}%`,
        left: `${100 * left}%`,
        top: `${100 * top}%`,
      }}
    >
      <View
        style={{
          position: "absolute",
          width: `${100 / w}%`,
          height: `${100 / h}%`,
          left: `${(-100 * left) / w}%`,
          top: `${(-100 * top) / h}%`,
        }}
      >
        {children}
      </View>
    </View>
  );
}
