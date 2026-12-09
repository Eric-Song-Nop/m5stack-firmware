#!/usr/bin/env node
/**
 * Build & Local Dev Server for the full M5Stack StopWatch Factory Perceus-UI replica
 * (`apps/stopwatch-perceus/app.tsx`) running in BOTH:
 *   - Route 1: Pure Browser JS (`perceus-ui/browser` + live `globalThis.m5` hardware mock)
 *   - Route 2: WASM Simulator (`quickjs-oxide-web` running compiled `app.oxc`)
 *
 * Usage:
 *   node tools/stopwatch-web/serve.mjs [--port 4661] [--host 127.0.0.1] [--build-only]
 */

import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FW_ROOT = path.resolve(SCRIPT_DIR, "../..");
const OXIDE_ROOT =
  process.env.OXIDE_ROOT ||
  "/Users/eric/.lody/repos/github---pocket-nexus---quickjs-oxide/worktrees/b7333f04-a875-4d0a-96d8-2e302a98ea12";

const APP_ENTRY = path.join(FW_ROOT, "apps/stopwatch-perceus/app.tsx");
const IMAGES_DIR = path.join(FW_ROOT, "apps/stopwatch-factory/images");
const SIM_SHELL_DIR = path.join(OXIDE_ROOT, "apps/web/stopwatch-sim");
const WASM_PKG_SRC = path.join(OXIDE_ROOT, "target/stopwatch-sim/pkg");
const QJSC_BIN = path.join(OXIDE_ROOT, "target/release/qjsc");

const OUT_DIR = "/tmp/stopwatch-factory-web";
const ARTIFACTS_DIR = path.join(OUT_DIR, "artifacts");
const PKG_DIR = path.join(OUT_DIR, "pkg");
const DIST_DIR = path.join(OUT_DIR, "dist");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".json": "application/json; charset=utf-8",
  ".oxc": "application/octet-stream",
  ".png": "image/png",
  ".svg": "image/svg+xml",
};

function parseArgs(argv) {
  const opts = { port: 4661, host: "127.0.0.1", buildOnly: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--build-only") opts.buildOnly = true;
    else if (arg === "--port") opts.port = Number(argv[++i]);
    else if (arg.startsWith("--port=")) opts.port = Number(arg.slice(7));
    else if (arg === "--host") opts.host = argv[++i];
    else if (arg.startsWith("--host=")) opts.host = arg.slice(7);
  }
  return opts;
}

function runStep(label, cmd, args, cwd = SCRIPT_DIR) {
  console.log(`\n==> ${label}`);
  execFileSync(cmd, args, { cwd, stdio: "inherit" });
}

function augmentStylesJsonImages(stylesJsonPath) {
  const doc = JSON.parse(readFileSync(stylesJsonPath, "utf8"));
  const images = Array.isArray(doc.images) ? [...doc.images] : [];
  const seen = new Set(images.map((e) => e.path));
  let nextId = images.reduce((m, e) => Math.max(m, e.id + 1), 0);

  if (existsSync(IMAGES_DIR)) {
    for (const file of readdirSync(IMAGES_DIR).sort()) {
      if (!file.endsWith(".png")) continue;
      if (file.startsWith("gl_") || file.startsWith("bn_")) continue;
      const rel = `images/${file}`;
      if (!seen.has(rel)) {
        images.push({ id: nextId++, path: rel });
        seen.add(rel);
      }
    }
  }

  doc.images = images;
  writeFileSync(stylesJsonPath, JSON.stringify(doc, null, 2));
  console.log(`==> Augmented styles.json with ${images.length} total image textures`);
}

function build() {
  mkdirSync(ARTIFACTS_DIR, { recursive: true });
  mkdirSync(PKG_DIR, { recursive: true });
  mkdirSync(DIST_DIR, { recursive: true });

  runStep("Compiling StopWatch Factory (apps/stopwatch-perceus/app.tsx) via qjsc ui build", QJSC_BIN, [
    "ui",
    "build",
    APP_ENTRY,
    "-o",
    ARTIFACTS_DIR,
  ]);

  augmentStylesJsonImages(path.join(ARTIFACTS_DIR, "styles.json"));

  // Copy prebuilt WASM package
  for (const name of ["quickjs_oxide_web.js", "quickjs_oxide_web_bg.wasm"]) {
    const src = path.join(WASM_PKG_SRC, name);
    if (!existsSync(src)) {
      throw new Error(`Missing prebuilt WASM file: ${src}`);
    }
    copyFileSync(src, path.join(PKG_DIR, name));
  }

  // Copy simulator shell HTML & CSS
  copyFileSync(path.join(SIM_SHELL_DIR, "index.html"), path.join(OUT_DIR, "index.html"));
  copyFileSync(path.join(SIM_SHELL_DIR, "styles.css"), path.join(OUT_DIR, "styles.css"));

  // Bundle frontend with Bun
  runStep(
    "Bundling StopWatch Factory web frontend (bun build)",
    "bun",
    [
      `--tsconfig-override=${path.join(SCRIPT_DIR, "tsconfig.json")}`,
      "build",
      path.join(SCRIPT_DIR, "main.ts"),
      "--outdir",
      DIST_DIR,
      "--target",
      "browser",
      "--sourcemap=inline",
    ],
    SCRIPT_DIR,
  );

  console.log(`\nBuild complete: ${OUT_DIR}`);
}

function startServer(opts) {
  const outResolved = path.resolve(OUT_DIR);
  const imgResolved = path.resolve(IMAGES_DIR);

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url ?? "/", `http://${opts.host}:${opts.port}`);
    let pathname = decodeURIComponent(reqUrl.pathname);
    if (pathname === "/") pathname = "/index.html";

    let filePath;
    if (pathname.startsWith("/images/")) {
      const rel = pathname.slice("/images/".length);
      filePath = path.resolve(imgResolved, rel);
      if (!filePath.startsWith(imgResolved + path.sep)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    } else {
      filePath = path.resolve(outResolved, `.${pathname}`);
      if (!filePath.startsWith(outResolved + path.sep) && filePath !== outResolved) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }
    }

    if (!existsSync(filePath) || statSync(filePath).isDirectory()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end(`Not found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const body = readFileSync(filePath);
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] ?? "application/octet-stream",
      "Content-Length": String(body.byteLength),
      "Cache-Control": "no-store",
    });
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    res.end(body);
  });

  server.listen(opts.port, opts.host, () => {
    console.log(`\nStopWatch Factory (Full Perceus-UI) Web Simulator running at:`);
    console.log(`  http://${opts.host}:${opts.port}/`);
  });
}

const opts = parseArgs(process.argv.slice(2));
build();
if (!opts.buildOnly) {
  startServer(opts);
}
