(() => {
  const fields = el("pushFields"),
    preview = el("pushPreview"),
    send = el("pushSend"),
    status = el("pushStatus"),
    examples = el("pushExamples");
  const category = el("pushCategory");
  const read = () => ({
    category: category.value,
    title: el("pushTitle").value.trim(),
    body: el("pushBody").value.trim(),
  });
  let pending = null;
  function update() {
    pending = null;
    send.hidden = true;
    const { title, body } = read();
    el("pushLabel").textContent =
      "Ngeklip · " + category.selectedOptions[0].textContent;
    el("pushHeading").textContent = title || "Judul notifikasi";
    el("pushText").textContent = body || "Isi pesan";
    el("pushCount").textContent =
      "Judul " + title.length + "/60 · Pesan " + body.length + "/180";
    preview.disabled = !title || !body || /[\r\n]/.test(body);
    status.textContent = /[\r\n]/.test(body)
      ? "Tulis pesan dalam satu baris."
      : "Simulasi tidak mengirim pesan ke HP.";
    examples.replaceChildren();
  }
  fields.oninput = update;
  update();
  preview.onclick = async () => {
    fields.disabled = true;
    send.hidden = true;
    pending = null;
    try {
      const result = await request("/push", {
        action: "preview",
        data: read(),
      });
      examples.replaceChildren(
        ...result.examples.map((x) => {
          const row = document.createElement("div");
          row.className = "line";
          const value = document.createElement("strong");
          value.textContent = x.eligible ? "Menerima" : "Dilewati";
          row.append(x.name, value);
          return row;
        }),
      );
      pending = result;
      send.hidden = !result.id;
      status.textContent = result.id
        ? "Simulasi selesai. Pengiriman nyata tersedia selama dua menit."
        : "Simulasi selesai. Pengiriman nyata nonaktif.";
    } catch {
      status.textContent = "Simulasi gagal. Periksa judul dan pesan.";
    } finally {
      fields.disabled = false;
    }
  };
  send.onclick = async () => {
    if (!pending?.id || JSON.stringify(pending.data) !== JSON.stringify(read()))
      return update();
    const { id, data } = pending;
    if (
      !confirm(
        "Kirim sekarang ke semua perangkat yang memilih " +
          category.selectedOptions[0].textContent +
          "?\n\n" +
          data.title +
          "\n" +
          data.body,
      )
    )
      return;
    fields.disabled = true;
    send.hidden = true;
    pending = null;
    try {
      await request("/push", { action: "send", id });
      status.textContent =
        "Firebase menerima permintaan. Penerimaan di HP belum dikonfirmasi.";
    } catch {
      status.textContent =
        "Pengiriman belum terkonfirmasi. Periksa Firebase sebelum mencoba lagi.";
    } finally {
      fields.disabled = false;
    }
  };
})();
