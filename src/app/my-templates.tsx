import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useFocusEffect } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useCallback, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { personalKey, removeTemplate } from "../database/templates";
import { filterPresets, type Preset } from "../presets";
import { TemplateForm } from "../screens/template-form";
import { TemplateCard } from "../screens/template-card";
import { FavoriteButton, useFavorites } from "../screens/templates";
import { homeLayout } from "../home-layout";
import { brand, Button, useAppearance } from "../screens/ui";
import { useMyTemplates } from "../screens/use-my-templates";

export default function MyTemplates() {
  const { s, colors } = useAppearance();
  const db = useSQLiteContext();
  const { items, loaded, error, refresh } = useMyTemplates();
  const [form, setForm] = useState<Preset | "new" | null>(null);
  const [query, setQuery] = useState("");
  function confirmDelete(item: Preset) {
    const key = personalKey(item.id);
    if (!key) return;
    Alert.alert(
      "Hapus template “" + item.title + "”?",
      "Proyek yang sudah memakai template ini tetap tersimpan tanpa perubahan.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: async () => {
            try {
              await db.runAsync(removeTemplate, key);
              const favorites = useFavorites.getState();
              if (favorites.ids.includes(item.id)) favorites.toggle(item.id);
              refresh();
            } catch {
              Alert.alert("Template gagal dihapus", "Silakan coba lagi.");
            }
          },
        },
      ],
    );
  }

  const { width, fontScale } = useWindowDimensions();
  const { gutter, gap } = homeLayout(width, fontScale);
  const stacked = (width - gutter * 2) / fontScale < 352;
  const [focused, setFocused] = useState(false);
  const list = useRef<FlatList<Preset>>(null);
  const offset = useRef(0);
  const restore = useRef<number | null>(null);
  const results = filterPresets(query, [], false, items);

  useFocusEffect(
    useCallback(() => {
      if (restore.current === null) return;
      const frame = requestAnimationFrame(() => {
        if (restore.current === null) return;
        list.current?.scrollToOffset({
          offset: restore.current,
          animated: false,
        });
        restore.current = null;
      });
      return () => cancelAnimationFrame(frame);
    }, []),
  );

  function search(next: string) {
    setQuery(next);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  function open(item: Preset, use = false) {
    Keyboard.dismiss();
    restore.current = offset.current;
    router.push({
      pathname: "/template",
      params: use ? { id: item.id, action: "use" } : { id: item.id },
    });
  }
  function edit(item: Preset | "new") {
    Keyboard.dismiss();
    setForm(item);
  }
  return (
    <SafeAreaView style={s.page}>
      <View
        style={{
          flexDirection: stacked ? "column" : "row",
          paddingHorizontal: gutter,
          paddingTop: 8,
          paddingBottom: 8,
          gap,
        }}
      >
        <View
          style={[s.row, !stacked && { flex: 1 }, { marginLeft: -10, gap: 4 }]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Kembali"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/templates")
            }
            style={({ pressed }) => [
              styles.icon,
              pressed && { backgroundColor: colors.button },
            ]}
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text
            accessibilityRole="header"
            style={[s.title, { flex: 1, fontSize: 21 }]}
          >
            Template Saya
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Buat template"
          onPress={() => edit("new")}
          style={({ pressed }) => ({ opacity: pressed ? 0.75 : 1 })}
        >
          <LinearGradient
            colors={brand.button}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[styles.action, { gap: 6 }]}
          >
            <Ionicons name="add" size={21} color="white" />
            <Text
              style={[s.label, { color: "white", fontSize: 14, flexShrink: 1 }]}
            >
              Buat template
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
      <FlatList
        ref={list}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: 8,
          paddingBottom: 24,
          gap,
        }}
        onScroll={(event) => {
          offset.current = Math.max(0, event.nativeEvent.contentOffset.y);
        }}
        scrollEventThrottle={32}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={results}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={{ gap: 12 }}>
            {(items.length > 0 || !!query) && (
              <>
                <View
                  style={[
                    s.row,
                    styles.search,
                    {
                      backgroundColor: colors.card,
                      borderColor: focused ? colors.accent : colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name="search-outline"
                    size={20}
                    color={colors.muted}
                  />
                  <TextInput
                    value={query}
                    onChangeText={search}
                    accessibilityLabel="Cari template saya"
                    placeholder="Cari nama, teks, atau posisi"
                    placeholderTextColor={colors.muted}
                    returnKeyType="search"
                    autoCorrect={false}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    style={{
                      flex: 1,
                      minHeight: 48,
                      color: colors.text,
                      fontSize: 15,
                    }}
                  />
                  {!!query && (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Bersihkan pencarian"
                      onPress={() => search("")}
                      style={styles.icon}
                    >
                      <Ionicons
                        name="close-circle"
                        size={20}
                        color={colors.muted}
                      />
                    </Pressable>
                  )}
                </View>
                <Text style={s.hint} accessibilityLiveRegion="polite">
                  {query.trim()
                    ? results.length + " dari " + items.length + " template"
                    : items.length + " template di perangkat ini"}
                </Text>
              </>
            )}
            {!!error && (
              <>
                <Text accessibilityRole="alert" style={s.error}>
                  {error}
                </Text>
                <Button label="Coba lagi" onPress={refresh} />
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          !loaded ? (
            <ActivityIndicator color={colors.accent} />
          ) : error ? undefined : (
            <View
              style={[s.card, { alignItems: "center", paddingVertical: 32 }]}
            >
              <View style={[styles.empty, { backgroundColor: colors.button }]}>
                <Ionicons
                  name={query.trim() ? "search-outline" : "layers-outline"}
                  size={32}
                  color={colors.accent}
                />
              </View>
              <Text style={[s.section, { textAlign: "center" }]}>
                {query.trim()
                  ? "Template tidak ditemukan"
                  : "Buat gaya teks pertamamu"}
              </Text>
              {query.trim() ? (
                <Button label="Hapus pencarian" onPress={() => search("")} />
              ) : (
                <Text style={[s.hint, { textAlign: "center" }]}>
                  Ketuk Buat template untuk mengatur warna, ukuran, dan posisi
                  teks. Kamu juga bisa menyimpan gaya dari menu Teks di editor.
                </Text>
              )}
            </View>
          )
        }
        renderItem={({ item }) => (
          <TemplateCard
            item={item}
            compact
            onPress={() => open(item)}
            favorite={<FavoriteButton preset={item} />}
          >
            <View style={[s.row, { gap: 8, flexWrap: "wrap" }]}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Gunakan " + item.title}
                accessibilityHint="Pilih video untuk proyek baru dengan template ini."
                onPress={() => open(item, true)}
                style={({ pressed }) => ({
                  flexGrow: 1,
                  opacity: pressed ? 0.75 : 1,
                })}
              >
                <LinearGradient
                  colors={brand.button}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.action}
                >
                  <Text style={[s.label, { color: "white", fontSize: 14 }]}>
                    Gunakan
                  </Text>
                </LinearGradient>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Ubah template " + item.title}
                accessibilityHint="Sunting nama dan gaya template yang disimpan."
                onPress={() => edit(item)}
                style={({ pressed }) => [
                  styles.action,
                  {
                    flexGrow: 1,
                    backgroundColor: colors.button,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <Ionicons name="pencil-outline" size={16} color={colors.text} />
                <Text style={[s.label, { fontSize: 14 }]}>Ubah</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Hapus template " + item.title}
                onPress={() => confirmDelete(item)}
                style={({ pressed }) => [
                  styles.icon,
                  {
                    backgroundColor: pressed
                      ? colors.button
                      : colors.error + "12",
                  },
                ]}
              >
                <Ionicons name="trash-outline" size={19} color={colors.error} />
              </Pressable>
            </View>
          </TemplateCard>
        )}
      />
      {form && (
        <TemplateForm
          original={form === "new" ? undefined : form}
          close={() => setForm(null)}
          saved={() => {
            if (form === "new") search("");
            setForm(null);
            refresh();
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  action: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    paddingHorizontal: 12,
    gap: 5,
    paddingVertical: 8,
  },
  search: { paddingLeft: 14, borderWidth: 1, borderRadius: 15 },
  empty: {
    width: 68,
    height: 68,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
});
