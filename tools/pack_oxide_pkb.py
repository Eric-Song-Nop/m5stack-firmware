#!/usr/bin/env python3
"""Repack a PocketJS .pkb bundle to replace JS source (section 3) with
precompiled QuickJS-Oxide OXBC v4 bytecode (section 6, QJBC envelope).

Supports --ts-schemas={none,app,full} to prepend TypeScript `interface`
declarations (zero emitted JS code) and compile with `qjs --typescript`,
enabling Oxide `PackedStruct` (`NewPackedStruct` / `ReusePackedStruct` /
`GetPackedSlot`) on real PocketJS bundles without modifying app logic."""

import argparse
import hashlib
import os
import shutil
import struct
import subprocess
import tempfile

BUNDLE_MAGIC = 1145195344
BUNDLE_VERSION = 1
BUNDLE_HEADER_SIZE = 64
BUNDLE_SECTION_SIZE = 16
BUNDLE_ALIGN = 16
BUNDLE_FOOTER_SIZE = 8

SECTION_JS = 3
SECTION_PAK = 4
SECTION_BYTECODE = 6

QJBC_MAGIC = 0x43424A51
QJBC_VERSION = 1
QJBC_HEADER_SIZE = 48
QJBC_FLAGS = 0

# Native TypeScript interfaces authored in apps/tab5-factory/{motion,calendar,app}.ts
TS_PRELUDE_APP = """\
interface Spring {
  value: number;
  velocity: number;
  target: number;
  stiffness: number;
  damping: number;
}
interface Tween {
  value: number;
  from: number;
  target: number;
  elapsed: number;
  duration: number;
}
interface DayCell {
  id: number;
  day: number;
  current: boolean;
}
interface WindowMotion {
  state: number;
  x: Spring;
  y: Spring;
  w: Spring;
  h: Spring;
  opacity: Tween;
}
interface WindowView {
  visible: boolean;
  open: boolean;
  left: number;
  top: number;
  width: number;
  height: number;
  opacity: number;
}
interface ToastMotion {
  id: number;
  text: string;
  state: number;
  depth: number;
  y: Spring;
  w: Spring;
  shown: number;
}
interface ToastView {
  id: number;
  text: string;
  left: number;
  top: number;
  width: number;
}
interface MonthOption {
  month: number;
  name: string;
}
interface ChartColumn {
  id: number;
  height: number;
}
interface SdEntry {
  id: number;
  name: string;
  directory: boolean;
}
interface I2cLabel {
  address: number;
  text: string;
  left: number;
  top: number;
}
interface GpioRow {
  pin: number;
  high: boolean;
  left: number;
  top: number;
}
interface ComLine {
  id: number;
  text: string;
}
"""

