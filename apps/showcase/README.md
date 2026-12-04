# Display layouts

Screens for photographs and renders of the Tab5 and the CoreP4X: a desktop in
PocketUI's XP theme (`LUNA_THEME` of `@pocketjs/framework/ui`) with a logo, a
headline and a task bar. `kit.tsx` holds what both boards share;
`apps/showcase-tab5` and `apps/showcase-corep4x` hold one layout each.

| Board | Viewport | Host contract |
| --- | --- | --- |
| Tab5 | 640x360 points, raster density 2 | `programs/tab5/pocket.host.json` |
| CoreP4X | 240x240 points, raster density 2 | `programs/corep4x/pocket.host.showcase.json` |

Each layout has two brands, an entry file and a host config per brand:

| Brand | Entry | Host config |
| --- | --- | --- |
| `pocketjs` | `main.tsx` | `pocket.host.config.ts` |
| `threert` | `threert.tsx` | `threert.host.config.ts` |

## On a board

```sh
cd programs/tab5        # or programs/corep4x
idf.py -B build-showcase -DSDKCONFIG=build-showcase/sdkconfig \
    -DM5_SHOWCASE=pocketjs set-target esp32p4 build      # or threert
idf.py -B build-showcase -p <port> app-flash
```

`app-flash` writes the application partition alone; `flash` also writes an
empty recording partition on the CoreP4X.

Controls: OK and the close box hide a window, the start button shows it again.
The Tab5's main window stays open.

## Limits

- **JS mode only.** PocketUI is outside the MicroTS subset, so the layouts have
  no AOT build. The repository's applications build in both modes
  (`CLAUDE.md`); these do not replace them, and `M5_SHOWCASE` is off by default.
- The layouts read no board values: the text is fixed.
- The touch controls were not tried on a board.

## Assets

`bun tools/showcase/artwork.ts` draws them (`tools/showcase/README.md`).

| File | Source |
| --- | --- |
| `wall-*.png` | Original drawing |
| `lockup.svg`, `mark.svg` | The PocketJS logo of `apps/corep4x-factory/assets/pocketjs.svg` |
| `threert-lockup*.png`, `threert-mark*.png` | ThreeRT's marks (`site/brand/` of `meshy-dev/ThreeRT`, MIT) and its name in Geist SemiBold (SIL OFL 1.1) |
