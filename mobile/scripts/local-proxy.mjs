// Local testing only. Forwards http://localhost:3013 to the production server on :3012 and
// marks each request as HTTPS, as a real host (Vercel) does. Without this the production
// server redirects to https://, which a local test can't serve.
//
//   1. In the project root: npm run build && npx next start -p 3012
//   2. In mobile/:          npm run local-proxy
import http from "node:http";

const TARGET_PORT = Number(process.env.TARGET_PORT || 3012);
const PORT = Number(process.env.PORT || 3013);

http
  .createServer((req, res) => {
    const upstream = http.request(
      {
        host: "127.0.0.1",
        port: TARGET_PORT,
        path: req.url,
        method: req.method,
        headers: { ...req.headers, "x-forwarded-proto": "https" },
      },
      (up) => {
        res.writeHead(up.statusCode ?? 502, up.headers);
        up.pipe(res);
      },
    );
    upstream.on("error", () => {
      res.writeHead(502, { "Content-Type": "text/plain" });
      res.end(`Can't reach the Partrix server on port ${TARGET_PORT}. Is "npx next start -p ${TARGET_PORT}" running?`);
    });
    req.pipe(upstream);
  })
  .listen(PORT, () => console.log(`Local proxy: http://localhost:${PORT} -> http://localhost:${TARGET_PORT}`));