# App interfaces + fixed-shape SolidJS / @pocketjs/framework / JSX hot object schemas
TS_PRELUDE_FULL = TS_PRELUDE_APP + """\
interface SolidSignal {
  value: any;
  observers: any;
  observerSlots: any;
  comparator: any;
}
interface SolidComputation {
  fn: any;
  state: any;
  updatedAt: any;
  owned: any;
  sources: any;
  sourceSlots: any;
  cleanups: any;
  value: any;
  owner: any;
  context: any;
  pure: boolean;
}
interface SolidOwner {
  owned: any;
  cleanups: any;
  context: any;
  owner: any;
}
interface JsxClassChildren {
  class: any;
  children: any;
}
interface JsxClassSrc {
  class: any;
  src: any;
}
interface JsxDebugButton {
  debugName: any;
  class: any;
  focusable: any;
  onPress: any;
}
interface JsxButton {
  class: any;
  focusable: any;
  onPress: any;
}
interface StyleInset {
  insetL: any;
  insetT: any;
}
interface StyleInsetOpacity {
  insetT: any;
  opacity: any;
}
interface StyleInsetWidth {
  insetL: any;
  insetT: any;
  width: any;
}
interface StyleWindowBox {
  insetL: any;
  insetT: any;
  width: any;
  height: any;
  opacity: any;
}
interface StyleTransform {
  translateX: any;
  translateY: any;
  scale: any;
}
interface StyleSize {
  width: any;
  height: any;
}
interface StyleSizeOverflow {
  width: any;
  height: any;
  overflow: any;
}
interface StyleOverlay9 {
  width: any;
  height: any;
  posType: any;
  insetT: any;
  insetR: any;
  insetB: any;
  insetL: any;
  zIndex: any;
  hitPass: any;
}
interface StyleOverlay8 {
  width: any;
  height: any;
  posType: any;
  insetT: any;
  insetR: any;
  insetB: any;
  insetL: any;
  zIndex: any;
}
interface NodeSpec3 {
  nodeType: any;
  attributes: any;
  events: any;
}
interface NodeSpec4 {
  nodeType: any;
  attributes: any;
  styleProps: any;
  events: any;
}
interface LayoutCallbacks {
  callbacks: any;
  placed: any;
}
interface FrameNow {
  frame: any;
  now: any;
}
interface HostRequest {
  request: any;
  value: any;
}
interface HitFactSurface {
  hit: any;
  fact: any;
  surface: any;
}
interface SurfaceDelta {
  surface: any;
  x: any;
  y: any;
  dx: any;
  dy: any;
}
interface SurfaceHandlers {
  surface: any;
  onDown: any;
  onTap: any;
  onUp: any;
  onCancel: any;
}
interface TraceRect {
  t: any;
  id: any;
  rect: any;
}
interface TraceLog {
  t: any;
  level: any;
  args: any;
}
interface TraceFrame {
  t: any;
  frame: any;
}
interface TraceFrameKind {
  t: any;
  frame: any;
  id: any;
  kind: any;
}
interface TraceFrameData {
  t: any;
  frame: any;
  data: any;
}
interface TraceFrameNodes {
  t: any;
  frame: any;
  nodes: any;
  tapeLen: any;
  paused: any;
}
interface ValueQuality {
  value: any;
  quality: any;
}
interface ItemIndex {
  item: any;
  index: any;
}
interface SetItemDispose {
  setItem: any;
  dispose: any;
}
interface RootDispose {
  root: any;
  dispose: any;
}
interface CapBit {
  bit: any;
  constant: any;
  capabilities: any;
}
interface SensorSpec4 {
  id: any;
  level: any;
  components: any;
  metadata: any;
}
interface SensorSpec5 {
  id: any;
  level: any;
  derivedFrom: any;
  components: any;
  metadata: any;
}
interface TrackArc {
  track: any;
  arc: any;
}
interface PakEntry {
  off: any;
  len: any;
  dtype: any;
}
"""


def fnv1a64(chunks):
    h = 0xCBF29CE484222325
    for chunk in chunks:
        for b in chunk:
            h ^= b
            h = (h * 0x00000100000001B3) & 0xFFFFFFFFFFFFFFFF
    return h


