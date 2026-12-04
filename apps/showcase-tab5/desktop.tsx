// The Tab5 display layout: 640x360 points at raster density 2.
import { createSignal } from "solid-js";
import { mount } from "@pocketjs/framework/solid";
import { Image, View } from "@pocketjs/framework/solid/components";
import { Button, HStack, PocketUI, Spacer, Text, VStack, ZStack } from "@pocketjs/framework/ui";
import { H1, TaskBar, THEME, Window, type Brand } from "../showcase/kit.tsx";

const MAIN = { left: 26, top: 18, width: 412, height: 290 };
const ABOUT = { left: 404, top: 112, width: 206, height: 172 };

const line = (label: string, value: string) => (
  <HStack>
    <Text tone="muted" width={58}>{label}</Text>
    <Text role="strong">{value}</Text>
  </HStack>
);

function Desktop(props: { brand: Brand }) {
  const brand = props.brand;
  const [about, setAbout] = createSignal(true);
  return (
    <View class="w-full h-full overflow-hidden bg-[#3C7BD8]">
      <Image class="absolute left-0 top-0 w-[256] h-[256]" src="assets/wall-0-0.png" />
      <Image class="absolute left-[256] top-0 w-[256] h-[256]" src="assets/wall-0-1.png" />
      <Image class="absolute left-[512] top-0 w-[128] h-[256]" src="assets/wall-0-2.png" />
      <Image class="absolute left-0 top-[256] w-[256] h-[128]" src="assets/wall-1-0.png" />
      <Image class="absolute left-[256] top-[256] w-[256] h-[128]" src="assets/wall-1-1.png" />
      <Image class="absolute left-[512] top-[256] w-[128] h-[128]" src="assets/wall-1-2.png" />
      <View class="absolute left-0 top-0 w-full h-full">
        {PocketUI({
          theme: THEME,
          surface: "primary",
          children: () => (
            <ZStack>
              <Window {...MAIN} title={brand.title} icon trio>
                <HStack part="bar" height={30} spacing={8}>
                  <Text tone="muted">Address</Text>
                  <HStack part="field" grow={1}>
                    <Text lines={1}>{brand.address}</Text>
                  </HStack>
                </HStack>
                {/* Centred on what the second window leaves in view. */}
                <VStack part="pane" grow={1} align="center" padding={[0, 33, 0, 0]}>
                  <VStack height={118} />
                  <Text role={H1}>{brand.headline}</Text>
                  <VStack height={5} />
                  <Text tone="muted">{brand.tagline}</Text>
                </VStack>
              </Window>
              <Window {...ABOUT} title="About this device" hidden={!about()} onClose={() => setAbout(false)}>
                <VStack padding={[12, 14, 12, 14]} spacing={6} grow={1}>
                  <Text role="title">M5Stack Tab5</Text>
                  {line("Chip", "ESP32-P4")}
                  {line("Screen", "1280 × 720")}
                  {line("UI", "PocketJS")}
                  <Spacer />
                  <HStack justify="end">
                    <Button label="OK" kind="filled" onPress={() => setAbout(false)} />
                  </HStack>
                </VStack>
              </Window>
              <TaskBar
                height={32}
                start={brand.start}
                tasks={about() ? [brand.title, "About this device"] : [brand.title]}
                tray="ESP32-P4"
                onStart={() => setAbout(!about())}
              />
            </ZStack>
          ),
        })}
      </View>
      <Image class="absolute left-[88] top-[112] w-[256] h-[64]" src={brand.lockup} />
      <Image class="absolute left-[33] top-[23] w-[16] h-[16]" src={brand.mark} />
      <Image class="absolute left-[9] top-[336] w-[16] h-[16]" src={brand.mark} />
    </View>
  );
}

export function show(brand: Brand): void {
  mount(() => <Desktop brand={brand} />);
}
