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

export function PromoSettings() {
  const { s, colors } = useAppearance();
  const { values, save } = usePreferences();
  const [allowed, update] = useState(notificationsAllowed);
  const [busy, setBusy] = useState(false);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") update(notificationsAllowed());
    });
    return () => sub.remove();
  }, []);
  async function toggle(next: boolean) {
    if (busy) return;
    setError("");
    setDenied(false);
    if (!next) {
      save({ promo: false });
      return;
    }
    setBusy(true);
    try {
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
      if (granted) save({ promo: true });
      else setDenied(true);
    } catch {
      setDenied(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <View style={s.row}>
        <Text style={[s.label, { flex: 1 }]}>Promo dan penawaran</Text>
        <Switch
          accessibilityLabel="Promo dan penawaran"
          disabled={busy}
          value={values.promo}
          onValueChange={toggle}
          trackColor={{ false: colors.track, true: colors.accent }}
        />
      </View>
      <Text style={s.hint}>
        Pilihan ini berlaku di perangkat ini saat promo tersedia. Mematikan
        promo tidak mematikan notifikasi progres ekspor.
      </Text>
      {!allowed && (denied || values.promo) && (
        <>
          <Text style={s.error} accessibilityRole="alert">
            Notifikasi diblokir Android. Izinkan notifikasi di pengaturan
            perangkat.{!values.promo && " Lalu aktifkan kembali promo di sini."}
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
          {!!error && <Text style={s.hint}>{error}</Text>}
        </>
      )}
    </>
  );
}
