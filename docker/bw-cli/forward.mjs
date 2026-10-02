// Vaultwarden gives the CLI attachment download links on its public DOMAIN (e.g. https://localhost:8443). Inside the
// app's network namespace "localhost" is the app container, so forward that loopback port to Caddy, which serves
// the same name and certificate. Both bw containers run this; whichever binds first serves, the other retries.
import net from "node:net";

const domain = new URL(process.env.VW_DOMAIN || "https://localhost:8443");
if (!["localhost", "127.0.0.1"].includes(domain.hostname)) process.exit(0); // a real host name resolves on its own
const port = Number(domain.port || 443);

function listen() {
  const server = net.createServer((client) => {
    const upstream = net.connect(port, process.env.VW_PROXY_HOST || "caddy");
    client.pipe(upstream).pipe(client);
    const close = () => { client.destroy(); upstream.destroy(); };
    client.on("error", close);
    upstream.on("error", close);
  });
  server.on("error", () => setTimeout(listen, 30_000)); // port taken by the other bw container
  server.listen(port, "127.0.0.1");
}
listen();
