import { useIsFocused } from "expo-router";
import { useSyncExternalStore } from "react";
import { AppState } from "react-native";

function subscribe(notify: () => void) {
  const subscription = AppState.addEventListener("change", notify);
  return () => subscription.remove();
}

function foreground() {
  return AppState.currentState === "active";
}

// Navigation can cover a screen while Android keeps the app active.
export function usePreviewVisible() {
  const focused = useIsFocused();
  const active = useSyncExternalStore(subscribe, foreground);
  return active && focused;
}
