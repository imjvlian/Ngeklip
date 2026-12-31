import { ActivityIndicator, Text, View } from "react-native";
import { Button, useAppearance } from "./ui";
import type { Estimate } from "../youtube-ai";

export function MomentOptions({
  target,
  limit,
  auto = false,
  onTarget,
  onLimit,
}: {
  auto?: boolean;
  target: number;
  limit: number;
  onTarget: (n: number) => void;
  onLimit: (n: number) => void;
}) {
  const { s } = useAppearance();
  return (
    <>
      <Text style={s.label}>Target durasi</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(auto ? [0, 15, 30, 60] : [15, 30, 60]).map((n) => (
          <Button
            key={n}
            label={n ? n + " dtk" : "Auto"}
            active={target === n}
            onPress={() => onTarget(n)}
          />
        ))}
      </View>
      <Text style={s.label}>Jumlah maksimal</Text>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(auto ? [0, 1, 3, 5] : [1, 3, 5]).map((n) => (
          <Button
            key={n}
            label={n ? String(n) : "Auto"}
            active={limit === n}
            onPress={() => onLimit(n)}
          />
        ))}
      </View>
    </>
  );
}
function usd(n: number | null) {
  return n === null
    ? "Tarif tidak tersedia"
    : n > 0 && n < 0.000001
      ? "< US$0,000001"
      : "US$" + n.toFixed(6).replace(".", ",");
}
export function EstimateCard({
  estimate: { speech, analysis },
  sample = false,
  resuming = false,
}: {
  estimate: Estimate;
  sample?: boolean;
  resuming?: boolean;
}) {
  const { s, colors } = useAppearance();
  return (
    <View style={[s.card, { backgroundColor: colors.page, gap: 6 }]}>
      <Text style={s.label}>
        {sample ? "Simulasi tarif" : "Estimasi biaya video"}
      </Text>
      {!resuming && <Text style={s.hint}>Transkripsi · {usd(speech)}</Text>}
      <Text style={s.hint}>Analisis · {usd(analysis)}</Text>
      {!sample && speech !== null && analysis !== null && (
        <Text style={[s.label, { color: colors.accent }]}>
          Total sekitar {usd(speech + analysis)}
        </Text>
      )}
      <Text style={s.hint}>
        {sample
          ? (resuming ? "Contoh untuk " : "Contoh untuk 1 menit audio dan ") +
            "1.000 token masuk serta 2.048 token keluar."
          : "Berdasarkan durasi audio, perkiraan token masukan dan 2.048 token keluaran per permintaan analisis."}{" "}
        Tagihan aktual bisa berbeda.
      </Text>
    </View>
  );
}
const stages = [
  "Periksa model",
  "Caption dan putar ulang",
  "Siapkan transkrip",
  "Cari momen",
];
export function Processing({
  step,
  message,
  resuming,
}: {
  step: number;
  message: string;
  resuming: boolean;
}) {
  const { s, colors } = useAppearance();
  return (
    <View style={[s.card, { backgroundColor: colors.page }]}>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <ActivityIndicator color={colors.accent} />
        <Text accessibilityLiveRegion="polite" style={[s.label, { flex: 1 }]}>
          {message}
        </Text>
      </View>
      {!!step && (
        <View
          style={[s.row, { gap: 5 }]}
          accessible
          accessibilityLabel={"Tahap " + step + " dari " + stages.length}
        >
          {stages.map((name, i) => (
            <View
              key={name}
              style={{
                flex: 1,
                height: 5,
                borderRadius: 4,
                backgroundColor: i < step ? colors.accent : colors.border,
              }}
            />
          ))}
        </View>
      )}
      {!!step &&
        stages.map((name, i) => {
          if (resuming && (i === 1 || i === 2)) return null;
          const active = step === i + 1;
          return (
            <View style={s.row} key={name}>
              <Text
                style={[
                  s.label,
                  { color: active ? colors.accent : colors.muted },
                ]}
              >
                {i + 1 < step ? "✓" : active ? "●" : "○"}
              </Text>
              <Text style={active ? s.label : s.hint}>{name}</Text>
            </View>
          );
        })}
    </View>
  );
}
