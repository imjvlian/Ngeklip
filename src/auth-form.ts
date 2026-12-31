export type AuthMode = "login" | "register";

export function validateAuth(mode: AuthMode, email: string, password: string) {
  if (!/^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/.test(email.trim()))
    return {
      field: "email",
      message: "Masukkan alamat email yang valid.",
    } as const;
  if (!password)
    return { field: "password", message: "Masukkan kata sandi." } as const;
  if (mode === "register" && password.length < 8)
    return {
      field: "password",
      message: "Gunakan minimal 8 karakter.",
    } as const;
  return null;
}

type AuthReply = {
  data: { session: unknown };
  error: { status?: number; code?: string } | null;
};

export const connectionError = "Periksa koneksi internet, lalu coba lagi.";

// Keep provider messages and request details out of the UI.
export function authOutcome(mode: AuthMode, { data, error }: AuthReply) {
  if (!error && data.session) return { state: "signed-in" } as const;
  if ((mode === "register" && !error) || error?.code === "email_not_confirmed")
    return { state: "confirm" } as const;
  let message =
    mode === "login"
      ? "Gagal masuk. Periksa email dan kata sandi."
      : "Pendaftaran gagal. Periksa email dan kata sandi atau coba masuk.";
  if (error?.status === 429)
    message = "Terlalu banyak permintaan. Tunggu sebentar, lalu coba lagi.";
  else if (error?.status === 0 || (error?.status ?? 0) >= 500)
    message = connectionError;
  else if (error?.code === "weak_password")
    message = "Pilih kata sandi yang lebih kuat.";
  return { state: "error", message } as const;
}
