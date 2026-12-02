import {spawn, spawnSync, type ChildProcess} from "node:child_process";
import {createServer as createPortProbe} from "node:net";
import {fileURLToPath} from "node:url";
import {createServer, type ViteDevServer} from "vite";
import {asAppError} from "../server/types.ts";

process.chdir(fileURLToPath(new URL("../", import.meta.url)));
const children: ChildProcess[] = [];
let vite: ViteDevServer | undefined;
let stopping = false;

async function freePort(preferred: number): Promise<number> {
  if (!Number.isInteger(preferred) || preferred < 1 || preferred > 65535)
    throw Error("Use a port between 1 and 65535.");
  for (let port = preferred; port <= Math.min(preferred + 19, 65535); port++) {
    const probe = createPortProbe();
    try {
      await new Promise<void>((resolve, reject) => probe.once("error", reject).listen(port, "127.0.0.1", resolve));
      await new Promise<void>((resolve) => probe.close(() => resolve()));
      return port;
    } catch (cause) {
      probe.close();
      if (asAppError(cause).code !== "EADDRINUSE") throw cause;
    }
  }
  throw Error("No development port is available near " + preferred + ".");
}

async function stop(code: number): Promise<void> {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode !== null || !child.pid) continue;
    if (process.platform === "win32")
      spawnSync("taskkill", ["/PID", String(child.pid), "/T", "/F"], {windowsHide: true, stdio: "ignore"});
    else child.kill("SIGTERM");
  }
  await vite?.close();
  process.exitCode = code;
}

async function main(): Promise<void> {
  const apiPort = await freePort(Number(process.env.PORT || 4000));
  let webPort = await freePort(Number(process.env.DEV_WEB_PORT || 5173));
  if (webPort === apiPort) webPort = await freePort(webPort === 65535 ? 5173 : webPort + 1);
  const url = `http://127.0.0.1:${webPort}`;
  Object.assign(process.env, {PORT: String(apiPort), DEV_API_PORT: String(apiPort), DEV_WEB_PORT: String(webPort), APP_ORIGIN: url, HOST: "127.0.0.1"});
  vite = await createServer({server: {host: "127.0.0.1", port: webPort, strictPort: true, open: process.env.DEV_OPEN_BROWSER !== "0"}});
  const api = spawn(process.execPath, ["--import", "tsx", "--watch", "server/index.ts"], {stdio: ["ignore", "pipe", "inherit"], env: process.env, windowsHide: true});
  children.push(api);
  let ready = false;
  api.stdout!.on("data", (chunk: Buffer) => {
    process.stdout.write(chunk);
    if (chunk.toString().includes("Campus API ready")) {
      if (ready) vite?.ws.send({type: "full-reload"});
      ready = true;
    }
  });
  api.on("error", (error) => {console.error(error.message); void stop(1);});
  api.on("exit", (code) => {if (!stopping) void stop(code ?? 1);});
  for (let attempt = 0; attempt < 80 && !ready && !stopping; attempt++)
    await new Promise<void>((resolve) => setTimeout(resolve, 250));
  if (!ready) throw Error("API did not start. Check MySQL/.env and run npm.cmd run db:migrate first.");
  if (stopping) return;
  const checker = spawn(process.execPath, ["node_modules/typescript/bin/tsc", "--noEmit", "--watch", "--preserveWatchOutput"], {stdio: "inherit", windowsHide: true});
  children.push(checker);
  checker.on("error", (error) => {console.error(error.message); void stop(1);});
  checker.on("exit", (code) => {if (!stopping) void stop(code ?? 1);});
  await vite.listen();
  console.log(`\nLive development: ${url}\nSave .ts/.tsx/CSS files to see updates. Ctrl+C stops both servers.\n`);
  vite.printUrls();
}

process.once("SIGINT", () => void stop(0));
process.once("SIGTERM", () => void stop(0));
main().catch(async (cause: unknown) => {console.error("Development startup failed:", asAppError(cause).message); await stop(1);});
