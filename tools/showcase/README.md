# Showcase tools

| File | Content |
| --- | --- |
| `artwork.ts` | Draws the wallpaper and the logos of `apps/showcase-*` |
| `simulate.ts` | Compiles a layout and writes its picture from PocketJS's simulator |
| `capture.ts` | Reads a board's frame buffer over USB-JTAG and writes it as a picture |
| `render/` | Path-traced pictures of both boards with ThreeRT |

```sh
bun tools/showcase/simulate.ts tab5 pocketjs .pocket-build/showcase/tab5.png
bun tools/showcase/capture.ts tab5 programs/tab5/build-showcase/m5_tab5_factory.elf <MAC> tab5.png
```

## Renders

```sh
tools/showcase/render/setup.sh
tools/showcase/render/render.sh hero pocketjs hero.png
tools/showcase/render/render.sh corep4x threert core.png --spp 128 --width 1280 --height 720
```

The shots are `hero` (both boards, 3840x2160), `tab5` and `corep4x` (close-ups,
2560x1440); the brands are those of `apps/showcase`. `setup.sh` clones ThreeRT
`a8567d04` (MIT) into `.pocket-build/showcase-render`, applies
`threert-hdri.patch`, downloads the files below and builds the renderer. It
needs a GPU with hardware ray tracing. On an M4 Pro, 1024 samples per pixel
take 6 to 7 minutes for `hero` and 3 to 4 for a close-up.

`threert-hdri.patch` adds HDRI environments to the native renderer, which
refused them.

The screens show the simulator's pictures. To show a board's own, write
`capture.ts`'s to `.pocket-build/showcase-render/screens/<brand>-<board>.png`
before rendering.

### What the scene is built from

| Part | Source |
| --- | --- |
| Tab5 case | `Products/C145_Tab5/Structures/Tab5.stl` of `m5stack/M5_Hardware` `98f478a2` (MIT); glass, screen and camera from M5Stack's dimension drawing |
| CoreP4X | Modelled from M5Stack's dimension drawing (no 3D file is published): case, glass, screen, the engraved M5 (0.08 mm deep) and the outline of the label |
| Desk, environment light | Poly Haven `oak_veneer_01`, `brown_photostudio_02` (CC0) |
| Everything else | Drawn or modelled in `assets.ts` and `scenes/` |

### Differences from the products

- The CoreP4X's side label, its certification marks included, is redrawn from a
  photograph. Replace it with M5Stack's artwork before publishing a close-up.
- The CoreP4X's ports are not modelled; the shots do not show those sides.
- The Tab5's ports are plain blocks behind the case's openings, without their
  printed labels.
- The stands are props.
