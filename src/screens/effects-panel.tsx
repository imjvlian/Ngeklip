import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import {
  addEffect,
  categories,
  effectNames,
  validStack,
  type EffectKind,
  type VideoEffect,
} from "../effects";
import { moveItem, outputDuration } from "../video-layers";
import { canPreviewEffects } from "./color-video";
import { Tool } from "./editor-tools";
import { Button, useAppearance } from "./ui";
import { Adjust } from "./video-layers";

type Props = {
  doc: ProjectDocument;
  change: (patch: Partial<ProjectDocument>) => void;
  index: number;
  select: (i: number) => void;
  now: number;
  seek: (ms: number) => void;
  play: (ms: number) => void;
  pause: () => void;
};

const tabs = ["Intensitas", "Waktu", "Urutan"] as const;
type Tab = (typeof tabs)[number] | "Tambah";

// Keep the category and preset grids readable within the editor's narrow card.
function Choice({
  title,
  active,
  disabled,
  onPress,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  const { colors } = useAppearance();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flexBasis: "29%",
        flexGrow: 1,
        minHeight: 44,
        paddingHorizontal: 4,
        justifyContent: "center",
        backgroundColor: active ? colors.page : colors.button,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: active ? colors.accent : "transparent",
        opacity: disabled ? 0.4 : pressed ? 0.65 : 1,
      })}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          fontWeight: "700",
          fontSize: 13,
          textAlign: "center",
          color: active ? colors.accent : colors.text,
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}

