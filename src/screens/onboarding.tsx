import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { account, useAccount } from "../account";
import { homeLayout } from "../home-layout";
import { brand, useAppearance } from "./ui";

const key = "onboarding-v1";
const steps = [
  [
    "images-outline",
    "Pilih video",
    "Ketuk Proyek Baru untuk memilih video dari galeri atau tautan.",
  ],
  [
    "cut-outline",
    "Cari momen terbaik",
    "Potong sendiri atau gunakan Klip AI untuk mencari momen.",
  ],
  [
    "phone-portrait-outline",
    "Simpan ke galeri",
    "Atur bingkai 9:16, tambahkan teks, lalu ekspor klip.",
  ],
] as const;

export function FirstVisit() {
  const [visible, setVisible] = useState(() => {
    try {
      return Storage.getItemSync(key) !== "done";
    } catch {
      return false;
    }
  });
  if (!visible) return null;
  return (
    <Onboarding
      close={() => {
        try {
          Storage.setItemSync(key, "done");
        } catch {
          /* Keep the editor accessible if storage is full. */
        }
        setVisible(false);
      }}
    />
  );
}

export function Onboarding({ close }: { close: () => void }) {
  const { s, colors } = useAppearance();
  const { user, ready } = useAccount();
  const { width, height, fontScale } = useWindowDimensions();
  const { gutter, gap } = homeLayout(width, fontScale);
  const compact = height / fontScale < 700;
  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
      navigationBarTranslucent
    >
      <SafeAreaProvider style={s.page}>
        <SafeAreaView style={s.page}>
          <ScrollView
            contentContainerStyle={[styles.page, { padding: gutter }]}
          >
            <View style={[styles.content, { gap: compact ? gap : 24 }]}>
              <View style={[s.row, styles.brand]}>
                <Image
                  accessible={false}
                  source={require("../../assets/icons/ic_launcher_foreground.png")}
                  style={styles.logo}
                />
                <Text
                  accessibilityRole="header"
                  style={[s.title, styles.wordmark]}
                >
                  Ngeklip
                </Text>
              </View>
              <Text style={[s.title, styles.headline]}>
                Buat klip pertamamu
              </Text>
              <View style={[s.card, { gap: compact ? 12 : 20 }]}>
                {steps.map(([icon, title, detail], i) => (
                  <View
                    key={title}
                    accessible
                    accessibilityLabel={`Langkah ${i + 1}. ${title}. ${detail}`}
                    style={[s.row, styles.step]}
                  >
                    <View
                      style={[styles.icon, { backgroundColor: colors.button }]}
                    >
                      <Ionicons
                        name={icon}
                        size={22}
                        allowFontScaling={false}
                        color={colors.accent}
                      />
                    </View>
                    <View style={styles.description}>
                      <Text style={s.label}>{title}</Text>
                      <Text style={s.hint}>{detail}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Mulai Ngeklip"
                  accessibilityHint="Tutup panduan dan lanjutkan tanpa harus masuk"
                  onPress={close}
                  style={({ pressed }) => [
                    styles.button,
                    pressed && styles.pressed,
                  ]}
                >
                  <LinearGradient
                    colors={brand.button}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0.5 }}
                    style={StyleSheet.absoluteFill}
                  />
                  <Text style={[s.label, styles.primary]}>Mulai Ngeklip</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={20}
                    allowFontScaling={false}
                    color="white"
                  />
                </Pressable>
                {!!account && ready && !user && (
                  <>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityHint="Buka formulir akun Ngeklip"
                      onPress={() => {
                        close();
                        router.push("/account");
                      }}
                      style={({ pressed }) => [
                        styles.button,
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text
                        style={[
                          s.label,
                          styles.center,
                          { color: colors.accent },
                        ]}
                      >
                        Masuk atau daftar
                      </Text>
                    </Pressable>
                    <Text style={[s.hint, styles.center]}>
                      Edit tanpa akun. Masuk untuk menyalin kunci AI antar-HP.
                    </Text>
                  </>
                )}
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, justifyContent: "center" },
  content: { width: "100%", maxWidth: 460, alignSelf: "center" },
  brand: { justifyContent: "center", minHeight: 52 },
  logo: { width: 44, height: 44, transform: [{ scale: 432 / 156 }] },
  wordmark: { fontSize: 28, flexShrink: 1 },
  headline: { textAlign: "center", fontSize: 23 },
  step: { alignItems: "flex-start", gap: 12 },
  icon: { padding: 10, borderRadius: 14 },
  description: { flex: 1, gap: 3 },
  actions: { gap: 4 },
  button: {
    minHeight: 50,
    paddingVertical: 10,
    paddingHorizontal: 12,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: 16,
  },
  primary: { flexShrink: 1, color: "#FFFFFF", textAlign: "center" },
  center: { textAlign: "center" },
  pressed: { opacity: 0.72 },
});
