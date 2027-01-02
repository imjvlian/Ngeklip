(() => {
  const api = (data) => request("/assets", data);
  const checks = {
    hosting: "Hosting dan distribusi publik",
    offline: "Unduhan luring",
    editing: "Penyuntingan",
    commercialExport: "Ekspor komersial",
    worldwide: "Seluruh dunia",
    perpetual: "Tanpa batas waktu",
    noCreditRequired: "Tanpa kewajiban atribusi",
    claimsCleared: "Bebas klaim yang belum selesai",
  };
  const tiers = { free: "Gratis", rewarded: "Rewarded", nova: "Nova" };
  const kinds = {
    sound: "audio",
    music: "audio",
    sticker: "visual",
    gif: "visual",
    template: "visual",
  };
  const formats = {
    sound: "audio/wav",
    music: "audio/wav",
    sticker: "image/png",
    gif: "image/gif",
    template: "application/json",
  };
  const box = el("assetControls"),
    status = el("assetStatus");
  let url;
  function element(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    return node;
  }
  for (const [name, label] of Object.entries(checks)) {
    const row = element("label", label),
      input = document.createElement("input");
    input.type = "checkbox";
    input.id = name;
    row.prepend(input);
    el("checks").append(row);
  }
  function run(fn) {
    return async () => {
      if (box.disabled) return;
      box.disabled = true;
      status.textContent = "Memproses…";
      try {
        status.textContent = (await fn()) || "";
      } catch {
        status.textContent =
          "Gagal. Periksa format, ID, versi, izin distribusi atau koneksi AWS. Muat ulang katalog sebelum mencoba lagi.";
      } finally {
        box.disabled = false;
      }
    };
  }
  function button(label, fn) {
    const b = element("button", label);
    b.onclick = run(fn);
    return b;
  }
  async function preview(file, type) {
    if (url) URL.revokeObjectURL(url);
    const view = el("assetPreview");
    view.replaceChildren();
    if (!file) return;
    if (
      file.size > 24 * 1024 * 1024 ||
      (kinds[type] === "visual" && file.size > 4194304)
    )
      throw Error();
    if (type === "template") {
      if (file.size > 262144) throw Error();
      const t = JSON.parse(await file.text());
      view.textContent = [
        t.title,
        t.style?.caption,
        t.edit ? "Proyek · " + t.edit.duration + " ms" : "Gaya teks",
      ].join(" · ");
      return;
    }
    const node = document.createElement(
      kinds[type] === "audio" ? "audio" : "img",
    );
    node.controls = true;
    node.alt = "Pratinjau aset";
    url = URL.createObjectURL(file.slice(0, file.size, formats[type]));
    node.src = url;
    view.append(node);
  }
  el("assetFile").onchange = el("assetType").onchange = run(() =>
    preview(el("assetFile").files[0], el("assetType").value),
  );
  el("stage").onclick = run(async () => {
    const file = el("assetFile").files[0];
    if (!file || file.size > 24 * 1024 * 1024)
      return "Pilih berkas sesuai batas ukuran.";
    const meta = {
      id: el("assetId").value.trim(),
      version: Number(el("assetVersion").value),
      name: el("assetName").value.trim(),
      type: el("assetType").value,
    };
    for (const key of ["tier", "creator", "category", "license"])
      meta[key] = el(key).value.trim();
    if (
      !/^[a-z0-9][a-z0-9-]{0,47}$/.test(meta.id) ||
      !meta.name ||
      !meta.creator ||
      !meta.category ||
      !Number.isSafeInteger(meta.version) ||
      meta.version < 1
    )
      return "Lengkapi data. Gunakan huruf kecil, angka dan tanda hubung untuk ID.";
    const data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result.split(",")[1]);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    await api({ action: "stage", meta, data });
    await drafts();
    el("assetFile").value = "";
    return "Draf disimpan di komputer ini.";
  });
  async function drafts() {
    const { drafts: records } = await api({ action: "list" });
    el("drafts").replaceChildren();
    if (!records.length) el("drafts").textContent = "Belum ada draf.";
    for (const { key, meta, sha256 } of records) {
      const row = element(
        "div",
        meta.name +
          " · " +
          meta.id +
          " v" +
          meta.version +
          " · " +
          tiers[meta.tier],
      );
      row.className = "line";
      row.append(
        button("Pratinjau", async () => {
          const { data, type } = await api({ action: "preview", key });
          const binary = atob(data);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++)
            bytes[i] = binary.charCodeAt(i);
          await preview(new Blob([bytes]), type);
          el("assetPreview").scrollIntoView({ block: "center" });
        }),
      );
      row.append(
        button("Hapus draf", async () => {
          if (!confirm("Hapus hanya draf lokal " + meta.name + "?")) return;
          await api({ action: "discard", key });
          await drafts();
        }),
      );
      const isPrivate = meta.tier !== "free";
      if (!isPrivate || el("privatePublish")?.checked)
        row.append(
          button(isPrivate ? "Simpan ke S3 privat" : "Terbitkan", async () => {
            const review = {};
            for (const k of ["reviewer", "source", "evidence"])
              review[k] = el(k).value.trim();
            for (const k in checks) review[k] = el(k).checked;
            if (!Object.values(review).every(Boolean)) {
              el("review").open = true;
              return "Lengkapi tinjauan hak distribusi.";
            }
            const kind = isPrivate ? "private" : kinds[meta.type];
            const live = await api({ action: "live", kind });
            const old = live.items
              .map((i) => (isPrivate ? i.item : i))
              .find((i) => i.id === meta.id);
            if (old && old.version >= meta.version)
              return "Gunakan versi lebih tinggi dari " + old.version + ".";
            if (
              !confirm(
                (isPrivate
                  ? "Simpan ke S3 privat · " + tiers[meta.tier] + " · "
                  : "Terbitkan ") +
                  meta.name +
                  " (" +
                  meta.id +
                  " v" +
                  meta.version +
                  ", " +
                  meta.creator +
                  ", " +
                  meta.license +
                  (isPrivate ? ")?" : ") ke CDN publik?") +
                  (old ? " Mengganti versi " + old.version + "." : "") +
                  (isPrivate
                    ? " Akses memerlukan layanan verifikasi."
                    : " Berkas bisa diunduh siapa saja."),
              )
            )
              return;
            await api({
              action: "publish",
              tier: meta.tier,
              revision: live.revision,
              kind,
              key,
              id: meta.id,
              sha256,
              review,
            });
            for (const k in checks) el(k).checked = false;
            el("source").value = el("evidence").value = "";
            try {
              await reload();
            } catch {
              return "Aset tersimpan. Muat ulang untuk melihat katalog terbaru.";
            }
            return isPrivate ? "Tersimpan di S3 privat." : "Aset diterbitkan.";
          }),
        );
      el("drafts").append(row);
    }
  }
  async function reload() {
    const view = el("published");
    view.replaceChildren();
    for (const kind of [
      "audio",
      "visual",
      ...(el("privatePublish").checked ? ["private"] : []),
    ]) {
      const live = await api({ action: "live", kind });
      view.append(
        element(
          "h3",
          (kind === "private"
            ? "Privat"
            : kind === "audio"
              ? "Audio"
              : "Visual dan template") +
            " · " +
            live.items.length +
            " aset · r" +
            live.revision,
        ),
      );
      for (const entry of live.items) {
        const item = kind === "private" ? entry.item : entry;
        const row = element(
          "div",
          item.name +
            " · " +
            item.id +
            " v" +
            item.version +
            (kind === "private" ? " · " + tiers[entry.tier] : ""),
        );
        row.className = "line";
        row.append(
          button("Tarik", async () => {
            if (
              !confirm(
                "Tarik " +
                  item.name +
                  " dari katalog? Berkas sumber dan salinan pengguna tetap ada.",
              )
            )
              return;
            await api({
              action: "withdraw",
              kind,
              id: item.id,
              sha256: item.sha256,
              revision: live.revision,
            });
            await reload();
            return "Aset ditarik dari katalog.";
          }),
        );
        view.append(row);
      }
    }
  }
  el("liveAssets").onclick = run(reload);
  el("privatePublish").onchange = run(async () => {
    el("published").replaceChildren();
    await drafts();
  });
  document
    .querySelector('[data-page="assets"]')
    .addEventListener("click", run(drafts));
})();
