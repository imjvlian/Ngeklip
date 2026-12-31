import { homeLayout } from "../home-layout";
import { personalKey } from "../database/templates";
import { useMyTemplates } from "./use-my-templates";
import { community } from "../community";
import { useCommunity } from "../community-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useScrollToTop } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Storage from "expo-sqlite/kv-store";
import { useRef, useState } from "react";
import {
  Alert,
  Image,
  Keyboard,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { create } from "zustand";
import { filterPresets, presets, type Preset } from "../presets";
import { Button, useAppearance } from "./ui";

function readFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(
      Storage.getItemSync("favorite-templates") ?? "[]",
    );
    if (!Array.isArray(saved)) return [];
    const known = new Set([...presets, ...community].map((p) => p.id));
    return [
      ...new Set(
        saved.filter(
          (id): id is string =>
            typeof id === "string" &&
            (known.has(id) || personalKey(id) !== null),
        ),
      ),
    ];
  } catch {
    return [];
  }
}

export const useFavorites = create<{
  ids: string[];
  toggle: (id: string) => void;
}>((set, get) => ({
  ids: readFavorites(),
  toggle(id) {
    const current = get().ids;
    const ids = current.includes(id)
      ? current.filter((key) => key !== id)
      : [...current, id];
    try {
      Storage.setItemSync("favorite-templates", JSON.stringify(ids));
      set({ ids });
    } catch {
      Alert.alert(
        "Favorit gagal disimpan",
        "Periksa ruang penyimpanan perangkat.",
      );
    }
  },
}));

export function FavoriteButton({ preset }: { preset: Preset }) {
  const { ids, toggle } = useFavorites();
  const selected = ids.includes(preset.id);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={
        selected
          ? "Hapus " + preset.title + " dari favorit"
          : "Tambahkan " + preset.title + " ke favorit"
      }
      onPress={() => toggle(preset.id)}
      hitSlop={2}
      style={styles.favorite}
    >
      <Ionicons
        name={selected ? "heart" : "heart-outline"}
        color={selected ? "#FF82BA" : "white"}
        size={20}
      />
    </Pressable>
  );
}

export function Cover({ item }: { item: Preset }) {
  const { style, id, poster } = item;
  return (
    <LinearGradient colors={poster} style={styles.cover}>
      {id === "senja" || personalKey(id) !== null ? (
        <Image
          source={require("../../assets/senja.jpg")}
          style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
        />
      ) : ["sorotan", "intro", "arena", "replay"].includes(id) ? (
        <View
          style={{
            position: "absolute",
            transform: [{ rotate: id === "intro" ? "40deg" : "-20deg" }],
            gap: 12,
          }}
        >
          {[1, 2, 3, 4, 5].map((n) => (
            <View
              key={n}
              style={{
                height: n * 4,
                width: 400,
                backgroundColor: id === "intro" ? "#FF9BCE44" : "#A17CFF50",
              }}
            />
          ))}
        </View>
      ) : ["cerita", "kota", "pagi"].includes(id) ? (
        <View style={{ position: "absolute", bottom: -44, right: -56 }}>
          {[184, 148, 112, 76].map((size) => (
            <View
              key={size}
              style={{
                position: "absolute",
                bottom: (184 - size) / 2,
                right: (184 - size) / 2,
                width: size,
                height: size,
                borderRadius: 100,
                borderColor: "#FF8EA6",
                borderWidth: 9,
              }}
            />
          ))}
        </View>
      ) : ["podcast", "bincang"].includes(id) ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
          {[14, 28, 18, 40, 78, 38, 12, 34, 60, 32, 20, 46, 16, 22, 12].map(
            (height, i) => (
              <View
                key={i}
                style={{
                  width: 4,
                  height,
                  borderRadius: 2,
                  backgroundColor: "#7EE5DBAA",
                }}
              />
            ),
          )}
        </View>
      ) : (
        <Ionicons name="chatbox-ellipses" size={104} color="#DAB7FF33" />
      )}
      <View
        style={[
          StyleSheet.absoluteFill,
          {
            padding: 12,
            justifyContent:
              style.position === "Atas"
                ? "flex-start"
                : style.position === "Tengah"
                  ? "center"
                  : "flex-end",
          },
        ]}
      >
        <Text
          numberOfLines={3}
          adjustsFontSizeToFit
          style={{
            color: style.color,
            fontSize: Math.min(style.size, 21),
            fontWeight: "900",
            letterSpacing: -0.7,
            textShadowColor: "#0009",
            textShadowRadius: 5,
          }}
        >
          {style.caption}
        </Text>
      </View>
    </LinearGradient>
  );
}

