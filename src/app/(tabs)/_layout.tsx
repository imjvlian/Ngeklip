import { Tabs } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { brand, useAppearance } from "../../screens/ui";

import { tabs, backBehavior } from "../../navigation";
export default function MainTabs() {
  const { colors } = useAppearance();
  const { bottom } = useSafeAreaInsets();
  return (
    <Tabs
      backBehavior={backBehavior}
      screenOptions={{
        headerShown: false,
        lazy: true,
        tabBarHideOnKeyboard: true,
        tabBarLabelPosition: "below-icon",
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "600" },
        tabBarIconStyle: { width: 44, height: 30 },
        tabBarItemStyle: { paddingTop: 4, paddingBottom: 6 },
        tabBarStyle: {
          height: 66 + bottom,
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: StyleSheet.hairlineWidth,
          elevation: 0,
        },
        sceneStyle: { backgroundColor: colors.page },
      }}
    >
      {tabs.map(([name, title, active, outline]) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarAccessibilityLabel: title,
            tabBarButtonTestID: "tab-" + name,
            tabBarIcon: ({ focused }) => (
              <View style={styles.icon}>
                {focused && (
                  <LinearGradient
                    colors={brand.button}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={StyleSheet.absoluteFill}
                  />
                )}
                <Ionicons
                  name={focused ? active : outline}
                  size={21}
                  color={focused ? "white" : colors.muted}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: {
    width: 44,
    height: 30,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
    overflow: "hidden",
  },
});
