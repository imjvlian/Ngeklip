import { userMessage } from "../user-message";
import { api, errors } from "../ai-client";
import { modelHealth, recordResult } from "../analysis-routing";
import { limitMessage } from "../ai-limit";
import { momentDestination, sampleHighlight, decodeMoments } from "../moments";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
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
  modelKey,
  describeModel,
  openCodeId,
  usesAudioChat,
  rankedModels,
  firstFilter,
  preferredProvider,
  searchModels,
  isFusion,
  type CatalogProvider,
  type ModelFilter,
  estimateCost,
  type Model,
  type Task,
} from "../ai-models";
import { Button, useAppearance } from "./ui";

type Props = {
  task: Task;
  providers: CatalogProvider[];
  current?: { provider: string; model: string; route?: string };
  load: (provider: string) => Promise<Model[]>;
  save: (provider: string, model: Model) => void;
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
  const [providerId, setProvider] = useState(
    () => preferredProvider(providers, task, current?.provider)?.id,
  );
  const provider = providers.find((p) => p.id === providerId) ?? providers[0];
  const [catalog, setCatalog] = useState<{ id: string; models: Model[] }>();
  const [choice, setChoice] = useState(
    current && current.provider === provider?.id
      ? modelKey({ id: current.model, route: current.route })
      : undefined,
  );
  const [tested, updated] = useState(0);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<ModelFilter | "router">(() =>
    firstFilter(providerId ?? ""),
  );
  const [expanded, expand] = useState(false);
  const [editing, setEditing] = useState(false);
  const [minutes, setMinutes] = useState("10");
  const [input, setInput] = useState("2000");
  const [output, setOutput] = useState("500");
  const valid = audio ? +minutes > 0 : +input > 0 && +output > 0;
  const ready = !!catalog && catalog.id === provider?.id;
  const models = useMemo(() => {
    if (!catalog || !ready) return [];
    const rows = rankedModels(catalog.id, catalog.models, task);
    if (audio) return rows;
    return rows.sort((a, b) => {
      if (
        (a.price === "Gratis") !== (b.price === "Gratis") ||
        a.supported !== b.supported
      )
        return 0;
      const x = modelHealth(catalog.id, a.model),
        y = modelHealth(catalog.id, b.model);
      return (
        Number(x.cooling) - Number(y.cooling) ||
        Number(y.verified) - Number(x.verified)
      );
    });
  }, [catalog, ready, task, audio, tested]);
  const results = useMemo(
    () => searchModels(models, search, filter),
    [models, filter, search],
  );
  const filters = useMemo(() => {
    const keys: (ModelFilter | "router")[] = ["free", "fit"];
    if (providerId === "openrouter" && !audio) keys.push("router");
    keys.push("paid", "unknown", "all");
    return keys.map((key) => ({
      key,
      count: searchModels(models, "", key).length,
    }));
  }, [models, providerId, audio]);
  const selected = results.find(
    (item) => item.supported && modelKey(item.model) === choice,
  );
  const unavailable =
    ready &&
    current &&
    current.provider === provider.id &&
    !models.some(
      ({ model, supported }) =>
        supported &&
        model.id === current.model &&
        model.route === current.route,
    );

  function choose(id: string) {
    if (pending.current || id === provider?.id) return;
    Keyboard.dismiss();
    expand(false);
    setProvider(id);
    setCatalog(undefined);
    setError("");
    setSearch("");
    setFilter(firstFilter(id));
    setChoice(
      id === current?.provider
        ? modelKey({ id: current.model, route: current.route })
        : undefined,
    );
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
      const message = userMessage(e, "Daftar model gagal dimuat. Coba lagi.");
      if (message) {
        setCatalog(undefined);
        setError(message);
      }
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const autoLoad = useEffectEvent(() => {
    void fetchModels();
  });
  useEffect(() => {
    if (provider?.connected && provider.workspaceCatalog) autoLoad();
  }, [provider?.id, provider?.connected, provider?.workspaceCatalog]);
  async function probe(item: Model) {
    if (!api?.analyzeMoments || pending.current) return;
    pending.current = true;
    setBusy(true);
    try {
      const fresh = await api.models(provider.id, "analysis");
      const match = fresh.models.find(
        (m) => modelKey(m) === modelKey(item) && m.protocol === item.protocol,
      );
      if (
        fresh.status !== "ok" ||
        !match ||
        describeModel(provider.id, match, "analysis").price !== "Gratis"
      ) {
        Alert.alert(
          "Uji dihentikan",
          "Tarif nol belum terkonfirmasi. Muat ulang katalog.",
        );
        return;
      }
      const choice = {
        provider: provider.id,
        model: match.id,
        route: match.route,
        protocol: match.protocol,
      };
      const batch = sampleHighlight();
      let result = await api.analyzeMoments(
        JSON.stringify({
          ...choice,
          id: "probe-" + Date.now(),
          freeOnly: true,
          destination: momentDestination(choice),
          prompt: batch.prompt,
        }),
      );
      if (result.status === "ok") {
        try {
          if (!decodeMoments(batch, result.rows, 15000).length)
            result = { status: "empty" };
        } catch {
          result = { status: "response" };
        }
      }
      recordResult(provider.id, item, result);
      updated((n) => n + 1);
      Alert.alert(
        item.id,
        result.status === "ok"
          ? "Model menemukan momen dengan waktu yang valid." +
              (result.byok ? " OpenRouter mengonfirmasi BYOK." : "")
          : result.status === "limited"
            ? limitMessage(result, "Uji model")
            : result.status === "empty"
              ? "Respons terbaca, tetapi model tidak menemukan momen contoh."
              : (errors[result.status] ?? "Model belum dapat digunakan."),
      );
    } catch {
      Alert.alert("Uji gagal", "Periksa koneksi dan katalog model.");
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }
  function saveSelection() {
    if (!selected || busy) return;
    const apply = () => save(provider.id, selected.model);
    if (selected.price === "Gratis") return apply();
    Alert.alert(
      selected.access === "Langganan"
        ? "Gunakan kuota langganan?"
        : selected.access === "Kuota Gratis"
          ? "Periksa kuota paket gratis"
          : selected.price === "Berbayar"
            ? "Pilih model berbayar?"
            : "Tarif belum diketahui",
      (selected.access === "Kuota Gratis"
        ? "Kuota tersisa tidak terbaca. Tarif standar berlaku pada akun berbayar. "
        : selected.access === "Langganan"
          ? "Periksa batas paket Go. "
          : isFusion(provider.id, selected.model.id)
            ? "Fusion dapat menagih beberapa panggilan. "
            : "") +
        selected.model.id +
        " dapat memakai kredit saat dijalankan. Periksa saldo dan tarif di " +
        provider.name +
        ". Menyimpan pilihan tidak memotong saldo.",
      [
        { text: "Batal", style: "cancel" },
        { text: "Simpan pilihan", onPress: apply },
      ],
    );
  }
  const header = (
    <View style={{ gap: 12 }}>
      <View style={s.card}>
        <View style={s.row}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            onPress={() => expand(!expanded)}
            style={[s.row, { flex: 1, minHeight: 44 }]}
          >
            <Text style={[s.label, { flexShrink: 1 }]}>
              {provider?.name ?? "Penyedia"}
              {provider?.workspaceCatalog ? " · Workspace" : ""}
            </Text>
            <Ionicons
              name={expanded ? "chevron-up" : "chevron-down"}
              color={colors.muted}
              size={18}
            />
          </Pressable>
          {busy ? (
            <ActivityIndicator color={colors.accent} />
          ) : (
            ready && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Muat ulang"
                onPress={fetchModels}
                style={{ padding: 10 }}
              >
                <Ionicons name="refresh" size={21} color={colors.accent} />
              </Pressable>
            )
          )}
        </View>
        {expanded && (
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
        )}
        {(expanded || !ready) &&
          (provider ? (
            <>
              <Text style={s.hint}>
                {provider.workspaceCatalog
                  ? "Katalog workspace memakai kunci yang tersimpan di perangkat untuk mengakses "
                  : "Kunci penyedia akan dikirim ke "}
                <Text style={{ color: colors.text, fontWeight: "700" }}>
                  {provider.host}
                </Text>
                . Video, audio, dan transkrip tetap di perangkat.
              </Text>
              {!ready && !busy && (
                <View style={s.row}>
                  <Button
                    label="Muat model"
                    icon="cloud-download-outline"
                    active
                    onPress={fetchModels}
                  />
                </View>
              )}
            </>
          ) : (
            <Text style={s.hint}>
              Tambahkan kunci di Pengaturan → Penyedia AI.
            </Text>
          ))}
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
              <Text style={s.label}>Contoh biaya</Text>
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
              placeholder="Cari di semua model sesuai tugas"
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
          <View style={[s.row, { flexWrap: "wrap", gap: 6 }]}>
            {search.trim() ? (
              <Text style={s.hint}>
                Semua tarif · {results.length} hasil sesuai tugas
              </Text>
            ) : (
              filters.map(({ key, count }) => (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityState={{ selected: key === filter }}
                  onPress={() => setFilter(key)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 10,
                    borderRadius: 18,
                    backgroundColor:
                      key === filter ? colors.button : colors.card,
                    borderWidth: 1,
                    borderColor: key === filter ? colors.accent : colors.border,
                  }}
                >
                  <Text
                    style={[
                      s.hint,
                      {
                        color: key === filter ? colors.accent : colors.text,
                        fontWeight: "600",
                      },
                    ]}
                  >
                    {
                      {
                        fit: "Sesuai",
                        free: "Gratis",
                        router: "Router & Fusion",
                        paid: "Berbayar",
                        unknown: "Tarif lain",
                        all: "Semua",
                      }[key]
                    }{" "}
                    {count}
                  </Text>
                </Pressable>
              ))
            )}
          </View>
          {!search.trim() && (
            <Text style={s.hint}>
              {filter === "free"
                ? "Tarif nol di katalog. Kuota akun tetap berlaku."
                : filter === "router"
                  ? "Router otomatis dan Fusion dapat menggunakan kredit."
                  : "Periksa tarif dan kuota sebelum memilih."}
            </Text>
          )}
          {current?.provider === provider.id && (
            <Text style={s.hint}>Tersimpan · {current.model}</Text>
          )}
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
          keyExtractor={(item) => modelKey(item.model)}
          ListHeaderComponent={header}
          ListEmptyComponent={
            ready ? (
              <Text style={s.hint}>
                {filter === "free" && !search.trim()
                  ? audio
                    ? "Belum ada tarif nol terkonfirmasi untuk audio. Coba Groq → Whisper dengan kuota paket gratis, atau buka Sesuai untuk semua tarif."
                    : "Belum ada model gratis yang cocok. Coba penyedia lain atau buka Sesuai."
                  : !models.length
                    ? "Penyedia tidak mengembalikan model."
                    : filter === "paid" && !search.trim()
                      ? "Tidak ada model berbayar yang sesuai dengan tarif terkonfirmasi."
                      : filter === "unknown" && !search.trim()
                        ? "Tidak ada model sesuai tugas dengan tarif yang belum pasti."
                        : search.trim()
                          ? "Tidak ada hasil. Coba nama atau ID lain."
                          : "Belum ada model yang sesuai untuk tugas ini. Coba penyedia lain."}
              </Text>
            ) : undefined
          }
          renderItem={({ item }) => {
            const { model, supported, detail, recommended, price } = item;
            const health = modelHealth(provider.id, model);
            const active = item === selected;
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
                  setChoice(modelKey(model));
                }}
                style={[
                  s.card,
                  {
                    gap: 4,
                    paddingVertical: 10,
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
                  {!audio && health.cooling && (
                    <Text style={s.hint}>Sementara sibuk</Text>
                  )}
                  {!audio && health.verified && (
                    <Text style={s.hint}>
                      Berhasil merespons{health.byok ? " · BYOK" : ""}
                    </Text>
                  )}
                  {!!model.source && <Text style={s.time}>{model.source}</Text>}
                  {audio && supported && (
                    <Text style={s.time}>
                      {usesAudioChat(provider.id, model)
                        ? "Chat audio"
                        : "Transkripsi"}
                    </Text>
                  )}
                  {item.access && supported && (
                    <Text style={s.hint}>{item.access}</Text>
                  )}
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
                      : item.access === "Langganan"
                        ? "Cek kuota paket"
                        : price === "Belum diketahui"
                          ? isFusion(provider.id, model.id)
                            ? "Tarif dinamis"
                            : "Tarif belum diketahui"
                          : item.access === "Kuota Gratis"
                            ? "Tarif standar " + price.toLowerCase()
                            : price}
                  </Text>
                  {cost !== null && price !== "Gratis" && (
                    <Text style={s.time}>≈ {usd(cost)}</Text>
                  )}
                </View>
                {(active ||
                  !supported ||
                  (audio && usesAudioChat(provider.id, model) && recommended) ||
                  model.unverified ||
                  isFusion(provider.id, model.id)) &&
                  !!detail && <Text style={s.hint}>{detail}</Text>}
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
              {selected.model.source ?? provider.name} · {selected.model.id}
            </Text>
            <View style={s.row}>
              {!audio &&
                selected.price === "Gratis" &&
                (provider.id === "openrouter" || provider.id === openCodeId) &&
                !!api?.analyzeMoments && (
                  <Button
                    label="Uji model"
                    disabled={busy}
                    onPress={() =>
                      Alert.alert(
                        "Uji " + selected.model.id + "?",
                        "Kirim satu teks contoh tanpa media atau transkrip ke " +
                          provider.name +
                          ". Uji memakai kuota akun.",
                        [
                          { text: "Batal", style: "cancel" },
                          {
                            text: "Uji",
                            onPress: () => void probe(selected.model),
                          },
                        ],
                      )
                    }
                  />
                )}
              <Button
                active
                label="Simpan pilihan"
                icon="checkmark"
                disabled={busy}
                onPress={saveSelection}
              />
            </View>
          </View>
        )}
      </View>
    </Modal>
  );
}
