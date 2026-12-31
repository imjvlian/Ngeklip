import { requireOptionalNativeModule } from "expo";
import { Asset } from "expo-asset";
import { useEffect, useRef, useState } from "react";
import { Alert } from "react-native";
import { demo, localSource } from "../clip";
import { playbackSource } from "../gallery";
import { audioSource } from "../audio-files";
import { processesSound, type Levels } from "../audio";

const engine = requireOptionalNativeModule<{
  supportsSound?: boolean;
  syncSound: (
    slot: string,
    uri: string,
    settings: string,
    time: number,
    rate: number,
    gain: number,
    playing: boolean,
  ) => Promise<void>;
  releaseSound: (slot: string) => Promise<void>;
}>("NativeVideo");
export const canProcessSound = !!engine?.supportsSound;
export function filtered(levels?: Levels) {
  return (
    canProcessSound &&
    processesSound(levels) &&
    !!levels?.volume &&
    !levels.muted
  );
}

async function resolve(source: string) {
  if (source.startsWith("audio:")) return audioSource(source);
  if (source === demo)
    return (
      await Asset.fromModule(require("../../assets/senja.mp4")).downloadAsync()
    ).localUri;
  return localSource.safeParse(source).success
    ? playbackSource(source)
    : source;
}

export function SoundPreview({
  slot,
  uri,
  position,
  rate,
  gain,
  playing,
  levels,
}: {
  slot: string;
  uri: string;
  position: number;
  rate: number;
  gain: number;
  playing: boolean;
  levels: Levels;
}) {
  const [resolved, setResolved] = useState<string | null>(null);
  const failed = useRef(false);
  const settings = JSON.stringify(levels.sound);
  function warn() {
    if (failed.current) return;
    failed.current = true;
    void engine?.releaseSound(slot).catch(() => {});
    Alert.alert(
      "Pratinjau efek audio gagal",
      "Periksa sumber atau nonaktifkan efek dan peredam bising pada trek ini.",
    );
  }
  useEffect(() => {
    let mounted = true;
    void resolve(uri)
      .then((value) => {
        if (mounted) value ? setResolved(value) : warn();
      })
      .catch(() => {
        if (mounted) warn();
      });
    return () => {
      mounted = false;
      void engine?.releaseSound(slot).catch(() => {});
    };
  }, [slot, uri]);
  useEffect(() => {
    failed.current = false;
  }, [settings]);
  useEffect(() => {
    if (!resolved || failed.current) return;
    let active = true;
    void engine
      ?.syncSound(slot, resolved, settings, position, rate, gain, playing)
      .catch(() => {
        if (active) warn();
      });
    return () => {
      active = false;
    };
  }, [slot, resolved, settings, position, rate, gain, playing]);
  return null;
}
