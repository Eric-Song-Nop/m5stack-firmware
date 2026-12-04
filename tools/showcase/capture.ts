// Reads what a board shows from its frame buffer over the ESP32-P4's built-in
// USB-JTAG and writes it as a picture. The firmware needs no support for it;
// both cores halt while the memory is read.
//
//   bun tools/showcase/capture.ts <tab5|corep4x> <firmware.elf> <usb serial> <out.png>
//
// Needs openocd and riscv32-esp-elf-gdb on PATH (ESP-IDF's export.sh). The USB
// serial number is the chip's MAC address.
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { $ } from "bun";
import { encodePng } from "../../apps/tab5-factory/tools/png.ts";

const [board, elf, serial, out] = process.argv.slice(2);
if ((board !== "tab5" && board !== "corep4x") || !elf || !serial || !out) {
  throw new Error("usage: capture.ts <tab5|corep4x> <firmware.elf> <usb serial> <out.png>");
}
const tab5 = board === "tab5";
const [width, height] = tab5 ? [1280, 720] : [480, 480];
// The CoreP4X has two buffers; they hold the same picture while it is still.
const symbol = tab5 ? "&board.framebuffer" : "&board.framebuffers[0]";
const printed = await $`riscv32-esp-elf-gdb -batch -ex ${`print/x (unsigned)${symbol}`} ${elf}`.text();
const pointer = /= (0x[0-9a-f]+)/.exec(printed)?.[1];
if (!pointer) throw new Error(`no frame buffer pointer in ${elf}: ${printed}`);

const raw = join(mkdtempSync(join(tmpdir(), "capture-")), "frame.raw");
const script = `init; halt; dump_image ${raw} [lindex [read_memory ${pointer} 32 1] 0] ${width * height * 2}; resume; shutdown`;
await $`openocd -c ${`adapter serial ${serial}`} -f board/esp32p4-builtin.cfg -c ${script}`.quiet();

const bytes = readFileSync(raw);
const pixels = new Uint16Array(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const rgba = new Uint8Array(width * height * 4);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    // The Tab5's panel is turned a quarter, the CoreP4X's a half.
    const v = tab5 ? pixels[(width - 1 - x) * height + y]! : pixels[(height - 1 - y) * width + (width - 1 - x)]!;
    const r = v >> 11;
    const g = (v >> 5) & 63;
    const b = v & 31;
    rgba.set([(r << 3) | (r >> 2), (g << 2) | (g >> 4), (b << 3) | (b >> 2), 255], (y * width + x) * 4);
  }
}
writeFileSync(out, encodePng({ width, height, rgba }));
