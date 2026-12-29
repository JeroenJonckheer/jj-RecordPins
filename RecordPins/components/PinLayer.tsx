import * as React from "react";
import { Choice, PinView, Settings, Translate } from "./types";

interface Props {
    pins: PinView[];
    choices: Choice[];
    settings: Pick<Settings, "colorBy" | "pinLabels">;
    imageRef: string;
    selectedId?: string;
    debug: boolean;
    t: Translate;
    onSelect: (id: string) => void;
    onFocusPin: (pin: PinView) => void;
}

const NO_CHOICE = "#424242";
const SHAPE = "M14 35.5C14 35.5 26 21 26 13A12 12 0 0 0 2 13C2 21 14 35.5 14 35.5Z";

/**
 * Pins live in the same transformed container as the image. The anchor is a point without size at x%, y%;
 * the marker undoes the zoom around that point (--jj-record-pins-inverse), so its tip never leaves the spot.
 * Taps and dragging are handled by Viewport, which can tell them from a pan; here only the keyboard.
 */
export const PinLayer = React.memo(function PinLayer(props: Props) {
    const { pins, choices, settings, imageRef, selectedId, debug, t, onSelect, onFocusPin } = props;
    const byValue = React.useMemo(() => new Map(choices.map((c) => [c.value, c])), [choices]);
    return (
        <>
            {pins.map((pin) => {
                const choice = byValue.get(pin[settings.colorBy] ?? NaN);
                const outdated = pin.imageRef !== imageRef;
                const label = [pin.name, choice?.label, outdated ? t("EarlierImage") : ""].filter(Boolean).join(", ");
                return (
                    <div
                        key={pin.id}
                        className={`jj-record-pins-anchor${pin.id === selectedId ? " jj-record-pins-selected" : ""}`}
                        data-x={pin.x}
                        data-y={pin.y}
                        style={{ left: `${pin.x}%`, top: `${pin.y}%` }}
                    >
                        <div
                            className="jj-record-pins-marker"
                            data-pin={pin.id}
                            role="button"
                            tabIndex={0}
                            aria-label={label}
                            title={label}
                            onFocus={() => onFocusPin(pin)}
                            onKeyDown={(e) => {
                                if (e.key !== "Enter" && e.key !== " ") return;
                                e.preventDefault();
                                e.stopPropagation();
                                onSelect(pin.id);
                            }}
                        >
                            <svg width="28" height="36" viewBox="0 0 28 36" aria-hidden="true">
                                {/* A drawn edge: a CSS shadow per pin made zooming with 300 pins stutter. */}
                                <path d={SHAPE} fill="none" stroke="#000" strokeOpacity="0.4" strokeWidth="4" />
                                <path d={SHAPE} fill={choice?.color ?? NO_CHOICE} stroke="#fff" strokeWidth="2" />
                                <circle cx="14" cy="13" r="7.5" fill="#fff" />
                                <text x="14" y="17" textAnchor="middle" fontSize="11" fontWeight="700" fill="#242424">
                                    {outdated ? "!" : (choice?.label.charAt(0).toUpperCase() ?? "")}
                                </text>
                            </svg>
                            {(debug || settings.pinLabels) && (
                                <span className="jj-record-pins-label">
                                    {debug ? `${pin.name}: ${pin.x.toFixed(4)} / ${pin.y.toFixed(4)}` : pin.name}
                                </span>
                            )}
                        </div>
                    </div>
                );
            })}
        </>
    );
});
