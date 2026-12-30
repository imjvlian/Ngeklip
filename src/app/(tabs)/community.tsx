import { useScrollToTop } from "expo-router";
import { useRef, useState } from "react";
import { Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { creators, explore, filters } from "../../community";
import { useCommunity } from "../../community-store";
import { Avatar, CommunityGrid, creatorProfile } from "../../screens/community";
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
          <Text style={s.title}>Komunitas</Text>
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
            Demo lokal
          </Text>
        </View>
        <Text style={s.hint}>
          Kreator dan jumlah suka adalah contoh. Aktivitasmu hanya tersimpan di
          perangkat ini.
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
            placeholder="Template, kreator, kategori"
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
          <View style={s.row}>
            {creators.map((c) => (
              <Pressable
                key={c.id}
                accessibilityRole="button"
                onPress={() => creatorProfile(c)}
                style={{
                  flex: 1,
                  alignItems: "center",
                  gap: 6,
                  paddingVertical: 6,
                }}
              >
                <Avatar creator={c} size={50} />
                <Text style={[s.label, { fontSize: 13 }]} numberOfLines={1}>
                  {c.name}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {filters.map((key) => (
            <Button
              key={key}
              label={key}
              active={filter === key}
              onPress={() => setFilter(key)}
            />
          ))}
        </View>
        {items.length ? (
          <CommunityGrid items={items} />
        ) : (
          <Text style={s.hint}>
            {query.trim()
              ? "Tidak ada hasil yang cocok."
              : "Template yang kamu sukai akan muncul di sini."}
          </Text>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
