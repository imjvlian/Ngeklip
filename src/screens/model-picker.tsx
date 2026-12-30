import Ionicons from "@expo/vector-icons/Ionicons";
import { useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  rankedModels,
  estimateCost,
  type Model,
  type Task,
} from "../ai-models";
import { Button, useAppearance } from "./ui";

type Props = {
  task: Task;
  providers: { id: string; name: string; host: string }[];
  current?: { provider: string; model: string };
  load: (provider: string) => Promise<Model[]>;
  save: (provider: string, model: string) => void;
  close: () => void;
};

function usd(value: number | null) {
  if (value === null || !Number.isFinite(value)) return "Tarif belum tersedia";
  if (value > 0 && value < 0.000001) return "< US$0,000001";
  return (
    "US$" +
    value
      .toFixed(6)
      .replace(/\.?0+$/, "")
      .replace(".", ",")
  );
}

function Amount({
  title,
  value,
  set,
}: {
  title: string;
  value: string;
  set: (value: string) => void;
}) {
  const { s } = useAppearance();
  return (
    <View style={{ flex: 1, gap: 4 }}>
      <Text style={s.hint}>{title}</Text>
      <TextInput
        accessibilityLabel={title}
        value={value}
        onChangeText={(text) => set(text.replace(/\D/g, ""))}
        keyboardType="number-pad"
        maxLength={8}
        style={s.input}
      />
    </View>
  );
}

