import { projectPresets } from "../project-presets";
import { OnlineAssets } from "./online-assets";
import { homeLayout } from "../home-layout";
import { personalKey } from "../database/templates";
import { useMyTemplates } from "./use-my-templates";
import { community } from "../community";
import { useCommunity } from "../community-store";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useScrollToTop, useFocusEffect } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Storage from "expo-sqlite/kv-store";
import { useCallback, useMemo, useRef, useState } from "react";
import {
  Alert,
  ActivityIndicator,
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
import { Button, useAppearance, brand } from "./ui";
import { TemplateCard } from "./template-card";
import {
  collections,
  templateCollections,
  type Collection,
} from "../template-collections";
export { Cover } from "./template-card";

function readFavorites(): string[] {
  try {
    const saved: unknown = JSON.parse(
      Storage.getItemSync("favorite-templates") ?? "[]",
    );
    if (!Array.isArray(saved)) return [];
    const known = new Set(
      [...presets, ...projectPresets, ...community].map((p) => p.id),
    );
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

export function Templates({
  featured = false,
  disabled = false,
  items = presets,
}: {
  featured?: boolean;
  disabled?: boolean;
  items?: readonly Preset[];
}) {
  const { width, fontScale } = useWindowDimensions();
  const { templateWidth, gutter, railGap } = homeLayout(width, fontScale);
  const cards = items.map((item) => (
    <View key={item.id} style={{ width: featured ? templateWidth : "48%" }}>
      <TemplateCard
        item={item}
        featured={featured}
        disabled={disabled}
        favorite={<FavoriteButton preset={item} />}
        onPress={() => {
          Keyboard.dismiss();
          router.push({ pathname: "/template", params: { id: item.id } });
        }}
      />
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

const pageSize = 18;

export default function TemplatePage() {
  const { s, colors } = useAppearance();
  const { width, fontScale } = useWindowDimensions();
  const { gutter } = homeLayout(width, fontScale);
  const [query, setQuery] = useState("");
  const [section, setSection] = useState<Collection>("catalog");
  const [limit, setLimit] = useState(pageSize);
  const downloads = useCommunity((state) => state.activity.downloads);
  const ids = useFavorites((state) => state.ids);
  const { items: mine, loaded, error, refresh } = useMyTemplates();
  const groups = useMemo(
    () => templateCollections(downloads, ids, mine),
    [downloads, ids, mine],
  );
  const items = filterPresets(query, [], false, groups[section]);
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const focused = useRef(false);
  useScrollToTop(list);
  useFocusEffect(
    useCallback(() => {
      focused.current = true;
      const y = offset.current;
      const frame =
        y > 0
          ? requestAnimationFrame(() =>
              list.current?.scrollTo({ y, animated: false }),
            )
          : null;
      return () => {
        focused.current = false;
        if (frame !== null) cancelAnimationFrame(frame);
      };
    }, []),
  );
  function search(next: string) {
    setLimit(pageSize);
    setQuery(next);
  }
  function switchCollection(next: Collection) {
    Keyboard.dismiss();
    if (section === next) return;
    setSection(next);
    setLimit(pageSize);
    offset.current = 0;
    list.current?.scrollTo({ y: 0, animated: false });
  }
  const searching = !!query.trim();
  const waiting = section === "favorites" && !loaded;
  const failed = section === "favorites" && !!error;
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
      <ScrollView
        ref={list}
        onScroll={(event) => {
          if (!focused.current) return;
          offset.current = Math.max(0, event.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={[
          s.body,
          { paddingHorizontal: gutter, paddingBottom: 30 },
        ]}
      >
        <View
          style={[s.row, { justifyContent: "space-between", flexWrap: "wrap" }]}
        >
          <Text accessibilityRole="header" style={s.title}>
            Template
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Template Saya"
            accessibilityHint="Buat dan kelola template pribadi"
            onPress={() => {
              Keyboard.dismiss();
              router.push("/my-templates");
            }}
            style={({ pressed }) => [
              s.row,
              {
                backgroundColor: colors.card,
                minHeight: 48,
                paddingHorizontal: 12,
                borderRadius: 16,
                gap: 7,
                opacity: pressed ? 0.7 : 1,
                maxWidth: "100%",
              },
            ]}
          >
            <Ionicons name="layers-outline" color={colors.accent} size={20} />
            <Text
              style={[
                s.label,
                { color: colors.accent, fontSize: 14, flexShrink: 1 },
              ]}
            >
              Template Saya
            </Text>
            <Ionicons name="chevron-forward" color={colors.accent} size={16} />
          </Pressable>
        </View>
        {section === "catalog" && !searching && (
          <OnlineAssets type="template" />
        )}
        <View
          style={[
            s.row,
            {
              backgroundColor: colors.card,
              borderRadius: 15,
              paddingLeft: 14,
              paddingRight: 4,
            },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            autoCorrect={false}
            value={query}
            onChangeText={search}
            accessibilityLabel="Cari template"
            placeholder="Cari judul, teks atau posisi"
            placeholderTextColor={colors.muted}
            style={{ flex: 1, color: colors.text, minHeight: 50, fontSize: 15 }}
            returnKeyType="search"
          />
          {!!query && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Bersihkan pencarian"
              style={styles.clear}
              onPress={() => search("")}
            >
              <Ionicons name="close-circle" size={21} color={colors.muted} />
            </Pressable>
          )}
        </View>
        <View
          accessibilityRole="tablist"
          style={[
            s.row,
            {
              backgroundColor: colors.card,
              borderRadius: 17,
              padding: 4,
              gap: 4,
              flexWrap: "wrap",
            },
          ]}
        >
          {collections.map(([id, title]) => {
            const active = section === id;
            const label =
              id === "favorites" && loaded && !error
                ? title + " (" + groups.favorites.length + ")"
                : title;
            return (
              <Pressable
                key={id}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: active }}
                onPress={() => switchCollection(id)}
                style={({ pressed }) => [
                  styles.tab,
                  {
                    minWidth: Math.min(86 * fontScale, width - gutter * 2 - 8),
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                {active && (
                  <LinearGradient
                    colors={brand.button}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <Text
                  style={[
                    s.label,
                    {
                      textAlign: "center",
                      color: active ? "#fff" : colors.muted,
                      fontSize: 14,
                    },
                  ]}
                >
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
        {failed && (
          <View style={s.card}>
            <Text accessibilityRole="alert" style={s.error}>
              {error}
            </Text>
            <Button label="Coba lagi" onPress={refresh} />
          </View>
        )}
        {waiting ? (
          <ActivityIndicator
            color={colors.accent}
            accessibilityLabel="Memuat favorit"
          />
        ) : items.length ? (
          <>
            <Text style={s.hint} accessibilityLiveRegion="polite">
              {items.length}{" "}
              {searching
                ? "hasil pencarian"
                : section === "favorites"
                  ? "template favorit"
                  : section === "downloads"
                    ? "template dari Komunitas"
                    : "template bawaan dan unduhan"}
            </Text>
            <Templates items={items.slice(0, limit)} />
            {items.length > limit && (
              <Button
                label="Muat lagi"
                onPress={() => setLimit((n) => n + pageSize)}
              />
            )}
          </>
        ) : (
          !failed && (
            <View
              style={[s.card, { alignItems: "center", paddingVertical: 30 }]}
            >
              <View
                style={[styles.emptyIcon, { backgroundColor: colors.button }]}
              >
                <Ionicons
                  name={
                    searching
                      ? "search-outline"
                      : section === "downloads"
                        ? "download-outline"
                        : "heart-outline"
                  }
                  color={colors.accent}
                  size={30}
                />
              </View>
              <Text style={[s.section, { textAlign: "center" }]}>
                {searching
                  ? "Template tidak ditemukan"
                  : section === "downloads"
                    ? "Belum ada unduhan"
                    : "Belum ada favorit"}
              </Text>
              <Text style={[s.hint, { textAlign: "center" }]}>
                {searching
                  ? "Coba judul, teks atau posisi lain di koleksi ini."
                  : section === "downloads"
                    ? "Pilih Unduh di Komunitas untuk menambahkan gaya ke katalog."
                    : "Ketuk ikon hati pada template untuk menyimpannya di sini."}
              </Text>
              <Button
                active
                label={
                  searching
                    ? "Hapus pencarian"
                    : section === "downloads"
                      ? "Buka Komunitas"
                      : "Lihat katalog"
                }
                onPress={() => {
                  Keyboard.dismiss();
                  if (searching) search("");
                  else if (section === "downloads")
                    router.navigate("/community");
                  else switchCollection("catalog");
                }}
              />
            </View>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  favorite: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#160F27BD",
  },
  clear: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: {
    width: 64,
    height: 64,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  tab: {
    flexGrow: 1,
    flexBasis: 0,
    minHeight: 48,
    paddingVertical: 8,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 13,
    overflow: "hidden",
  },
});
