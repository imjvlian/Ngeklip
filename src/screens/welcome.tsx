import Ionicons from "@expo/vector-icons/Ionicons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { useEffect } from "react";
import {
  BackHandler,
  Image,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { account, useAccount } from "../account";
import { brand, Button, useAppearance } from "./ui";

export function Welcome({ next }: { next: () => void }) {
  const { s, colors } = useAppearance();
  const { ready, user } = useAccount();
  const { height, fontScale } = useWindowDimensions();
  const compact = height / fontScale < 690;
  useEffect(() => {
    if (ready && user) next();
  }, [ready, user, next]);
  function open(welcome: "register" | "login") {
    router.push({ pathname: "/account", params: { welcome } });
  }
  return (
    <Modal
      visible
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={() => BackHandler.exitApp()}
    >
      <SafeAreaProvider style={s.page}>
        <SafeAreaView style={s.page}>
          <ScrollView
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: "center",
              paddingHorizontal: 24,
              paddingVertical: 20,
            }}
          >
            <View
              style={{
                width: "100%",
                maxWidth: 420,
                alignSelf: "center",
                gap: compact ? 20 : 34,
              }}
            >
              <View style={[s.row, { justifyContent: "center" }]}>
                <Image
                  accessible={false}
                  source={require("../../assets/icons/ic_launcher_foreground.png")}
                  style={{ width: 40, height: 40, transform: [{ scale: 2.6 }] }}
                />
                <Text style={s.title}>Ngeklip</Text>
              </View>
              <View
                accessible={false}
                importantForAccessibility="no-hide-descendants"
                style={{
                  width: "94%",
                  alignSelf: "center",
                  height: compact ? 132 : 212,
                  marginVertical: 6,
                }}
              >
                <LinearGradient
                  colors={brand.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={{
                    position: "absolute",
                    inset: 0,
                    borderRadius: 26,
                    transform: [{ rotate: "-4deg" }],
                  }}
                />
                <View
                  style={{
                    flex: 1,
                    borderRadius: 24,
                    overflow: "hidden",
                    borderWidth: 2,
                    borderColor: colors.page,
                    backgroundColor: colors.card,
                  }}
                >
                  <Image
                    source={require("../../assets/senja.jpg")}
                    resizeMode="cover"
                    style={{ width: "100%", height: "100%" }}
                  />
                  <LinearGradient
                    colors={["#100C1900", "#100C1999"]}
                    style={{
                      position: "absolute",
                      inset: 0,
                      justifyContent: "center",
                      alignItems: "center",
                    }}
                  >
                    <View
                      style={{
                        padding: 14,
                        borderRadius: 40,
                        backgroundColor: "#FFFFFF30",
                        borderColor: "#FFFFFFAA",
                        borderWidth: 1,
                      }}
                    >
                      <Ionicons name="cut-outline" color="white" size={30} />
                    </View>
                    <View
                      style={{
                        position: "absolute",
                        bottom: 12,
                        left: 18,
                        right: 18,
                        flexDirection: "row",
                        gap: 4,
                        alignItems: "center",
                      }}
                    >
                      {["#FFFFFF88", brand.pink, brand.peach].map(
                        (backgroundColor, i) => (
                          <View
                            key={i}
                            style={{
                              flex: i === 1 ? 2 : 1,
                              height: 10,
                              backgroundColor,
                              borderRadius: 3,
                            }}
                          />
                        ),
                      )}
                      <View
                        style={{
                          position: "absolute",
                          left: "43%",
                          height: 24,
                          width: 3,
                          borderRadius: 2,
                          backgroundColor: "white",
                        }}
                      />
                    </View>
                  </LinearGradient>
                </View>
              </View>
              <View style={{ gap: 10 }}>
                <Text
                  accessibilityRole="header"
                  style={[
                    s.title,
                    { textAlign: "center", fontSize: 28, lineHeight: 35 },
                  ]}
                >
                  Selamat datang di Ngeklip
                </Text>
                <Text
                  style={[
                    s.hint,
                    { textAlign: "center", fontSize: 15, lineHeight: 22 },
                  ]}
                >
                  Temukan momen terbaik dari video panjang dan ubah jadi klip
                  yang siap dibagikan.
                </Text>
              </View>
              <View style={{ gap: 10 }}>
                {account && !user ? (
                  <>
                    <Button
                      active
                      label="Daftar gratis"
                      onPress={() => open("register")}
                    />
                    <Button label="Masuk" onPress={() => open("login")} />
                  </>
                ) : null}
                {!user && (
                  <Pressable
                    accessibilityRole="button"
                    onPress={next}
                    style={({ pressed }) => ({
                      minHeight: 48,
                      alignItems: "center",
                      justifyContent: "center",
                      opacity: pressed ? 0.65 : 1,
                    })}
                  >
                    <Text
                      style={[
                        s.hint,
                        { fontWeight: "600", textDecorationLine: "underline" },
                      ]}
                    >
                      Lanjutkan sebagai tamu
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
