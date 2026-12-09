/** @jsxImportSource perceus-ui */
/**
 * StopWatch AMOLED Component Kit (`apps/stopwatch-perceus/kit.tsx`).
 *
 * Uses strictly the Montserrat font slots baked into `stopwatch-factory.pak`
 * (`[1, 2, 3, 4, 5, 6, 12, 19]`: `text-sm`, `text-base`, `text-lg`, `text-xl`,
 * `text-2xl`, `text-4xl`, `text-2xl font-bold`, `text-2xs`).
 */

import {
  type GestureEvent,
  type HitRect,
  Portal,
  type PuiElement,
  Show,
  type Slot,
  type StyleProps,
  Text,
  View,
  cx,
} from "perceus-ui";

export interface ButtonProps {
  readonly label?: string;
  readonly variant?: "primary" | "secondary" | "ghost" | "danger";
  readonly disabled?: boolean;
  readonly focusable?: boolean;
  readonly class?: string;
  readonly style?: StyleProps;
  readonly debugName?: string;
  readonly onPress?: () => void;
  readonly onLongPress?: () => void;
  readonly children?: Slot;
}

export function Button(props: ButtonProps): PuiElement {
  const variant = props.variant ?? "primary";
  const variantClass =
    variant === "danger"
      ? "bg-[#dc2626] active:bg-[#b91c1c]"
      : variant === "secondary"
        ? "bg-[#334155] active:bg-[#475569]"
        : variant === "ghost"
          ? "bg-transparent active:bg-[#1e293b]"
          : "bg-[#2563eb] active:bg-[#1d4ed8]";

  return (
    <View
      class={cx(
        "px-4 py-2 rounded-lg items-center justify-center flex-row gap-1",
        variantClass,
        props.disabled && "opacity-50",
        props.class,
      )}
      style={props.style}
      focusable={props.disabled ? false : (props.focusable ?? true)}
      debugName={props.debugName}
      onPress={props.disabled ? undefined : props.onPress}
      onLongPress={props.disabled ? undefined : props.onLongPress}
    >
      {props.label !== undefined ? <Text class="text-sm text-white">{props.label}</Text> : null}
      {props.children}
    </View>
  );
}

export interface ToggleProps {
  readonly checked: boolean;
  readonly label?: string;
  readonly disabled?: boolean;
  readonly focusable?: boolean;
  readonly class?: string;
  readonly debugName?: string;
  readonly onChange: (checked: boolean) => void;
}

export function Toggle(props: ToggleProps): PuiElement {
  return (
    <View
      class={cx(
        "flex-row items-center justify-between gap-3 py-1",
        props.disabled && "opacity-50",
        props.class,
      )}
      focusable={props.disabled ? false : (props.focusable ?? true)}
      debugName={props.debugName}
      onPress={props.disabled ? undefined : () => props.onChange(!props.checked)}
    >
      {props.label !== undefined ? <Text class="text-sm text-white">{props.label}</Text> : null}
      <View
        class={cx(
          "w-12 h-7 rounded-xl px-1 items-center flex-row",
          props.checked ? "bg-[#22c55e]" : "bg-[#475569]",
        )}
      >
        <View
          class="w-5 h-5 rounded-lg bg-white"
          style={{ translateX: props.checked ? 18 : 0 }}
        />
      </View>
    </View>
  );
}

export interface SliderProps {
  readonly value: number;
  readonly min?: number;
  readonly max?: number;
  readonly step?: number;
  readonly width?: number;
  readonly label?: string;
  readonly showValue?: boolean;
  readonly hitRect?: HitRect;
  readonly class?: string;
  readonly debugName?: string;
  readonly onChange: (value: number) => void;
}

function snapSliderValue(raw: number, minVal: number, maxVal: number, stepVal: number): number {
  const clamped = Math.max(minVal, Math.min(maxVal, raw));
  if (stepVal <= 0) return clamped;
  const steps = Math.round((clamped - minVal) / stepVal);
  return Math.max(minVal, Math.min(maxVal, minVal + steps * stepVal));
}

export function Slider(props: SliderProps): PuiElement {
  const minVal = props.min ?? 0;
  const maxVal = props.max ?? 100;
  const stepVal = props.step ?? 1;
  const trackWidth = props.width ?? 180;
  const span = Math.max(1e-6, maxVal - minVal);
  const ratio = Math.max(0, Math.min(1, (props.value - minVal) / span));
  const fillWidth = Math.round(ratio * trackWidth);

  const handlePan = (e: GestureEvent) => {
    const next = snapSliderValue(minVal + e.ratioX * span, minVal, maxVal, stepVal);
    props.onChange(next);
  };

  return (
    <View class={cx("flex-col gap-1", props.class)} debugName={props.debugName}>
      {props.label !== undefined || props.showValue ? (
        <View class="flex-row items-center justify-between">
          {props.label !== undefined ? (
            <Text class="text-sm text-[#cbd5e1]">{props.label}</Text>
          ) : null}
          {props.showValue ? <Text class="text-sm text-white">{`${props.value}`}</Text> : null}
        </View>
      ) : null}
      <View class="flex-row items-center gap-2">
        <View
          class="w-7 h-7 rounded-lg bg-[#334155] items-center justify-center"
          focusable
          debugName={props.debugName ? `${props.debugName}-dec` : undefined}
          onPress={() =>
            props.onChange(snapSliderValue(props.value - stepVal, minVal, maxVal, stepVal))
          }
        >
          <Text class="text-sm text-white">-</Text>
        </View>
        <View
          class="h-4 rounded-lg bg-[#1e293b] justify-center"
          style={{ width: trackWidth }}
          hitRect={props.hitRect ?? { x: 0, y: 0, w: trackWidth, h: 24 }}
          debugName={props.debugName ? `${props.debugName}-track` : undefined}
          onPanStart={handlePan}
          onPanMove={handlePan}
        >
          <View class="h-4 rounded-lg bg-[#3b82f6]" style={{ width: fillWidth }} />
        </View>
        <View
          class="w-7 h-7 rounded-lg bg-[#334155] items-center justify-center"
          focusable
          debugName={props.debugName ? `${props.debugName}-inc` : undefined}
          onPress={() =>
            props.onChange(snapSliderValue(props.value + stepVal, minVal, maxVal, stepVal))
          }
        >
          <Text class="text-sm text-white">+</Text>
        </View>
      </View>
    </View>
  );
}

