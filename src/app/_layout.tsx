import { GestureHandlerRootView } from "react-native-gesture-handler";
import { Stack, ThemeProvider, DarkTheme, DefaultTheme } from "expo-router";
import { useAppearance } from "../screens/ui";
import { SQLiteProvider, type SQLiteDatabase } from "expo-sqlite";
import { StatusBar } from "expo-status-bar";
import { migrations, cleanupImports } from "../database/migrations";
import { usePushSync } from "../screens/promo-settings";
import { useUsageSync } from "../usage-client";

async function migrate(db: SQLiteDatabase) {
  const row = await db.getFirstAsync<{ user_version: number }>(
    "PRAGMA user_version",
  );
  const version = row?.user_version ?? 0;
  if (version > migrations.length)
    throw new Error("Perbarui Ngeklip untuk membuka proyek di perangkat ini.");
  await db.withTransactionAsync(async () => {
    for (let i = version; i < migrations.length; i++) {
      await db.execAsync(migrations[i] + " PRAGMA user_version = " + (i + 1));
    }
    await db.runAsync(cleanupImports, Date.now());
  });
}

export default function Layout() {
  usePushSync();
  useUsageSync();
  const { scheme, colors } = useAppearance();
  const base = scheme === "dark" ? DarkTheme : DefaultTheme;
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SQLiteProvider databaseName="ngeklip.db" onInit={migrate}>
        <ThemeProvider
          value={{
            ...base,
            colors: {
              ...base.colors,
              background: colors.page,
              card: colors.card,
              text: colors.text,
              border: colors.border,
              primary: colors.accent,
            },
          }}
        >
          <StatusBar style={scheme === "dark" ? "light" : "dark"} />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.page },
            }}
          >
            <Stack.Screen name="(tabs)" />
            <Stack.Screen name="template" />
            <Stack.Screen name="creator" />
            <Stack.Screen name="profile" />
            <Stack.Screen name="account" />
            <Stack.Screen name="preference" />
            <Stack.Screen name="my-templates" />
            <Stack.Screen
              name="editor"
              options={{ gestureEnabled: false, animation: "slide_from_right" }}
            />
          </Stack>
        </ThemeProvider>
      </SQLiteProvider>
    </GestureHandlerRootView>
  );
}
