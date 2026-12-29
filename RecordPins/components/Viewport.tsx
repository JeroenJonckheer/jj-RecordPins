import * as React from "react";
import { LONG_PRESS_MS, MAX_SCALE } from "../config";
import {
    constrain,
    fit,
    percentToScreen,
    Point,
    resize,
    screenToPercent,
    screenToPercentClamped,
    Size,
    Transform,
    zoomAt,
} from "../geometry/coords";

/** Movement in CSS pixels after which a press is a pan and can never become a pin. */
const TAP_SLOP = { mouse: 4, touch: 10 };

export interface ViewportHandle {
    zoom: (factor: number) => void;
    fit: () => void;
    /** Moves the image so this point is comfortably visible. Does nothing when it already is. */
    reveal: (percent: Point) => void;
    /** The point of the image under the crosshair, or null when that is beside the image. */
    centre: () => Point | null;
}
interface Props {
    canvas: HTMLCanvasElement;
    /** A tap places a pin. With a crosshair only the "Place here" button does. */
    placing: boolean;
    crosshair: boolean;
    canDrag: boolean;
    /** The pin in the panel: it follows a finger at once, other pins only after a long press. */
    selectedId?: string;
    /** False: zoom with Ctrl + wheel only, so the form keeps scrolling. */
    wheelZoom: boolean;
    label: string;
    onPlace: (percent: Point) => void;
    onSelect: (pinId: string) => void;
    onMove: (pinId: string, percent: Point) => void;
    /** Called at most once per frame after the view changed. */
    onView?: (scale: number, stage: HTMLElement) => void;
    children: React.ReactNode;
}

