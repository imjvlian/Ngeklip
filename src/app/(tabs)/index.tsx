import Library from "../../screens/library";
import { useFocusEffect, useNavigation } from "expo-router";
import { useCallback, useRef } from "react";
import { AppState } from "react-native";
import { scheduleProjectTab } from "../../navigation";

export default function Home() {
  const navigation = useNavigation<{
    preload(name: "projects"): void;
    isFocused(): boolean;
    getState(): { routes: { name: string }[] } | undefined;
  }>();
  const prepared = useRef(false);
  useFocusEffect(
    useCallback(() => {
      if (prepared.current) return;
      return scheduleProjectTab(() => {
        if (AppState.currentState !== "active" || !navigation.isFocused())
          return;
        const state = navigation.getState();
        if (!state || state.routes.some((route) => route.name === "projects"))
          return;
        // Only mount the shell. useProjects reads SQLite on focus.
        navigation.preload("projects");
        prepared.current = true;
      });
    }, [navigation]),
  );
  return <Library />;
}