export function ModelPicker({
  task,
  providers,
  current,
  load,
  save,
  close,
}: Props) {
  const { colors, s } = useAppearance();
  const { top, bottom } = useSafeAreaInsets();
  const audio = task === "transcription";
  const [providerId, setProvider] = useState(current?.provider);
  const provider =
    providers.find((p) => p.id === providerId) ??
    providers.find((p) => p.id === (audio ? "groq" : "openrouter")) ??
    providers[0];
  const [catalog, setCatalog] = useState<{ id: string; models: Model[] }>();
  const [choice, setChoice] = useState(
    current?.provider === provider?.id ? current?.model : undefined,
  );
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"fit" | "free" | "all">("fit");
  const [editing, setEditing] = useState(false);
  const [minutes, setMinutes] = useState("10");
  const [input, setInput] = useState("2000");
  const [output, setOutput] = useState("500");
  const valid = audio ? +minutes > 0 : +input > 0 && +output > 0;
  const ready = !!catalog && catalog.id === provider?.id;
  const models = useMemo(() => {
    if (!catalog || !ready) return [];
    return rankedModels(catalog.id, catalog.models, task);
  }, [catalog, ready, task]);
  const results = useMemo(() => {
    const query = search.trim().toLowerCase();
    return models.filter(
      ({ model, supported, price }) =>
        (filter === "all" ||
          (supported && (filter !== "free" || price === "Gratis"))) &&
        (model.id.toLowerCase().includes(query) ||
          model.name?.toLowerCase().includes(query)),
    );
  }, [models, filter, search]);
  const selected = results.find(
    (item) => item.supported && item.model.id === choice,
  );
  const unavailable =
    ready &&
    current &&
    current.provider === provider.id &&
    !models.some(
      ({ model, supported }) => supported && model.id === current.model,
    );

  function choose(id: string) {
    if (pending.current || id === provider?.id) return;
    Keyboard.dismiss();
    setProvider(id);
    setCatalog(undefined);
    setError("");
    setSearch("");
    setFilter("fit");
    setChoice(id === current?.provider ? current.model : undefined);
  }

  async function fetchModels() {
    if (!provider || pending.current) return;
    Keyboard.dismiss();
    pending.current = true;
    setBusy(true);
    setError("");
    try {
      const items = await load(provider.id);
      setCatalog({ id: provider.id, models: items });
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "Daftar model gagal dimuat.";
      if (message) {
        setCatalog(undefined);
        setError(message);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const header = (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <Text style={s.label}>Penyedia</Text>
        <View style={[s.row, { flexWrap: "wrap" }]}>
          {providers.map(({ id, name }) => (
            <View key={id} style={{ maxWidth: "100%", flexGrow: 1 }}>
              <Button
                label={name}
                active={provider?.id === id}
                disabled={busy}
                onPress={() => choose(id)}
              />
            </View>
          ))}
        </View>
        {provider ? (
          <>
            <Text style={s.hint}>
              {provider.id === "openrouter"
                ? "Katalog publik dapat dimuat tanpa kunci dari "
                : "Kunci penyedia akan dikirim ke "}
              <Text style={{ color: colors.text, fontWeight: "700" }}>
                {provider.host}
              </Text>
              . Video, audio, dan transkrip tetap di perangkat.
            </Text>
            <View style={s.row}>
              {busy && <ActivityIndicator color={colors.accent} />}
              <Button
                label={
                  busy ? "Memuat model…" : ready ? "Muat ulang" : "Muat model"
                }
                icon={ready ? "refresh" : "cloud-download-outline"}
                disabled={busy}
                active={!ready}
                onPress={fetchModels}
              />
            </View>
          </>
        ) : (
          <Text style={s.hint}>
            Tambahkan kunci di Pengaturan → Penyedia AI.
          </Text>
        )}
        {!!error && (
          <Text style={s.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
        {unavailable && (
          <Text style={s.error} accessibilityLiveRegion="polite">
            Model tersimpan tidak tersedia untuk tugas ini. Pilih model lain.
          </Text>
        )}
      </View>
      {ready && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: editing }}
            style={[s.row, { minHeight: 48 }]}
            onPress={() => setEditing(!editing)}
          >
            <Ionicons
              name="calculator-outline"
              size={20}
              color={colors.accent}
            />
            <View style={{ flex: 1 }}>
              <Text style={s.label}>Simulasi biaya</Text>
              <Text style={s.hint}>
                {!valid
                  ? "Isi jumlah lebih dari nol"
                  : audio
                    ? minutes + " menit audio"
                    : input + " token masuk · " + output + " token keluar"}
              </Text>
            </View>
            <Ionicons
              name={editing ? "chevron-up" : "chevron-down"}
              size={18}
              color={colors.muted}
            />
          </Pressable>
          {editing && (
            <View style={s.card}>
              <View style={s.row}>
                {audio ? (
                  <Amount
                    title="Menit audio"
                    value={minutes}
                    set={setMinutes}
                  />
                ) : (
                  <>
                    <Amount title="Token masuk" value={input} set={setInput} />
                    <Amount
                      title="Token keluar"
                      value={output}
                      set={setOutput}
                    />
                  </>
                )}
              </View>
              <Text style={s.hint}>
                Perkiraan dalam dolar AS. Tarif akun, kuota dan pembulatan
                penyedia dapat memengaruhi tagihan.
              </Text>
            </View>
          )}
          <View
            style={[
              s.row,
              s.input,
              { backgroundColor: colors.card, paddingVertical: 0 },
            ]}
          >
            <Ionicons name="search" color={colors.muted} size={18} />
            <TextInput
              style={{
                flex: 1,
                color: colors.text,
                fontSize: 15,
                minHeight: 48,
              }}
              accessibilityLabel="Cari nama atau ID model"
              placeholder="Cari nama atau ID model"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              value={search}
              onChangeText={setSearch}
            />
            {!!search && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hapus pencarian"
                hitSlop={10}
                onPress={() => setSearch("")}
              >
                <Ionicons name="close-circle" color={colors.muted} size={20} />
              </Pressable>
            )}
          </View>
          <View style={[s.row, { flexWrap: "wrap" }]}>
            <Button
              label="Sesuai tugas"
              active={filter === "fit"}
              onPress={() => setFilter("fit")}
            />
            <Button
              label="Gratis"
              active={filter === "free"}
              onPress={() => setFilter("free")}
            />
            <Button
              label="Semua"
              active={filter === "all"}
              onPress={() => setFilter("all")}
            />
          </View>
          <Text style={s.hint}>
            {results.length} dari {models.length} model · Tarif nol diurutkan
            lebih dulu. Kuota dan tarif penyedia bisa berubah.
          </Text>
        </>
      )}
    </View>
  );
  return (
    <Modal
      visible
      animationType="slide"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <View style={[s.page, { paddingTop: top, paddingBottom: bottom }]}>
        <View style={[s.row, { paddingHorizontal: 18, paddingVertical: 10 }]}>
          <Text style={[s.title, { fontSize: 21, flex: 1 }]}>
            {audio ? "Model transkripsi" : "Model analisis momen"}
          </Text>
          <Pressable
            accessibilityLabel="Tutup"
            accessibilityRole="button"
            onPress={close}
            style={{ padding: 10 }}
          >
            <Ionicons name="close" size={23} color={colors.text} />
          </Pressable>
        </View>
        <FlatList
          style={{ flex: 1 }}
          contentContainerStyle={{ padding: 16, paddingTop: 4, gap: 12 }}
          data={results}
          initialNumToRender={6}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          keyExtractor={(item) => item.model.id}
          ListHeaderComponent={header}
          ListEmptyComponent={
            ready ? (
              <Text style={s.hint}>
                {filter === "free" && !search.trim()
                  ? "Tidak ada model sesuai tugas dengan tarif nol yang terkonfirmasi di katalog ini. Kuota gratis akun bisa berbeda."
                  : !models.length
                    ? "Penyedia tidak mengembalikan model."
                    : search.trim()
                      ? "Tidak ada hasil. Coba nama atau ID lain."
                      : "Belum ada model yang sesuai untuk tugas ini. Coba penyedia lain."}
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => {
            const { model, supported, detail, recommended, price } = item;
            const active = model.id === selected?.model.id;
            const cost =
              valid && supported
                ? estimateCost(
                    provider.id,
                    model,
                    task,
                    +minutes * 60,
                    +input,
                    +output,
                  )
                : null;
            return (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{
                  checked: active,
                  disabled: !supported || busy,
                }}
                disabled={!supported || busy}
                onPress={() => {
                  Keyboard.dismiss();
                  setChoice(model.id);
                }}
                style={[
                  s.card,
                  {
                    gap: 7,
                    borderWidth: 1,
                    borderColor: active ? colors.accent : colors.border,
                  },
                ]}
              >
                <View style={s.row}>
                  <Text style={[s.label, { flex: 1 }]}>
                    {model.name || model.id}
                  </Text>
                  <Ionicons
                    name={
                      !supported
                        ? "remove-circle-outline"
                        : active
                          ? "radio-button-on"
                          : "radio-button-off"
                    }
                    size={20}
                    color={active ? colors.accent : colors.muted}
                  />
                </View>
                {!!model.name && model.name !== model.id && (
                  <Text style={s.time}>{model.id}</Text>
                )}
                <View style={[s.row, { flexWrap: "wrap" }]}>
                  {supported && recommended && (
                    <Text
                      style={[
                        s.hint,
                        { color: colors.accent, fontWeight: "700" },
                      ]}
                    >
                      ★ Direkomendasikan
                    </Text>
                  )}
                  <Text
                    style={[
                      s.hint,
                      {
                        backgroundColor: colors.button,
                        borderRadius: 8,
                        paddingHorizontal: 8,
                      },
                    ]}
                  >
                    {!supported
                      ? "Tidak sesuai tugas"
                      : price === "Belum diketahui"
                        ? "Tarif belum diketahui"
                        : price}
                  </Text>
                  {cost !== null && price !== "Gratis" && (
                    <Text style={s.time}>≈ {usd(cost)}</Text>
                  )}
                </View>
                {!!detail && <Text style={s.hint}>{detail}</Text>}
              </Pressable>
            );
          }}
        />
        {selected && (
          <View
            style={{
              padding: 14,
              gap: 8,
              borderTopWidth: 1,
              borderColor: colors.border,
            }}
          >
            <Text style={s.hint} numberOfLines={2}>
              {provider.name} · {selected.model.id}
            </Text>
            <View style={s.row}>
              <Button
                active
                label="Simpan pilihan"
                icon="checkmark"
                disabled={busy}
                onPress={() => save(provider.id, selected.model.id)}
              />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
