import { useState, type ReactNode } from "react";
import { Text, TextInput, View } from "react-native";
import type { Moment } from "../moments";
import { orderedMoments, type Order } from "../moment-order";
import { Button, useAppearance } from "./ui";
export function MomentList({
  items,
  selected,
  children,
}: {
  items: Moment[];
  selected: number[];
  children: (m: Moment, i: number) => ReactNode;
}) {
  const { s, colors } = useAppearance();
  const [order, sort] = useState<Order>("score");
  const [query, search] = useState("");
  const rows = orderedMoments(items, selected, order, query);
  return (
    <>
      <Text style={s.label}>
        Rekomendasi klip · {rows.length}/{items.length}
      </Text>
      <TextInput
        accessibilityLabel="Cari rekomendasi"
        placeholder="Cari judul atau alasan"
        placeholderTextColor={colors.muted}
        style={s.input}
        value={query}
        onChangeText={search}
      />
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(["score", "time", "duration", "selected"] as const).map((v) => (
          <Button
            key={v}
            label={
              {
                score: "Skor",
                time: "Waktu",
                duration: "Durasi",
                selected: "Dipilih",
              }[v]
            }
            active={order === v}
            onPress={() => sort(v)}
          />
        ))}
      </View>
      <Text style={s.hint}>
        Skor menunjukkan penilaian AI. Pencarian hanya menyaring tampilan dan
        tidak mengubah pilihan impor.
      </Text>
      {rows.map(({ m, i }) => children(m, i))}
    </>
  );
}
