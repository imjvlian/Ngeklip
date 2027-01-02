import { useCallback, useState } from "react";
import {
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useFocusEffect, useScrollToTop } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Constants from "expo-constants";
import Storage from "expo-sqlite/kv-store";
import { Paths } from "expo-file-system";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAccount } from "../../account";
import { targets, tourScroll } from "../../screens/onboarding";
import { useAccountKeys } from "../../account-keys";
import { useAppearance, brand } from "../../screens/ui";
import { useIdentity } from "../../creator-store";
import { ProfileAvatar } from "../../screens/profile-avatar";
import {
  notificationsAllowed,
  pushAvailable,
} from "../../screens/promo-settings";
import { usePreferences } from "../../preferences-store";
import { formatSpace } from "../../preferences";
import {
  settingsGroups,
  settingsItems,
  pushSummary,
  type SettingsItem,
} from "../../settings-menu";
import { modelPreferenceKey, readModels } from "../../model-preferences";

function open(item: SettingsItem) {
  if (item === "account") return router.push("/account");
  if (item === "support") {
    void Linking.openURL("https://trakteer.id/devbyjvlian").catch(() =>
      Alert.alert(
        "Trakteer tidak bisa dibuka",
        "Buka trakteer.id/devbyjvlian di browser untuk memberi dukungan.",
      ),
    );
    return;
  }
  router.push({ pathname: "/preference", params: { section: item } });
}

const accents = {
  light: ["#A71561", "#6336B1", "#B44320", "#38519C"],
  dark: ["#FF86BA", "#C4A6FF", "#FFAA88", "#9EBEFF"],
};
export default function Settings() {
  const list = tourScroll.settings;
  useScrollToTop(list);
  const { s, scheme, colors, mode } = useAppearance();
  const { values } = usePreferences();
  const { displayName, username } = useIdentity();
  const user = useAccount((state) => state.user);
  const plan = useAccount((state) => state.plan);
  const phase = useAccountKeys((state) => state.phase);
  const ids = useAccountKeys((state) => state.ids);
  const [free, setFree] = useState("");
  const [model, setModel] = useState("");
  const [allowed, setAllowed] = useState(false);
  useFocusEffect(
    useCallback(() => {
      setAllowed(notificationsAllowed());
      try {
        setFree(formatSpace(Paths.availableDiskSpace) + " tersedia");
      } catch {
        setFree("");
      }
      try {
        const choices = readModels(Storage.getItemSync(modelPreferenceKey));
        setModel(
          [
            choices.analysis && "Momen · " + choices.analysis.model,
            choices.transcription &&
              "Transkripsi · " + choices.transcription.model,
          ]
            .filter(Boolean)
            .join(" · "),
        );
      } catch {
        setModel("");
      }
    }, []),
  );
  const theme = scheme === "dark" ? "Gelap" : "Terang";
  const summaries: Record<SettingsItem, string> = {
    account: user ? "Sudah masuk · Kelola akun" : "Masuk atau buat akun",
    nova: plan === "nova" ? "Nova aktif" : "Gratis · Lihat manfaat Nova",
    appearance: mode === "system" ? "Ikuti sistem · " + theme : theme,
    preview: values.preview,
    export: values.resolution + " · " + values.fps + " fps · " + values.bitrate,
    storage: free || "Video, cache dan unduhan",
    notifications: pushSummary(values, allowed, pushAvailable),
    providers:
      phase === "loading"
        ? "Memulihkan kunci…"
        : phase === "locked"
          ? "Verifikasi akun diperlukan"
          : phase === "offline"
            ? "Akun offline"
            : user && ids.length
              ? ids.length + " kunci akun · Kelola penyedia"
              : "Kunci dan uji koneksi",
    models: model || "Transkripsi dan analisis momen",
    transfer: user
      ? "Kirim atau terima kunci lokal"
      : "Masuk untuk transfer antar-HP",
    privacy: "Data, tautan dan izin sumber",
    help: "Panduan awal dan solusi kendala",
    support: "@devbyjvlian · Dukungan sukarela",
    about: Constants.expoConfig?.version
      ? "Versi " + Constants.expoConfig.version
      : "Tentang aplikasi",
  };
  return (
    <SafeAreaView edges={["top", "left", "right"]} style={s.page}>
      <ScrollView
        ref={list}
        onScroll={(event) => {
          tourScroll.offset = event.nativeEvent.contentOffset.y;
        }}
        scrollEventThrottle={32}
        contentContainerStyle={[s.body, { paddingBottom: 32, gap: 20 }]}
      >
        <Text accessibilityRole="header" style={s.title}>
          Pengaturan
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={"Profil saya, " + displayName}
          onPress={() => router.push("/profile")}
          style={({ pressed }) => ({ opacity: pressed ? 0.78 : 1 })}
        >
          <LinearGradient
            colors={
              scheme === "dark"
                ? ["#392245", "#321D32", "#2F201F"]
                : ["#F2E7FF", "#FFE8F2", "#FFEDE5"]
            }
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={[s.row, { padding: 18, borderRadius: 22, gap: 14 }]}
          >
            <LinearGradient
              colors={brand.gradient}
              style={{ borderRadius: 32, padding: 2 }}
            >
              <View
                style={{
                  padding: 3,
                  backgroundColor: colors.card,
                  borderRadius: 30,
                }}
              >
                <ProfileAvatar size={48} />
              </View>
            </LinearGradient>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={s.section} numberOfLines={1}>
                {displayName}
              </Text>
              <Text style={s.hint}>
                {username
                  ? "@" + username
                  : "Profil saya · Level dan aktivitas"}
              </Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.text} />
          </LinearGradient>
        </Pressable>
        {settingsGroups.map(([heading, items], group) => {
          const tint = accents[scheme][group];
          return (
            <View key={heading} style={{ gap: 9 }}>
              <Text
                accessibilityRole="header"
                style={[s.label, { marginLeft: 5, color: colors.muted }]}
              >
                {heading}
              </Text>
              <View
                style={[s.card, { padding: 0, gap: 0, overflow: "hidden" }]}
              >
                {items.map((item, index) => {
                  const [label, icon] = settingsItems[item];
                  const external = item === "support";
                  const color = external ? colors.accent : tint;
                  return (
                    <Pressable
                      key={item}
                      ref={targets[item]}
                      accessibilityRole={external ? "link" : "button"}
                      accessibilityLabel={label + ", " + summaries[item]}
                      onPress={() => open(item)}
                      style={({ pressed }) => [
                        s.row,
                        {
                          paddingHorizontal: 15,
                          gap: 13,
                          backgroundColor: pressed
                            ? colors.button
                            : colors.card,
                        },
                      ]}
                    >
                      <View
                        style={{
                          width: 38,
                          height: 38,
                          backgroundColor: color + "19",
                          borderRadius: 12,
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Ionicons name={icon} size={21} color={color} />
                      </View>
                      <View
                        style={[
                          s.row,
                          {
                            flex: 1,
                            minHeight: 70,
                            paddingVertical: 12,
                            borderTopWidth: index
                              ? StyleSheet.hairlineWidth
                              : 0,
                            borderTopColor: colors.border,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={s.label}>{label}</Text>
                          <Text numberOfLines={2} style={s.hint}>
                            {summaries[item]}
                          </Text>
                        </View>
                        <Ionicons
                          name={external ? "open-outline" : "chevron-forward"}
                          size={18}
                          color={colors.muted}
                        />
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          );
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
