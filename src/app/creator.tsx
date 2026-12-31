import { Redirect, router, useLocalSearchParams } from "expo-router";
import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { useCommunity } from "../community-store";
import { Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { creators, creatorCollection } from "../community";
import { Avatar, CommunityGrid } from "../screens/community";
import { useAppearance } from "../screens/ui";

export default function Creator() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const creator = creators.find((c) => c.id === id);
  const { s, colors } = useAppearance();
  const liked = useCommunity((state) => state.activity.liked);
  if (!creator) return <Redirect href="/community" />;
  const { items, likes } = creatorCollection(creator.id, liked);
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { paddingHorizontal: 12, paddingVertical: 6 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          style={{ padding: 12 }}
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/community")
          }
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={s.section}>
          Profil kreator
        </Text>
      </View>
      <ScrollView contentContainerStyle={[s.body, { paddingTop: 8 }]}>
        <LinearGradient
          colors={[creator.color + "36", colors.card]}
          style={[
            s.card,
            { alignItems: "center", gap: 8, paddingVertical: 22 },
          ]}
        >
          <Avatar creator={creator} size={76} />
          <Text style={s.title}>{creator.name}</Text>
          <Text style={[s.label, { color: colors.accent }]}>
            @{creator.id} · Profil demo
          </Text>
          <Text style={[s.hint, { textAlign: "center", color: colors.text }]}>
            {creator.bio}
          </Text>
          <Text style={s.hint}>
            {items.length} template · {likes} suka demo
          </Text>
        </LinearGradient>
        <Text style={s.hint}>
          Profil dan jumlah suka adalah contoh. Interaksimu hanya tersimpan di
          HP ini.
        </Text>
        <Text style={s.section}>Template kreator</Text>
        <CommunityGrid items={items} creatorPage />
      </ScrollView>
    </SafeAreaView>
  );
}
