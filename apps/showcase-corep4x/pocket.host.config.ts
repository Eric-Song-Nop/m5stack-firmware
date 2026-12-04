import { defineHostConfig } from "@pocketjs/framework/host-config";

export default defineHostConfig({
  host: "../../programs/corep4x/pocket.host.showcase.json",
  app: {
    id: "com.m5stack.corep4x.showcase.pocketjs",
    title: "M5Stack CoreP4X display layout (pocketjs)",
    version: "0.1.0",
    entry: "main.tsx",
    output: "showcase-corep4x-pocketjs",
    framework: "solid",
    viewport: { fixed: { logical: [240, 240], presentation: "native" } },
    features: ["input.touch", "text.glyphs.baked"],
    tickHz: 60,
  },
});
