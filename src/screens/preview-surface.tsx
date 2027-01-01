import { useMemo, useState, type ReactNode } from "react";
import { View, useWindowDimensions } from "react-native";
import { usePreferences } from "../preferences-store";
import { previewMemory } from "../preview-player";
import { previewLayout, previewLimit } from "../preview-resolution";
import type { ProjectDocument } from "../clip";

export function PreviewSurface({
  height,
  doc,
  children,
}: {
  height: number;
  doc: ProjectDocument;
  children: ReactNode;
}) {
  const quality = usePreferences((state) => state.values.previewQuality);
  const { scale: density } = useWindowDimensions();
  // Sample on mount. Avoid resizing surfaces as individual clips start and stop.
  const [memory] = useState(previewMemory);
  const layered = !!(
    doc.pip?.length ||
    doc.effects?.some((e) => e.intensity > 0) ||
    (doc.images?.length ?? 0) > 1
  );
  const limit = previewLimit(quality, memory, layered);
  const layout = useMemo(() => {
    const { scale, ...bounds } = previewLayout(height, density, limit);
    return { reduced: scale > 1, style: { ...bounds, transform: [{ scale }] } };
  }, [height, density, limit]);
  // Composite video, effects and overlays together before scaling. Caption
  // glyphs and edit handles remain in the parent canvas coordinate space.
  return (
    <View
      pointerEvents="none"
      collapsable={false}
      renderToHardwareTextureAndroid={layout.reduced}
      style={[
        { position: "absolute", overflow: "hidden", backgroundColor: "black" },
        layout.style,
      ]}
    >
      {children}
    </View>
  );
}