export function EffectsPanel({
  doc,
  change,
  index,
  select,
  now,
  seek,
  play,
  pause,
}: Props) {
  const { s } = useAppearance();
  const [tab, setTab] = useState<Tab>("Intensitas");
  const [category, browse] = useState(0);
  const list = doc.effects ?? [];
  const i = Math.max(0, Math.min(list.length - 1, index));
  const item = list[i];
  const duration = outputDuration(doc);
  const last = Math.max(0, duration - 1);
  const cursor = Math.max(0, Math.min(duration, Math.round(now)));
  const at = Math.min(last, cursor);
  const row = [s.row, { gap: 6, flexWrap: "wrap" as const }];

  function limit() {
    Alert.alert(
      "Efek bertumpuk",
      "Maksimal empat efek pada waktu yang sama. Geser posisi putar atau pendekkan salah satu efek.",
    );
  }

  function insert(kind: EffectKind) {
    const effects = addEffect(list, kind, at, duration);
    if (!effects) return limit();
    const n = effects.length - 1;
    pause();
    change({ effects });
    select(n);
    setTab("Intensitas");
    seek(effects[n].start);
  }

  function update(patch: Partial<VideoEffect>, position: number) {
    const effects = list.slice();
    effects[i] = { ...item, ...patch };
    if (!validStack(effects)) return limit();
    pause();
    change({ effects });
    seek(Math.min(last, position));
  }

  function focus(n: number) {
    pause();
    select(n);
    seek(Math.min(list[n].start, last));
  }

  function reorder(n: number) {
    pause();
    change({ effects: moveItem(list, i, n) });
    select(n);
    seek(Math.min(item.start, last));
  }

  function remove() {
    pause();
    const effects = list.filter((_, idx) => idx !== i);
    change({ effects: effects.length ? effects : undefined });
    const next = Math.max(0, Math.min(i, effects.length - 1));
    select(next);
    if (effects.length) seek(Math.min(effects[next].start, last));
    setTab("Intensitas");
  }

  const warning = !canPreviewEffects && (
    <Text style={s.hint}>
      Pratinjau efek memerlukan Android 13 atau lebih baru dan APK 23C. Ekspor
      efek memerlukan APK 23C.
    </Text>
  );
  const lightWarning = (
    <Text style={s.hint}>
      Hindari Impact Flash dan Glitch jika sensitif terhadap kilatan cahaya.
    </Text>
  );
  const flashing = (kind: EffectKind) => kind === "flash" || kind === "glitch";
  if (!item || tab === "Tambah") {
    return (
      <>
        <View style={s.row}>
          <Text style={[s.label, { flex: 1 }]}>Tambah efek · {clock(at)}</Text>
          {!!item && (
            <Tool
              name="close"
              label="Kembali ke efek"
              onPress={() => setTab("Intensitas")}
            />
          )}
        </View>
        <View style={row}>
          {categories.map((c, n) => (
            <Choice
              key={c.name}
              title={c.name}
              active={n === category}
              onPress={() => browse(n)}
            />
          ))}
        </View>
        {categories[category].kinds.some(flashing) && lightWarning}
        <View style={row}>
          {categories[category].kinds.map((kind) => (
            <Choice
              key={kind}
              title={effectNames[kind]}
              disabled={!duration || list.length >= 32}
              onPress={() => insert(kind)}
            />
          ))}
        </View>
        <Text style={s.hint}>
          {list.length >= 32
            ? "Batas 32 efek tercapai. Hapus satu efek untuk menambah lagi."
            : "Ketuk efek untuk menambahkannya di posisi putar. Efek berlaku pada video utama dan klip tambahan."}
        </Text>
        {warning}
      </>
    );
  }

  const outside = item.start >= duration;
  const end = Math.min(duration, item.end);
  return (
    <>
      <View style={[s.row, { gap: 0 }]}>
        {list.length > 1 && (
          <Tool
            name="chevron-back"
            label="Efek sebelumnya"
            disabled={i === 0}
            onPress={() => focus(i - 1)}
          />
        )}
        <View style={{ flex: 1 }}>
          <Text numberOfLines={2} adjustsFontSizeToFit style={s.label}>
            {effectNames[item.kind]}
          </Text>
          <Text style={s.hint}>
            {i + 1} / {list.length}
          </Text>
        </View>
        {list.length > 1 && (
          <Tool
            name="chevron-forward"
            label="Efek berikutnya"
            disabled={i === list.length - 1}
            onPress={() => focus(i + 1)}
          />
        )}
        <Tool
          name="play"
          label="Putar dari awal efek"
          disabled={outside || !canPreviewEffects}
          onPress={() => play(item.start)}
        />
        <Tool
          name="add-circle-outline"
          label="Tambah efek"
          active
          onPress={() => {
            pause();
            setTab("Tambah");
          }}
        />
        <Tool name="trash-outline" label="Hapus efek" onPress={remove} />
      </View>
      {flashing(item.kind) && lightWarning}
      {outside ? (
        <>
          <Text style={s.hint}>Efek berada di luar durasi video saat ini.</Text>
          <Button
            label="Pindahkan ke posisi putar"
            disabled={!duration}
            onPress={() =>
              update(
                {
                  start: at,
                  end: Math.min(duration, at + item.end - item.start),
                },
                at,
              )
            }
          />
        </>
      ) : (
        <>
          <View style={row}>
            {tabs.map((name) => (
              <Choice
                key={name}
                title={name}
                active={tab === name}
                onPress={() => setTab(name)}
              />
            ))}
          </View>
          {tab === "Intensitas" && (
            <Adjust
              title={clock(item.start) + " – " + clock(end)}
              value={item.intensity}
              min={0}
              max={1}
              step={0.05}
              apply={(intensity) =>
                update(
                  { intensity },
                  at >= item.start && at < end ? at : item.start,
                )
              }
            />
          )}
          {tab === "Waktu" && (
            <>
              <Adjust
                title="Awal"
                value={item.start}
                min={0}
                max={end - 1}
                step={100}
                show={clock}
                apply={(start) => update({ start }, start)}
              />
              <Adjust
                title="Akhir"
                value={end}
                min={item.start + 1}
                max={duration}
                step={100}
                show={clock}
                apply={(end) => update({ end }, end - 1)}
              />
              <View style={row}>
                <Choice
                  title="Mulai di sini"
                  disabled={at >= end}
                  onPress={() => update({ start: at }, at)}
                />
                <Choice
                  title="Akhiri di sini"
                  disabled={cursor <= item.start}
                  onPress={() => update({ end: cursor }, cursor - 1)}
                />
                <Choice
                  title="Sepanjang video"
                  onPress={() => update({ start: 0, end: duration }, at)}
                />
              </View>
            </>
          )}
          {tab === "Urutan" && (
            <>
              <View style={row}>
                <Choice
                  title="Lebih awal"
                  disabled={i === 0}
                  onPress={() => reorder(i - 1)}
                />
                <Choice
                  title="Lebih akhir"
                  disabled={i === list.length - 1}
                  onPress={() => reorder(i + 1)}
                />
              </View>
              <Text style={s.hint}>
                Saat efek bertumpuk, efek nomor satu diterapkan lebih dulu.
                Mengubah urutan mempertahankan waktu setiap efek.
              </Text>
            </>
          )}
          {item.end > duration && (
            <Text style={s.hint}>
              Akhir efek mengikuti batas video selama klip dipangkas.
            </Text>
          )}
        </>
      )}
      {warning}
    </>
  );
}
