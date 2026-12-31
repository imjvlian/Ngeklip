import {
  groups,
  tabFor,
  openGroup,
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
import type { Block } from "../tracks";
import { shortcuts, type QuickTool } from "../timeline-tools";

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

const toolIcons: Partial<Record<Section, Icon>> = {
  Potong: "cut-outline",
  Susun: "layers-outline",
  Kecepatan: "speedometer-outline",
  Kamera: "videocam-outline",
  Masker: "shapes-outline",
  Latar: "person-outline",
  Bingkai: "crop-outline",
  Warna: "color-filter-outline",
  Efek: "sparkles-outline",
  Gambar: "image-outline",
  Tulis: "create-outline",
  Gaya: "color-palette-outline",
  Lapisan: "create-outline",
  Transkrip: "mic-outline",
  Subtitle: "chatbox-ellipses-outline",
  Animasi: "sparkles-outline",
  Tambah: "add-circle-outline",
  Mixer: "options-outline",
  Waktu: "time-outline",
  Beat: "pulse-outline",
};
const icons: Record<Group, Icon> = {
  Klip: "cut-outline",
  Visual: "color-palette-outline",
  Teks: "text-outline",
  Audio: "musical-notes-outline",
  AI: "sparkles-outline",
};
export function ToolTabs({
  selection,
  apply,
  section,
  context,
  choose,
  timeline,
  compact,
}: {
  selection?: Block;
  apply: (tool: QuickTool) => void;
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
      {compact && selection && (
        <View style={{ backgroundColor: colors.button, paddingHorizontal: 6 }}>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                fontSize: 12,
                color: colors.accent,
                fontWeight: "700",
              }}
            >
              {selection.label}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Tutup alat lapisan"
              onPress={timeline}
              hitSlop={6}
              style={{ paddingVertical: 6, paddingHorizontal: 10 }}
            >
              <Ionicons name="close" size={16} color={colors.text} />
            </Pressable>
          </View>
          <View style={{ flexDirection: "row" }}>
            {shortcuts[selection.group].map((item) => (
              <Tool
                key={item}
                showLabel
                name={
                  item === "Gerak"
                    ? "pulse-outline"
                    : (toolIcons[item] ?? "options-outline")
                }
                label={item}
                onPress={() => apply(item)}
              />
            ))}
          </View>
        </View>
      )}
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
            const active = tabFor(section, context) === item;
            const label =
              item === "Tulis" || item === "Lapisan"
                ? "Manual"
                : item === "Potong" && (context.pip || context.clip)
                  ? "Utama"
                  : item;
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
                <Ionicons
                  name={toolIcons[item]}
                  size={16}
                  color={active ? colors.accent : colors.muted}
                />
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={{
                    fontSize: 13,
                    fontWeight: active ? "800" : "500",
                    color: active ? colors.accent : colors.text,
                  }}
                >
                  {label}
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
              !compact && g === group
                ? timeline()
                : choose(openGroup(g, section, context))
            }
          />
        ))}
      </View>
    </View>
  );
}
