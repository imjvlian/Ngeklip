import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import Storage from "expo-sqlite/kv-store";
import { useState } from "react";
import { Image, Modal, ScrollView, Text, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { account, useAccount } from "../account";
import { Button, useAppearance } from "./ui";

const key = "onboarding-v1";
const steps = [
  [
    "images-outline",
    "Pilih video",
    "Ketuk Proyek Baru untuk membuka galeri atau menempelkan tautan.",
  ],
  [
    "cut-outline",
    "Temukan momen terbaik",
    "Potong sendiri di editor atau gunakan Klip AI untuk mencari momen.",
  ],
  [
    "phone-portrait-outline",
    "Siapkan klip vertikal",
    "Atur bingkai 9:16, tambahkan teks, lalu ekspor ke galeri.",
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
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              padding: 24,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 460,
                alignSelf: "center",
                gap: 24,
              }}
            >
              <LinearGradient
                colors={["#7725FE21", "#FF448B1A", "#FC742815"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={{
                  borderRadius: 30,
                  alignItems: "center",
                  paddingVertical: 26,
                  gap: 14,
                  overflow: "hidden",
                }}
              >
                <Image
                  accessible={false}
                  source={require("../../assets/icons/ic_launcher_foreground.png")}
                  style={{
                    width: 70,
                    height: 70,
                    transform: [{ scale: 432 / 156 }],
                  }}
                />
                <Text
                  accessibilityRole="header"
                  style={[s.title, { fontSize: 32 }]}
                >
                  Ngeklip
                </Text>
              </LinearGradient>
              <View style={{ gap: 20 }}>
                {steps.map(([icon, title, detail]) => (
                  <View
                    key={title}
                    style={[s.row, { alignItems: "flex-start", gap: 14 }]}
                  >
                    <View
                      style={{
                        padding: 11,
                        borderRadius: 15,
                        backgroundColor: colors.button,
                      }}
                    >
                      <Ionicons name={icon} size={22} color={colors.accent} />
                    </View>
                    <View style={{ flex: 1, gap: 4 }}>
                      <Text style={s.label}>{title}</Text>
                      <Text style={s.hint}>{detail}</Text>
                    </View>
                  </View>
                ))}
              </View>
              <View style={{ gap: 10 }}>
                <Button
                  active
                  label="Mulai Ngeklip"
                  icon="arrow-forward"
                  onPress={close}
                />
                {!!account && ready && !user && (
                  <>
                    <Button
                      label="Masuk atau daftar"
                      onPress={() => {
                        close();
                        router.push("/profile");
                      }}
                    />
                    <Text style={[s.hint, { textAlign: "center" }]}>
                      Kamu bisa mengedit tanpa akun. Masuk untuk menyalin kunci
                      AI antar-HP.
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
