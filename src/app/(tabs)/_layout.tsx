import { Tabs } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import Ionicons from "@expo/vector-icons/Ionicons";
import { StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { brand, useAppearance } from "../../screens/ui";

import { tabs, backBehavior } from "../../navigation";
import { Tour, targets } from "../../screens/onboarding";

export default function MainTabs() {
  const { colors } = useAppearance();
  const { bottom, left, right } = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const slot = (width - Math.max(left, right) * 2) / tabs.length;
  const fontSize = slot >= 80 ? 12 : 11;
  const scaledSize = fontSize * fontScale;
  const tight = slot < scaledSize * 6;

  return (
    <>
      <Tabs
        backBehavior={backBehavior}
        screenOptions={{
          headerShown: false,
          lazy: true,
          tabBarHideOnKeyboard: true,
          tabBarLabelPosition: "below-icon",
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.muted,
          tabBarIconStyle: styles.iconSlot,
          tabBarStyle: {
            height:
              68 + bottom + Math.max(0, Math.ceil((scaledSize - 12) * 1.4)),
            paddingTop: 3,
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
              // Give longer labels a little extra room before fitting the text.
              tabBarItemStyle: {
                flex: tight ? 1 + (title.length - 8) * 0.05 : 1,
                minWidth: 48,
              },
              tabBarLabel: ({ focused, color }) => (
                <Text
                  adjustsFontSizeToFit
                  numberOfLines={1}
                  style={[
                    styles.label,
                    { color, fontSize, fontWeight: focused ? "700" : "500" },
                  ]}
                >
                  {title}
                </Text>
              ),
              tabBarIcon: ({ focused }) => (
                <View
                  ref={targets[name]}
                  collapsable={false}
                  style={[styles.iconSlot, styles.icon]}
                >
                  {focused && (
                    <LinearGradient
                      colors={brand.button}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0.6 }}
                      style={StyleSheet.absoluteFill}
                    />
                  )}
                  <Ionicons
                    name={focused ? active : outline}
                    size={22}
                    allowFontScaling={false}
                    color={focused ? "white" : colors.muted}
                  />
                </View>
              ),
            }}
          />
        ))}
      </Tabs>
      <Tour />
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    alignSelf: "stretch",
    textAlign: "center",
    marginTop: 4,
    // Use part of the tab button's 5 dp inset without shrinking its hit area.
    marginHorizontal: -3,
  },
  iconSlot: { width: 48, height: 32 },
  icon: {
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 16,
    overflow: "hidden",
  },
});
