const el = (id) => document.getElementById(id);
let current;
const flags = ["youtubeAnalysis", "interstitial", "rewarded"];
async function request(url, data) {
  const response = await fetch(url, {
    method: data ? "POST" : "GET",
    headers: { "X-Ngeklip": "local", "Content-Type": "application/json" },
    body: JSON.stringify(data),
  });
  if (!response.ok) throw Error();
  return response.json();
}
function draft() {
  return {
    version: 1,
    revision: current.revision,
    announcement: el("announcement").value.trim(),
    ...Object.fromEntries(flags.map((id) => [id, el(id).checked])),
  };
}
function update() {
  const text = el("announcement").value;
  el("preview").textContent = text.trim() || "Pengumuman disembunyikan";
  const invalid = /[\u0000-\u001f\u007f]/.test(text) || text.length > 180;
  el("length").textContent = invalid
    ? "Gunakan satu baris hingga 180 karakter."
    : text.length + " / 180";
  const changed = changes();
  el("changes").textContent = changed.length
    ? changed.length + " perubahan"
    : "Sesuai versi tayang";
  el("save").disabled = invalid || !changed.length;
}
const names = {
  announcement: "Pengumuman",
  youtubeAnalysis: "Analisis YouTube",
  interstitial: "Iklan ekspor",
  rewarded: "Iklan stiker",
};
function changes() {
  if (!current) return [];
  const next = draft();
  return Object.keys(names)
    .filter((k) => next[k] !== current[k])
    .map(
      (k) =>
        names[k] +
        " → " +
        (k === "announcement"
          ? next[k] || "Disembunyikan"
          : next[k]
            ? "Aktif"
            : "Nonaktif"),
    );
}
function display(config) {
  current = config;
  el("revision").textContent = "Revisi " + current.revision;
  el("announcement").value = current.announcement;
  for (const key of flags) el(key).checked = current[key];
  update();
}
async function run(fn) {
  el("reload").disabled = true;
  el("controls").disabled = true;
  el("message").textContent = "Memproses…";
  try {
    await fn();
  } catch {
    el("sync").textContent =
      "Koneksi konfigurasi terganggu. Data yang tampil mungkin sudah berubah.";
    el("message").textContent =
      "Periksa sesi AWS dan muat ulang halaman sebelum mencoba lagi.";
  } finally {
    el("reload").disabled = false;
    el("controls").disabled = !current;
  }
}
function refresh() {
  return run(async () => {
    const { config, catalog, url } = await request("/state");
    display(config);
    el("sync").textContent =
      "Beta · Konfigurasi dimuat pukul " +
      new Date().toLocaleTimeString("id-ID");
    el("count").textContent = catalog.items.length;
    el("catalog").textContent =
      catalog.items.length + " aset · r" + catalog.revision;
    el("cdn").textContent = "Lihat katalog di CloudFront ↗";
    el("cdn").href = url + "catalog.json";
    el("items").replaceChildren(
      ...catalog.items.map((item) => {
        const li = document.createElement("li");
        li.textContent = item.name;
        return li;
      }),
    );
    el("message").textContent =
      "Terhubung ke AWS. Perubahan belum akan tayang sampai diterbitkan.";
  });
}
el("controls").oninput = update;
el("reload").onclick = () => {
  if (!changes().length || confirm("Buang perubahan yang belum terbit?"))
    refresh();
};
el("reset").onclick = () => display(current);
el("maintenance").onclick = () => {
  if (!confirm("Ganti pengumuman dan nonaktifkan tiga layanan di pratinjau?"))
    return;
  el("announcement").value =
    "Layanan daring sedang dalam pemeliharaan. Kamu tetap bisa mengedit dan mengekspor video.";
  for (const key of flags) el(key).checked = false;
  update();
};
el("release").onclick = () => {
  const version = prompt("Versi aplikasi yang sudah tersedia, misalnya 1.2.0");
  if (version === null) return;
  if (!/^\d{1,5}\.\d{1,5}\.\d{1,5}$/.test(version))
    return alert("Gunakan format 1.2.0.");
  el("announcement").value =
    "Ngeklip versi " +
    version +
    " sudah tersedia. Perbarui aplikasi untuk mencoba fitur terbaru.";
  update();
};
el("save").onclick = () => {
  if (
    !current ||
    el("save").disabled ||
    !confirm("Terbitkan ke semua pengguna beta?\n\n" + changes().join("\n"))
  )
    return;
  const next = draft();
  next.revision++;
  run(async () => {
    display(await request("/config", next));
    el("message").textContent =
      "Terbit. Perubahan akan terlihat setelah aplikasi memperbarui pengaturan.";
  });
};
for (const button of document.querySelectorAll("[data-page]")) {
  button.onclick = () => {
    for (const view of document.querySelectorAll("[data-view]"))
      view.hidden = view.id !== button.dataset.page;
    for (const other of document.querySelectorAll("[data-page]"))
      other.setAttribute("aria-pressed", String(other === button));
  };
}
const money = (n) =>
  new Intl.NumberFormat("id-ID", { style: "currency", currency: "USD" }).format(
    n,
  );
