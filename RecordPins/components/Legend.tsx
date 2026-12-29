import * as React from "react";
import { Choice, PinView, Translate } from "./types";

interface Props {
    choices: Choice[];
    pins: PinView[];
    colorBy: "status" | "priority";
    t: Translate;
}

/** Explains colour and letter of the pins, with the number of pins on this image. */
export function Legend({ choices, pins, colorBy, t }: Props): React.ReactElement {
    return (
        <ul className="jj-record-pins-legend" aria-label={t("Legend")}>
            {choices.map(({ value, label, color }) => (
                <li key={value}>
                    <span className="jj-record-pins-badge" style={{ background: color }} aria-hidden="true">
                        {label.charAt(0).toUpperCase()}
                    </span>
                    {label} ({pins.filter((p) => p[colorBy] === value).length})
                </li>
            ))}
        </ul>
    );
}
