#!/usr/bin/env bun
// Compile a perceus-ui `styles.json` manifest (`{ "<tailwind classes>": styleId }`)
// into PocketJS binary `styles.bin` and replace the `ui:styles` blob in a `.pak`.

import fs from "node:fs";
import {
  PAK_DTYPE,
  PROP,
  encodeStyleTable,
  type StyleRecord,
} from "../third_party/pocketjs/contracts/spec/spec.ts";
import { bakedTimelines } from "../third_party/pocketjs/framework/compiler/animation.ts";
import { pack, unpack } from "../third_party/pocketjs/framework/compiler/pak.ts";
import {
  parseClassLiteral,
  unknownUtilities,
} from "../third_party/pocketjs/framework/compiler/tailwind.ts";

function main(): void {
  const args = process.argv.slice(2);
  if (args.length !== 3) {
    console.error("Usage: bun compile_oxide_styles.ts <input.pak> <styles.json> <output.pak>");
    process.exit(2);
  }
  const [inPakPath, stylesJsonPath, outPakPath] = args;

  const pakBytes = new Uint8Array(fs.readFileSync(inPakPath));
  const blobs = unpack(pakBytes);

  const bakedFontSlots = new Set<number>();
  for (const blob of blobs) {
    const m = /^ui:font\.(\d+)$/.exec(blob.key);
    if (m) bakedFontSlots.add(Number(m[1]));
  }

  interface StyleLocation {
    file: string;
    line: number;
    column?: number;
    col?: number;
  }
  interface StyleEntryV1 {
    id: number;
    classes: string;
    locations?: StyleLocation[];
  }
  interface StylesJsonV1 {
    version: number;
    styles?: StyleEntryV1[];
    entries?: StyleEntryV1[];
  }

  const parsed = JSON.parse(fs.readFileSync(stylesJsonPath, "utf8")) as
    | StylesJsonV1
    | Record<string, number>;
  const rawList =
    typeof parsed === "object" && parsed !== null
      ? ((parsed as StylesJsonV1).styles ?? (parsed as StylesJsonV1).entries)
      : undefined;
  const entries: Array<[string, number, StyleLocation[]]> = Array.isArray(rawList)
    ? rawList
        .map((e): [string, number, StyleLocation[]] => [e.classes, e.id, e.locations ?? []])
        .sort((a, b) => a[1] - b[1])
    : Object.entries(parsed as Record<string, number>)
        .map(([cls, id]): [string, number, StyleLocation[]] => [cls, id, []])
        .sort((a, b) => a[1] - b[1]);

  const records: StyleRecord[] = [];
  const usedFontSlots = new Set<number>();

  for (let i = 0; i < entries.length; i++) {
    const [classLiteral, id, locations] = entries[i];
    const locSuffix =
      locations.length > 0
        ? ` at ${locations[0].file}:${locations[0].line}:${locations[0].column ?? locations[0].col ?? 1}`
        : "";
    if (id !== i) {
      throw new Error(
        `compile_oxide_styles: expected contiguous style IDs starting at 0 (got id=${id} at index ${i} for "${classLiteral}"${locSuffix}).`
      );
    }
    const rec = parseClassLiteral(classLiteral);
    if (rec === null) {
      const bad = unknownUtilities(classLiteral);
      throw new Error(
        `compile_oxide_styles: failed to parse class "${classLiteral}" (id=${id})${locSuffix}; unknown utilities: ${bad.join(", ") || "(empty/invalid)"}`
      );
    }
    for (const variant of [rec.base, rec.focus, rec.active, rec.hover]) {
      if (!variant) continue;
      for (const prop of variant) {
        if (prop.prop === PROP.fontSlot) {
          usedFontSlots.add(prop.value);
          if (bakedFontSlots.size > 0 && !bakedFontSlots.has(prop.value)) {
            throw new Error(
              `compile_oxide_styles: style id=${id} ("${classLiteral}") requires font slot ${prop.value}, ` +
                `which is not baked in this .pak (available slots: ${[...bakedFontSlots].sort((a, b) => a - b).join(", ")})`
            );
          }
        }
      }
    }
    records.push(rec);
  }

  const anims = bakedTimelines();
  const stylesBin = encodeStyleTable(records, anims);

  let oldStylesLen = 0;
  let replaced = false;
  for (let i = 0; i < blobs.length; i++) {
    if (blobs[i].key === "ui:styles") {
      oldStylesLen = blobs[i].data.length;
      blobs[i] = { key: "ui:styles", dtype: blobs[i].dtype, data: stylesBin };
      replaced = true;
      break;
    }
  }
  if (!replaced) {
    blobs.push({ key: "ui:styles", dtype: PAK_DTYPE.u8, data: stylesBin });
  }

  const outPak = pack(blobs);
  fs.writeFileSync(outPakPath, outPak);

  console.log(
    `compile_oxide_styles: ${records.length} styles, ui:styles ${oldStylesLen}B -> ${stylesBin.length}B, ` +
      `fonts=[${[...usedFontSlots].sort((a, b) => a - b).join(",")}]`
  );
}

main();
