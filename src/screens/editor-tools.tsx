import {
  groups,
  groupOf,
  toolsFor,
  type Group,
  type Section,
  type EditorContext,
} from "../editor-groups";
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
        minWidth: showLabel ? 0 : 42,
        flexBasis: showLabel ? 0 : undefined,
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
          numberOfLines={1}
          adjustsFontSizeToFit
          style={{ color, fontSize: 12, fontWeight: active ? "800" : "500" }}
        >
          {label}
        </Text>
      )}
    </Pressable>
  );
});

const icons: Record<Group, Icon> = {
  Klip: "cut-outline",
  Visual: "color-palette-outline",
  Teks: "text-outline",
  Audio: "musical-notes-outline",
  AI: "sparkles-outline",
};
export function ToolTabs({
  section,
  context,
  choose,
  timeline,
  compact,
}: {
  section: Section;
  context: EditorContext;
  choose: (section: Section) => void;
  timeline: () => void;
  compact: boolean;
}) {
  const { colors } = useAppearance();
  const group = groupOf(section);
  const tools = toolsFor(group, context);
  return (
    <View
      style={{
        backgroundColor: colors.card,
        borderTopWidth: 1,
        borderColor: colors.border,
      }}
    >
      {!compact && tools.length > 1 && (
        <View
          style={{
            flexDirection: "row",
            gap: 4,
            paddingHorizontal: 6,
            paddingTop: 4,
          }}
        >
          {tools.map((item) => {
            const active = section === item;
            return (
              <Pressable
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => choose(item)}
                style={({ pressed }) => ({
                  flex: 1,
                  minHeight: 44,
                  backgroundColor: active ? colors.button : undefined,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                  borderRadius: 12,
                })}
              >
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontSize: 13,
                    fontWeight: active ? "800" : "500",
                    color: active ? colors.accent : colors.text,
                  }}
                >
                  {item}
                </Text>
              </Pressable>
            );
          })}
        </View>
      )}
      <View style={{ flexDirection: "row", paddingVertical: 4 }}>
        <Tool
          name="layers-outline"
          label="Timeline"
          onPress={timeline}
          active={compact}
          showLabel
        />
        {groups.map((g) => (
          <Tool
            key={g}
            name={icons[g]}
            label={g}
            showLabel
            active={!compact && group === g}
            onPress={() =>
              choose(
                g === group
                  ? section
                  : g === "Klip" && context.pip
                    ? "Susun"
                    : toolsFor(g, context)[0],
              )
            }
          />
        ))}
      </View>
    </View>
  );
}
