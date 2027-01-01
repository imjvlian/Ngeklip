import { hostHeight } from "../gaming-squad";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { personalKey } from "../database/templates";
import type { Preset } from "../presets";
import { useAppearance } from "./ui";

type Poster = { item: Preset };

const waveform = [16, 32, 22, 49, 74, 29, 52, 94, 42, 25, 68, 48, 18, 30, 15];

export function FacecamExample() {
  return (
    <View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: 0,
        height: `${hostHeight * 100}%`,
        backgroundColor: "#371846",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Ionicons name="person-circle" size={42} color="#FFE6FF" />
    </View>
  );
}

export function TemplateBackdrop({ item }: Poster) {
  const { id } = item;
  return (
    <LinearGradient
      colors={item.poster}
      start={{ x: 0.1, y: 0 }}
      end={{ x: 0.9, y: 1 }}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.art]}
    >
      {id === "gaming-cam" ? (
        <>
          <View
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: `${hostHeight * 100}%`,
              bottom: 0,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="game-controller" size={45} color="#DAB7FF88" />
          </View>
          <FacecamExample />
        </>
      ) : id === "speaker-call" ||
        id === "gaming-squad" ||
        id === "gaming-squad-auto" ? (
        <View style={StyleSheet.absoluteFill}>
          <View
            style={{
              flex: id === "speaker-call" ? 94 : 46,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <Ionicons name="person-circle" size={48} color="#FFE6FF" />
          </View>
          <View
            style={{
              flex: 6,
              flexDirection: "row",
              backgroundColor: "#120B20",
              gap: 2,
              paddingVertical: 1,
            }}
          >
            {[
              "#C46090",
              "#5D6CCA",
              "#9B64DF",
              "#308088",
              "#B44980",
              "#C27350",
              "#536FC9",
            ].map((color) => (
              <View
                key={color}
                style={{
                  flex: 1,
                  backgroundColor: color,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Ionicons name="person" size={8} color="#FFF" />
              </View>
            ))}
          </View>
          {id !== "speaker-call" && (
            <LinearGradient
              colors={["#2D1D53", "#16102A"]}
              style={{ flex: 48, alignItems: "center", paddingTop: "4%" }}
            >
              <Ionicons name="game-controller" size={32} color="#EDACFF" />
            </LinearGradient>
          )}
        </View>
      ) : id === "senja" || personalKey(id) !== null ? (
        <Image
          accessible={false}
          source={require("../../assets/senja.jpg")}
          resizeMode="cover"
          style={styles.photo}
        />
      ) : ["sorotan", "intro", "arena", "replay"].includes(id) ? (
        <View
          style={[
            styles.stripes,
            {
              transform: [{ rotate: id === "intro" ? "38deg" : "-31deg" }],
            },
          ]}
        >
          {[2, 6, 17, 8, 3].map((height) => (
            <LinearGradient
              key={height}
              colors={["#CE90FF00", "#D6ACFF75", "#FF8DAE11"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={{ height: `${height}%` }}
            />
          ))}
        </View>
      ) : ["cerita", "kota", "pagi"].includes(id) ? (
        <View style={styles.sun}>
          {[100, 78, 56].map((size) => (
            <View
              key={size}
              style={[styles.ring, { width: `${size}%`, height: `${size}%` }]}
            />
          ))}
          <LinearGradient
            colors={["#FFD7A6", "#F66190"]}
            style={styles.center}
          />
        </View>
      ) : ["podcast", "bincang", "jeda"].includes(id) ? (
        <View style={styles.wave}>
          {waveform.map((height) => (
            <View
              key={height}
              style={{
                width: "3%",
                height: `${height}%`,
                borderRadius: 8,
                backgroundColor: id === "jeda" ? "#FFBABA" : "#7EE5DB",
              }}
            />
          ))}
        </View>
      ) : (
        <Ionicons name="chatbox-ellipses" size={96} color="#DAB7FF44" />
      )}
      <LinearGradient
        colors={["#11082710", "#11082700", "#1108275A"]}
        style={StyleSheet.absoluteFill}
      />
    </LinearGradient>
  );
}

// Static thumbnails avoid mounting an editor gesture tree for every card.
export function Cover({ item, small = false }: Poster & { small?: boolean }) {
  const { style } = item;
  return (
    <View style={[styles.cover, small && styles.small]} pointerEvents="none">
      <TemplateBackdrop item={item} />
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.caption,
          {
            justifyContent:
              style.position === "Atas"
                ? "flex-start"
                : style.position === "Tengah"
                  ? "center"
                  : "flex-end",
            padding: small ? 5 : 12,
          },
        ]}
      >
        {!!style.caption && (
          <Text
            numberOfLines={small ? 2 : 3}
            adjustsFontSizeToFit
            allowFontScaling={false}
            style={{
              color: style.color,
              backgroundColor:
                style.background === false ? "transparent" : "#000C",
              fontFamily: style.font ?? "sans-serif",
              fontWeight: "900",
              textAlign: "center",
              fontSize: Math.min(
                style.size * (small ? 0.54 : 0.87),
                small ? 12 : 22,
              ),
              paddingHorizontal: small ? 3 : 6,
              paddingVertical: 3,
              borderRadius: 4,
            }}
          >
            {style.caption}
          </Text>
        )}
      </View>
    </View>
  );
}

export function TemplateCard({
  item,
  onPress,
  favorite,
  compact = false,
  featured = false,
  disabled = false,
  children,
}: Poster & {
  onPress: () => void;
  favorite: ReactNode;
  compact?: boolean;
  featured?: boolean;
  disabled?: boolean;
  children?: ReactNode;
}) {
  const { s, colors } = useAppearance();
  const origin =
    personalKey(item.id) !== null
      ? item.edit
        ? "timeline" in item.edit
          ? "Proyek"
          : "Kombinasi"
        : "Pribadi"
      : "creator" in item && "category" in item
        ? "Contoh · " + item.category
        : "Bawaan";
  const summary = "9:16 · " + item.style.position;
  const title = (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.info, compact ? { flex: 1 } : { padding: 10 }]}
    >
      {!featured && (
        <Text style={[styles.origin, { color: colors.accent }]}>{origin}</Text>
      )}
      <Text numberOfLines={2} style={[s.label, featured && { fontSize: 14 }]}>
        {item.title}
      </Text>
      <Text style={s.hint}>
        {summary}
        {compact && " · Ukuran " + item.style.size}
      </Text>
    </View>
  );
  return (
    <View
      style={compact ? s.card : [styles.tile, { backgroundColor: colors.card }]}
    >
      <View style={compact ? s.row : undefined}>
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ disabled }}
          accessibilityLabel={`Pratinjau ${item.title}, ${origin}, ${summary}`}
          disabled={disabled}
          onPress={onPress}
          style={({ pressed }) => [
            StyleSheet.absoluteFill,
            { backgroundColor: pressed ? colors.accent + "20" : "transparent" },
          ]}
        />
        <View
          pointerEvents="box-none"
          style={compact ? { width: 72 } : undefined}
        >
          <Cover item={item} small={compact} />
          {!compact && (
            <View
              style={[
                styles.favorite,
                item.style.position === "Atas" ? { bottom: 5 } : { top: 5 },
              ]}
            >
              {favorite}
            </View>
          )}
        </View>
        {title}
        {compact && favorite}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { overflow: "hidden", borderRadius: 18 },
  info: { gap: 3 },
  origin: { fontWeight: "700", fontSize: 12 },
  favorite: { position: "absolute", right: 5, zIndex: 1 },
  cover: {
    aspectRatio: 0.75,
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
  },
  small: { aspectRatio: 9 / 14, borderRadius: 11 },
  caption: { alignItems: "center" },
  art: { justifyContent: "center", alignItems: "center", overflow: "hidden" },
  photo: { width: "100%", height: "100%" },
  stripes: { height: "95%", width: "200%", justifyContent: "space-evenly" },
  sun: {
    position: "absolute",
    right: "-28%",
    bottom: "-9%",
    width: "132%",
    aspectRatio: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  ring: {
    position: "absolute",
    borderRadius: 600,
    borderColor: "#FFB39888",
    borderWidth: 4,
  },
  center: { width: "38%", aspectRatio: 1, borderRadius: 600 },
  wave: {
    flexDirection: "row",
    width: "84%",
    height: "44%",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
