import { Pressable, Text, TextInput, View } from "react-native";
import type { CaptionStyle } from "../presets";
import { Button, brand, useAppearance } from "./ui";

export function CaptionControls({
  doc,
  change,
  styleOnly = false,
  textOnly = false,
  placeholder = "Tulis teks klip…",
}: {
  doc: CaptionStyle;
  change: (patch: Partial<CaptionStyle>) => void;
  styleOnly?: boolean;
  textOnly?: boolean;
  placeholder?: string;
}) {
  const { s, colors } = useAppearance();
  return (
    <>
      {!styleOnly && (
        <>
          <Text style={s.hint}>
            Geser teks di kanvas. Gunakan dua jari untuk mengubah ukuran dan
            memutar teks.
          </Text>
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
        </>
      )}
      {!textOnly && (
        <>
          <View style={s.row}>
            {(["Atas", "Tengah", "Bawah"] as const).map((position) => (
              <Button
                key={position}
                label={position}
                active={
                  doc.x == null && doc.y == null && position === doc.position
                }
                onPress={() => change({ position, x: undefined, y: undefined })}
              />
            ))}
          </View>
          <View style={s.row}>
            {([16, 20, 24] as const).map((size) => (
              <Button
                key={size}
                label={String(size)}
                active={size === doc.size && (doc.scale ?? 1) === 1}
                onPress={() => change({ size, scale: undefined })}
              />
            ))}
          </View>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            {(["sans-serif", "serif", "monospace"] as const).map((font, i) => (
              <Button
                key={font}
                label={["Sans", "Serif", "Mono"][i]}
                active={(doc.font ?? "sans-serif") === font}
                onPress={() => change({ font })}
              />
            ))}
          </View>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Garis tepi"
              active={doc.stroke}
              onPress={() => change({ stroke: !doc.stroke })}
            />
            <Button
              label="Bayangan"
              active={doc.shadow}
              onPress={() => change({ shadow: !doc.shadow })}
            />
            <Button
              label="Latar"
              active={doc.background !== false}
              onPress={() => change({ background: doc.background === false })}
            />
          </View>
          {doc.x != null ||
          doc.y != null ||
          doc.rotation ||
          doc.scale != null ? (
            <Button
              icon="refresh"
              label="Atur ulang posisi, ukuran dan rotasi"
              onPress={() =>
                change({
                  x: undefined,
                  y: undefined,
                  rotation: undefined,
                  scale: undefined,
                  size: 20,
                })
              }
            />
          ) : null}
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
                  ["Putih", "Ungu", "Merah muda", "Oranye", "Kuning", "Hijau"][
                    i
                  ]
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
      )}
    </>
  );
}
