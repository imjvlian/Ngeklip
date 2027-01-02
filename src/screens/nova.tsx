import { Text, Linking } from "react-native";
import { router } from "expo-router";
import { useAccount } from "../account";
import { novaEnabled, novaRequest, useNova } from "../nova";
import { Button, useAppearance } from "./ui";

export function NovaSettings() {
  const { s } = useAppearance();
  const { user, plan } = useAccount();
  const { busy, message, price } = useNova();
  return (
    <>
      <Text style={s.section}>
        {plan === "nova" ? "Nova aktif" : "Paket Gratis"}
      </Text>
      <Text style={s.hint}>
        Dengan Nova, gunakan stiker pilihan dan ekspor video tanpa iklan.
      </Text>
      {!novaEnabled ? (
        plan !== "nova" && (
          <Text style={s.hint}>Langganan Nova belum tersedia.</Text>
        )
      ) : !user ? (
        <Button
          label="Masuk untuk melanjutkan"
          onPress={() => router.push("/account")}
        />
      ) : (
        <>
          {plan === "nova" ? (
            <Button
              label="Kelola di Google Play"
              onPress={() =>
                void Linking.openURL(
                  "https://play.google.com/store/account/subscriptions",
                ).catch(() =>
                  useNova.setState({
                    message:
                      "Buka Langganan di Google Play untuk mengelola Nova.",
                  }),
                )
              }
            />
          ) : (
            <>
              {price && (
                <Text style={s.hint}>
                  Diperpanjang otomatis setiap bulan. Batalkan kapan saja di
                  Google Play.
                </Text>
              )}
              <Button
                active
                disabled={busy}
                label={
                  price
                    ? "Langganan · " + price + " per bulan"
                    : "Lihat harga bulanan"
                }
                onPress={() => void novaRequest(price ? "buy" : "price")}
              />
            </>
          )}
          <Button
            disabled={busy}
            label="Pulihkan pembelian"
            onPress={() => void novaRequest("restore")}
          />
          {(busy || !!message) && (
            <Text accessibilityLiveRegion="polite" style={s.hint}>
              {busy ? "Menghubungi Google Play…" : message}
            </Text>
          )}
        </>
      )}
    </>
  );
}
