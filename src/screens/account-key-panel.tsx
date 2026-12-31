import { useState } from "react";
import { Alert, Text, TextInput, View } from "react-native";
import { account } from "../account";
import { editAccountKeys, restoreKeys, useAccountKeys } from "../account-keys";
import { Button, useAppearance } from "./ui";

export function AccountKeyPanel({ id, email }: { id: string; email: string }) {
  const { s, colors } = useAppearance();
  const { ids, phase, saving } = useAccountKeys();
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function unlock() {
    if (!account || busy || !password) return;
    setMessage("");
    setBusy(true);
    setPassword("");
    try {
      const { data, error } = await account.auth.signInWithPassword({
        email,
        password,
      });
      if (error || data.user?.id !== id) throw new Error();
      if (!(await restoreKeys(id, password)))
        setMessage(
          "Kunci belum bisa dipulihkan. Jika kata sandi sudah direset, salinan lama mungkin tidak bisa dibuka.",
        );
    } catch {
      setMessage("Verifikasi gagal. Periksa kata sandi dan koneksi.");
    } finally {
      setBusy(false);
    }
  }
  async function migrate() {
    setMessage("");
    try {
      const count = await editAccountKeys(id, "import");
      setMessage(
        count
          ? count + " kunci ditambahkan ke akun."
          : "Tidak ada kunci lokal baru untuk disimpan.",
      );
    } catch {
      setMessage(
        "Belum semua kunci tersimpan. Muat ulang dan coba lagi. Kunci lokal tetap ada.",
      );
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.section}>Kunci AI di akun</Text>
      <Text style={s.hint}>
        Kunci baru dienkripsi di HP dengan kata sandi akun. Kunci dipulihkan
        otomatis saat masuk di HP lain. Reset kata sandi bisa membuat kunci lama
        tidak dapat dibuka.
      </Text>
      {phase === "ready" ? (
        <>
          <Text style={s.label}>{ids.length} kunci di akun</Text>
          <Text style={s.hint}>
            Jika penyedia sama, Ngeklip memakai kunci akun selama kamu masuk.
            Salinan lokal tidak ditimpa.
          </Text>
          <Button
            label="Simpan semua kunci lama"
            active
            icon="cloud-upload-outline"
            disabled={saving || busy}
            onPress={() =>
              Alert.alert(
                "Salin kunci lokal ke akun?",
                "Semua kunci lokal yang belum ada di akun " +
                  email +
                  " akan disimpan terenkripsi, termasuk penyedia kustom. Salinan lokal tetap ada setelah keluar.",
                [
                  { text: "Batal", style: "cancel" },
                  { text: "Simpan semua", onPress: () => void migrate() },
                ],
              )
            }
          />
          <Button
            label="Muat ulang kunci"
            disabled={saving || busy}
            onPress={() => {
              setMessage("");
              void restoreKeys(id);
            }}
          />
        </>
      ) : phase === "locked" ? (
        <>
          <Text style={s.label}>Buka penyimpanan kunci</Text>
          <Text style={s.hint}>
            Untuk sesi lama, verifikasi kata sandi sekali di HP ini. Login
            berikutnya akan memulihkan kunci otomatis.
          </Text>
          <TextInput
            accessibilityLabel="Kata sandi akun"
            autoComplete="current-password"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            value={password}
            onChangeText={setPassword}
            editable={!busy}
            style={s.input}
            placeholder="Kata sandi akun"
            placeholderTextColor={colors.muted}
            onSubmitEditing={() => void unlock()}
          />
          <Button
            active
            label="Verifikasi kata sandi"
            disabled={!password || busy}
            onPress={() => void unlock()}
          />
        </>
      ) : phase === "offline" ? (
        <>
          <Text style={s.error}>
            Tidak bisa memuat kunci akun. Periksa koneksi.
          </Text>
          <Button label="Coba lagi" onPress={() => void restoreKeys(id)} />
        </>
      ) : (
        <Text style={s.hint}>Memulihkan kunci…</Text>
      )}
      {!!(message || busy || saving) && (
        <Text accessibilityLiveRegion="polite" style={s.hint}>
          {busy || saving ? "Memproses…" : message}
        </Text>
      )}
    </View>
  );
}
