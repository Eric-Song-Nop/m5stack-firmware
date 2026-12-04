// What the display layouts of both boards share: PocketUI's XP theme with
// three more looks (a start button, a task, a tray), a window, a task bar and
// the brands they show. The two logos of a window are images the layouts draw
// over PocketUI, which has no images.
import type { JSX } from "solid-js";
import {
  Glyph,
  HStack,
  LUNA_THEME,
  Spacer,
  Text,
  VStack,
  ZStack,
  type Face,
  type Paint,
  type PartState,
  type Theme,
  type UIElement,
  type UINode,
} from "@pocketjs/framework/ui";

// The headline slots, baked because a class literal names them.
const BAKED = ["text-base font-bold", "text-2xl font-bold"];
void BAKED;
export const H1: Face = { slot: 12, size: 24, line: 31, bold: true };
export const H2: Face = { slot: 9, size: 16, line: 21, bold: true };

/** What a layout says: one entry file per brand passes its own. */
export interface Brand {
  /** The main window's title and the start button's label. */
  title: string;
  start: string;
  address: string;
  headline: string;
  tagline: string;
  /** Image names: the 256x64 lockup and the 16x16 mark. */
  lockup: string;
  mark: string;
}

const looks: Record<string, (s: PartState) => Paint> = {
  start: s => ({
    gradient: s.pressed ? ["#2c7a1f", "#3b9a2b", "#4fae3c"] : ["#7fd069", "#3c9a2c", "#2f7d20"],
    gradientMid: 0.35,
    border: "#1f5c14",
    radius: 5,
    pad: [2, 12, 2, 8],
    ink: { text: "#ffffff" },
    showsFocus: true,
  }),
  task: () => ({
    gradient: ["#1c4fc0", "#2a63da", "#2f6ce6"],
    border: "#163f9c",
    radius: 3,
    pad: [2, 10],
    ink: { text: "#ffffff" },
  }),
  tray: () => ({
    gradient: ["#5cc2f7", "#1791e6", "#0f7fd0"],
    gradientMid: 0.25,
    under: [{ l: 0, w: 1, t: 0, b: 0, fill: "#0b5aa6" }],
    pad: [2, 12],
    ink: { text: "#ffffff" },
  }),
};

/** PocketUI's XP theme over a wallpaper: the root paints no ground. */
export const THEME: Theme = {
  ...LUNA_THEME,
  color: { ...LUNA_THEME.color, canvas: "#00000000" },
  paint: (part, state) => {
    const look = part === "button" && state.variant ? looks[state.variant] : undefined;
    return look ? look(state) : LUNA_THEME.paint(part, state);
  },
};

export interface WindowProps {
  left: number;
  top: number;
  width: number;
  height: number;
  title: string;
  /** Leaves room for the mark in the title bar. */
  icon?: boolean;
  /** Minimise and zoom beside the close box. */
  trio?: boolean;
  hidden?: boolean;
  onClose?: () => void;
  children?: JSX.Element;
}

/** A window at a fixed place. */
export function Window(props: WindowProps): UIElement {
  const box = (variant: string, art: UINode, run?: () => void) => (
    <ZStack part="caption.button" variant={variant} width={20} height={20} focusable={false} onPress={run}>
      {art}
    </ZStack>
  );
  return (
    <ZStack anchor="topLeading" padding={[props.top, 0, 0, props.left]} hidden={props.hidden}>
      <VStack part="dialog" width={props.width} height={props.height}>
        <HStack part="dialog.caption" height={26} spacing={2}>
          {props.icon ? <VStack width={21} /> : null}
          <Text role="strong" lines={1} grow={1}>{props.title}</Text>
          {props.trio ? box("minimize", <VStack anchor="center" offset={[-2, 4]} width={7} height={2} background="#ffffff" />) : null}
          {props.trio
            ? box(
                "zoom",
                <VStack anchor="center" width={11} height={10} borderColor="#ffffff" borderWidth={1}>
                  <VStack height={2} background="#ffffff" />
                </VStack>,
              )
            : null}
          {box("close", <Glyph glyph="close" size={12} anchor="center" state={{ variant: "caption" }} />, props.onClose)}
        </HStack>
        <VStack part="dialog.body" grow={1}>{props.children}</VStack>
      </VStack>
    </ZStack>
  ) as UIElement;
}

/** The task bar; the start button leaves room for the mark. */
export function TaskBar(props: {
  height: number;
  start: string;
  tasks?: readonly string[];
  tray: string;
  onStart: () => void;
}): UIElement {
  return (
    <HStack anchor="bottom" width="fill" height={props.height} part="caption" padding={0} align="stretch" spacing={6}>
      <HStack part="button" variant="start" onPress={props.onStart} focusable={false}>
        <VStack width={22} />
        <Text role={H2}>{props.start}</Text>
      </HStack>
      {(props.tasks ?? []).map(task => (
        <HStack part="button" variant="task" width={150}>
          <Text role="strong" lines={1}>{task}</Text>
        </HStack>
      ))}
      <Spacer />
      <HStack part="button" variant="tray">
        <Text role="strong">{props.tray}</Text>
      </HStack>
    </HStack>
  ) as UIElement;
}
