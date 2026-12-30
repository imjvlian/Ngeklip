import { memo } from "react";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, Text, View } from "react-native";
import { useAppearance, usePress } from "./ui";

type Icon = React.ComponentProps<typeof Ionicons>["name"];
export function Tool(props: React.ComponentProps<typeof ToolView>) {
  const onPress = usePress(props.onPress);
  return <ToolView {...props} onPress={onPress} />;
}
const ToolView = memo(function ToolView({
  name,
  label,
  onPress,
  disabled,
  active,
  showLabel = false,
}: {
  name: Icon;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  active?: boolean;
  showLabel?: boolean;
}) {
  const { colors } = useAppearance();
  const color = active ? colors.accent : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minWidth: 42,
        minHeight: 44,
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
        flexGrow: showLabel ? 1 : 0,
        opacity: disabled ? 0.3 : pressed ? 0.6 : 1,
      })}
    >
      <Ionicons name={name} size={20} color={color} />
      {showLabel && (
        <Text
          style={{ color, fontSize: 11, fontWeight: active ? "800" : "500" }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
});

export const tabs = [
  ["Potong", "cut-outline"],
  ["Teks", "text-outline"],
  ["Bingkai", "scan-outline"],
  ["Warna", "color-palette-outline"],
  ["Gambar", "image-outline"],
  ["Audio", "musical-notes-outline"],
  ["AI", "sparkles-outline"],
] as const;
export function ToolTabs({
  tab,
  choose,
}: {
  tab: string;
  choose: (name: string) => void;
}) {
  const { colors } = useAppearance();
  return (
    <View
      style={{
        flexDirection: "row",
        paddingVertical: 5,
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderColor: colors.border,
      }}
    >
      {tabs.map(([label, name]) => (
        <Tool
          key={label}
          name={name}
          label={label}
          showLabel
          active={tab === label}
          onPress={() => choose(label)}
        />
      ))}
    </View>
  );
}
