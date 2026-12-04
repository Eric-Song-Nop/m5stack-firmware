// Compiles a display layout and writes its picture from PocketJS's simulator.
//
//   bun tools/showcase/simulate.ts <tab5|corep4x> <pocketjs|threert> <out.png>
//
// Builds the simulator's wasm core in third_party/pocketjs when it is missing.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { $ } from "bun";
import { encodePng } from "../../apps/tab5-factory/tools/png.ts";

const [board, brand, out] = process.argv.slice(2);
if ((board !== "tab5" && board !== "corep4x") || (brand !== "pocketjs" && brand !== "threert") || !out) {
  throw new Error("usage: simulate.ts <tab5|corep4x> <pocketjs|threert> <out.png>");
}
const root = join(import.meta.dir, "../..");
const config = `apps/showcase-${board}/${brand === "pocketjs" ? "pocket" : brand}.host.config.ts`;
const dir = `.pocket-build/${brand}`;
const wasm = join(root, "third_party/pocketjs/platforms/web/pocketjs.wasm");
if (!existsSync(wasm)) await $`bun tools/wasm.ts`.cwd(join(root, "third_party/pocketjs")).quiet();
await $`tools/pocket compile --config ${config} --outdir ${dir} --output ${dir}/app.pkb`.cwd(root).quiet();

const hz = board === "tab5" ? 30 : 60;
(globalThis as { __POCKET_TICK_HZ__?: number }).__POCKET_TICK_HZ__ = hz;
const { bootBundle } = await import("../../third_party/pocketjs/programs/sim/sim.ts");
const bundle = join(root, `apps/showcase-${board}`, dir, `showcase-${board}-${brand}`);
const world = await bootBundle({
  js: `${bundle}.js`,
  pak: `${bundle}.pak`,
  hz,
  wasm,
  viewport: board === "tab5" ? { width: 640, height: 360, rasterDensity: 2 } : { width: 240, height: 240, rasterDensity: 2 },
});
for (let i = 0; i < 20; i++) {
  if (!world.step({})) throw new Error(world.failure?.stack ?? "guest failed");
}
mkdirSync(dirname(resolve(out)), { recursive: true });
writeFileSync(out, encodePng(world.pixels()));
process.exit(0);
