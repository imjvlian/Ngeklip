import { type ReactNode } from "react";
import { Text, View } from "react-native";
import { type FrameCrop } from "../clip";
import { correctFacecam, facecamHeight } from "../facecam";
import { Button, useAppearance } from "./ui";

export function FacecamWindow({
  crop,
  children,
}: {
  crop?: FrameCrop;
  children: ReactNode;
}) {
  if (!crop) return <>{children}</>;
  const w = crop.right - crop.left,
    h = crop.bottom - crop.top;
  // Keep the TextureView bounded even for a small source crop. Scale the
  // rendered view instead of requesting a several-thousand-pixel surface.
  const factor = Math.max(1, 1 / (w * 2));
  return (
    <View
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: `${50 * (1 - facecamHeight)}%`,
        height: `${100 * facecamHeight}%`,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          position: "absolute",
          left: `${(-100 * crop.left) / w}%`,
          top: `${(-100 * crop.top) / h}%`,
          width: `${100 / (w * factor)}%`,
          height: `${100 / (h * factor)}%`,
          transformOrigin: "top left",
          transform: [{ scale: factor }],
        }}
      >
        {children}
      </View>
    </View>
  );
}

export function FacecamControls({
  crop,
  change,
  remove,
  only,
}: {
  crop: FrameCrop;
  change: (next: FrameCrop) => void;
  remove: () => void;
  only: boolean;
}) {
  const { s } = useAppearance();
  return (
    <>
      <Text style={s.label}>Area facecam</Text>
      <Text style={s.hint}>
        Geser area sumber jika wajah terpotong. Atur posisi lapisan langsung di
        kanvas.
      </Text>
      <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
        <Button
          label="Kiri"
          onPress={() => change(correctFacecam(crop, -0.08))}
        />
        <Button
          label="Kanan"
          onPress={() => change(correctFacecam(crop, 0.08))}
        />
        <Button
          label="Atas"
          onPress={() => change(correctFacecam(crop, 0, -0.08))}
        />
        <Button
          label="Bawah"
          onPress={() => change(correctFacecam(crop, 0, 0.08))}
        />
        <Button
          label="Perbesar"
          onPress={() => change(correctFacecam(crop, 0, 0, 1.1))}
        />
        <Button
          label="Perkecil"
          onPress={() => change(correctFacecam(crop, 0, 0, 1 / 1.1))}
        />
        <Button
          label={only ? "Kembali ke satu lapisan" : "Hapus facecam"}
          onPress={remove}
        />
      </View>
    </>
  );
}
