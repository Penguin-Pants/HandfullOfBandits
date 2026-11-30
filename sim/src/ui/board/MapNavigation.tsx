import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode, type RefObject } from "react";

export interface MapNavigationPosition {
  readonly x: number;
  readonly y: number;
}

const INSET = 10;
const KEY_STEP = 16;
const offsets: Readonly<Record<string, MapNavigationPosition>> = {
  ArrowLeft: {x: -KEY_STEP, y: 0}, ArrowRight: {x: KEY_STEP, y: 0},
  ArrowUp: {x: 0, y: -KEY_STEP}, ArrowDown: {x: 0, y: KEY_STEP},
};

interface Drag {
  readonly id: number;
  readonly offset: MapNavigationPosition;
  readonly start: MapNavigationPosition;
}

interface Props {
  readonly viewport: RefObject<HTMLDivElement | null>;
  readonly position: MapNavigationPosition | null;
  readonly onMove: (position: MapNavigationPosition) => void;
  readonly children: ReactNode;
}

function same(a: MapNavigationPosition, b: MapNavigationPosition): boolean {
  return a.x === b.x && a.y === b.y;
}

/** The overlay moves in viewport pixels and has no dependency on the board camera. */
export function MapNavigation({ viewport, position, onMove, children }: Props) {
  const group = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const [maximum, setMaximum] = useState<MapNavigationPosition | null>(null);
  const [preview, setPreview] = useState<MapNavigationPosition | null>(null);
  const [keyboardStart, setKeyboardStart] = useState<MapNavigationPosition | null>(null);
  const instructions = useId();

  useLayoutEffect(() => {
    const map = viewport.current;
    const bar = group.current;
    if (map === null || bar === null) return;
    const measure = (): void => {
      const size = bar.getBoundingClientRect();
      const limit = { x: Math.max(0, map.clientWidth - size.width), y: Math.max(0, map.clientHeight - size.height) };
      setMaximum(previous => previous !== null && same(previous, limit) ? previous : limit);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(map);
    observer.observe(bar);
    return () => { observer.disconnect(); };
  }, [viewport]);

  const clamp = (point: MapNavigationPosition): MapNavigationPosition => maximum === null ? point : {
    x: Math.max(0, Math.min(point.x, maximum.x)),
    y: Math.max(0, Math.min(point.y, maximum.y)),
  };
  const initial = maximum === null ? null : { x: Math.min(INSET, maximum.x), y: Math.max(0, maximum.y - INSET) };
  const displayed = preview ?? position ?? initial;
  const at = displayed === null ? null : clamp(displayed);
  const localPoint = (event: PointerEvent): MapNavigationPosition => {
    const rect = viewport.current?.getBoundingClientRect();
    return { x: event.clientX - (rect?.left ?? 0), y: event.clientY - (rect?.top ?? 0) };
  };
  const dragPosition = (event: PointerEvent, active: Drag): MapNavigationPosition => {
    const point = localPoint(event);
    return clamp({ x: point.x - active.offset.x, y: point.y - active.offset.y });
  };
  const startPointer = (event: PointerEvent<HTMLButtonElement>): void => {
    if (event.button !== 0 || drag.current !== null || keyboardStart !== null || at === null) return;
    const point = localPoint(event);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: event.pointerId, offset: {x: point.x - at.x, y: point.y - at.y}, start: at };
    setPreview(at);
  };
  const movePointer = (event: PointerEvent): void => {
    const active = drag.current;
    if (active?.id === event.pointerId) setPreview(dragPosition(event, active));
  };
  const endPointer = (event: PointerEvent, finish: boolean): void => {
    const active = drag.current;
    if (active?.id !== event.pointerId) return;
    drag.current = null;
    setPreview(null);
    if (finish) {
      const next = dragPosition(event, active);
      if (!same(next, clamp(active.start))) onMove(next);
    }
  };
  const endKeyboard = (finish: boolean): void => {
    if (finish && at !== null && keyboardStart !== null && !same(at, clamp(keyboardStart))) onMove(at);
    setKeyboardStart(null);
    setPreview(null);
  };
  const toggleKeyboard = (): void => {
    if (drag.current !== null || at === null) return;
    if (keyboardStart !== null) endKeyboard(true);
    else {
      setKeyboardStart(at);
      setPreview(at);
    }
  };
  const moveWithKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const delta = offsets[event.key];
    const toggle = event.key === "Enter" || event.key === " ";
    if (!toggle && (keyboardStart === null || (event.key !== "Escape" && delta === undefined))) return;
    event.preventDefault();
    event.stopPropagation();
    if (toggle) {
      if (!event.repeat) toggleKeyboard();
    } else if (event.key === "Escape") endKeyboard(false);
    else if (delta !== undefined && at !== null) setPreview(clamp({x: at.x + delta.x, y: at.y + delta.y}));
  };

  return <div className="map-zoom" ref={group} role="group" aria-label="Map navigation"
    style={at === null ? undefined : {left: at.x, top: at.y, bottom: "auto"}}>
    <button type="button" className="map-zoom-handle" aria-label="Move Map navigation" aria-describedby={instructions}
      aria-pressed={keyboardStart !== null} onPointerDown={startPointer} onPointerMove={movePointer}
      onPointerUp={event => { endPointer(event, true); }} onPointerCancel={event => { endPointer(event, false); }}
      onLostPointerCapture={event => { endPointer(event, false); }} onKeyDown={moveWithKey}
      onClick={event => { if (event.detail === 0) toggleKeyboard(); }}
      onBlur={() => { if (keyboardStart !== null) endKeyboard(false); }}>Map navigation <span aria-hidden="true">↔</span></button>
    <span id={instructions} hidden>Drag to move. With the keyboard, press Enter or Space, move with the arrow keys, then press Enter or Space to place or Escape to cancel.</span>
    {children}
  </div>;
}
