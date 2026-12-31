import { UserMessage } from "../user-message";
import { useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import Storage from "expo-sqlite/kv-store";
import {
  type CatalogProvider,
  describeModel,
  usesAudioChat,
  type Model,
  type Task,
} from "../ai-models";
import {
  availableChoice,
  updateChoice,
  modelPreferenceKey,
  readModels,
  type ModelChoice,
  type ModelPreferences,
} from "../model-preferences";
import { ModelPicker } from "./model-picker";
import { useAppearance } from "./ui";

const labels = { transcription: "Transkripsi", analysis: "Analisis momen" };

type Props = {
  providers: CatalogProvider[];
  choices: ModelPreferences;
  changed: (next: ModelPreferences) => void;
  load: (id: string, task: Task) => Promise<Model[]>;
  disabled: boolean;
};

function confirmHost(host: string) {
  return new Promise<boolean>((resolve) =>
    Alert.alert(
      "Muat katalog kustom?",
      "Kunci khusus layanan ini akan dikirim ke " +
        host +
        ". Lanjutkan hanya jika kamu memercayai alamat ini.",
      [
        { text: "Batal", style: "cancel", onPress: () => resolve(false) },
        { text: "Muat", onPress: () => resolve(true) },
      ],
      { cancelable: true, onDismiss: () => resolve(false) },
    ),
  );
}

export function ModelSettings({
  providers,
  choices,
  changed,
  load,
  disabled,
}: Props) {
  const { s, colors } = useAppearance();
  const [task, pick] = useState<Task>();
  const [missing, setMissing] = useState<Partial<Record<Task, ModelChoice>>>(
    {},
  );
  const active = useRef(0);
  const latest = useRef<{ provider: string; models: Model[] } | undefined>(
    undefined,
  );

  function close() {
    active.current++;
    latest.current = undefined;
    pick(undefined);
  }
  function supported(
    choice: ModelChoice,
    id: string,
    items: Model[],
    task: Task,
  ) {
    return availableChoice(
      choice,
      id,
      items,
      (m) => describeModel(id, m, task).supported,
    );
  }
  async function catalog(id: string) {
    const request = ++active.current;
    const provider = providers.find((p) => p.id === id);
    if (!provider || !task) throw new UserMessage("Penyedia tidak tersedia.");
    if (
      !provider.workspaceCatalog &&
      id.startsWith("custom:") &&
      !(await confirmHost(provider.host))
    )
      throw new UserMessage("");
    if (request !== active.current) throw new UserMessage("");
    latest.current = undefined;
    const models = await load(id, task);
    if (request !== active.current) throw new UserMessage("");
    latest.current = { provider: id, models };
    setMissing((old) => {
      const next = { ...old };
      const choice = choices[task];
      if (choice?.provider === id)
        next[task] = supported(choice, id, models, task) ? undefined : choice;
      return next;
    });
    return models;
  }
  function persist(job: Task, choice?: ModelChoice) {
    try {
      const next = updateChoice(
        readModels(Storage.getItemSync(modelPreferenceKey)),
        job,
        choice,
      );
      Storage.setItemSync(modelPreferenceKey, JSON.stringify(next));
      changed(next);
      setMissing((old) => ({ ...old, [job]: undefined }));
      close();
    } catch {
      Alert.alert(
        "Pilihan belum tersimpan",
        "Periksa ruang penyimpanan dan coba lagi.",
      );
    }
  }
  return (
    <>
      <Text style={s.label}>Model per tugas</Text>
      <Text style={s.hint}>
        Model gratis diutamakan per penyedia. Rekomendasi mengikuti kemampuan
        model. Kuota dan tarif audio bisa berbeda dari teks.
      </Text>
      {(Object.keys(labels) as Task[]).map((job) => {
        const current = choices[job];
        const provider = providers.find((p) => p.id === current?.provider);
        const stale =
          current &&
          missing[job]?.provider === current.provider &&
          missing[job]?.model === current.model &&
          missing[job]?.route === current.route;
        return (
          <View
            key={job}
            style={{
              borderRadius: 14,
              backgroundColor: colors.page,
              padding: 12,
              gap: 6,
            }}
          >
            <Pressable
              accessibilityRole="button"
              disabled={disabled}
              onPress={() => pick(job)}
              style={s.row}
            >
              <Ionicons
                name={job === "analysis" ? "sparkles-outline" : "mic-outline"}
                size={20}
                color={colors.accent}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={s.label}>{labels[job]}</Text>
                <Text numberOfLines={3} style={s.hint}>
                  {current
                    ? (provider?.name ?? "Penyedia tidak tersedia") +
                      " · " +
                      current.model +
                      (current.audioChat ? " · Chat audio" : "") +
                      (current.freeOnly ? " · Gratis saat dipilih" : "")
                    : "Pilih model"}
                </Text>
              </View>
              <Ionicons name="chevron-forward" color={colors.muted} size={18} />
            </Pressable>
            {!!current && (
              <>
                {(!provider || stale) && (
                  <Text style={s.error}>
                    {!provider
                      ? "Tambahkan kembali kunci atau pilih penyedia lain."
                      : "Model tidak tersedia untuk tugas ini di katalog terbaru."}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={"Hapus pilihan " + labels[job]}
                  disabled={disabled}
                  onPress={() => persist(job)}
                  style={{ alignSelf: "flex-start", paddingVertical: 8 }}
                >
                  <Text style={[s.hint, { color: colors.accent }]}>
                    Hapus pilihan
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        );
      })}
      {!!task && (
        <ModelPicker
          task={task}
          providers={providers}
          current={choices[task]}
          load={catalog}
          close={close}
          save={(provider, item) => {
            const { id: model, route, protocol } = item;
            const list = latest.current;
            if (
              !list ||
              !list.models.includes(item) ||
              !supported(
                { provider, model, route, protocol },
                list.provider,
                list.models,
                task,
              )
            ) {
              Alert.alert(
                "Muat ulang katalog",
                "Periksa penyedia dan kemampuan model sebelum memilih.",
              );
              return;
            }
            persist(task, {
              provider,
              model,
              ...(task === "transcription" &&
                usesAudioChat(provider, item) && { audioChat: true as const }),
              ...(route && { route }),
              ...(protocol && { protocol }),
              ...(describeModel(provider, item, task).price === "Gratis" && {
                freeOnly: true as const,
              }),
            });
          }}
        />
      )}
    </>
  );
}
