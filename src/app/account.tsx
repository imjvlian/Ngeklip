import Ionicons from "@expo/vector-icons/Ionicons";
import { router, useLocalSearchParams, useNavigation } from "expo-router";
import {
  ActivityIndicator,
  Keyboard,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { account, useAccount } from "../account";
import { homeLayout } from "../home-layout";
import { AccountPanel } from "../screens/account-panel";
import { AuthForm } from "../screens/auth-form";
import { Button, useAppearance } from "../screens/ui";

export default function AccountScreen() {
  const { guide, welcome } = useLocalSearchParams<{
    guide?: string;
    welcome?: string;
  }>();
  const { s, colors } = useAppearance();
  const { user, ready } = useAccount();
  const { width, fontScale } = useWindowDimensions();
  const navigation = useNavigation();
  const { gutter } = homeLayout(width, fontScale);
  function leave() {
    if (!navigation.isFocused()) return;
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }
  return (
    <SafeAreaView style={s.page}>
      <View
        style={[s.row, { paddingHorizontal: gutter - 8, paddingVertical: 6 }]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Kembali"
          onPress={leave}
          style={({ pressed }) => ({
            width: 48,
            height: 48,
            alignItems: "center",
            justifyContent: "center",
            borderRadius: 18,
            backgroundColor: pressed ? colors.button : undefined,
          })}
        >
          <Ionicons name="chevron-back" color={colors.text} size={24} />
        </Pressable>
        <Text accessibilityRole="header" style={[s.section, { flex: 1 }]}>
          Akun Ngeklip
        </Text>
      </View>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          paddingTop: 8,
          paddingBottom: 36,
        }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View
          style={{ gap: 14, width: "100%", maxWidth: 480, alignSelf: "center" }}
        >
          {guide === "1" && (
            <View style={s.card}>
              <Text style={s.label}>
                {user
                  ? "Akun terhubung"
                  : "Masuk untuk memulihkan kunci AI dari akunmu atau daftar untuk membuat akun baru."}
              </Text>
              <Button
                label="Kembali ke panduan"
                onPress={leave}
                icon="arrow-back"
              />
            </View>
          )}
          {!ready ? (
            <ActivityIndicator
              accessibilityLabel="Memeriksa sesi"
              color={colors.accent}
            />
          ) : user ? (
            <AccountPanel email={user.email} id={user.id} key={user.id} />
          ) : (
            <>
              {account ? (
                <AuthForm
                  initialMode={welcome === "register" ? "register" : "login"}
                  onSuccess={leave}
                />
              ) : (
                <Text style={s.label}>Layanan akun belum tersedia.</Text>
              )}
              <View
                style={[
                  s.row,
                  { alignItems: "flex-start", paddingHorizontal: 6 },
                ]}
              >
                <Ionicons
                  name="phone-portrait-outline"
                  color={colors.muted}
                  size={18}
                />
                <Text style={[s.hint, { flex: 1 }]}>
                  Kunci AI akun dipulihkan saat masuk. Proyek, profil dan media
                  tetap di perangkat ini.
                </Text>
              </View>
              {!welcome && (
                <Pressable
                  accessibilityRole="button"
                  onPress={leave}
                  style={({ pressed }) => ({
                    alignItems: "center",
                    justifyContent: "center",
                    minHeight: 48,
                    opacity: pressed ? 0.65 : 1,
                  })}
                >
                  <Text style={[s.label, { color: colors.accent }]}>
                    Lanjut tanpa akun
                  </Text>
                </Pressable>
              )}
            </>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
