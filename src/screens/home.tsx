import { ProfileAvatar } from "./profile-avatar";
import { router } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { brand, useAppearance } from "./ui";
import { homeLayout } from "../home-layout";

type Actions = {
  disabled: boolean;
  create: () => void;
  gallery: () => void;
  ai: () => void;
  youtube: () => void;
  link: () => void;
};

function ClipArtwork() {
  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      style={styles.art}
    >
      <View style={styles.frameBack} />
      <LinearGradient
        colors={["#FFCC94", brand.pink, "#7B25D9"]}
        style={styles.frame}
      >
        <View style={styles.disc}>
          <Ionicons
            name="play"
            color="#7322A9"
            size={19}
            style={{ marginLeft: 2 }}
          />
        </View>
      </LinearGradient>
      <View style={styles.timeline}>
        {[brand.peach, brand.pink, "#BAA1FF"].map((color, index) => (
          <View
            key={color}
            style={{
              flex: index === 1 ? 2 : 1,
              backgroundColor: color,
              borderRadius: 3,
            }}
          />
        ))}
        <View style={styles.playhead}>
          <View style={styles.handle} />
        </View>
      </View>
    </View>
  );
}

export function HomeHeader({
  disabled,
  create,
  gallery,
  ai,
  youtube,
  link,
}: Actions) {
  const { s, colors, scheme } = useAppearance();
  const { width, fontScale } = useWindowDimensions();
  const { gutter, radius } = homeLayout(width, fontScale);
  const compact = (width - gutter * 2) / fontScale < 270;
  const shortcuts = [
    [
      "Galeri",
      "images-outline",
      gallery,
      "Pilih video dari perangkat",
      "#7043CA",
      "#BEA1FF",
    ],
    [
      "Tautan",
      "link-outline",
      link,
      "Masukkan tautan video",
      "#AC431F",
      brand.peach,
    ],
    [
      "YouTube",
      "logo-youtube",
      youtube,
      "Tempel tautan YouTube",
      "#BD213A",
      "#FF8B91",
    ],
    [
      "Klip AI",
      "sparkles",
      ai,
      "Pilih video untuk mencari momen",
      "#AD1765",
      brand.pink,
    ],
  ] as const;
  return (
    <>
      <View style={s.row}>
        <Image
          accessible={false}
          source={require("../../assets/icons/ic_launcher_foreground.png")}
          style={styles.logo}
        />
        <Text accessibilityRole="header" style={[s.title, { flex: 1 }]}>
          Ngeklip
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buka profil saya"
          accessibilityState={{ disabled }}
          disabled={disabled}
          onPress={() => router.push("/profile")}
          style={({ pressed }) => [
            styles.avatar,
            {
              borderColor: colors.border,
              opacity: pressed || disabled ? 0.6 : 1,
            },
          ]}
        >
          <ProfileAvatar size={40} />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Proyek Baru"
        accessibilityHint="Pilih sumber video"
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={create}
        style={({ pressed }) => ({ opacity: pressed || disabled ? 0.8 : 1 })}
      >
        <LinearGradient
          colors={brand.button}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.85 }}
          style={styles.hero}
        >
          <View style={styles.copy}>
            <View style={styles.add}>
              <Ionicons name="add" size={26} color="#7814BF" />
            </View>
            <Text style={[s.title, { color: "white", fontSize: 23 }]}>
              Proyek Baru
            </Text>
            <Text style={[s.hint, { color: "white" }]}>Pilih sumber video</Text>
          </View>
          {!compact && <ClipArtwork />}
        </LinearGradient>
      </Pressable>
      <View
        style={[
          styles.shortcuts,
          { backgroundColor: colors.card, borderRadius: radius },
        ]}
      >
        {shortcuts.map(([label, icon, action, hint, light, dark]) => {
          const tint = scheme === "dark" ? dark : light;
          return (
            <Pressable
              key={label}
              disabled={disabled}
              onPress={action}
              accessibilityRole="button"
              accessibilityState={{ disabled }}
              accessibilityLabel={label}
              accessibilityHint={hint}
              style={({ pressed }) => [
                styles.action,
                {
                  width: compact ? "50%" : "25%",
                  opacity: pressed || disabled ? 0.6 : 1,
                },
              ]}
            >
              <View style={[styles.shortcut, { backgroundColor: tint + "1A" }]}>
                <Ionicons name={icon} size={22} color={tint} />
              </View>
              <Text style={[s.label, styles.shortcutLabel]}>{label}</Text>
            </Pressable>
          );
        })}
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
      <Text accessibilityRole="header" style={[s.section, { flex: 1 }]}>
        {title}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={"Lihat semua " + title.toLowerCase()}
        onPress={() => router.navigate(href)}
        style={({ pressed }) => [styles.touch, { opacity: pressed ? 0.6 : 1 }]}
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
      accessibilityState={{ disabled }}
      accessibilityLabel="Belum ada proyek. Coba edit video Senja, 10 detik"
      onPress={onPress}
      style={({ pressed }) => [
        s.card,
        s.row,
        { padding: 12, opacity: pressed || disabled ? 0.65 : 1 },
      ]}
    >
      <Image
        source={require("../../assets/senja.jpg")}
        style={{ width: 64, height: 70, borderRadius: 12 }}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={s.label}>Belum ada proyek</Text>
        <Text style={s.hint}>Coba edit video Senja · 10 detik</Text>
      </View>
      <Ionicons name="play-circle" size={32} color={colors.accent} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  logo: { width: 34, height: 34, transform: [{ scale: 432 / 156 }] },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  touch: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 3,
  },
  hero: {
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 22,
    overflow: "hidden",
    flexDirection: "row",
    alignItems: "center",
    minHeight: 126,
  },
  copy: { flex: 1, gap: 3 },
  art: {
    width: 98,
    height: 98,
    transform: [{ rotate: "9deg" }],
  },
  frameBack: {
    position: "absolute",
    top: 6,
    left: 4,
    width: 64,
    height: 86,
    borderRadius: 14,
    backgroundColor: "#FFFFFF30",
    borderWidth: 1,
    borderColor: "#FFFFFF77",
    transform: [{ rotate: "-22deg" }],
  },
  frame: {
    position: "absolute",
    left: 20,
    width: 62,
    height: 94,
    borderRadius: 14,
    borderColor: "#FFFFFFB3",
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
    paddingBottom: 15,
  },
  disc: {
    alignItems: "center",
    justifyContent: "center",
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: "#FFFFFFED",
  },
  timeline: {
    position: "absolute",
    bottom: 5,
    right: 0,
    width: 98,
    height: 24,
    flexDirection: "row",
    gap: 3,
    backgroundColor: "#2D154AEF",
    padding: 5,
    borderRadius: 7,
  },
  playhead: {
    position: "absolute",
    top: -3,
    bottom: -3,
    width: 2,
    backgroundColor: "white",
    left: 43,
  },
  handle: {
    position: "absolute",
    width: 8,
    height: 6,
    left: -3,
    top: -1,
    borderRadius: 2,
    backgroundColor: "white",
  },
  add: {
    backgroundColor: "white",
    height: 34,
    width: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 3,
  },
  shortcuts: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingVertical: 4,
  },
  action: { alignItems: "center", gap: 6, paddingVertical: 8 },
  shortcut: {
    width: 42,
    height: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutLabel: { fontSize: 13, textAlign: "center" },
});
