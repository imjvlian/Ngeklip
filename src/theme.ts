export const palettes = {
  dark: {
    page: "#101014",
    card: "#201C27",
    button: "#342D40",
    text: "#FAF7FF",
    muted: "#BEB4CA",
    border: "#4B4057",
    accent: "#FF81BD",
    error: "#FF9F95",
    track: "#51485E",
  },
  light: {
    page: "#F8F6FB",
    card: "#FFFFFF",
    button: "#EDE6F6",
    text: "#21172D",
    muted: "#635970",
    border: "#D8CFE2",
    accent: "#AC105C",
    error: "#AD2639",
    track: "#D7CCDF",
  },
};

export type ThemeMode = "system" | keyof typeof palettes;
export function readMode(value: string | null): ThemeMode {
  return value === "dark" || value === "light" ? value : "system";
}

export function resolveMode(
  mode: ThemeMode,
  device: string | null | undefined,
) {
  return mode === "system" ? (device === "dark" ? "dark" : "light") : mode;
}
