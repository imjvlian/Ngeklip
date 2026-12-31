import { UserMessage } from "../user-message";
import { editAccountKeys, useAccountKeys } from "../account-keys";
import { account, useAccount, transferPort } from "../account";
import { transfer, type TransferNative } from "../key-transfer";
import { router, useFocusEffect } from "expo-router";
import { limitMessage, type LimitInfo } from "../ai-limit";
import { ModelSettings } from "./model-settings";
import {
  forgetProvider,
  readModels,
  modelPreferenceKey,
  type ModelPreferences,
} from "../model-preferences";
import { nvidiaId, openCodeId, type Model, type Task } from "../ai-models";
import { requireOptionalNativeModule } from "expo";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useCallback, useRef, useState } from "react";
import Storage from "expo-sqlite/kv-store";
import {
  customId,
  customProvider,
  readCustom,
  type CustomProvider,
} from "../custom-ai";
import { Alert, Pressable, Text, TextInput, View } from "react-native";
import { Button, useAppearance } from "./ui";

const storageKey = "ai-custom-providers-v1";
const builtins = {
  openrouter: [
    "OpenRouter",
    "openrouter.ai",
    "Uji informasi kunci. Saat memakai AI, OpenRouter dapat meneruskan data ke penyedia model.",
  ],
  [openCodeId]: [
    "OpenCode",
    "opencode.ai/console/api/v1/models",
    "Gunakan kunci OpenCode Console. Model mengikuti akses workspace.",
  ],
  [nvidiaId]: [
    "NVIDIA NIM",
    "integrate.api.nvidia.com/v1/models",
    "Gunakan kunci NVIDIA untuk teks atau chat audio Nemotron Omni. Akses uji mengikuti kuota dan izin penggunaan data akun.",
  ],
  groq: ["Groq", "api.groq.com", "Uji akses daftar model Groq."],
  gemini: [
    "Google Gemini",
    "generativelanguage.googleapis.com",
    "Uji akses daftar model Gemini.",
  ],
  openai: ["OpenAI", "api.openai.com", "Uji akses daftar model OpenAI."],
} as const;
type Id = string;
const recommendations: Partial<Record<Id, { task: string; reason: string }>> = {
  [openCodeId]: {
    task: "Analisis dan transkripsi",
    reason:
      "Cek model gratis dari workspace dan koneksi tambahan. Transkripsi bisa memakai model chat dengan masukan audio.",
  },
  groq: {
    task: "Transkripsi",
    reason:
      "Whisper Large V3 Turbo mendukung waktu per kata. Paket gratis Groq memiliki batas audio. Periksa kuota akun.",
  },
  openrouter: {
    task: "Analisis dan transkripsi",
    reason:
      "Model gratis yang sesuai didahulukan. Chat audio seperti Nemotron Omni dapat menghasilkan waktu per frasa jika tersedia di akun.",
  },
};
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
const native = requireOptionalNativeModule<
  TransferNative & {
    workspaceCatalog?: boolean;
    models?: (
      id: string,
      task: Task,
    ) => Promise<LimitInfo & { models: Model[] }>;
    customStatus?: (id: string) => Promise<Status | "invalid">;
    statuses: () => Promise<Record<Id, Status>>;
    prompt: (
      id: Id,
      dark: boolean,
    ) => Promise<"saved" | "cancelled" | "failed">;
    check: (id: Id) => Promise<Result>;
    remove: (id: Id) => Promise<void>;
  }
>("AiCredentials");

