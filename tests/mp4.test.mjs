import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { probeMP4 } from "../src/mp4.ts";

const header = Buffer.from("000000186674797069736f6d", "hex");
const good = {
  status: 206,
  range: "bytes 0-11/512",
  length: "12",
  type: "video/mp4",
  bytes: [...header],
};
test("Expo and native MP4 probes use the same header checks", async () => {
  for (const [patch, expected] of [
    [{}, "ok"],
    [{ type: "application/octet-stream", length: null }, "ok"],
    [{ status: 200 }, "range"],
    [{ status: 416 }, "range"],
    [{ status: 301 }, "redirect"],
    [{ status: 403 }, "denied"],
    [{ status: 410 }, "missing"],
    [{ status: 504 }, "timeout"],
    [{ status: 500 }, "http"],
    [{ range: "bytes 0-11/*" }, "range"],
    [{ range: "bytes 1-12/512" }, "range"],
    [{ range: "bytes 0-11/123oops" }, "range"],
    [{ range: "bytes 0-11/10" }, "range"],
    [{ length: "9999" }, "range"],
    [{ encoding: "gzip" }, "range"],
    [{ type: "text/html; charset=utf-8" }, "format"],
    [{ bytes: Array(12).fill(0) }, "format"],
    [{ bytes: [1, 2] }, "range"],
    [{ bytes: [...header, 1] }, "range"],
  ]) {
    const data = { ...good, ...patch };
    const response = () =>
      new Response(Uint8Array.from(data.bytes), {
        status: data.status,
        headers: {
          "Content-Range": data.range,
          "Content-Type": data.type,
          ...(data.length ? { "Content-Length": data.length } : {}),
          ...(data.encoding ? { "Content-Encoding": data.encoding } : {}),
        },
      });
    assert.equal(
      await probeMP4("https://example.org/video", response),
      expected,
    );
    assert.equal(
      await probeMP4(
        "https://example.org/video",
        () => assert.fail(),
        async () => data,
      ),
      expected,
    );
  }
});
test("MP4 probe aborts ignored ranges before consuming the body", async () => {
  let signal;
  assert.equal(
    await probeMP4("https://example.org/video", async (_, options) => {
      signal = options.signal;
      return {
        status: 200,
        headers: new Headers(),
        get body() {
          assert.fail("attempted full download");
        },
      };
    }),
    "range",
  );
  assert.ok(signal.aborted);
});
test(
  "MP4 range probe against local server handles chunks, redirects and ignored ranges",
  { timeout: 5000 },
  async (t) => {
    const requests = [];
    const server = createServer((req, res) => {
      requests.push([req.url, req.headers.range]);
      if (req.url === "/redirect") {
        res.writeHead(302, { Location: "/ok" });
        return res.end();
      }
      if (req.url === "/full") {
        res.writeHead(200);
        res.write(header);
        return;
      }
      res.writeHead(206, {
        "Content-Type": "video/mp4",
        "Content-Range": good.range,
      });
      res.write(header.subarray(0, 5));
      setImmediate(() => {
        res.write(header.subarray(5));
        if (req.url === "/long") res.write("overflow");
        else res.end();
      });
    });
    t.after(() => {
      server.closeAllConnections();
      server.close();
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    const base = "http://127.0.0.1:" + server.address().port;
    const cases = [
      ["/ok", "ok"],
      ["/redirect", "redirect"],
      ["/full", "range"],
      ["/long", "range"],
    ];
    for (const [path, result] of cases)
      assert.equal(await probeMP4(base + path, fetch), result);
    assert.deepEqual(
      requests,
      cases.map(([path]) => [path, "bytes=0-11"]),
    );
  },
);
