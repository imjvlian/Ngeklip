(() => {
  let days = 7,
    sequence = 0;
  const fmt = (n) => n.toLocaleString("id-ID");
  const status = el("metricStatus"),
    chart = el("metricChart");
  function row(label, value) {
    const div = document.createElement("div");
    div.className = "line";
    const strong = document.createElement("strong");
    strong.textContent = value;
    div.append(label, strong);
    return div;
  }
  async function load() {
    const id = ++sequence;
    for (const button of document.querySelectorAll("[data-days]"))
      button.setAttribute(
        "aria-pressed",
        String(Number(button.dataset.days) === days),
      );
    for (const key of [
      "metricChart",
      "metricRange",
      "metricDaily",
      "successRows",
      "errorRows",
    ])
      el(key).replaceChildren();
    el("successTotal").textContent = el("errorTotal").textContent = "—";
    status.textContent = "Memuat hitungan dari AWS…";
    try {
      const { series, totals } = await request("/metrics/" + days);
      if (id !== sequence) return;
      const peak = Math.max(1, ...series.map((x) => x.success + x.errors));
      for (const { day, success, errors } of series) {
        const bar = document.createElement("div");
        bar.className = "bar";
        bar.title =
          day + " · " + fmt(success) + " berhasil · " + fmt(errors) + " gagal";
        for (const n of [success, errors]) {
          const part = document.createElement("span");
          part.style.height = (135 * n) / peak + "px";
          bar.append(part);
        }
        chart.append(bar);
        el("metricDaily").append(
          row(day, fmt(success) + " berhasil · " + fmt(errors) + " gagal"),
        );
      }
      el("metricRange").append(series[0].day, row("", series.at(-1).day));
      for (const key of ["success", "error"]) {
        const list = totals.filter((x) => x.success === (key === "success"));
        el(key + "Total").textContent = fmt(
          list.reduce((acc, x) => acc + x.count, 0),
        );
        const rows = el(key + "Rows");
        if (!list.length) rows.textContent = "Belum ada laporan.";
        for (const x of list) rows.append(row(x.label, fmt(x.count)));
      }
      status.textContent = totals.length
        ? "Ungu untuk proses berhasil, jingga untuk kegagalan."
        : "Belum ada laporan pada periode ini.";
    } catch {
      if (id === sequence)
        status.textContent =
          "Statistik tidak dapat dimuat. Periksa sesi AWS dan izin baca tabel.";
    }
  }
  for (const b of document.querySelectorAll("[data-days]"))
    b.onclick = () => {
      days = Number(b.dataset.days);
      load();
    };
  document
    .querySelector('[data-page="activity"]')
    .addEventListener("click", load);
  el("metricRefresh").onclick = load;
})();