def align_up(n, align=BUNDLE_ALIGN):
    return (n + align - 1) & ~(align - 1)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--input", required=True, help="Input .pkb with JS source")
    ap.add_argument("--output", required=True, help="Output .pkb with OXBC bytecode")
    ap.add_argument("--qjs", required=True, help="Path to host quickjs-oxide qjs binary")
    ap.add_argument(
        "--qjsc",
        default=None,
        help="Optional path to host quickjs-oxide qjsc binary (defaults to sibling of --qjs when --ui-entry is used)",
    )
    ap.add_argument("--no-perceus", action="store_true", help="Compile with OXIDE_NO_PERCEUS=1")
    ap.add_argument(
        "--ts-schemas",
        choices=("none", "app", "full"),
        default="none",
        help="Prepend TS interface schemas and compile with --typescript for PackedStruct",
    )
    ap.add_argument(
        "--ui-entry",
        default=None,
        help="Optional Perceus-UI v4 entry (.ts/.tsx) compiled directly via `qjsc --ui --ui-target pocket --style-base 0`",
    )
    ap.add_argument(
        "--ts-bundle",
        default=None,
        help="Optional replacement TypeScript bundle (.ts) to compile with --typescript instead of input .pkb JS section",
    )
    ap.add_argument(
        "--styles-json",
        default=None,
        help="Optional perceus-ui styles.json manifest to compile into PocketJS styles.bin inside .pkb pak section",
    )
    ap.add_argument("--keep-debug", action="store_true", help="Do not pass -s to qjs/qjsc")
    args = ap.parse_args()

    data = open(args.input, "rb").read()
    magic, version, host_abi, section_count, _payload_hash = struct.unpack_from("<IIIIQ", data, 0)
    assert magic == BUNDLE_MAGIC and version == BUNDLE_VERSION, "Invalid .pkb header"
    profile_hash = data[24:56]
    reserved = data[56:64]

    sections = []
    js_bytes = None
    for i in range(section_count):
        off = BUNDLE_HEADER_SIZE + i * BUNDLE_SECTION_SIZE
        kind, flags, sec_off, sec_size = struct.unpack_from("<IIII", data, off)
        payload = data[sec_off : sec_off + sec_size]
        if kind == SECTION_JS:
            js_bytes = payload[:-1] if payload.endswith(b"\x00") else payload
        elif kind == SECTION_BYTECODE:
            continue
        else:
            sections.append((kind, flags, payload))

    if args.ui_entry:
        # Revised D11 boundary: `qjsc ui build` emits `app.oxc` + `styles.json`;
        # PocketJS's `compile_oxide_styles.ts` translates `styles.json` -> `DCST` (`ui:styles`)
        # and this script repacks the `.pkb` bundle with the `QJBC` envelope.
        qjsc_bin = args.qjsc or os.path.join(os.path.dirname(os.path.abspath(args.qjs)), "qjsc")
        if not os.path.exists(qjsc_bin):
            qjsc_bin = shutil.which("qjsc") or qjsc_bin
        env = os.environ.copy()
        if args.no_perceus:
            env["OXIDE_NO_PERCEUS"] = "1"
        else:
            env.pop("OXIDE_NO_PERCEUS", None)
        with tempfile.TemporaryDirectory() as td:
            build_dir = os.path.join(td, "pui-build")
            build_cmd = [qjsc_bin, "ui", "build", args.ui_entry, "-o", build_dir]
            if not args.no_perceus:
                build_cmd.append("--strict")
            else:
                build_cmd.append("--no-strict")
            bres = subprocess.run(build_cmd, env=env, capture_output=True, text=True)
            if bres.returncode != 0:
                raise SystemExit(f"qjsc ui build failed:\n{bres.stdout}\n{bres.stderr}")
            if bres.stdout.strip():
                print(bres.stdout.strip())

            oxc_bytes = open(os.path.join(build_dir, "app.oxc"), "rb").read()
            styles_json_path = os.path.join(build_dir, "styles.json")
            if os.path.exists(styles_json_path):
                ts_runner = None
                for cand in (
                    shutil.which("bun"),
                    os.path.expanduser("~/.bun/bin/bun"),
                    os.path.expanduser("~/.vite-plus/bin/bun"),
                    shutil.which("node"),
                ):
                    if cand and os.path.exists(cand):
                        ts_runner = cand
                        break
                if not ts_runner:
                    raise SystemExit("Neither bun nor node found (needed for compile_oxide_styles.ts)")
                styles_script = os.path.join(
                    os.path.dirname(os.path.abspath(__file__)), "compile_oxide_styles.ts"
                )
                pak_idx = next((i for i, sec in enumerate(sections) if sec[0] == SECTION_PAK), None)
                if pak_idx is None:
                    raise SystemExit("Input .pkb has no SECTION_PAK (kind=4) to patch with styles.json")
                in_pak = os.path.join(td, "in.pak")
                out_pak = os.path.join(td, "out.pak")
                with open(in_pak, "wb") as f:
                    f.write(sections[pak_idx][2])
                sres = subprocess.run(
                    [ts_runner, styles_script, in_pak, styles_json_path, out_pak],
                    capture_output=True,
                    text=True,
                )
                if sres.returncode != 0:
                    raise SystemExit(f"compile_oxide_styles.ts failed:\n{sres.stdout}\n{sres.stderr}")
                if sres.stdout.strip():
                    print(sres.stdout.strip())
                sections[pak_idx] = (
                    sections[pak_idx][0],
                    sections[pak_idx][1],
                    open(out_pak, "rb").read(),
                )

            assert oxc_bytes[:4] == b"OXBC", f"Expected OXBC magic, got {oxc_bytes[:4]!r}"
            engine_abi = oxc_bytes[12:44] if len(oxc_bytes) >= 44 else hashlib.sha256(b"quickjs-oxide-core-oxbc-v5").digest()
            envelope = (
                struct.pack("<IIII", QJBC_MAGIC, QJBC_VERSION, QJBC_HEADER_SIZE, QJBC_FLAGS)
                + engine_abi
                + oxc_bytes
            )
            sections.append((SECTION_BYTECODE, 0, envelope))
            sections.sort(key=lambda item: item[0])

            table_end = BUNDLE_HEADER_SIZE + len(sections) * BUNDLE_SECTION_SIZE
            cursor = align_up(table_end)
            table = bytearray()
            payloads_buf = bytearray()
            payload_chunks = []
            for kind, flags, payload in sections:
                pad = cursor - (table_end + len(payloads_buf))
                if pad > 0:
                    payloads_buf.extend(b"\x00" * pad)
                sec_off = cursor
                table.extend(struct.pack("<IIII", kind, flags, sec_off, len(payload)))
                payloads_buf.extend(payload)
                payload_chunks.append(payload)
                cursor = align_up(sec_off + len(payload))
            final_pad = cursor - (table_end + len(payloads_buf))
            if final_pad > 0:
                payloads_buf.extend(b"\x00" * final_pad)
            payload_hash = fnv1a64(payload_chunks)
            header = (
                struct.pack("<IIIIQ", BUNDLE_MAGIC, BUNDLE_VERSION, host_abi, len(sections), payload_hash)
                + profile_hash
                + reserved
            )
            body = header + bytes(table) + bytes(payloads_buf)
            footer = struct.pack("<Q", fnv1a64([body]))
            os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
            with open(args.output, "wb") as f:
                f.write(body + footer)
            print(
                f"pack_oxide_pkb (perceus-ui): oxbc={len(oxc_bytes)}B -> out={len(body) + len(footer)}B"
            )
        return

    prelude = b""
    use_ts = False
    if args.ui_entry:
        js_bytes = open(args.ui_entry, "rb").read()
    elif args.ts_bundle:
        js_bytes = open(args.ts_bundle, "rb").read()
        use_ts = args.ts_bundle.endswith((".ts", ".tsx"))
    else:
        assert js_bytes is not None and len(js_bytes) > 0, "No JS section found in input .pkb"
        if args.ts_schemas == "app":
            prelude = TS_PRELUDE_APP.encode("utf-8")
            use_ts = True
        elif args.ts_schemas == "full":
            prelude = TS_PRELUDE_FULL.encode("utf-8")
            use_ts = True

    with tempfile.TemporaryDirectory() as td:
        oxc_path = os.path.join(td, "bundle.oxc")
        styles_json_path = args.styles_json
        env = os.environ.copy()
        if args.no_perceus:
            env["OXIDE_NO_PERCEUS"] = "1"
        else:
            env.pop("OXIDE_NO_PERCEUS", None)

        if args.ui_entry:
            qjsc_bin = args.qjsc or os.path.join(os.path.dirname(os.path.abspath(args.qjs)), "qjsc")
            if not os.path.exists(qjsc_bin):
                qjsc_bin = shutil.which("qjsc") or qjsc_bin
            auto_styles = os.path.join(td, "styles.json")
            cmd = [
                qjsc_bin,
                "--ui",
                "--ui-target",
                "pocket",
                "--style-base",
                "0",
                "--emit-styles",
                auto_styles,
            ]
            if not args.keep_debug:
                cmd.append("-s")
            cmd += ["-o", oxc_path, args.ui_entry]
            res = subprocess.run(cmd, env=env, capture_output=True, text=True)
            if res.returncode != 0:
                raise SystemExit(f"qjsc --ui failed:\n{res.stdout}\n{res.stderr}")
            if not styles_json_path:
                styles_json_path = auto_styles
        else:
            src_path = os.path.join(td, "bundle.ts" if use_ts else "bundle.js")
            with open(src_path, "wb") as f:
                if prelude:
                    f.write(prelude)
                f.write(js_bytes)
            cmd = [args.qjs]
            if use_ts:
                cmd.append("--typescript")
            if not args.keep_debug:
                cmd.append("-s")
            cmd += ["--compile", oxc_path, src_path]
            res = subprocess.run(cmd, env=env, capture_output=True, text=True)
            if res.returncode != 0:
                raise SystemExit(f"qjs --compile failed:\n{res.stdout}\n{res.stderr}")
        oxc_bytes = open(oxc_path, "rb").read()

        if styles_json_path:
            ts_runner = None
            for cand in (
                shutil.which("bun"),
                os.path.expanduser("~/.bun/bin/bun"),
                os.path.expanduser("~/.vite-plus/bin/bun"),
                shutil.which("node"),
            ):
                if cand and os.path.exists(cand):
                    ts_runner = cand
                    break
            if not ts_runner:
                raise SystemExit("Neither bun nor node found (needed for compile_oxide_styles.ts)")
            styles_script = os.path.join(os.path.dirname(os.path.abspath(__file__)), "compile_oxide_styles.ts")
            pak_idx = next((i for i, sec in enumerate(sections) if sec[0] == SECTION_PAK), None)
            if pak_idx is None:
                raise SystemExit("Input .pkb has no SECTION_PAK (kind=4) to patch with styles.json")
            in_pak = os.path.join(td, "in.pak")
            out_pak = os.path.join(td, "out.pak")
            with open(in_pak, "wb") as f:
                f.write(sections[pak_idx][2])
            sres = subprocess.run(
                [ts_runner, styles_script, in_pak, styles_json_path, out_pak],
                capture_output=True,
                text=True,
            )
            if sres.returncode != 0:
                raise SystemExit(f"compile_oxide_styles.ts failed:\n{sres.stdout}\n{sres.stderr}")
            if sres.stdout.strip():
                print(sres.stdout.strip())
            sections[pak_idx] = (sections[pak_idx][0], sections[pak_idx][1], open(out_pak, "rb").read())

    assert oxc_bytes[:4] == b"OXBC", f"Expected OXBC magic, got {oxc_bytes[:4]!r}"
    engine_abi = (
        oxc_bytes[12:44]
        if len(oxc_bytes) >= 44
        else hashlib.sha256(b"quickjs-oxide-core-oxbc-v5").digest()
    )
    envelope = (
        struct.pack("<IIII", QJBC_MAGIC, QJBC_VERSION, QJBC_HEADER_SIZE, QJBC_FLAGS)
        + engine_abi
        + oxc_bytes
    )
    sections.append((SECTION_BYTECODE, 0, envelope))
    sections.sort(key=lambda item: item[0])

    # Build aligned payloads and section table
    table_end = BUNDLE_HEADER_SIZE + len(sections) * BUNDLE_SECTION_SIZE
    cursor = align_up(table_end)
    table = bytearray()
    payloads_buf = bytearray()
    payload_chunks = []

    for kind, flags, payload in sections:
        pad = cursor - (table_end + len(payloads_buf))
        if pad > 0:
            payloads_buf.extend(b"\x00" * pad)
        sec_off = cursor
        table.extend(struct.pack("<IIII", kind, flags, sec_off, len(payload)))
        payloads_buf.extend(payload)
        payload_chunks.append(payload)
        cursor = align_up(sec_off + len(payload))

    final_pad = cursor - (table_end + len(payloads_buf))
    if final_pad > 0:
        payloads_buf.extend(b"\x00" * final_pad)

    payload_hash = fnv1a64(payload_chunks)
    header = (
        struct.pack("<IIIIQ", BUNDLE_MAGIC, BUNDLE_VERSION, host_abi, len(sections), payload_hash)
        + profile_hash
        + reserved
    )
    body = header + bytes(table) + bytes(payloads_buf)
    footer = struct.pack("<Q", fnv1a64([body]))

    os.makedirs(os.path.dirname(os.path.abspath(args.output)), exist_ok=True)
    with open(args.output, "wb") as f:
        f.write(body + footer)

    print(
        f"pack_oxide_pkb: js={len(js_bytes)}B -> oxbc={len(oxc_bytes)}B "
        f"(no_perceus={args.no_perceus}, ts_schemas={args.ts_schemas}), out={len(body) + len(footer)}B"
    )


if __name__ == "__main__":
    main()
