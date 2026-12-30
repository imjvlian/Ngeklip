import { Text, View, useWindowDimensions } from "react-native";
import type { CaptionStyle } from "../presets";
export function ClipCanvas({
  doc,
  children,
}: {
  doc: CaptionStyle;
  children: React.ReactNode;
}) {
  const { height } = useWindowDimensions();
  return (
    <View
      style={{
        height: Math.min(height * 0.43, 450),
        aspectRatio: 9 / 16,
        alignSelf: "center",
        backgroundColor: "black",
        overflow: "hidden",
        borderRadius: 12,
        justifyContent:
          doc.position === "Atas"
            ? "flex-start"
            : doc.position === "Bawah"
              ? "flex-end"
              : "center",
        paddingVertical: 24,
      }}
    >
      {children}
      {!!doc.caption && (
        <Text
          style={{
            fontSize: doc.size,
            color: doc.color,
            fontWeight: "900",
            textAlign: "center",
            marginHorizontal: 8,
            backgroundColor: "#000C",
            padding: 4,
            borderRadius: 5,
          }}
        >
          {doc.caption}
        </Text>
      )}
    </View>
  );
}
