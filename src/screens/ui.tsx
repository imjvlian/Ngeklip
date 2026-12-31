import { memo, useCallback, useLayoutEffect, useRef } from "react";
import Storage from "expo-sqlite/kv-store";
import { create } from "zustand";
import { Alert, useColorScheme } from "react-native";
import { palettes, readMode, resolveMode, type ThemeMode } from "../theme";
import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";

export const brand = {
  pink: "#FF76B5",
  peach: "#FFB18F",
  gradient: ["#7B00FE", "#E61F89", "#FE5D32"],
  // Darken the logo colors behind small white button labels.
  button: ["#7100E9", "#BA156F", "#C23D19"],
} as const;

function initialMode(): ThemeMode {
  try {
    return readMode(Storage.getItemSync("appearance"));
  } catch {
    return "system";
  }
}

const usePreference = create<{
  mode: ThemeMode;
  select: (mode: ThemeMode) => void;
}>((set) => ({
  mode: initialMode(),
  select(mode) {
    try {
      Storage.setItemSync("appearance", mode);
      set({ mode });
    } catch {
      Alert.alert(
        "Tema gagal disimpan",
        "Periksa ruang penyimpanan perangkat.",
      );
    }
  },
}));

function styles(colors: typeof palettes.dark) {
  return StyleSheet.create({
    page: { flex: 1, backgroundColor: colors.page },
    body: { padding: 20, gap: 16 },
    row: { flexDirection: "row", alignItems: "center", gap: 10 },
    card: {
      backgroundColor: colors.card,
      borderRadius: 20,
      padding: 16,
      gap: 14,
    },
    title: {
      fontSize: 25,
      lineHeight: 32,
      fontWeight: "900",
      color: colors.text,
      letterSpacing: -0.8,
    },
    section: {
      fontSize: 18,
      lineHeight: 24,
      fontWeight: "800",
      color: colors.text,
      letterSpacing: -0.4,
    },
    label: {
      color: colors.text,
      fontWeight: "700",
      fontSize: 15,
      lineHeight: 21,
    },
    hint: { color: colors.muted, fontSize: 13, lineHeight: 20 },
    input: {
      color: colors.text,
      fontSize: 15,
      backgroundColor: colors.page,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 12,
      padding: 14,
    },
    error: { color: colors.error, fontSize: 14, lineHeight: 21 },
    time: {
      fontVariant: ["tabular-nums"],
      color: colors.text,
      fontSize: 13,
      lineHeight: 18,
    },
  });
}
const sheets = { dark: styles(palettes.dark), light: styles(palettes.light) };
export function useAppearance() {
  const { mode, select } = usePreference();
  const scheme = resolveMode(mode, useColorScheme());
  return { mode, select, scheme, colors: palettes[scheme], s: sheets[scheme] };
}

// Timeline buttons update their action on each tick, but their visible state rarely changes.
export function usePress(action: () => void) {
  const current = useRef(action);
  useLayoutEffect(() => {
    current.current = action;
  }, [action]);
  return useCallback(() => current.current(), []);
}

export function Button(props: React.ComponentProps<typeof ButtonView>) {
  const onPress = usePress(props.onPress);
  return <ButtonView {...props} onPress={onPress} />;
}

const ButtonView = memo(function ButtonView({
  label,
  icon,
  onPress,
  active = false,
  disabled = false,
}: {
  label: string;
  icon?: React.ComponentProps<typeof Ionicons>["name"];
  onPress: () => void;
  active?: boolean;
  disabled?: boolean;
}) {
  const { s, colors } = useAppearance();
  const color = active ? "#FFFFFF" : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        s.row,
        {
          flexGrow: 1,
          justifyContent: "center",
          borderRadius: 13,
          minHeight: 48,
          paddingVertical: 8,
          paddingHorizontal: 9,
          backgroundColor: colors.button,
          overflow: "hidden",
          opacity: pressed || disabled ? 0.55 : 1,
        },
      ]}
    >
      {active && (
        <LinearGradient
          pointerEvents="none"
          colors={brand.button}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {icon && <Ionicons name={icon} size={17} color={color} />}
      <Text
        style={{
          color,
          fontWeight: "700",
          fontSize: 13,
          lineHeight: 18,
          flexShrink: 1,
          textAlign: "center",
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
});
