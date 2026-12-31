import { useState } from "react";
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { canPreviewJoins } from "./color-video";
import { clock } from "../clip";
import { joinNames, type Junction, type Join } from "../joins";
import { Button, useAppearance } from "./ui";

export function JoinPanel({
  point,
  count,
  choose,
  apply,
  close,
}: {
  point: Junction;
  count: number;
  choose: (index: number) => void;
  apply: (entry: Join | undefined, all: boolean, play: boolean) => void;
  close: () => void;
}) {
  const { s, colors } = useAppearance();
  const [effect, pick] = useState<Join["effect"] | undefined>(
    point.entry?.effect,
  );
  const [ms, duration] = useState(point.entry?.ms ?? 500);
  const [all, toggle] = useState(false);
  const actual = Math.min(ms, point.half * 2);
  const entry = effect ? { effect, ms } : undefined;
  const options = Object.keys(joinNames) as Join["effect"][];
  return (
    <Modal transparent animationType="slide" onRequestClose={close}>
      <View
        style={{
          flex: 1,
          justifyContent: "flex-end",
          backgroundColor: "#0008",
        }}
      >
        <Pressable
          accessibilityLabel="Tutup"
          onPress={close}
          style={{ flex: 1 }}
        />
        <ScrollView
          style={{
            maxHeight: "86%",
            flexGrow: 0,
            backgroundColor: colors.card,
            borderTopLeftRadius: 20,
            borderTopRightRadius: 20,
          }}
          contentContainerStyle={[s.card, { paddingBottom: 36 }]}
        >
          <View style={s.row}>
            <Button
              label="‹"
              disabled={!point.index}
              onPress={() => choose(point.index - 1)}
            />
            <View style={{ alignItems: "center" }}>
              <Text style={s.label}>
                Transisi {point.index + 1} / {count}
              </Text>
              <Text style={s.time}>{clock(point.cut)}</Text>
            </View>
            <Button
              label="›"
              disabled={point.index + 1 >= count}
              onPress={() => choose(point.index + 1)}
            />
          </View>
          <View style={[s.row, { flexWrap: "wrap", gap: 6 }]}>
            {[undefined, ...options].map((kind) => (
              <View key={kind ?? "cut"} style={{ width: "31%", flexGrow: 1 }}>
                <Button
                  label={kind ? joinNames[kind] : "Tanpa"}
                  active={effect === kind}
                  onPress={() => pick(kind)}
                />
              </View>
            ))}
          </View>
          {!!effect && (
            <>
              <View style={s.row}>
                <Button
                  label="− 0,1"
                  disabled={ms <= 100}
                  onPress={() => duration(Math.max(100, ms - 100))}
                />
                <Text style={s.label}>
                  {(ms / 1000).toFixed(1).replace(".", ",")} detik
                </Text>
                <Button
                  label="+ 0,1"
                  disabled={ms >= 2000}
                  onPress={() => duration(Math.min(2000, ms + 100))}
                />
              </View>
              {actual < ms && (
                <Text style={s.hint}>
                  Klip pendek · durasi efektif {actual} ms.
                </Text>
              )}
              <Text style={s.hint}>
                {effect === "flash"
                  ? "Kilatan putih di tengah sambungan."
                  : effect === "dissolve"
                    ? "Piksel larut ke hitam lalu menampilkan klip berikutnya."
                    : "Efek dibagi di kedua sisi sambungan."}{" "}
                Durasi video dan audio tetap.
              </Text>
            </>
          )}
          {count > 1 && (
            <Button
              label="Semua sambungan"
              icon={all ? "checkbox" : "square-outline"}
              active={all}
              onPress={() => toggle(!all)}
            />
          )}
          {!canPreviewJoins && (
            <Text style={s.hint}>
              Perbarui APK Android untuk pratinjau dan ekspor efek transisi.
            </Text>
          )}
          {effect === "blur" &&
            Platform.OS === "android" &&
            Platform.Version < 31 && (
              <Text style={s.hint}>
                Sebelum Android 12, Buram memakai zoom dan pudar.
              </Text>
            )}
          <Button
            icon="play"
            label="Terapkan dan putar"
            active
            disabled={!!entry && (!actual || !canPreviewJoins)}
            onPress={() => apply(entry, all, true)}
          />
          <View style={s.row}>
            <Button label="Batal" onPress={close} />
            <Button
              label="Terapkan"
              disabled={!!entry && !actual}
              onPress={() => apply(entry, all, false)}
            />
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
