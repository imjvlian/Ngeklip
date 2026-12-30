import Storage from "expo-sqlite/kv-store";
import { Alert } from "react-native";
import { create } from "zustand";
import {
  readActivity,
  updateActivity,
  type Action,
  type Activity,
} from "./community";

const key = "community-demo-v1";
function load() {
  try {
    return readActivity(Storage.getItemSync(key));
  } catch {
    return readActivity(null);
  }
}
export const useCommunity = create<{
  activity: Activity;
  act: (action: Action) => boolean;
}>((set, get) => ({
  activity: load(),
  act(action) {
    try {
      const activity = updateActivity(get().activity, action);
      Storage.setItemSync(key, JSON.stringify(activity));
      set({ activity });
      return true;
    } catch {
      Alert.alert(
        "Gagal menyimpan perubahan",
        "Periksa ruang penyimpanan perangkat.",
      );
      return false;
    }
  },
}));
