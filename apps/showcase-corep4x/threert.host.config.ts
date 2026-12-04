import { defineHostConfig } from "@pocketjs/framework/host-config";

export default defineHostConfig({
  host: "../../programs/corep4x/pocket.host.showcase.json",
  app: {
    id: "com.m5stack.corep4x.showcase.threert",
    title: "M5Stack CoreP4X display layout (threert)",
    version: "0.1.0",
    entry: "threert.tsx",
    output: "showcase-corep4x-threert",
    framework: "solid",
    viewport: { fixed: { logical: [240, 240], presentation: "native" } },
    features: ["input.touch", "text.glyphs.baked"],
    tickHz: 60,
  },
});
