import { requireOptionalNativeModule } from "expo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { Button, useAppearance } from "./ui";

const providers = {
  openrouter: [
    "OpenRouter",
    "openrouter.ai",
    "Uji informasi kunci. Saat memakai AI, OpenRouter dapat meneruskan data ke penyedia model.",
  ],
  groq: ["Groq", "api.groq.com", "Uji akses daftar model Groq."],
  gemini: [
    "Google Gemini",
    "generativelanguage.googleapis.com",
    "Uji akses daftar model Gemini.",
  ],
  openai: ["OpenAI", "api.openai.com", "Uji akses daftar model OpenAI."],
} as const;
type Id = keyof typeof providers;
type Status = "empty" | "saved" | "locked";
const messages = {
  verified: "Koneksi berhasil. Akses ke setiap model dapat berbeda.",
  invalid: "Kunci atau permintaan ditolak. Periksa kunci dan penyedia.",
  denied: "Akses ditolak. Periksa izin kunci dan ketersediaan layanan.",
  credit: "Saldo penyedia tidak mencukupi.",
  timeout: "Waktu tunggu habis. Coba lagi nanti.",
  limited: "Batas permintaan tercapai. Tunggu sebelum mencoba lagi.",
  unavailable: "Layanan sedang bermasalah. Coba lagi nanti.",
  redirect: "Pengalihan diblokir untuk melindungi kunci.",
  network: "Tidak dapat terhubung dengan aman. Periksa jaringan.",
  locked: "Kunci tidak dapat dibaca. Hapus dan masukkan kembali.",
  failed: "Koneksi belum dapat diverifikasi.",
};
type Result = keyof typeof messages;
const native = requireOptionalNativeModule<{
  statuses: () => Promise<Record<Id, Status>>;
  prompt: (id: Id, dark: boolean) => Promise<"saved" | "cancelled" | "failed">;
  check: (id: Id) => Promise<Result>;
  remove: (id: Id) => Promise<void>;
}>("AiCredentials");

export function AiSettings() {
  const { s, scheme, colors } = useAppearance();
  const [states, setStates] = useState<Partial<Record<Id, Status>>>({});
  const [checks, setChecks] = useState<Partial<Record<Id, Result>>>({});
  const [selected, select] = useState<Id>();
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const running = useRef(false);
  async function run(label: string, fn: () => Promise<void>) {
    if (running.current) return;
    running.current = true;
    setBusy(label);
    setError("");
    try {
      await fn();
    } catch {
      setError("Pengaturan kunci tidak dapat diakses. Coba muat ulang.");
    } finally {
      running.current = false;
      setBusy("");
    }
  }
  async function refresh() {
    if (native) setStates(await native.statuses());
  }
  useEffect(() => {
    void run("Memeriksa perangkat…", refresh);
  }, []);
  if (!native)
    return (
      <Text style={s.hint}>
        Perbarui APK Android Ngeklip untuk menyimpan kunci API. Editor tetap
        bisa digunakan tanpa AI.
      </Text>
    );
  const service = native;
  function change(id: Id, remove = false) {
    void run(remove ? "Menghapus…" : "Menunggu penyimpanan…", async () => {
      if (remove) await service.remove(id);
      else {
        const result = await service.prompt(id, scheme === "dark");
        if (result === "cancelled") return;
        if (result !== "saved") throw new Error();
      }
      setChecks((old) => ({ ...old, [id]: undefined }));
      await refresh();
    });
  }
  function test(id: Id) {
    void run("Menguji koneksi…", async () => {
      setChecks((old) => ({ ...old, [id]: undefined }));
      const result = await service.check(id);
      setChecks((old) => ({ ...old, [id]: result }));
      if (result === "locked") await refresh();
    });
  }
  return (
    <>
      <Text style={s.hint}>
        Opsional. Kunci pribadi disimpan terenkripsi di perangkat ini dan tidak
        dikirim ke server Ngeklip. Editor tetap berfungsi tanpa AI.
      </Text>
      {(Object.keys(providers) as Id[]).map((id) => {
        const [name, host, detail] = providers[id];
        const state = states[id],
          result = checks[id],
          open = selected === id;
        const saved = state === "saved",
          locked = state === "locked";
        const status = locked
          ? "Tidak terbaca"
          : saved
            ? result === "verified"
              ? "Terverifikasi"
              : "Tersimpan"
            : state === "empty"
              ? "Belum diatur"
              : "—";
        return (
          <View
            key={id}
            style={{
              gap: 10,
              borderTopColor: colors.border,
              borderTopWidth: 1,
              paddingTop: 8,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              disabled={!!busy}
              onPress={() => select(open ? undefined : id)}
              style={[s.row, { minHeight: 48 }]}
            >
              <Ionicons
                name={
                  result === "verified"
                    ? "checkmark-circle"
                    : saved
                      ? "lock-closed-outline"
                      : "key-outline"
                }
                color={colors.accent}
                size={20}
              />
              <View style={{ flex: 1 }}>
                <Text style={s.label}>{name}</Text>
                <Text style={s.hint}>{status}</Text>
              </View>
              <Ionicons
                name={open ? "chevron-up" : "chevron-down"}
                size={18}
                color={colors.muted}
              />
            </Pressable>
            {open && (
              <>
                <Text style={s.hint}>
                  {detail} Saat diuji, kunci dikirim langsung ke {host} tanpa
                  audio, video, atau transkrip.
                </Text>
                {saved && (
                  <Button
                    label="Uji koneksi"
                    active
                    icon="pulse-outline"
                    disabled={!!busy}
                    onPress={() => test(id)}
                  />
                )}
                {!!result && (
                  <Text
                    accessibilityLiveRegion="polite"
                    style={result === "verified" ? s.hint : s.error}
                  >
                    {messages[result]}
                  </Text>
                )}
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  {!locked && (
                    <Button
                      label={saved ? "Ganti kunci" : "Tambah kunci"}
                      icon="key-outline"
                      disabled={!!busy || !state}
                      onPress={() => change(id)}
                    />
                  )}
                  {(saved || locked) && (
                    <Button
                      label="Hapus"
                      icon="trash-outline"
                      disabled={!!busy}
                      onPress={() =>
                        Alert.alert(
                          "Hapus kunci " + name + "?",
                          "Kunci di perangkat ini akan dihapus. Untuk mencabut kunci di akun penyedia, buka dasbor penyedia.",
                          [
                            { text: "Batal", style: "cancel" },
                            {
                              text: "Hapus",
                              style: "destructive",
                              onPress: () => change(id, true),
                            },
                          ],
                        )
                      }
                    />
                  )}
                </View>
              </>
            )}
          </View>
        );
      })}
      {!!busy && (
        <Text style={s.hint} accessibilityLiveRegion="polite">
          {busy}
        </Text>
      )}
      {!!error && (
        <>
          <Text style={s.error}>{error}</Text>
          <Button
            label="Muat ulang"
            onPress={() => void run("Memuat…", refresh)}
          />
        </>
      )}
    </>
  );
}
