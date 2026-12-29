import * as React from "react";
import { ParentRef, Picture } from "../services/IDataService";
import { WorkingImage } from "../services/ImageLoader";
import { GalleryState } from "./useGallery";

/** Independent check: compares where the browser really painted each anchor with the stored percentages. */
export function measureDeviation(stage: HTMLElement): number {
    const box = stage.querySelector("canvas")?.getBoundingClientRect();
    if (!box?.width) return 0;
    let worst = 0;
    stage.querySelectorAll<HTMLElement>(".jj-record-pins-anchor").forEach((anchor) => {
        const { left, top } = anchor.getBoundingClientRect();
        const dx = ((left - box.left) / box.width) * 100 - Number(anchor.dataset.x);
        const dy = ((top - box.top) / box.height) * 100 - Number(anchor.dataset.y);
        worst = Math.max(worst, Math.abs(dx), Math.abs(dy));
    });
    return worst;
}

interface Props {
    /** Filled directly while the user zooms and pans. */
    live: React.RefObject<HTMLSpanElement>;
    image?: WorkingImage;
    parent?: ParentRef;
    gallery?: GalleryState;
    active?: Picture;
}

/** Technical values for testing on devices; not translated on purpose. */
export function DebugInfo({ live, image, parent, gallery, active }: Props): React.ReactElement {
    const lines = [
        image &&
            `image ${image.original.width} x ${image.original.height}, ${(image.bytes / 1048576).toFixed(1)} MB, EXIF ${image.orientation}` +
                ` -> working copy ${image.canvas.width} x ${image.canvas.height}`,
        image &&
            `download ${image.downloadMs} ms via ${image.route} | decode ${image.decodeMs} ms via ${image.decoder}`,
        parent && `parent ${parent.table} ${parent.id} via ${parent.source}`,
        gallery && `bind ${gallery.binding.navigationProperty} | images ${gallery.pictures.length}`,
        active && `imageref ${active.ref}`,
        `screen ${window.innerWidth} x ${window.innerHeight} @ ${window.devicePixelRatio}`,
    ];
    return (
        <pre className="jj-record-pins-debug">
            <span ref={live} />
            {"\n" + lines.filter(Boolean).join("\n")}
        </pre>
    );
}
