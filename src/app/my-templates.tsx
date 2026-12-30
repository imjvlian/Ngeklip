import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useSQLiteContext } from "expo-sqlite";
import { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { personalKey, removeTemplate } from "../database/templates";
import { filterPresets, type Preset } from "../presets";
import { TemplateForm } from "../screens/template-form";
import { Cover, useFavorites } from "../screens/templates";
import { Button, useAppearance } from "../screens/ui";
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
  return (
    <SafeAreaView style={s.page}>
      <FlatList
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        data={filterPresets(query, [], false, items)}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={
          <View style={{ gap: 14 }}>
            <View style={s.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Kembali"
                hitSlop={10}
                onPress={() =>
                  router.canGoBack()
                    ? router.back()
                    : router.replace("/templates")
                }
              >
                <Ionicons name="arrow-back" size={25} color={colors.text} />
              </Pressable>
              <Text style={[s.title, { flex: 1 }]}>Template Saya</Text>
            </View>
            <Text style={s.hint}>
              {items.length} template pribadi di perangkat ini
            </Text>
            <Button
              active
              icon="add"
              label="Buat template"
              onPress={() => setForm("new")}
            />
            {(items.length > 0 || !!query) && (
              <TextInput
                value={query}
                onChangeText={setQuery}
                accessibilityLabel="Cari template saya"
                placeholder="Cari nama, teks, atau posisi"
                placeholderTextColor={colors.muted}
                style={s.input}
              />
            )}
            {!!error && (
              <>
                <Text style={s.error}>{error}</Text>
                <Button label="Coba lagi" onPress={refresh} />
              </>
            )}
          </View>
        }
        ListEmptyComponent={
          !loaded ? (
            <ActivityIndicator />
          ) : error ? undefined : (
            <View
              style={[s.card, { alignItems: "center", paddingVertical: 32 }]}
            >
              <Ionicons
                name={query.trim() ? "search-outline" : "layers-outline"}
                size={42}
                color={colors.muted}
              />
              <Text style={s.label}>
                {query.trim()
                  ? "Template tidak ditemukan"
                  : "Buat gaya teks pertamamu"}
              </Text>
              {query.trim() ? (
                <Button label="Hapus pencarian" onPress={() => setQuery("")} />
              ) : (
                <Text style={[s.hint, { textAlign: "center" }]}>
                  Atur warna, ukuran, dan posisi teks untuk klip 9:16. Kamu juga
                  bisa menyimpan gaya dari menu Teks di editor.
                </Text>
              )}
            </View>
          )
        }
        renderItem={({ item }) => {
          const open = () =>
            router.push({ pathname: "/template", params: { id: item.id } });
          return (
            <View style={s.card}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={"Pratinjau " + item.title}
                onPress={open}
                style={s.row}
              >
                <View style={{ width: 76 }}>
                  <Cover item={item} />
                </View>
                <View style={{ flex: 1, gap: 5 }}>
                  <Text numberOfLines={2} style={s.label}>
                    {item.title}
                  </Text>
                  <Text style={s.hint}>
                    9:16 · {item.style.position} · Ukuran {item.style.size}
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  color={colors.muted}
                  size={20}
                />
              </Pressable>
              <View style={[s.row, { flexWrap: "wrap" }]}>
                <Button active label="Gunakan" onPress={open} />
                <Button label="Edit" onPress={() => setForm(item)} />
                <Button label="Hapus" onPress={() => confirmDelete(item)} />
              </View>
            </View>
          );
        }}
      />
      {form && (
        <TemplateForm
          original={form === "new" ? undefined : form}
          close={() => setForm(null)}
          saved={() => {
            setForm(null);
            setQuery("");
            refresh();
          }}
        />
      )}
    </SafeAreaView>
  );
}
