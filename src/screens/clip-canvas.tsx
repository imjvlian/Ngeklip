import { createContext, useContext } from "react";
import { StyleSheet, View, useWindowDimensions } from "react-native";
import type { CaptionStyle } from "../presets";

type Change = (patch: Partial<CaptionStyle>) => void;

const CanvasHeight = createContext<number | undefined>(undefined);
function useCanvasSize() {
  const screen = useWindowDimensions();
  const height =
    useContext(CanvasHeight) ??
    Math.min(
      screen.height * 0.43,
      450,
      (Math.max(1, screen.width - 64) * 16) / 9,
    );
  return { height, width: (height * 9) / 16 };
}

export function ClipCanvas({
  doc,
  children,
  change,
  overlays,
  hideCaption = false,
  canvasHeight,
}: {
  doc: CaptionStyle;
  children: React.ReactNode;
  change?: Change;
  overlays?: React.ReactNode;
  hideCaption?: boolean;
  canvasHeight?: number;
}) {
  const size = useCanvasSize();
  return (
    <CanvasHeight.Provider value={canvasHeight}>
      <View
        style={[
          styles.canvas,
          canvasHeight
            ? { height: canvasHeight, width: (canvasHeight * 9) / 16 }
            : size,
        ]}
      >
        {children}
        {!hideCaption && !!doc.caption && (
          <CaptionOverlay doc={doc} change={change} selected={!!change} />
        )}
        {overlays}
      </View>
    </CanvasHeight.Provider>
  );
}

export type CaptionProps = {
  motion?: import("../layer-motion").LayerFrame;
  frame?: import("../subtitle-animation").SubtitleFrame;
  doc: CaptionStyle;
  change?: Change;
  onSelect?: () => void;
  selected?: boolean;
};

export function CaptionOverlay(props: CaptionProps) {
  const size = useCanvasSize();
  if (!props.doc.caption) return null;
  // Load the animation runtime after the native view manager has mounted.
  const { InteractiveText } =
    require("./interactive-text") as typeof import("./interactive-text");
  return <InteractiveText {...props} {...size} />;
}
const styles = StyleSheet.create({
  canvas: {
    isolation: "isolate",
    alignSelf: "center",
    backgroundColor: "black",
    overflow: "hidden",
    borderRadius: 12,
  },
});
