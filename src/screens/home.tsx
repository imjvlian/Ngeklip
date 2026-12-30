import { ProfileAvatar } from "./profile-avatar";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { useAppearance } from "./ui";

type Actions = {
  disabled: boolean;
  create: () => void;
  gallery: () => void;
  ai: () => void;
  link: () => void;
};

export function HomeHeader({ disabled, create, gallery, ai, link }: Actions) {
  const { s, colors } = useAppearance();
  const shortcuts = [
    ["Galeri", "images", gallery],
    ["Tautan", "link", link],
    ["YouTube", "logo-youtube", null],
    ["Klip AI", "sparkles", ai],
  ] as const;
  return (
    <>
      <View style={s.row}>
        <Image
          source={require("../../assets/icons/ic_launcher_foreground.png")}
          style={{ width: 36, height: 36, transform: [{ scale: 432 / 156 }] }}
        />
        <Text style={[s.title, { flex: 1 }]}>Ngeklip</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka profil saya"
          disabled={disabled}
          onPress={() => router.push("/profile")}
          style={({ pressed }) => ({ padding: 3, opacity: pressed ? 0.7 : 1 })}
        >
          <ProfileAvatar />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Proyek Baru"
        accessibilityHint="Pilih sumber video"
        disabled={disabled}
        onPress={create}
        style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}
      >
        <LinearGradient
          colors={["#6700DC", "#BA116F", "#FA553A"]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.85 }}
          style={styles.hero}
        >
          <View pointerEvents="none" style={styles.art}>
            {[-14, 2, 18].map((angle, i) => (
              <View
                key={angle}
                style={[
                  styles.frame,
                  {
                    right: 50 - i * 27,
                    top: 10 + i * 8,
                    transform: [{ rotate: angle + "deg" }],
                  },
                ]}
              >
                {i === 2 && (
                  <Ionicons name="play" size={42} color="#FFFFFFEA" />
                )}
              </View>
            ))}
          </View>
          <View style={styles.add}>
            <Ionicons name="add" size={28} color="#7814BF" />
          </View>
          <Text style={[s.title, { color: "white", fontSize: 24 }]}>
            Proyek Baru
          </Text>
          <Text style={{ color: "white", fontSize: 13 }}>
            Pilih sumber video
          </Text>
        </LinearGradient>
      </Pressable>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {shortcuts.map(([label, icon, action]) => (
          <Pressable
            key={label}
            disabled={disabled || !action}
            onPress={action ?? undefined}
            accessibilityRole="button"
            accessibilityState={{ disabled: disabled || !action }}
            accessibilityLabel={action ? label : label + ", segera hadir"}
            style={({ pressed }) => ({
              alignItems: "center",
              flex: 1,
              gap: 5,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <View
              style={[
                styles.shortcut,
                { backgroundColor: action ? colors.button : colors.card },
              ]}
            >
              <Ionicons
                name={icon}
                size={24}
                color={action ? colors.accent : colors.muted}
              />
            </View>
            <Text
              style={[
                s.label,
                { fontSize: 13, color: action ? colors.text : colors.muted },
              ]}
            >
              {label}
            </Text>
            {!action && (
              <Text style={{ color: colors.muted, fontSize: 11 }}>Segera</Text>
            )}
          </Pressable>
        ))}
      </View>
    </>
  );
}

export function SectionTitle({
  title,
  href,
}: {
  title: string;
  href: "/projects" | "/templates";
}) {
  const { s, colors } = useAppearance();
  return (
    <View style={[s.row, { marginBottom: -10 }]}>
      <Text style={[s.label, { flex: 1, fontSize: 18, letterSpacing: -0.4 }]}>
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Lihat semua " + title.toLowerCase()}
        onPress={() => router.navigate(href)}
        style={styles.touch}
      >
        <Text style={{ color: colors.accent, fontWeight: "700", fontSize: 13 }}>
          Lihat semua
        </Text>
        <Ionicons name="chevron-forward" color={colors.accent} size={14} />
      </Pressable>
    </View>
  );
}

export function DemoRow({
  onPress,
  disabled,
}: {
  onPress: () => void;
  disabled: boolean;
}) {
  const { s, colors } = useAppearance();
  return (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      onPress={onPress}
      style={[s.card, s.row, { padding: 12 }]}
    >
      <Image
        source={require("../../assets/senja.jpg")}
        style={{ width: 64, height: 70, borderRadius: 12 }}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.label}>Belum ada proyek</Text>
        <Text style={s.hint}>Coba editor dengan video Senja · 10 detik</Text>
      </View>
      <Ionicons name="play-circle" size={32} color={colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touch: {
    minWidth: 44,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 3,
  },
  hero: {
    padding: 20,
    borderRadius: 22,
    overflow: "hidden",
    gap: 4,
    minHeight: 150,
    justifyContent: "center",
  },
  art: {
    position: "absolute",
    right: 0,
    top: 0,
    bottom: 0,
    width: "39%",
    overflow: "hidden",
  },
  frame: {
    position: "absolute",
    width: 83,
    height: 126,
    borderRadius: 16,
    backgroundColor: "#FFFFFF17",
    borderColor: "#FFFFFF66",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  add: {
    backgroundColor: "white",
    height: 38,
    width: 38,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  shortcut: {
    width: 52,
    height: 52,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
});