/** Zoom and pan write one CSS transform directly; React does not render while the user moves. */
export const Viewport = React.forwardRef<ViewportHandle, Props>(function Viewport(props, ref) {
    const { canvas, placing, crosshair, canDrag, selectedId, wheelZoom, label, onPlace, onSelect, onMove, onView } =
        props;
    const root = React.useRef<HTMLDivElement>(null);
    const stage = React.useRef<HTMLDivElement>(null);
    const view = React.useRef<Transform>({ scale: 1, x: 0, y: 0 });
    const size = React.useRef<Size>({ width: 0, height: 0 });
    const frame = React.useRef(0);
    const viewCallback = React.useRef(onView);
    viewCallback.current = onView;
    const wheel = React.useRef(wheelZoom);
    wheel.current = wheelZoom;
    const image: Size = React.useMemo(() => ({ width: canvas.width, height: canvas.height }), [canvas]);

    const apply = React.useCallback((next: Transform) => {
        view.current = next;
        if (frame.current) return;
        frame.current = requestAnimationFrame(() => {
            frame.current = 0;
            const element = stage.current;
            if (!element) return;
            const { scale, x, y } = view.current;
            element.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
            element.style.setProperty("--jj-record-pins-inverse", String(1 / scale));
            viewCallback.current?.(scale, element);
        });
    }, []);

    const zoomBy = React.useCallback(
        (factor: number, anchor?: Point) => {
            const { width, height } = size.current;
            const at = anchor ?? { x: width / 2, y: height / 2 };
            apply(zoomAt(view.current, factor, at, size.current, image, MAX_SCALE));
        },
        [apply, image]
    );
    const panBy = React.useCallback(
        (dx: number, dy: number) => {
            const { scale, x, y } = view.current;
            apply(constrain({ scale, x: x + dx, y: y + dy }, size.current, image, MAX_SCALE));
        },
        [apply, image]
    );
    const fitView = React.useCallback(() => apply(fit(size.current, image)), [apply, image]);
    const reveal = React.useCallback(
        (percent: Point) => {
            const { width, height } = size.current;
            const p = percentToScreen(percent, view.current, image);
            const margin = 48;
            const visible = p.x >= margin && p.x <= width - margin && p.y >= margin && p.y <= height - 8;
            if (!visible) panBy(width / 2 - p.x, height / 2 - p.y);
        },
        [panBy, image]
    );
    const centre = React.useCallback(
        () => screenToPercent({ x: size.current.width / 2, y: size.current.height / 2 }, view.current, image),
        [image]
    );
    React.useImperativeHandle(ref, () => ({ zoom: zoomBy, fit: fitView, reveal, centre }), [
        zoomBy,
        fitView,
        reveal,
        centre,
    ]);

    React.useLayoutEffect(() => {
        const [rootElement, stageElement] = [root.current!, stage.current!];
        canvas.className = "jj-record-pins-image";
        stageElement.insertBefore(canvas, stageElement.firstChild);
        size.current = { width: 0, height: 0 };
        const measure = () => {
            const next = { width: rootElement.clientWidth, height: rootElement.clientHeight };
            // A hidden tab reports 0 x 0: keep the last view until the tab is visible again.
            if (!next.width || !next.height) return;
            const previous = size.current;
            size.current = next;
            apply(previous.width ? resize(view.current, previous, next, image, MAX_SCALE) : fit(next, image));
        };
        const observer = new ResizeObserver(measure);
        observer.observe(rootElement);
        measure();
        const onWheel = (e: WheelEvent) => {
            if (!wheel.current && !e.ctrlKey) return;
            e.preventDefault();
            const box = rootElement.getBoundingClientRect();
            const delta = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
            zoomBy(Math.exp(-delta * 0.002), { x: e.clientX - box.left, y: e.clientY - box.top });
        };
        rootElement.addEventListener("wheel", onWheel, { passive: false });
        return () => {
            observer.disconnect();
            rootElement.removeEventListener("wheel", onWheel);
            if (frame.current) cancelAnimationFrame(frame.current);
            frame.current = 0;
            if (canvas.parentNode === stageElement) stageElement.removeChild(canvas);
        };
    }, [canvas, image, apply, zoomBy]);

    const pointers = React.useRef(new Map<number, Point>());
    const press = React.useRef<{ start: Point; tap: boolean; pin?: string; grab?: HTMLElement } | null>(null);

    /** A pin that follows the pointer. */
    const drag = React.useRef<{ id: string; anchor: HTMLElement; offset: Point; to: Point; undo: Point } | null>(null);
    const timer = React.useRef(0);
    React.useEffect(() => () => window.clearTimeout(timer.current), []);

    const startDrag = (id: string, anchor: HTMLElement, at: Point) => {
        const from = { x: Number(anchor.dataset.x), y: Number(anchor.dataset.y) };
        const tip = percentToScreen(from, view.current, image);
        drag.current = { id, anchor, offset: { x: tip.x - at.x, y: tip.y - at.y }, to: from, undo: from };
        anchor.classList.add("jj-record-pins-dragging");
    };
    const put = (anchor: HTMLElement, percent: Point) => {
        anchor.style.left = `${percent.x}%`;
        anchor.style.top = `${percent.y}%`;
    };
    const endDrag = (keep: boolean) => {
        const current = drag.current;
        if (!current) return;
        drag.current = null;
        current.anchor.classList.remove("jj-record-pins-dragging");
        // Back to what React rendered; the new position arrives as a normal change of the pin.
        put(current.anchor, current.undo);
        if (keep && (current.to.x !== current.undo.x || current.to.y !== current.undo.y))
            onMove(current.id, current.to);
    };

    const release = (state: NonNullable<typeof press.current>) => {
        state.grab?.classList.remove("jj-record-pins-dragging");
        state.grab = undefined;
        return state;
    };
    const local = (e: React.PointerEvent): Point => {
        const box = root.current!.getBoundingClientRect();
        return { x: e.clientX - box.left, y: e.clientY - box.top };
    };
    const down = (e: React.PointerEvent) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        root.current!.setPointerCapture(e.pointerId);
        const point = local(e);
        pointers.current.set(e.pointerId, point);
        if (pointers.current.size === 1) {
            const marker = (e.target as Element).closest<HTMLElement>("[data-pin]");
            const pin = marker?.dataset.pin;
            window.clearTimeout(timer.current);
            const anchor = marker?.parentElement;
            const movable = !!pin && !!anchor && canDrag && !placing;
            // A mouse is precise, and a selected pin was chosen on purpose. Otherwise a swipe pans the image.
            const direct = movable && (e.pointerType === "mouse" || pin === selectedId);
            press.current = { start: point, tap: true, pin, grab: direct ? anchor : undefined };
            if (movable && !direct) {
                timer.current = window.setTimeout(() => {
                    if (!press.current?.tap || pointers.current.size !== 1) return;
                    // Not moved yet: letting go here still counts as a tap.
                    press.current.grab = anchor;
                    anchor.classList.add("jj-record-pins-dragging");
                }, LONG_PRESS_MS);
            }
        } else {
            if (press.current) release(press.current).tap = false;
            endDrag(false);
        }
    };
    const move = (e: React.PointerEvent) => {
        const before = pointers.current.get(e.pointerId);
        if (!before) return;
        const point = local(e);
        const slop = e.pointerType === "mouse" ? TAP_SLOP.mouse : TAP_SLOP.touch;
        const state = press.current;
        const steady = !!state?.tap && Math.hypot(point.x - state.start.x, point.y - state.start.y) <= slop;
        if (steady && pointers.current.size === 1) return;
        if (state?.tap && state.grab && state.pin) startDrag(state.pin, state.grab, state.start);
        if (state) state.tap = false;
        if (drag.current) {
            const { anchor, offset } = drag.current;
            const tip = { x: point.x + offset.x, y: point.y + offset.y };
            drag.current.to = screenToPercentClamped(tip, view.current, image);
            put(anchor, drag.current.to);
            return;
        }
        const others = [...pointers.current].filter(([id]) => id !== e.pointerId).map(([, p]) => p);
        if (others.length === 0) {
            panBy(point.x - before.x, point.y - before.y);
        } else if (others.length === 1) {
            const other = others[0];
            const middle = (a: Point) => ({ x: (a.x + other.x) / 2, y: (a.y + other.y) / 2 });
            const distance = (a: Point) => Math.max(1, Math.hypot(a.x - other.x, a.y - other.y));
            const [from, to] = [middle(before), middle(point)];
            panBy(to.x - from.x, to.y - from.y);
            zoomBy(distance(point) / distance(before), to);
        }
        pointers.current.set(e.pointerId, point);
    };
    const up = (e: React.PointerEvent) => {
        const known = pointers.current.delete(e.pointerId);
        if (!known || pointers.current.size > 0) return;
        window.clearTimeout(timer.current);
        if (drag.current) {
            press.current = null;
            endDrag(e.type === "pointerup");
            return;
        }
        if (press.current) release(press.current);
        const tap = press.current?.tap && e.type === "pointerup";
        const pin = press.current?.pin;
        press.current = null;
        if (!tap) return;
        if (!placing) {
            if (pin) onSelect(pin);
            return;
        }
        if (crosshair) return;
        const percent = screenToPercent(local(e), view.current, image);
        if (percent) onPlace(percent);
    };
    // Arrow keys and Enter work right away, without looking for the image first.
    React.useEffect(() => {
        if (placing && crosshair) root.current?.focus({ preventScroll: true });
    }, [placing, crosshair]);
    const key = (e: React.KeyboardEvent) => {
        const step = 60;
        const actions: Record<string, () => void> = {
            "+": () => zoomBy(1.25),
            "=": () => zoomBy(1.25),
            "-": () => zoomBy(0.8),
            "0": fitView,
            ArrowLeft: () => panBy(step, 0),
            ArrowRight: () => panBy(-step, 0),
            ArrowUp: () => panBy(0, step),
            ArrowDown: () => panBy(0, -step),
        };
        if (placing && crosshair) {
            actions.Enter = () => {
                const percent = centre();
                if (percent) onPlace(percent);
            };
        }
        if (e.ctrlKey || e.metaKey || e.altKey || !actions[e.key]) return;
        e.preventDefault();
        actions[e.key]();
    };

    return (
        <div
            ref={root}
            className={`jj-record-pins-viewport${canDrag ? " jj-record-pins-movable" : ""}${placing ? (crosshair ? " jj-record-pins-aiming" : " jj-record-pins-placing") : ""}`}
            role="group"
            aria-label={label}
            tabIndex={0}
            onPointerDown={down}
            onPointerMove={move}
            onPointerUp={up}
            onPointerCancel={up}
            onKeyDown={key}
            onContextMenu={(e) => {
                // A long press on a phone also asks for the context menu.
                if ((e.target as Element).closest("[data-pin]")) e.preventDefault();
            }}
            onScroll={(e) => {
                // Focusing a pin outside the view makes the browser scroll; the transform does that job.
                e.currentTarget.scrollLeft = 0;
                e.currentTarget.scrollTop = 0;
            }}
        >
            <div ref={stage} className="jj-record-pins-stage" style={image}>
                {props.children}
            </div>
            {placing && crosshair && (
                <svg className="jj-record-pins-crosshair" width="64" height="64" viewBox="0 0 64 64" aria-hidden="true">
                    <path d="M32 0V26M32 38V64M0 32H26M38 32H64" stroke="#fff" strokeWidth="5" />
                    <path d="M32 0V26M32 38V64M0 32H26M38 32H64" stroke="#c50f1f" strokeWidth="2" />
                    <circle cx="32" cy="32" r="2.5" fill="#c50f1f" stroke="#fff" />
                </svg>
            )}
        </div>
    );
});
