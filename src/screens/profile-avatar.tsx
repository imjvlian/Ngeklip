import { LinearGradient } from "expo-linear-gradient";
import { Text } from "react-native";
import { initials } from "../profile";
import { usePreferences } from "../preferences-store";
import { brand } from "./ui";

export function ProfileAvatar({
  size = 42,
  name,
}: {
  size?: number;
  name?: string;
}) {
  const savedName = usePreferences((state) => state.values.displayName);
  return (
    <LinearGradient
      colors={brand.button}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{ color: "white", fontWeight: "900", fontSize: size * 0.36 }}
      >
        {initials(name ?? savedName)}
      </Text>
    </LinearGradient>
  );
}
