import { router, useScrollToTop } from "expo-router";
import { useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { creators, explore, filters } from "../../community";
import { useCommunity } from "../../community-store";
import { Avatar, CommunityGrid, creatorProfile } from "../../screens/community";
import { ProfileAvatar } from "../../screens/profile-avatar";
import { Button, useAppearance } from "../../screens/ui";

export default function Community() {
  const { s, colors } = useAppearance();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);
  useScrollToTop(list);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<(typeof filters)[number]>("Populer");
  const liked = useCommunity((state) => state.activity.liked);
  const items = explore(query, filter, liked);
  return (
    <SafeAreaView style={s.page} edges={["top", "left", "right"]}>
      <ScrollView
        ref={list}
        contentContainerStyle={s.body}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={[s.row, { flexWrap: "wrap" }]}>
          <Text accessibilityRole="header" style={[s.title, { flexGrow: 1 }]}>
            Komunitas
          </Text>
          <Text
            style={{
              color: colors.accent,
              backgroundColor: colors.button,
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: 12,
              fontWeight: "700",
              fontSize: 12,
            }}
          >
            Konten contoh
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Profil saya"
            onPress={() => router.push("/profile")}
            style={{ padding: 5 }}
          >
            <ProfileAvatar size={38} />
          </Pressable>
        </View>
        <Text style={s.hint}>
          Kreator dan jumlah suka adalah contoh. Suka, favorit dan laporan hanya
          tersimpan di HP ini.
        </Text>
        <View
          style={[
            s.row,
            s.input,
            { paddingVertical: 0, backgroundColor: colors.card },
          ]}
        >
          <Ionicons name="search-outline" size={20} color={colors.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            accessibilityLabel="Cari di komunitas"
            autoCorrect={false}
            placeholder="Template, @kreator, kategori"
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
              <Ionicons name="close-circle" color={colors.muted} size={20} />
            </Pressable>
          )}
        </View>
        {!query.trim() && (
          <View style={[s.row, { flexWrap: "wrap", gap: 8 }]}>
            {creators.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                accessibilityLabel={"Buka profil contoh " + c.name}
                onPress={() => creatorProfile(c)}
                style={{
                  flexGrow: 1,
                  flexBasis: 80,
                  backgroundColor: colors.card,
                  borderRadius: 18,
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 12,
                }}
              >
                <Avatar creator={c} size={50} />
                <Text style={[s.label, { fontSize: 13, textAlign: "center" }]}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {filters.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected: filter === key }}
              onPress={() => {
                Keyboard.dismiss();
                setFilter(key);
              }}
              style={{
                backgroundColor: filter === key ? colors.button : colors.card,
                flexGrow: 1,
                paddingHorizontal: 12,
                minHeight: 48,
                alignItems: "center",
                justifyContent: "center",
                borderRadius: 15,
              }}
            >
              <Text
                style={[s.label, filter === key && { color: colors.accent }]}
              >
                {key}
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={s.hint} accessibilityLiveRegion="polite">
          {items.length} template · Ketuk hati untuk Favorit, jempol untuk
          Disukai.
        </Text>
        {items.length ? (
          <CommunityGrid items={items} />
        ) : (
          <View style={s.card}>
            <Text style={s.label}>
              {query.trim()
                ? "Tidak ada hasil yang cocok."
                : "Template yang kamu sukai akan muncul di sini."}
            </Text>
            <Button
              label="Lihat semua template contoh"
              onPress={() => {
                Keyboard.dismiss();
                setFilter("Populer");
                setQuery("");
                list.current?.scrollTo({ y: 0 });
              }}
            />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
