import {
  changePush,
  pushKeys,
  pushCategories,
  selectedPush,
  type PushKey,
} from "../settings-menu";
import { requireOptionalNativeModule } from "expo";
import { useEffect, useState } from "react";
import {
  AppState,
  Linking,
  PermissionsAndroid,
  Platform,
  Switch,
  Text,
  View,
} from "react-native";
import { usePreferences } from "../preferences-store";
import { Button, useAppearance } from "./ui";

const native = requireOptionalNativeModule<{
  notificationsAllowed?: () => boolean;
}>("NativeVideo");
export function notificationsAllowed() {
  try {
    return native?.notificationsAllowed?.() === true;
  } catch {
    return false;
  }
}

const push = requireOptionalNativeModule<{
  available: boolean;
  configure: (categories: PushKey[]) => boolean;
}>("NgeklipPush");
export const pushAvailable = push?.available === true;

function sync() {
  if (!push?.available) return true;
  try {
    const values = usePreferences.getState().values;
    return push.configure(notificationsAllowed() ? selectedPush(values) : []);
  } catch {
    return false;
  }
}

export function usePushSync() {
  useEffect(() => {
    if (!pushAvailable) return;
    sync();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") sync();
    });
    return () => sub.remove();
  }, []);
}

const descriptions = {
  promo: "Diskon dan penawaran khusus Nova.",
  news: "Kabar layanan, template, dan aset baru.",
  updates: "Pemberitahuan saat versi baru tersedia.",
};

export function PromoSettings() {
  const { s, colors } = useAppearance();
  const { values, save } = usePreferences();
  const selected = selectedPush(values);
  const [allowed, update] = useState(notificationsAllowed);
  const [busy, wait] = useState(false);
  const [denied, deny] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") update(notificationsAllowed());
    });
    return () => sub.remove();
  }, []);
  async function toggle(key: PushKey, next: boolean) {
    if (busy) return;
    wait(true);
    deny(false);
    setError("");
    try {
      if (next && pushAvailable) {
        if (
          Platform.OS === "android" &&
          Platform.Version >= 33 &&
          !notificationsAllowed()
        )
          await PermissionsAndroid.request(
            PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS,
          );
        const granted = notificationsAllowed();
        update(granted);
        if (!granted) {
          deny(true);
          return;
        }
      }
      if (
        save(changePush(usePreferences.getState().values, key, next)) &&
        !sync()
      )
        setError(
          "Pilihan belum tersinkron. Buka kembali aplikasi untuk mencoba lagi.",
        );
    } catch {
      setError("Pilihan belum dapat diterapkan. Coba lagi.");
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <Text style={s.section}>Kabar dari Ngeklip</Text>
      <Text style={s.hint}>
        Pilih kabar untuk perangkat ini. Notifikasi progres ekspor tetap
        terpisah.
      </Text>
      {!pushAvailable && (
        <Text style={s.hint}>
          Pilihan disimpan di HP ini dan berlaku saat layanan notifikasi
          tersedia.
        </Text>
      )}
      <Text style={s.hint}>
        Jika diaktifkan, Firebase Cloud Messaging akan memakai pengenal
        perangkat untuk mengirim kabar yang kamu pilih.
      </Text>
      {pushKeys.map((key) => (
        <View key={key} style={s.row}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.label}>{pushCategories[key]}</Text>
            <Text style={s.hint}>{descriptions[key]}</Text>
          </View>
          <Switch
            accessibilityLabel={pushCategories[key]}
            disabled={busy}
            value={selected.includes(key)}
            onValueChange={(next) => void toggle(key, next)}
            trackColor={{ false: colors.track, true: colors.accent }}
          />
        </View>
      ))}
      {pushAvailable && !allowed && (denied || selected.length > 0) && (
        <>
          <Text style={s.error} accessibilityRole="alert">
            Notifikasi diblokir Android. Izinkan di pengaturan perangkat lalu
            periksa pilihanmu di sini.
          </Text>
          <Button
            label="Buka pengaturan Android"
            onPress={() =>
              void Linking.openSettings().catch(() =>
                setError(
                  "Buka Pengaturan Android → Aplikasi → Ngeklip → Notifikasi.",
                ),
              )
            }
          />
        </>
      )}
      {!!error && (
        <Text style={s.error} accessibilityRole="alert">
          {error}
        </Text>
      )}
    </>
  );
}
