import type { Cutout } from "../pip-style";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import { useMemo, type ReactNode } from "react";
import { StyleSheet, type ViewProps } from "react-native";
import { colorValues, type Grade } from "../color-grade";
import type { VideoEffect } from "../effects";

const capabilities = requireOptionalNativeModule<{
  supportsColor?: boolean;
  supportsEffectPreview?: boolean;
  supportsJoins?: boolean;
  supportsCutout?: boolean;
}>("NativeVideo");
const NativeColor = capabilities?.supportsColor
  ? requireNativeView<
      ViewProps & {
        values: number[];
        cutoutJson?: string;
        joinFrame?: string;
        effectsJson?: string;
        effectTimeMs?: number;
      }
    >("NativeVideo")
  : null;
export const canGrade = !!NativeColor;
export const canPreviewJoins = !!capabilities?.supportsJoins;
export const canPreviewEffects =
  !!NativeColor && !!capabilities?.supportsEffectPreview;

export function ColorVideo({
  effects,
  time = 0,
  join,
  grade,
  cutout,
  children,
}: {
  effects?: VideoEffect[];
  time?: number;
  join?: [string, number];
  grade?: Grade;
  cutout?: Cutout;
  children: ReactNode;
}) {
  const values = useMemo(() => colorValues(grade) ?? [], [grade]);
  const serialized = useMemo(
    () => (effects?.length ? JSON.stringify(effects) : ""),
    [effects],
  );
  const enabled = canPreviewEffects && !!effects;
  const active =
    enabled && effects.some((e) => time >= e.start && time < e.end);
  // Keep the video surface mounted when toggling the filter on and off.
  if (!NativeColor) return <>{children}</>;
  return (
    <NativeColor
      style={StyleSheet.absoluteFill}
      values={values}
      effectsJson={enabled ? (active ? serialized : "") : undefined}
      effectTimeMs={enabled ? (active ? time : 0) : undefined}
      joinFrame={
        capabilities?.supportsJoins
          ? join
            ? JSON.stringify(join)
            : ""
          : undefined
      }
      cutoutJson={
        capabilities?.supportsCutout
          ? cutout
            ? JSON.stringify(cutout)
            : ""
          : undefined
      }
    >
      {children}
    </NativeColor>
  );
}
