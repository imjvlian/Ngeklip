import { Redirect, router, useLocalSearchParams } from "expo-router";
import { ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { creators, community } from "../community";
import { Avatar, CommunityGrid } from "../screens/community";
import { Button, useAppearance } from "../screens/ui";

export default function Creator() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const creator = creators.find((c) => c.id === id);
  const { s } = useAppearance();
  if (!creator) return <Redirect href="/community" />;
  const items = community.filter((item) => item.creator === creator.id);
  return (
    <SafeAreaView style={s.page}>
      <ScrollView contentContainerStyle={s.body}>
        <View style={s.row}>
          <Button
            icon="chevron-back"
            label="Kembali"
            onPress={() =>
              router.canGoBack() ? router.back() : router.replace("/community")
            }
          />
          <View style={{ flex: 2 }} />
        </View>
        <View style={{ alignItems: "center", gap: 8 }}>
          <Avatar creator={creator} size={80} />
          <Text style={s.title}>{creator.name}</Text>
          <Text style={s.hint}>@{creator.id} · Profil demo</Text>
          <Text style={[s.hint, { textAlign: "center" }]}>{creator.bio}</Text>
        </View>
        <Text style={s.label}>Template kreator ({items.length})</Text>
        <CommunityGrid items={items} />
      </ScrollView>
    </SafeAreaView>
  );
}
