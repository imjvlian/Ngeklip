import { router } from "expo-router";
import { Keyboard, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { legalTitles, type LegalKind } from "../legal";
import { useAppearance } from "./ui";

export function LegalLinks({
  checks,
  disabled = false,
}: {
  checks?: Record<LegalKind, { value: boolean; toggle: () => void }>;
  disabled?: boolean;
}) {
  const { s, colors } = useAppearance();
  return (
    <View
      style={{
        flexDirection: checks ? "column" : "row",
        flexWrap: "wrap",
        alignItems: checks ? "stretch" : "center",
        justifyContent: "center",
        columnGap: 16,
      }}
    >
      {(["privacy", "terms"] as const).map((kind) => {
        const check = checks?.[kind];
        const title = legalTitles[kind];
        const label = kind === "privacy" ? "Saya menyetujui" : "Saya menerima";
        return (
          <View
            key={kind}
            style={{
              flexDirection: "row",
              alignItems: "center",
              flexWrap: "wrap",
            }}
          >
            {check && (
              <Pressable
                accessibilityRole="checkbox"
                accessibilityLabel={label + " " + title}
                accessibilityState={{ checked: check.value, disabled }}
                disabled={disabled}
                onPress={check.toggle}
                style={{
                  minHeight: 44,
                  flexDirection: "row",
                  gap: 8,
                  alignItems: "center",
                  paddingRight: 5,
                }}
              >
                <Ionicons
                  name={check.value ? "checkbox" : "square-outline"}
                  color={check.value ? colors.accent : colors.muted}
                  size={24}
                />
                <Text style={{ color: colors.text, fontSize: 14 }}>
                  {label}
                </Text>
              </Pressable>
            )}
            <Pressable
              accessibilityRole="link"
              disabled={disabled}
              onPress={() => {
                Keyboard.dismiss();
                router.push({ pathname: "/legal", params: { kind } });
              }}
              style={{ minHeight: 44, justifyContent: "center" }}
            >
              <Text
                style={[
                  s.hint,
                  {
                    color: colors.accent,
                    fontWeight: "700",
                    textDecorationLine: "underline",
                  },
                ]}
              >
                {title}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}
