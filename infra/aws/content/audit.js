el("auditRun").onclick = async () => {
  const button = el("auditRun"),
    status = el("auditStatus"),
    list = el("auditRows");
  button.disabled = true;
  list.replaceChildren();
  status.textContent = "Memeriksa pengaturan AWS…";
  try {
    const { checks, at } = await request("/audit");
    const names = {
      pass: "Sesuai",
      review: "Perlu ditinjau",
      unknown: "Belum terverifikasi",
    };
    for (const { label, result } of checks) {
      const row = document.createElement("div");
      row.className = "line";
      const title = document.createElement("span"),
        badge = document.createElement("strong");
      title.textContent = label;
      badge.textContent = names[result] ?? names.unknown;
      row.append(title, badge);
      list.append(row);
    }
    status.textContent =
      checks.filter((c) => c.result === "pass").length +
      " dari " +
      checks.length +
      " pemeriksaan sesuai · " +
      new Date(at).toLocaleString("id-ID");
  } catch {
    status.textContent =
      "Pemeriksaan gagal. Periksa sesi AWS dan koneksi, lalu coba lagi.";
  } finally {
    button.disabled = false;
  }
};