export function Templates({
  featured = false,
  disabled = false,
  items = presets,
}: {
  featured?: boolean;
  disabled?: boolean;
  items?: readonly Preset[];
}) {
  const { s } = useAppearance();
  const { width, fontScale } = useWindowDimensions();
  const { templateWidth, gutter, railGap } = homeLayout(width, fontScale);
  const cards = items.map((item) => (
    <View key={item.id} style={{ width: featured ? templateWidth : "48%" }}>
      <Pressable
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={"Pratinjau " + item.title}
        onPress={() => {
          Keyboard.dismiss();
          router.push({ pathname: "/template", params: { id: item.id } });
        }}
        style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1, gap: 7 })}
      >
        <Cover item={item} />
        <Text
          style={[s.label, { fontSize: 14 }]}
          numberOfLines={featured ? 2 : 1}
        >
          {item.title}
        </Text>
        <Text style={s.hint}>9:16 · {item.style.position}</Text>
      </Pressable>
      <View
        style={{
          position: "absolute",
          right: 6,
          ...(item.style.position !== "Atas"
            ? { top: 6 }
            : featured
              ? {
                  top:
                    templateWidth / styles.cover.aspectRatio -
                    styles.favorite.height -
                    6,
                }
              : { bottom: 64 }),
        }}
      >
        <FavoriteButton preset={item} />
      </View>
    </View>
  ));
  return featured ? (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      decelerationRate="fast"
      snapToInterval={templateWidth + railGap}
      style={{ marginHorizontal: -gutter }}
      contentContainerStyle={{ paddingHorizontal: gutter, gap: railGap }}
    >
      {cards}
    </ScrollView>
  ) : (
    <View
      style={{
        flexDirection: "row",
        flexWrap: "wrap",
        justifyContent: "space-between",
        rowGap: 22,
      }}
    >
      {cards}
    </View>
  );
}

export default function TemplatePage() {
  const { s, colors } = useAppearance();
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<"all" | "saved" | "downloads">("all");
  const downloads = useCommunity((state) => state.activity.downloads);
  const ids = useFavorites((state) => state.ids);
  const downloaded = community.filter((t) => downloads.includes(t.id));
  const { items: mine } = useMyTemplates();
  const [limit, setLimit] = useState(18);
  const catalog =
    section === "downloads"
      ? downloaded
      : section === "saved"
        ? [...presets, ...community, ...mine]
        : [...presets, ...downloaded, ...mine];
  const items = filterPresets(query, ids, section === "saved", catalog);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(list);
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
      <ScrollView
        ref={list}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={s.body}
      >
        <Text style={s.title}>Template</Text>
        <Button
          icon="layers-outline"
          label="Template Saya"
          onPress={() => router.push("/my-templates")}
        />
        <View
          style={[
            s.input,
            s.row,
            { backgroundColor: colors.card, paddingVertical: 0 },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            autoCorrect={false}
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Cari template"
            placeholder="Cari gaya teks atau posisi"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, color: colors.text, minHeight: 48 }}
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              hitSlop={10}
              onPress={() => setQuery("")}
            >
              <Ionicons name="close-circle" size={20} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          <Button
            label="Semua"
            active={section === "all"}
            onPress={() => setSection("all")}
          />
          <Button
            icon="heart"
            label={"Favorit (" + ids.length + ")"}
            active={section === "saved"}
            onPress={() => setSection("saved")}
          />
          <Button
            label="Unduhan"
            active={section === "downloads"}
            onPress={() => setSection("downloads")}
          />
        </View>
        {items.length ? (
          <>
            <Templates items={items.slice(0, limit)} />
            {items.length > limit && (
              <Button
                label="Muat lagi"
                onPress={() => setLimit((n) => n + 18)}
              />
            )}
          </>
        ) : (
          <View style={{ gap: 12, alignItems: "center", paddingVertical: 36 }}>
            <Ionicons
              name={query.trim() ? "search-outline" : "heart-outline"}
              color={colors.muted}
              size={40}
            />
            <Text style={s.label}>
              {query.trim()
                ? "Template tidak ditemukan"
                : section === "downloads"
                  ? "Belum ada unduhan"
                  : "Belum ada favorit"}
            </Text>
            <Text style={s.hint}>
              {query.trim()
                ? "Coba judul atau posisi teks lain."
                : section === "downloads"
                  ? "Unduh gaya teks melalui tab Komunitas."
                  : "Ketuk ikon hati untuk menyimpan template."}
            </Text>
            <Button
              label="Lihat semua"
              onPress={() => {
                setSection("all");
                setQuery("");
              }}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  cover: {
    aspectRatio: 0.78,
    width: "100%",
    borderRadius: 16,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
  },
  favorite: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#160F27BD",
  },
});
