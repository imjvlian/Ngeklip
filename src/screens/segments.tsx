import { primaryToOutput } from "../video-layers";
import { ScrollView, Text, View } from "react-native";
import { clock, type ProjectDocument } from "../clip";
import { sections, splitAt, type Segment } from "../timeline";
import { Button, useAppearance } from "./ui";

type SegmentedProject = ProjectDocument & { segments?: Segment[] };
type Props = {
  doc: SegmentedProject;
  index: number;
  canSplit: boolean;
  readTime: () => number;
  seek: (ms: number) => void;
  change: (patch: Partial<SegmentedProject>) => void;
};

export function SegmentControls({
  doc,
  index: current,
  canSplit,
  readTime,
  seek,
  change,
}: Props) {
  const { s } = useAppearance();
  const parts = sections(doc);
  function split() {
    const now = readTime();
    const segments = splitAt(doc, now);
    if (!segments) return;
    seek(now);
    change({ segments });
  }
  function remove() {
    if (current < 0 || parts.length < 2) return;
    const segments = parts.filter((_, i) => i !== current);
    seek((segments[current] ?? segments[segments.length - 1]).start);
    change({ segments });
  }
  return (
    <>
      <View style={[s.row, { flexWrap: "wrap" }]}>
        <Button
          icon="cut-outline"
          label="Belah klip"
          onPress={split}
          disabled={!canSplit}
        />
        {doc.segments && (
          <Button
            label="Pulihkan semua"
            onPress={() => {
              seek(doc.start);
              change({ segments: undefined });
            }}
          />
        )}
      </View>
      {doc.segments && (
        <>
          <Text style={s.label}>{parts.length} bagian video</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            keyboardShouldPersistTaps="handled"
          >
            {parts.map((part, i) => (
              <Button
                key={part.start}
                active={current === i}
                label={
                  String(i + 1) +
                  " · " +
                  clock(
                    primaryToOutput(doc, part.end) -
                      primaryToOutput(doc, part.start),
                  )
                }
                onPress={() => seek(part.start)}
              />
            ))}
          </ScrollView>
          <Text style={s.hint}>
            {parts.length >= 64 ? "Batas 64 bagian tercapai. " : ""}
            {current < 0
              ? "Pilih bagian untuk melihatnya."
              : "Bagian " +
                (current + 1) +
                " · " +
                clock(parts[current].start) +
                " – " +
                clock(parts[current].end)}
          </Text>
          {parts.length > 1 && (
            <Button
              icon="trash-outline"
              label={
                current < 0 ? "Hapus bagian" : "Hapus bagian " + (current + 1)
              }
              disabled={current < 0}
              onPress={remove}
            />
          )}
        </>
      )}
    </>
  );
}
