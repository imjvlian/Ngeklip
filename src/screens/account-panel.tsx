import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { account, transferPort, useAccount } from "../account";
import { useCreator } from "../creator-store";
import { AccountKeyPanel } from "./account-key-panel";
import { Button, useAppearance } from "./ui";

export function AccountPanel({ id, email }: { id: string; email: string }) {
  const { data, loading } = useCreator();
  const { s, colors } = useAppearance();
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function submit(action: "cancel" | "logout") {
    if (!account || pending.current || useAccount.getState().user?.id !== id)
      return;
    pending.current = true;
    setBusy(true);
    setMessage("");
    try {
      if (action === "logout") {
        const { error } = await account.auth.signOut({ scope: "local" });
        if (error) throw new Error();
      } else {
        const port = transferPort(id);
        const row = await port.read();
        if (row && (!port.current() || !(await port.erase(row.transfer_id))))
          throw new Error();
        setMessage(row ? "Transfer dibatalkan." : "Tidak ada transfer aktif.");
      }
    } catch {
      setMessage("Permintaan gagal. Periksa koneksi dan coba lagi.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <View style={s.card}>
        <View style={s.row}>
          <Ionicons name="checkmark-circle" size={23} color={colors.accent} />
          <Text style={s.label}>Sudah masuk</Text>
        </View>
        <Text selectable style={s.section}>
          {email}
        </Text>
        <Button
          label={
            data
              ? data.display_name + " · @" + data.username
              : loading
                ? "Memuat profil…"
                : "Lengkapi profil"
          }
          disabled={loading}
          onPress={() => router.push("/profile")}
        />
      </View>
      <AccountKeyPanel id={id} email={email} />
      <View style={s.card}>
        <Text style={s.section}>Transfer manual</Text>
        <Text style={s.hint}>
          Masuk dengan akun yang sama di kedua HP pribadi. Di Pengaturan, buka
          Transfer API key dan pilih penyedia yang sama. Kode transfer berlaku
          10 menit.
        </Text>
        <Button
          active
          icon="settings-outline"
          label="Transfer API key"
          disabled={busy}
          onPress={() =>
            router.navigate({
              pathname: "/preference",
              params: { section: "transfer" },
            })
          }
        />
        <Button
          label="Batalkan transfer"
          disabled={busy}
          onPress={() => void submit("cancel")}
        />
        {(busy || !!message) && (
          <Text accessibilityLiveRegion="polite" style={s.hint}>
            {busy ? "Memproses…" : message}
          </Text>
        )}
      </View>
      <Text style={s.hint}>
        Kunci akun hanya aktif selama kamu masuk. Salinan lokal tetap bisa
        dipakai. Hapus kunci di Pengaturan sebelum meminjamkan HP.
      </Text>
      <Button
        icon="log-out-outline"
        label="Keluar dari HP ini"
        disabled={busy}
        onPress={() =>
          Alert.alert(
            "Keluar dari akun?",
            "Kunci akun akan dikunci. Kunci lokal dan proyek tetap tersimpan di HP ini. Sesi di perangkat lain tetap aktif.",
            [
              { text: "Batal", style: "cancel" },
              {
                text: "Keluar",
                style: "destructive",
                onPress: () => void submit("logout"),
              },
            ],
          )
        }
      />
    </>
  );
}
