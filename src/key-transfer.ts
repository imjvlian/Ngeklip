export interface TransferNative {
  sealTransfer(id: string, uid: string): Promise<string | null>;
  displayTransfer(dark: boolean): Promise<boolean>;
  enterTransfer(
    id: string,
    dark: boolean,
  ): Promise<"ready" | "cancelled" | "failed">;
  receiveTransfer(id: string, uid: string, data: string): Promise<boolean>;
  clearTransferCode(): Promise<void>;
}
export interface TransferPort {
  verified(): Promise<boolean>;
  current(): boolean;
  send(payload: string): Promise<string>;
  read(): Promise<{ transfer_id: string; envelope: string } | null>;
  erase(ticket: string): Promise<boolean>;
}

export async function transfer(
  native: TransferNative,
  port: TransferPort,
  uid: string,
  id: string,
  dark: boolean,
  send: boolean,
) {
  const expired = "Sesi berubah. Masuk kembali sebelum melanjutkan.";
  try {
    if (!(await port.verified()) || !port.current()) return expired;
    if (send) {
      const payload = await native.sealTransfer(id, uid);
      if (!payload || !port.current())
        return "Kunci tidak dapat disiapkan. Coba lagi.";
      const ticket = await port.send(payload);
      if (port.current() && (await native.displayTransfer(dark))) return;
      await port.erase(ticket);
      return "Kode tidak dapat ditampilkan. Kirim ulang dari HP ini.";
    }
    const entered = await native.enterTransfer(id, dark);
    if (entered === "cancelled") return;
    if (entered !== "ready") return "Kode tidak dapat dimasukkan.";
    if (!port.current()) return expired;
    const row = await port.read();
    if (!port.current()) return expired;
    if (!row)
      return "Transfer tidak ditemukan atau sudah kedaluwarsa. Kirim ulang dari HP asal.";
    if (!(await native.receiveTransfer(id, uid, row.envelope)))
      return "Periksa kode dan penyedia. Kunci yang sudah ada tidak bisa ditimpa.";
    const removed = await port.erase(row.transfer_id).catch(() => false);
    return removed
      ? "Kunci tersimpan di HP ini. Kamu bisa menguji koneksi."
      : "Kunci tersimpan. Penghapusan transfer belum terkonfirmasi. Batalkan di Profil → Kelola akun atau tunggu hingga kedaluwarsa.";
  } catch {
    return "Transfer gagal. Periksa jaringan dan sesi akun, lalu coba lagi.";
  } finally {
    await native.clearTransferCode();
  }
}
