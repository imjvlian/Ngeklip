import { useUsernameCheck } from "./use-username-check";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRef, useState } from "react";
import {
  Keyboard,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { LegalLinks } from "./legal-links";
import { authConsent } from "../legal";
import { CreatorFields } from "./creator-fields";
import { creatorSchema, emptyCreator } from "../creator-profile";
import { restoreKeys } from "../account-keys";
import { account } from "../account";
import {
  authOutcome,
  connectionError,
  validateAuth,
  type AuthMode,
} from "../auth-form";
import { Button, useAppearance } from "./ui";

export function AuthForm({
  onSuccess,
  initialMode = "login",
}: {
  onSuccess: () => void;
  initialMode?: AuthMode;
}) {
  const { s, colors } = useAppearance();
  const [profile, setProfile] = useState(emptyCreator);
  const [privacy, setPrivacy] = useState(false);
  const [terms, setTerms] = useState(false);
  const consent = authConsent(privacy, terms);
  const [details, setDetails] = useState(false);
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState("");
  const emailInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const passwordInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  const pending = useRef(false);
  const register = mode === "register";
  const checkName = useUsernameCheck(
    profile.username,
    register && details && !confirm,
  );

  function changeMode(next: AuthMode) {
    if (pending.current) return;
    setMode(next);
    setPrivacy(false);
    setTerms(false);
    setDetails(false);
    setError("");
    setPassword("");
    setVisible(false);
    setConfirm(false);
  }

  async function submit() {
    if (pending.current || !account || !checkName.valid) return;
    if (!consent) {
      setError(
        "Setujui Kebijakan Privasi dan Syarat Penggunaan untuk melanjutkan.",
      );
      return;
    }
    const invalid = validateAuth(mode, email, password);
    if (invalid) {
      setError(invalid.message);
      (invalid.field === "email" ? emailInput : passwordInput).current?.focus();
      return;
    }
    if (register && !details) {
      Keyboard.dismiss();
      setVisible(false);
      setError("");
      setDetails(true);
      return;
    }
    const parsed = creatorSchema.safeParse(profile);
    if (register && !parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    pending.current = true;
    Keyboard.dismiss();
    setBusy(true);
    setError("");
    setVisible(false);
    try {
      if (register && parsed.success) {
        const { data, error } = await account.rpc(
          "creator_username_available",
          { candidate: parsed.data.username },
        );
        if (error) throw error;
        if (data !== true) {
          checkName.taken();
          return;
        }
      }
      const credentials = { email: email.trim(), password };
      const reply = register
        ? await account.auth.signUp({
            ...credentials,
            options: {
              data: { creator: parsed.data, registration_consent: consent },
            },
          })
        : await account.auth.signInWithPassword(credentials);
      const result = authOutcome(mode, reply);
      if (register && parsed.success && reply.error?.status === 500) {
        const check = await account.rpc("creator_username_available", {
          candidate: parsed.data.username,
        });
        if (check.data === false) {
          setDetails(true);
          checkName.taken();
          return;
        }
      }
      if (result.state === "error") {
        setDetails(false);
        setPassword("");
        setError(result.message);
      } else if (result.state === "confirm") {
        setPassword("");
        setConfirm(true);
      } else if (reply.data.session) {
        void restoreKeys(reply.data.session.user.id, password);
        onSuccess();
      }
    } catch {
      setError(connectionError);
    } finally {
      setBusy(false);
      pending.current = false;
    }
  }

  if (confirm)
    return (
      <View style={s.card}>
        <Ionicons name="mail-unread-outline" size={32} color={colors.accent} />
        <Text
          accessibilityLiveRegion="polite"
          accessibilityRole="header"
          style={s.section}
        >
          Konfirmasi email
        </Text>
        <Text selectable style={s.label}>
          {email.trim()}
        </Text>
        <Text style={s.hint}>
          Buka tautan konfirmasi di email, lalu kembali ke sini untuk masuk.
          Periksa folder spam jika email belum terlihat. Jika akun sudah aktif,
          langsung masuk.
        </Text>
        <Button
          active
          label="Kembali ke Masuk"
          onPress={() => changeMode("login")}
        />
      </View>
    );

  return (
    <View style={s.card}>
      <View
        accessibilityRole="tablist"
        style={[styles.tabs, { backgroundColor: colors.page }]}
      >
        {(["login", "register"] as const).map((key) => {
          const selected = key === mode;
          return (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityState={{ selected, disabled: busy }}
              disabled={busy}
              onPress={() => {
                if (!selected) changeMode(key);
              }}
              style={({ pressed }) => [
                styles.tab,
                {
                  backgroundColor: selected ? colors.button : colors.page,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  s.label,
                  { color: selected ? colors.accent : colors.muted },
                ]}
              >
                {key === "login" ? "Masuk" : "Daftar"}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {register && (
        <Text
          style={[s.label, { color: colors.accent }]}
          accessibilityLiveRegion="polite"
        >
          {details
            ? "Langkah 2 dari 2 · Profil kreator"
            : "Langkah 1 dari 2 · Detail akun"}
        </Text>
      )}
      {register && details ? (
        <>
          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => {
              setDetails(false);
              setError("");
            }}
            style={[s.row, { minHeight: 44 }]}
          >
            <Ionicons name="chevron-back" color={colors.accent} size={18} />
            <Text
              numberOfLines={1}
              style={[s.hint, { flex: 1, color: colors.accent }]}
            >
              Ubah email atau kata sandi
            </Text>
          </Pressable>
          <CreatorFields
            check={checkName}
            value={profile}
            disabled={busy}
            onChange={(v) => {
              setProfile(v);
              setError("");
            }}
          />
        </>
      ) : (
        <>
          <View style={styles.field}>
            <Text style={s.label}>Email</Text>
            <TextInput
              ref={emailInput}
              accessibilityLabel="Email"
              style={s.input}
              value={email}
              placeholder="nama@contoh.com"
              placeholderTextColor={colors.muted}
              keyboardType="email-address"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
              onChangeText={(value) => {
                setEmail(value);
                setError("");
              }}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordInput.current?.focus()}
            />
          </View>
          <View style={styles.field}>
            <Text style={s.label}>Kata sandi</Text>
            <View
              style={[
                s.row,
                styles.password,
                { backgroundColor: colors.page, borderColor: colors.border },
              ]}
            >
              <TextInput
                ref={passwordInput}
                accessibilityLabel="Kata sandi"
                style={[styles.input, { color: colors.text }]}
                value={password}
                editable={!busy}
                secureTextEntry={!visible}
                placeholder={
                  register ? "Minimal 8 karakter" : "Masukkan kata sandi"
                }
                placeholderTextColor={colors.muted}
                autoComplete={register ? "new-password" : "current-password"}
                autoCorrect={false}
                autoCapitalize="none"
                returnKeyType="done"
                onChangeText={(value) => {
                  setPassword(value);
                  setError("");
                }}
                onSubmitEditing={() => void submit()}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                  visible ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"
                }
                disabled={busy}
                style={styles.eye}
                onPress={() => setVisible(!visible)}
              >
                <Ionicons
                  name={visible ? "eye-off-outline" : "eye-outline"}
                  size={22}
                  color={colors.muted}
                />
              </Pressable>
            </View>
          </View>
          <LegalLinks
            disabled={busy}
            checks={{
              privacy: {
                value: privacy,
                toggle: () => {
                  setError("");
                  setPrivacy((v) => !v);
                },
              },
              terms: {
                value: terms,
                toggle: () => {
                  setError("");
                  setTerms((v) => !v);
                },
              },
            }}
          />
        </>
      )}
      {!!error && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={s.error}
        >
          {error}
        </Text>
      )}
      <Button
        active
        disabled={busy || !account || !consent || !checkName.valid}
        label={
          busy
            ? "Memproses…"
            : register
              ? details
                ? "Buat akun"
                : "Lanjut"
              : "Masuk"
        }
        onPress={() => void submit()}
      />
      {register && details && <LegalLinks disabled={busy} />}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: "row", padding: 4, borderRadius: 16 },
  tab: {
    flex: 1,
    minHeight: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  field: { gap: 7 },
  password: { borderWidth: 1, borderRadius: 12, gap: 0 },
  input: { flex: 1, paddingLeft: 14, paddingVertical: 14, fontSize: 15 },
  eye: {
    width: 48,
    height: 48,
    alignItems: "center",
    justifyContent: "center",
  },
});
