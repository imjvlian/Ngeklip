import type { Cutout } from "../pip-style";
import { requireNativeView, requireOptionalNativeModule } from "expo";
import { useMemo, type ReactNode } from "react";
import { StyleSheet, type ViewProps } from "react-native";
import { colorValues, type Grade } from "../color-grade";

const capabilities = requireOptionalNativeModule<{
  supportsColor?: boolean;
  supportsCutout?: boolean;
}>("NativeVideo");
const NativeColor = capabilities?.supportsColor
  ? requireNativeView<ViewProps & { values: number[]; cutoutJson?: string }>(
      "NativeVideo",
    )
  : null;
export const canGrade = !!NativeColor;

export function ColorVideo({
  grade,
  cutout,
  children,
}: {
  grade?: Grade;
  cutout?: Cutout;
  children: ReactNode;
}) {
  const values = useMemo(() => colorValues(grade) ?? [], [grade]);
  // Keep the video surface mounted when toggling the filter on and off.
  if (!NativeColor) return <>{children}</>;
  return (
    <NativeColor
      style={StyleSheet.absoluteFill}
      values={values}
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
