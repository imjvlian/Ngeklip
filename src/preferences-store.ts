import Storage from "expo-sqlite/kv-store";
import { Alert } from "react-native";
import { create } from "zustand";
import { preferences, readPreferences, type Preferences } from "./preferences";

const key = "settings-v1";
function load() {
  try {
    return readPreferences(Storage.getItemSync(key));
  } catch {
    return readPreferences(null);
  }
}
export const usePreferences = create<{
  values: Preferences;
  save: (patch: Partial<Preferences>) => boolean;
}>((set, get) => ({
  values: load(),
  save(patch) {
    try {
      const values = preferences.parse({ ...get().values, ...patch });
      Storage.setItemSync(key, JSON.stringify(values));
      set({ values });
      return true;
    } catch {
      Alert.alert(
        "Pengaturan gagal disimpan",
        "Periksa ruang penyimpanan perangkat.",
      );
      return false;
    }
  },
}));
