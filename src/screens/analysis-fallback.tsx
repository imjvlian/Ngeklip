import { Text, View } from "react-native";
import { Button, useAppearance } from "./ui";
import { canFallback, family, type FallbackMode } from "../analysis-routing";
import type { ModelChoice } from "../model-preferences";
export function AnalysisFallback({
  choice,
  mode,
  set,
}: {
  choice: ModelChoice;
  mode: FallbackMode;
  set: (v: FallbackMode) => void;
}) {
  const { s } = useAppearance();
  if (!canFallback(choice)) return null;
  return (
    <View style={{ gap: 6 }}>
      <Text style={s.label}>Cadangan saat model sibuk</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(["off", "family", "free"] as const).map((v) => (
          <Button
            key={v}
            active={mode === v}
            onPress={() => set(v)}
            label={
              { off: "Mati", family: "Sekeluarga", free: "Lintas keluarga" }[v]
            }
          />
        ))}
      </View>
      <Text style={s.hint}>
        {mode === "off"
          ? "Hanya model pilihan."
          : (mode === "family"
              ? "Hanya keluarga " +
                (family(choice.model) ?? "yang dikenali") +
                "."
              : "Utamakan keluarga yang sama, lalu model gratis lain.") +
            " Jika sibuk, bagian yang gagal dapat dikirim ke maksimal dua model cadangan bertarif nol di koneksi yang sama. " +
            (choice.provider === "openrouter"
              ? "OpenRouter juga boleh mencoba penyedia lain untuk model yang sama."
              : "")}
      </Text>
      {mode === "family" && family(choice.model) === "intellect" && (
        <Text style={s.hint}>
          Jika hanya ada satu Intellect gratis, pilih Lintas keluarga untuk
          mencoba model lain.
        </Text>
      )}
    </View>
  );
}
