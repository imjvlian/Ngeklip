import { requireNativeView, requireOptionalNativeModule } from "expo";
import { useMemo, type ReactNode } from "react";
import { StyleSheet, type ViewProps } from "react-native";
import { colorValues, type Grade } from "../color-grade";

const NativeColor = requireOptionalNativeModule<{ supportsColor?: boolean }>(
  "NativeVideo",
)?.supportsColor
  ? requireNativeView<ViewProps & { values: number[] }>("NativeVideo")
  : null;
export const canGrade = !!NativeColor;

export function ColorVideo({
  grade,
  children,
}: {
  grade?: Grade;
  children: ReactNode;
}) {
  const values = useMemo(() => colorValues(grade) ?? [], [grade]);
  // Keep the video surface mounted when toggling the filter on and off.
  if (!NativeColor) return <>{children}</>;
  return (
    <NativeColor style={StyleSheet.absoluteFill} values={values}>
      {children}
    </NativeColor>
  );
}