export interface ProgressProps {
  readonly value: number;
  readonly max?: number;
  readonly width?: number;
  readonly label?: string;
  readonly class?: string;
  readonly barClass?: string;
  readonly debugName?: string;
}

export function Progress(props: ProgressProps): PuiElement {
  const maxVal = Math.max(1, props.max ?? 100);
  const trackW = props.width ?? 200;
  const ratio = Math.max(0, Math.min(1, props.value / maxVal));
  const fillW = Math.round(ratio * trackW);

  return (
    <View class={cx("flex-col gap-1", props.class)} debugName={props.debugName}>
      {props.label !== undefined ? (
        <Text class="text-sm text-[#94a3b8]">{props.label}</Text>
      ) : null}
      <View class="h-3 rounded-md bg-[#1e293b]" style={{ width: trackW }}>
        <View
          class={props.barClass ?? "h-3 rounded-md bg-[#22c55e]"}
          style={{ width: fillW }}
        />
      </View>
    </View>
  );
}

export interface BadgeProps {
  readonly text: string | number;
  readonly tone?: "default" | "info" | "success" | "warn" | "danger";
  readonly class?: string;
  readonly debugName?: string;
}

export function Badge(props: BadgeProps): PuiElement {
  const tone = props.tone ?? "default";
  const bg =
    tone === "success"
      ? "bg-[#166534]"
      : tone === "warn"
        ? "bg-[#854d0e]"
        : tone === "danger"
          ? "bg-[#991b1b]"
          : tone === "info"
            ? "bg-[#1e40af]"
            : "bg-[#334155]";

  return (
    <View
      class={cx("px-2 py-0.5 rounded-md items-center justify-center", bg, props.class)}
      debugName={props.debugName}
    >
      <Text class="text-2xs text-white">{`${props.text}`}</Text>
    </View>
  );
}

export interface CardProps {
  readonly title?: string;
  readonly subtitle?: string;
  readonly tone?: "default" | "info" | "warn" | "accent";
  readonly headerRight?: Slot;
  readonly class?: string;
  readonly style?: StyleProps;
  readonly debugName?: string;
  readonly onPress?: () => void;
  readonly children?: Slot;
}

export function Card(props: CardProps): PuiElement {
  const tone = props.tone ?? "default";
  const toneBg =
    tone === "warn"
      ? "bg-[#422006]"
      : tone === "info"
        ? "bg-[#172554]"
        : tone === "accent"
          ? "bg-[#1e1b4b]"
          : "bg-[#0f172a]";

  return (
    <View
      class={cx("p-3 rounded-xl flex-col gap-2", toneBg, props.class)}
      style={props.style}
      debugName={props.debugName}
      focusable={Boolean(props.onPress)}
      onPress={props.onPress}
    >
      {props.title !== undefined || props.headerRight !== undefined ? (
        <View class="flex-row items-center justify-between">
          <View class="flex-col">
            {props.title !== undefined ? (
              <Text class="text-base text-white">{props.title}</Text>
            ) : null}
            {props.subtitle !== undefined ? (
              <Text class="text-sm text-[#94a3b8]">{props.subtitle}</Text>
            ) : null}
          </View>
          {props.headerRight}
        </View>
      ) : null}
      {props.children}
    </View>
  );
}

export interface ModalProps {
  readonly open: boolean;
  readonly title?: string;
  readonly onBackdropPress?: () => void;
  readonly debugName?: string;
  readonly children?: Slot;
}

export function Modal(props: ModalProps): PuiElement {
  return (
    <Show when={props.open}>
      <Portal>
        <View
          class="w-full h-full bg-[#000000cc] items-center justify-center p-4"
          debugName={props.debugName ?? "modal-backdrop"}
          onPress={props.onBackdropPress}
        >
          <View class="p-4 rounded-[16px] bg-[#0f172a] flex-col gap-3">
            {props.title !== undefined ? (
              <Text class="text-lg text-white">{props.title}</Text>
            ) : null}
            {props.children}
          </View>
        </View>
      </Portal>
    </Show>
  );
}