async function loadCosts() {
  el("loadCosts").disabled = true;
  el("credits").textContent = "—";
  el("budgets").replaceChildren();
  el("expiry").textContent = "Memeriksa AWS…";
  try {
    const { credits, expires, budgets, usage } = await request("/costs");
    el("credits").textContent = credits === null ? "—" : money(credits);
    el("expiry").textContent = expires
      ? "Paket AWS berakhir " + new Date(expires).toLocaleDateString("id-ID")
      : "Tanggal akhir paket belum tersedia.";
    if (!budgets?.length)
      el("budgets").textContent = "Data anggaran bulanan belum tersedia.";
    for (const b of budgets || []) {
      const p = document.createElement("p");
      p.textContent =
        b.name +
        " · " +
        (b.spent === null ? "Belum tersedia" : money(b.spent)) +
        " dari " +
        money(b.limit);
      if (b.spent !== null) {
        const bar = document.createElement("progress");
        bar.max = b.limit;
        bar.value = b.spent;
        bar.setAttribute("aria-label", b.name);
        p.append(bar);
      }
      el("budgets").append(p);
    }
    const title = document.createElement("h3");
    title.textContent = "Pemakaian Free Tier";
    el("budgets").append(title);
    if (!usage?.length)
      el("budgets").append("Belum ada metrik pemakaian dari AWS.");
    for (const item of usage || []) {
      const row = document.createElement("p");
      row.textContent =
        item.service +
        " · " +
        item.amount +
        " / " +
        item.limit +
        " " +
        item.unit;
      el("budgets").append(row);
    }
  } catch {
    el("expiry").textContent =
      "Kredit belum tersedia. Periksa sesi dan akses AWS.";
  } finally {
    el("loadCosts").disabled = false;
  }
}
el("loadCosts").onclick = loadCosts;
let rows = [];
function filter() {
  const query = el("search").value.trim().toLowerCase();
  const matches = rows
    .map((r) =>
      [r.ref, r.joined, r.status, r.nova ? "Nova" : "Gratis"].join(" · "),
    )
    .filter((t) => t.toLowerCase().includes(query));
  el("people").replaceChildren(
    ...matches.slice(0, 100).map((t) => {
      const row = document.createElement("div");
      row.className = "line";
      row.textContent = t;
      return row;
    }),
  );
  if (!matches.length) el("people").textContent = "Tidak ada akun yang sesuai.";
  if (matches.length > 100)
    el("people").append(
      "100 dari " + matches.length + " akun. Persempit pencarian.",
    );
}
el("search").oninput = filter;
el("loadUsers").onclick = async () => {
  rows = [];
  el("people").replaceChildren();
  el("loadUsers").disabled = el("search").disabled = true;
  el("users").textContent = el("members").textContent = "—";
  el("userInfo").textContent = "Memuat akun…";
  try {
    const data = await request("/accounts");
    if (!data.configured) {
      el("userInfo").textContent =
        "Akses admin Supabase belum dikonfigurasi di komputer ini.";
      return;
    }
    rows = data.rows;
    el("search").disabled = false;
    el("users").textContent = data.total;
    el("members").textContent = data.nova;
    el("userInfo").textContent =
      data.recent +
      " akun masuk dalam 30 hari terakhir. Paket mengikuti data akun Supabase, tanpa verifikasi tagihan Play.";
    filter();
  } catch {
    el("userInfo").textContent =
      "Data pengguna belum tersedia. Periksa akses admin.";
  } finally {
    el("loadUsers").disabled = false;
  }
};
refresh();
loadCosts();
el("simulateAccess").onclick = async () => {
  const output = el("accessResults");
  try {
    const rows = await request("/private-simulation");
    output.replaceChildren(
      ...rows.map(({ label, ok }) => {
        const row = document.createElement("div");
        row.className = "line";
        const result = document.createElement("strong");
        result.textContent = ok ? "Lulus" : "Gagal";
        row.append(label, result);
        return row;
      }),
    );
  } catch {
    output.textContent = "Simulasi gagal. Mulai ulang panel lokal.";
  }
};
el("simulateNova").onclick = async () => {
  const output = el("novaResults");
  try {
    const rows = await request("/nova");
    output.replaceChildren(
      ...rows.map(({ label, plan }) => {
        const row = document.createElement("div");
        row.className = "line";
        const value = document.createElement("strong");
        value.textContent = {
          nova: "Nova aktif",
          clipper: "Gratis",
          retry: "Coba lagi",
        }[plan];
        row.append(label, value);
        return row;
      }),
    );
  } catch {
    output.textContent = "Simulasi gagal. Mulai ulang panel lokal.";
  }
};
