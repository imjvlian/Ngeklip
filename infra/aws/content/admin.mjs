import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { snapshot, save, aws } from "./storage.mjs";
import { accounts, costs } from "./overview.mjs";
import { simulate } from "../nova/simulate.mjs";
import { manage } from "./assets.mjs";
import { createPush } from "./push.mjs";
import { metrics } from "../metrics/summary.mjs";
import { cachedAudit } from "./audit.mjs";
const report = cachedAudit();
let active = 0,
  writing = false;
const push = createPush();
import { simulateAccess } from "./private-simulation.mjs";
const host = "127.0.0.1:4387";
const files = new Map([
  ["/", ["panel.html", "text/html"]],
  ["/admin.js", ["panel.js", "text/javascript"]],
  ["/assets.js", ["assets.js", "text/javascript"]],
  ["/push.js", ["push.js", "text/javascript"]],
  ["/metrics.js", ["metrics.js", "text/javascript"]],
  ["/audit.js", ["audit.js", "text/javascript"]],
  [
    "/logo.png",
    ["../../../assets/icons/ic_launcher_foreground.png", "image/png"],
  ],
]);
const server = createServer(async (req, res) => {
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' blob:; media-src 'self' blob:; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  res.setHeader("X-Content-Type-Options", "nosniff");
  function reply(status, value) {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(value));
  }
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== "http://" + host)
  )
    return reply(403, {});
  let acquired = false;
  const write = req.method === "POST";
  try {
    if (req.method === "GET" && files.has(req.url)) {
      const [file, mime] = files.get(req.url);
      const bytes = readFileSync(new URL(file, import.meta.url));
      res.writeHead(200, { "Content-Type": mime });
      return res.end(bytes);
    }
    if (req.headers["x-ngeklip"] !== "local") return reply(403, {});
    if (
      req.headers["sec-fetch-site"] &&
      !["none", "same-origin"].includes(req.headers["sec-fetch-site"])
    )
      return reply(403, {});
    if (active >= 4 || (write && writing)) return reply(429, {});
    acquired = true;
    active++;
    if (write) writing = true;
    if (req.method === "GET" && req.url === "/audit")
      return reply(200, await report());
    if (req.method === "GET" && /^\/metrics\/(1|7|30)$/.test(req.url))
      return reply(200, await metrics(Number(req.url.split("/").at(-1))));
    if (req.method === "GET" && req.url === "/private-simulation")
      return reply(200, await simulateAccess());
    if (req.method === "GET" && req.url === "/costs")
      return reply(200, await costs(aws));
    if (req.method === "GET" && req.url === "/accounts")
      return reply(200, await accounts());
    if (req.method === "GET" && req.url === "/nova")
      return reply(200, await simulate());
    if (req.method === "GET" && req.url === "/state")
      return reply(200, await snapshot());
    if (
      req.method === "POST" &&
      (req.url === "/config" || req.url === "/assets" || req.url === "/push") &&
      req.headers.origin === "http://" + host &&
      req.headers["content-type"] === "application/json"
    ) {
      const chunks = [];
      let len = 0;
      for await (const part of req) {
        len += part.length;
        if (len > (req.url === "/assets" ? 34 * 1024 * 1024 : 4096))
          return reply(413, {});
        chunks.push(part);
      }
      const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
      if (req.url === "/push") {
        try {
          return reply(200, await push(input));
        } catch {
          return reply(400, {
            error: "Permintaan notifikasi belum dapat dikonfirmasi.",
          });
        }
      }
      const config =
        req.url === "/assets" ? await manage(input) : await save(input);
      return reply(200, config);
    }
    reply(404, {});
  } catch {
    reply(409, {
      error: "Periksa sesi AWS atau muat ulang untuk melihat revisi terbaru.",
    });
  } finally {
    if (acquired) {
      active--;
      if (write) writing = false;
    }
  }
});
server.requestTimeout = 30000;
server.headersTimeout = 10000;
server.listen(4387, "127.0.0.1", () => console.log("Ngeklip · http://" + host));
