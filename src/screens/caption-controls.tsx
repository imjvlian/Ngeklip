import { Pressable, Text, TextInput, View } from "react-native";
import type { CaptionStyle } from "../presets";
import { Button, brand, useAppearance } from "./ui";

export function CaptionControls({
  doc,
  change,
  placeholder = "Tulis teks klip…",
}: {
  doc: CaptionStyle;
  change: (patch: Partial<CaptionStyle>) => void;
  placeholder?: string;
}) {
  const { s, colors } = useAppearance();
  return (
    <>
      {" "}
      <TextInput
        value={doc.caption}
        maxLength={80}
        multiline
        style={s.input}
        accessibilityLabel={placeholder}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        onChangeText={(caption) => change({ caption })}
      />
      <View style={s.row}>
        {(["Atas", "Tengah", "Bawah"] as const).map((position) => (
          <Button
            key={position}
            label={position}
            active={position === doc.position}
            onPress={() => change({ position })}
          />
        ))}
      </View>
      <View style={s.row}>
        {([16, 20, 24] as const).map((size) => (
          <Button
            key={size}
            label={String(size)}
            active={size === doc.size}
            onPress={() => change({ size })}
          />
        ))}
      </View>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        {(
          [
            "#FFFFFF",
            "#CD9BFF",
            brand.pink,
            brand.peach,
            "#FFD057",
            "#D1FF60",
          ] as const
        ).map((color, i) => (
          <Pressable
            key={color}
            accessibilityRole="radio"
            accessibilityState={{ checked: doc.color === color }}
            accessibilityLabel={
              ["Putih", "Ungu", "Merah muda", "Oranye", "Kuning", "Hijau"][i]
            }
            onPress={() => change({ color })}
            style={{
              backgroundColor: color,
              borderWidth: 1,
              borderColor: colors.border,
              width: 40,
              height: 40,
              borderRadius: 20,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Text style={{ color: "black" }}>
              {doc.color === color ? "✓" : ""}
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}
