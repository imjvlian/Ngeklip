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
  el("save").disabled =
    !current || JSON.stringify(draft()) === JSON.stringify(current);
}
function display(config) {
  current = config;
  el("revision").textContent = "Revisi " + current.revision;
  el("announcement").value = current.announcement;
  for (const key of flags) el(key).checked = current[key];
  update();
}
async function run(fn) {
  el("controls").disabled = true;
  el("message").textContent = "Memproses…";
  try {
    await fn();
  } catch {
    el("message").textContent =
      "Periksa sesi AWS dan muat ulang halaman sebelum mencoba lagi.";
  } finally {
    el("controls").disabled = !current;
  }
}
function refresh() {
  return run(async () => {
    const { config, catalog, url } = await request("/state");
    display(config);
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
el("reload").onclick = refresh;
el("save").onclick = () => {
  if (!current || !confirm("Terbitkan pengaturan ini ke semua pengguna beta?"))
    return;
  const next = draft();
  next.revision++;
  run(async () => {
    display(await request("/config", next));
    el("message").textContent =
      "Terbit. Perubahan akan terlihat setelah aplikasi memperbarui pengaturan.";
  });
};
refresh();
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
