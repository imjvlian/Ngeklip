import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { router } from "expo-router";
import { account, useAccount, transferPort } from "../account";
import { Button, useAppearance } from "./ui";

export function AccountPanel() {
  const { s, colors } = useAppearance();
  const { user, ready } = useAccount();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [register, setRegister] = useState(false);
  async function submit(action: "auth" | "cancel" | "logout") {
    if (!account || busy) return;
    setBusy(true);
    setMessage("");
    try {
      if (action === "cancel" && user) {
        const port = transferPort(user.id);
        const row = await port.read();
        if (row && !(await port.erase(row.transfer_id))) throw new Error();
        setMessage(row ? "Transfer dibatalkan." : "Tidak ada transfer aktif.");
      } else if (action === "logout") {
        const { error } = await account.auth.signOut({ scope: "local" });
        if (error) throw new Error();
        setEmail("");
      } else if (action === "auth") {
        const credentials = { email: email.trim(), password };
        setPassword("");
        const { data, error } = register
          ? await account.auth.signUp(credentials)
          : await account.auth.signInWithPassword(credentials);
        if (error)
          setMessage(
            error.status === 429
              ? "Terlalu banyak permintaan. Coba lagi nanti."
              : error.code === "email_not_confirmed"
                ? "Konfirmasi email sebelum masuk."
                : register
                  ? "Pendaftaran gagal. Periksa email dan kekuatan kata sandi."
                  : "Gagal masuk. Periksa email dan kata sandi.",
          );
        else if (!data.session) {
          setRegister(false);
          setMessage(
            "Cek email untuk tautan konfirmasi, lalu kembali dan masuk. Jika sudah punya akun, langsung masuk.",
          );
        }
      }
    } catch {
      setMessage("Permintaan gagal. Periksa koneksi dan coba lagi.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={s.card}>
      <Text style={s.label}>Akun Ngeklip</Text>
      {!account ? (
        <Text style={s.hint}>
          Mode lokal. Layanan akun belum dikonfigurasi.
        </Text>
      ) : !ready ? (
        <Text style={s.hint}>Memeriksa sesi…</Text>
      ) : user ? (
        <>
          <Text style={s.label}>{user.email}</Text>
          <Text style={s.hint}>
            Gunakan akun ini di kedua HP. Pilih penyedia yang sama di Pengaturan
            → Penyedia AI. Kunci lokal tetap bisa dipakai setelah keluar. Hapus
            kunci di Pengaturan sebelum meminjamkan HP.
          </Text>
          <Button
            label="Buka pengaturan"
            active
            disabled={busy}
            onPress={() => router.navigate("/settings")}
          />
          <Button
            label="Batalkan transfer"
            disabled={busy}
            onPress={() => void submit("cancel")}
          />
          <Button
            label="Keluar dari HP ini"
            disabled={busy}
            onPress={() => void submit("logout")}
          />
        </>
      ) : (
        <>
          <Text style={s.hint}>
            Masuk untuk menyalin kunci AI antar-HP pribadi. Profil, proyek dan
            media tetap lokal.
          </Text>
          <TextInput
            style={s.input}
            placeholderTextColor={colors.muted}
            placeholder="Email"
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            autoComplete="email"
            value={email}
            editable={!busy}
            onChangeText={setEmail}
          />
          <TextInput
            style={s.input}
            placeholderTextColor={colors.muted}
            placeholder={
              register ? "Kata sandi minimal 8 karakter" : "Kata sandi"
            }
            secureTextEntry
            autoCapitalize="none"
            autoComplete={register ? "new-password" : "current-password"}
            value={password}
            editable={!busy}
            onChangeText={setPassword}
          />
          <Button
            label={register ? "Daftar" : "Masuk"}
            disabled={
              busy || !email.trim() || password.length < (register ? 8 : 1)
            }
            active
            onPress={() => void submit("auth")}
          />
          <Button
            label={register ? "Sudah punya akun? Masuk" : "Buat akun"}
            disabled={busy}
            onPress={() => {
              setRegister(!register);
              setMessage("");
              setPassword("");
            }}
          />
        </>
      )}
      {(busy || !!message) && (
        <Text accessibilityLiveRegion="polite" style={s.hint}>
          {busy ? "Memproses…" : message}
        </Text>
      )}
    </View>
  );
}
