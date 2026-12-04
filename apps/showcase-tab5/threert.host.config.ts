import { defineHostConfig } from "@pocketjs/framework/host-config";

export default defineHostConfig({
  host: "../../programs/tab5/pocket.host.json",
  app: {
    id: "com.m5stack.tab5.showcase.threert",
    title: "M5Stack Tab5 display layout (threert)",
    version: "0.1.0",
    entry: "threert.tsx",
    output: "showcase-tab5-threert",
    framework: "solid",
    viewport: { fixed: { logical: [640, 360], presentation: "native" } },
    features: ["input.touch", "text.glyphs.baked"],
    tickHz: 30,
  },
});
