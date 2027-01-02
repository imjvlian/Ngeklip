import { router, useLocalSearchParams } from "expo-router";
import { Alert, Linking, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  legalContent,
  legalTitles,
  legalVersion,
  supportEmail,
} from "../legal";
import { Button, useAppearance } from "../screens/ui";

export default function LegalPage() {
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  const page = kind === "terms" ? "terms" : "privacy";
  const { s, colors } = useAppearance();
  return (
    <SafeAreaView style={s.page}>
      <View style={[s.row, { paddingHorizontal: 16, paddingVertical: 6 }]}>
        <Button
          icon="chevron-back"
          label="Kembali"
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/")
          }
        />
      </View>
      <ScrollView contentContainerStyle={s.body}>
        <Text style={[s.label, { color: colors.accent }]}>Ngeklip</Text>
        <Text accessibilityRole="header" style={s.title}>
          {legalTitles[page]}
        </Text>
        <Text style={s.hint}>
          Berlaku 2 Januari 2027 · Versi {legalVersion}
        </Text>
        {legalContent[page].map(([heading, text], i) => (
          <View key={heading} style={{ gap: 6, paddingVertical: 5 }}>
            <Text accessibilityRole="header" style={s.section}>
              {i + 1}. {heading}
            </Text>
            <Text
              selectable
              style={{ color: colors.text, fontSize: 16, lineHeight: 25 }}
            >
              {text}
            </Text>
          </View>
        ))}
        <View style={s.card}>
          <Text style={s.label}>Hubungi Ngeklip</Text>
          <Text selectable style={s.hint}>
            {supportEmail}
          </Text>
          <Button
            label="Kirim email"
            icon="mail-outline"
            onPress={() =>
              void Linking.openURL("mailto:" + supportEmail).catch(() =>
                Alert.alert("Salin alamat email", supportEmail),
              )
            }
          />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
