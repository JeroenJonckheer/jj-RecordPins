import * as React from "react";
import { Picture } from "../services/IDataService";
import { Translate } from "./types";

interface Props {
    pictures: Picture[];
    activeId?: string;
    counts: Map<string, number>;
    t: Translate;
    onSelect: (id: string) => void;
}

/** The images of this record. One click shows an image with its own pins. */
export function Gallery({ pictures, activeId, counts, t, onSelect }: Props): React.ReactElement {
    return (
        <div className="jj-record-pins-gallery" role="group" aria-label={t("Images")}>
            {pictures.map((picture, i) => {
                const name = picture.name || `${t("Image")} ${i + 1}`;
                const count = counts.get(picture.id) ?? 0;
                return (
                    <button
                        key={picture.id}
                        type="button"
                        className="jj-record-pins-thumb"
                        aria-pressed={picture.id === activeId}
                        aria-label={`${name}, ${t("PinCount").replace("{0}", String(count))}`}
                        title={name}
                        onClick={() => onSelect(picture.id)}
                    >
                        <img src={picture.thumbnail} alt="" draggable={false} />
                        <span className="jj-record-pins-thumb-name">{name}</span>
                        {count > 0 && <span className="jj-record-pins-count">{count}</span>}
                    </button>
                );
            })}
        </div>
    );
}
