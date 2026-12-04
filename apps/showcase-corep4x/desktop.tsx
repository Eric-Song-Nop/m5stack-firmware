// The CoreP4X display layout: 240x240 points at raster density 2, so that
// controls and text are twice the factory demo's size on the 2.64" panel.
import { createSignal } from "solid-js";
import { mount } from "@pocketjs/framework/solid";
import { Image, View } from "@pocketjs/framework/solid/components";
import { Button, PocketUI, Spacer, Text, VStack, ZStack } from "@pocketjs/framework/ui";
import { H2, TaskBar, THEME, Window, type Brand } from "../showcase/kit.tsx";

function Desktop(props: { brand: Brand }) {
  const brand = props.brand;
  const [open, setOpen] = createSignal(true);
  // 16 pt bold holds about 22 characters across the window.
  const headline = brand.headline.length > 22 ? "title" : H2;
  return (
    <View class="w-full h-full overflow-hidden bg-[#3C7BD8]">
      <Image class="absolute left-0 top-0 w-[256] h-[256]" src="assets/wall-0-0.png" />
      <View class="absolute left-0 top-0 w-full h-full">
        {PocketUI({
          theme: THEME,
          surface: "primary",
          children: () => (
            <ZStack>
              <Window left={10} top={11} width={220} height={186} title={brand.title} icon hidden={!open()} onClose={() => setOpen(false)}>
                <VStack part="pane" grow={1} align="center" padding={[0, 0, 16, 0]}>
                  <VStack height={78} />
                  <Text role={headline}>{brand.headline}</Text>
                  <Spacer />
                  <Button label="OK" kind="filled" onPress={() => setOpen(false)} />
                </VStack>
              </Window>
              <TaskBar height={30} start={brand.start} tray="ESP32-P4" onStart={() => setOpen(!open())} />
            </ZStack>
          ),
        })}
      </View>
      <View class="absolute left-0 top-0 w-[240] h-[240]" style={{ opacity: open() ? 1 : 0 }}>
        <Image class="absolute left-[-8] top-[47] w-[256] h-[64]" src={brand.lockup} />
        <Image class="absolute left-[17] top-[16] w-[16] h-[16]" src={brand.mark} />
      </View>
      <Image class="absolute left-[9] top-[217] w-[16] h-[16]" src={brand.mark} />
    </View>
  );
}

export function show(brand: Brand): void {
  mount(() => <Desktop brand={brand} />);
}