export function AiSettings({
  page,
}: {
  page: "models" | "providers" | "transfer";
}) {
  const transferring = page === "transfer";
  const user = useAccount((state) => state.user);
  const keys = useAccountKeys();
  const cloudReady = !!user && keys.uid === user.id && keys.phase === "ready";
  const { s, scheme, colors } = useAppearance();
  const [choices, setChoices] = useState<ModelPreferences>({});
  const [custom, setCustom] = useState<CustomProvider[]>([]);
  const [adding, setAdding] = useState(false);
  const [newName, setName] = useState("");
  const [base, setBase] = useState("");
  const [formError, setFormError] = useState("");
  const providers: Record<string, readonly [string, string, string]> = {
    ...builtins,
  };
  for (const item of custom)
    providers[customId(item)] = [
      item.name,
      item.base + "/models",
      "Penyedia kustom kompatibel OpenAI.",
    ];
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
    if (!native) return;
    const next = await native.statuses();
    if (native.customStatus) {
      const list = readCustom(Storage.getItemSync(storageKey));
      for (const item of [
        ...list,
        { base: openCodeId.slice(7), name: "OpenCode" },
        { base: nvidiaId.slice(7), name: "NVIDIA NIM" },
      ]) {
        const id = customId(item);
        const status = await native.customStatus(id);
        next[id] = status === "invalid" ? "locked" : status;
      }
      setCustom(list);
    }
    setStates(next);
    setChoices(readModels(Storage.getItemSync(modelPreferenceKey)));
  }
  useFocusEffect(
    useCallback(() => {
      setChecks({});
      if (keys.phase === "loading") return;
      void run("Memeriksa perangkat…", refresh);
    }, [keys.ids, keys.phase]),
  );
  if (!native)
    return (
      <Text style={s.hint}>
        Perbarui Ngeklip untuk menyimpan kunci API. Editor tetap bisa digunakan
        tanpa AI.
      </Text>
    );
  const service = native;
  function addCustom() {
    void run("Memeriksa alamat…", async () => {
      const parsed = customProvider.safeParse({ name: newName, base });
      if (!parsed.success || !service.customStatus) {
        setFormError(
          "Periksa nama dan Base URL HTTPS tanpa kunci, parameter atau fragmen.",
        );
        return;
      }
      const item = parsed.data,
        id = customId(item);
      if (
        providers[id] ||
        Object.values(providers).some(
          ([name]) => name.toLowerCase() === item.name.toLowerCase(),
        )
      ) {
        setFormError("Nama atau alamat sudah digunakan.");
        return;
      }
      if ((await service.customStatus(id)) === "invalid") {
        setFormError(
          "Gunakan Base URL HTTPS layanan, tanpa /models atau /chat/completions.",
        );
        return;
      }
      Storage.setItemSync(storageKey, JSON.stringify([...custom, item]));
      await refresh();
      setAdding(false);
      setBase("");
      setName("");
      setFormError("");
      select(id);
    });
  }
  function clearSelections(id: string) {
    const next = forgetProvider(
      readModels(Storage.getItemSync(modelPreferenceKey)),
      id,
    );
    Storage.setItemSync(modelPreferenceKey, JSON.stringify(next));
    setChoices(next);
  }
  async function loadModels(id: string, task: Task): Promise<Model[]> {
    if (
      !service.models ||
      !Object.hasOwn(providers, id) ||
      states[id] !== "saved"
    )
      throw new UserMessage("Tambahkan kunci penyedia ini di Pengaturan.");
    if ((id === "openrouter" || id === openCodeId) && !service.workspaceCatalog)
      throw new UserMessage(
        "Perbarui Ngeklip untuk membaca katalog workspace.",
      );
    const response = await service.models(id, task).catch(() => null);
    if (!response)
      throw new UserMessage("Katalog tidak dapat dimuat. Coba lagi.");
    if (response.status === "limited")
      throw new UserMessage(limitMessage(response, "Katalog model"));
    if (response.status !== "ok") {
      if (response.status === "denied" && id === openCodeId)
        throw new UserMessage(
          "Workspace menolak akses. Periksa izin Models → Read pada kunci OpenCode.",
        );
      if (response.status === "locked") await refresh().catch(() => {});
      throw new UserMessage(
        Object.hasOwn(messages, response.status) &&
          response.status !== "verified"
          ? messages[response.status as Result]
          : "Katalog tidak dapat dibaca.",
      );
    }
    return response.models;
  }
  function removeCustom(id: Id) {
    Alert.alert(
      "Hapus penyedia kustom?",
      providers[id][0] +
        " beserta kunci lokal dan pilihan modelnya akan dihapus. Kunci di akun penyedia tetap berlaku.",
      [
        { text: "Batal", style: "cancel" },
        {
          text: "Hapus",
          style: "destructive",
          onPress: () =>
            void run("Menghapus…", async () => {
              await service.remove(id);
              clearSelections(id);
              Storage.setItemSync(
                storageKey,
                JSON.stringify(custom.filter((item) => customId(item) !== id)),
              );
              setChecks((old) => ({ ...old, [id]: undefined }));
              select(undefined);
              await refresh();
            }),
        },
      ],
    );
  }
  function change(id: Id, remove = false) {
    void run(remove ? "Menghapus…" : "Menunggu penyimpanan…", async () => {
      if (user && (!remove || keys.ids.includes(id))) {
        if (!cloudReady) return;
        try {
          const changed = await editAccountKeys(
            user.id,
            remove ? "remove" : "save",
            id,
            scheme === "dark",
          );
          if (!changed) return;
          if (remove) clearSelections(id);
        } catch {
          setError(
            "Kunci akun belum diperbarui. Periksa koneksi, lalu muat ulang kunci dari Profil → Kelola akun.",
          );
          return;
        }
      } else if (remove) {
        await service.remove(id);
        clearSelections(id);
      } else {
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
      {page !== "models" && (
        <>
          <Text style={s.hint}>
            {user
              ? "Kunci baru disimpan terenkripsi ke akun dan dipulihkan ketika masuk. Salin kunci lokal lama sekaligus lewat Kelola akun. Transfer manual hanya untuk salinan lokal."
              : "Kunci disimpan terenkripsi di HP. Masuk untuk menyimpan kunci di akun dan memulihkannya di HP lain."}
          </Text>
          {user && (
            <Button
              label={
                cloudReady
                  ? "Kelola kunci akun"
                  : keys.phase === "loading"
                    ? "Memulihkan kunci…"
                    : "Buka penyimpanan kunci akun"
              }
              disabled={!!busy || keys.saving || keys.phase === "loading"}
              onPress={() => router.push("/account")}
            />
          )}
        </>
      )}
      {page === "models" ? (
        <>
          {service.models ? (
            <ModelSettings
              providers={Object.entries(providers)
                .filter(([id]) => states[id] === "saved")
                .map(([id, [name, host]]) => ({
                  id,
                  name,
                  host,
                  connected: states[id] === "saved",
                  workspaceCatalog:
                    (id === "openrouter" || id === openCodeId) &&
                    !!service.workspaceCatalog,
                }))}
              choices={choices}
              changed={setChoices}
              load={loadModels}
              disabled={!!busy}
            />
          ) : (
            <Text style={s.hint}>Perbarui Ngeklip untuk memilih model.</Text>
          )}
          <Button
            label="Kelola penyedia AI"
            onPress={() =>
              router.push({
                pathname: "/preference",
                params: { section: "providers" },
              })
            }
          />
        </>
      ) : (
        <>
          {transferring && (
            <>
              <Text style={s.hint}>
                Pilih penyedia yang sama di kedua HP. Kode transfer manual
                berlaku 10 menit. Untuk penyedia kustom, tambahkan alamat yang
                sama di Penyedia AI terlebih dahulu.
              </Text>
              {(!account || !service.sealTransfer) && (
                <Text style={s.error}>
                  Perbarui Ngeklip untuk memindahkan kunci API.
                </Text>
              )}
            </>
          )}
          <Text style={s.label}>
            {transferring ? "Pilih kunci" : "Kunci penyedia"}
          </Text>
          {(Object.keys(providers) as Id[]).map((id) => {
            const [name, host, detail] = providers[id];
            const recommendation = recommendations[id];
            const isCustom =
              !Object.hasOwn(builtins, id) && id.startsWith("custom:");
            const state = states[id],
              result = checks[id],
              open = selected === id;
            const saved = state === "saved",
              locked = state === "locked";
            const status = locked
              ? "Tidak terbaca"
              : saved
                ? result === "verified"
                  ? id.startsWith("custom:")
                    ? "Katalog tersedia"
                    : "Terverifikasi"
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
                    {!transferring && recommendation && (
                      <View
                        style={{
                          alignSelf: "flex-start",
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 5,
                          backgroundColor: colors.button,
                          borderRadius: 10,
                          paddingHorizontal: 8,
                          paddingVertical: 4,
                          marginVertical: 4,
                        }}
                      >
                        <Ionicons name="star" size={13} color={colors.accent} />
                        <Text
                          style={{
                            color: colors.accent,
                            fontWeight: "700",
                            fontSize: 12,
                            flexShrink: 1,
                          }}
                        >
                          Direkomendasikan · {recommendation.task}
                        </Text>
                      </View>
                    )}
                    <Text style={s.hint}>
                      {isCustom ? "Kustom · " : ""}
                      {status}
                      {saved &&
                        (keys.ids.includes(id) ? " · Akun" : " · Lokal")}
                    </Text>
                  </View>
                  <Ionicons
                    name={open ? "chevron-up" : "chevron-down"}
                    size={18}
                    color={colors.muted}
                  />
                </Pressable>
                {open && (
                  <>
                    {!transferring && recommendation && (
                      <Text style={s.hint}>{recommendation.reason}</Text>
                    )}
                    {!transferring && (
                      <Text style={s.hint}>
                        {detail} Saat diuji, kunci dikirim langsung ke {host}{" "}
                        tanpa audio, video, atau transkrip.
                      </Text>
                    )}
                    {transferring && locked && (
                      <Text style={s.error}>
                        Kunci tidak terbaca. Periksa di Penyedia AI.
                      </Text>
                    )}
                    {transferring &&
                      account &&
                      typeof service.sealTransfer === "function" &&
                      (saved || state === "empty") &&
                      (user ? (
                        <>
                          <Text style={s.hint}>
                            Transfer pribadi · {user.email}
                            {isCustom
                              ? " · Gunakan Base URL yang sama di kedua HP."
                              : ""}
                          </Text>
                          <Button
                            disabled={!!busy}
                            label={
                              saved ? "Kirim ke HP lain" : "Terima dari HP lain"
                            }
                            onPress={() => {
                              const start = () =>
                                void run("Memproses transfer…", async () => {
                                  const result = await transfer(
                                    service,
                                    transferPort(user.id),
                                    user.id,
                                    id,
                                    scheme === "dark",
                                    saved,
                                  );
                                  if (result)
                                    Alert.alert("Transfer kunci", result);
                                  await refresh();
                                });
                              if (saved)
                                Alert.alert(
                                  "Kirim kunci " + name + "?",
                                  "Transfer baru menggantikan transfer aktif akun " +
                                    user.email +
                                    ". Masukkan kode hanya di HP pribadi dalam 10 menit. Kunci di HP ini tetap ada.",
                                  [
                                    { text: "Batal", style: "cancel" },
                                    { text: "Kirim", onPress: start },
                                  ],
                                );
                              else start();
                            }}
                          />
                        </>
                      ) : (
                        <Button
                          disabled={!!busy}
                          label="Masuk untuk transfer kunci"
                          onPress={() => router.push("/account")}
                        />
                      ))}
                    {!transferring && (
                      <>
                        {saved && (
                          <Button
                            label="Uji koneksi"
                            active
                            icon="pulse-outline"
                            disabled={!!busy}
                            onPress={() =>
                              isCustom
                                ? Alert.alert(
                                    "Uji koneksi kustom?",
                                    "Kunci akan dikirim ke " +
                                      host +
                                      ". Lanjutkan hanya jika kamu memercayai layanan ini.",
                                    [
                                      { text: "Batal", style: "cancel" },
                                      { text: "Uji", onPress: () => test(id) },
                                    ],
                                  )
                                : test(id)
                            }
                          />
                        )}
                        {!!result && (
                          <Text
                            accessibilityLiveRegion="polite"
                            style={result === "verified" ? s.hint : s.error}
                          >
                            {id.startsWith("custom:") && result === "verified"
                              ? "Daftar model dapat diakses. Sebagian layanan mengizinkan akses ini tanpa memvalidasi kunci."
                              : messages[result]}
                          </Text>
                        )}
                        <View style={[s.row, { flexWrap: "wrap" }]}>
                          {!locked && (
                            <Button
                              label={
                                saved
                                  ? cloudReady && !keys.ids.includes(id)
                                    ? "Tambah kunci akun"
                                    : "Ganti kunci"
                                  : "Tambah kunci"
                              }
                              icon="key-outline"
                              disabled={
                                !!busy ||
                                !state ||
                                keys.saving ||
                                (!!user && !cloudReady)
                              }
                              onPress={() => change(id)}
                            />
                          )}
                          {(saved || locked) && (
                            <Button
                              label={
                                keys.ids.includes(id)
                                  ? "Hapus dari akun"
                                  : "Hapus kunci lokal"
                              }
                              icon="trash-outline"
                              disabled={
                                !!busy || keys.saving || (!!user && !cloudReady)
                              }
                              onPress={() =>
                                Alert.alert(
                                  "Hapus kunci " + name + "?",
                                  keys.ids.includes(id)
                                    ? "Kunci akan dihapus dari akun Ngeklip. HP lain memperbarui data ketika login atau memuat ulang. Salinan lokal yang ada akan kembali digunakan."
                                    : "Kunci dan pilihan model penyedia ini di perangkat akan dihapus. Untuk mencabut kunci di akun penyedia, buka dasbor penyedia.",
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
                        {isCustom && !keys.ids.includes(id) && (
                          <Button
                            icon="trash-outline"
                            label="Hapus penyedia"
                            disabled={!!busy}
                            onPress={() => removeCustom(id)}
                          />
                        )}
                      </>
                    )}
                  </>
                )}
              </View>
            );
          })}
          {transferring ? null : service.customStatus ? (
            adding ? (
              <>
                <Text style={s.label}>Penyedia kustom</Text>
                <Text style={s.hint}>
                  Gunakan layanan kompatibel OpenAI dengan autentikasi Bearer
                  dan HTTPS. Nama dan alamat disimpan lokal tanpa enkripsi.
                  Jangan masukkan kunci di sini.
                </Text>
                <TextInput
                  style={s.input}
                  accessibilityLabel="Nama penyedia"
                  placeholder="Nama penyedia"
                  placeholderTextColor={colors.muted}
                  maxLength={40}
                  value={newName}
                  onChangeText={setName}
                  editable={!busy}
                />
                <TextInput
                  style={s.input}
                  accessibilityLabel="Base URL"
                  placeholder="https://api.example.com/v1"
                  placeholderTextColor={colors.muted}
                  keyboardType="url"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={base}
                  onChangeText={setBase}
                  editable={!busy}
                />
                <Text style={s.hint}>
                  Ngeklip menambahkan /models saat pengujian. Gunakan dialog
                  Tambah kunci setelah menyimpan penyedia.
                </Text>
                {!!formError && <Text style={s.error}>{formError}</Text>}
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  <Button
                    label="Batal"
                    disabled={!!busy}
                    onPress={() => {
                      setAdding(false);
                      setFormError("");
                      setBase("");
                      setName("");
                    }}
                  />
                  <Button
                    label="Simpan penyedia"
                    active
                    disabled={!!busy || !base.trim() || !newName.trim()}
                    onPress={addCustom}
                  />
                </View>
              </>
            ) : (
              <Button
                label="Tambah penyedia kustom"
                icon="add"
                disabled={!!busy}
                onPress={() => {
                  select(undefined);
                  setAdding(true);
                }}
              />
            )
          ) : (
            <Text style={s.hint}>
              Perbarui Ngeklip untuk menambahkan penyedia kustom.
            </Text>
          )}
        </>
      )}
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
