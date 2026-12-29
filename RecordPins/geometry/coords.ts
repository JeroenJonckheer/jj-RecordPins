/** Pure geometry: no DOM, no React. Percentages are 0-100 of the displayed (rotated) image. */
export interface Point {
    x: number;
    y: number;
}
export interface Size {
    width: number;
    height: number;
}
/** screen = image * scale + offset, relative to the top left of the viewport. */
export interface Transform {
    scale: number;
    x: number;
    y: number;
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
/** Four decimals, the precision of the Dataverse columns. */
const round4 = (value: number) => Math.round(value * 10000) / 10000;

export function fitScale(viewport: Size, image: Size): number {
    return Math.min(viewport.width / image.width, viewport.height / image.height);
}

export function fit(viewport: Size, image: Size): Transform {
    const scale = fitScale(viewport, image);
    return {
        scale,
        x: (viewport.width - image.width * scale) / 2,
        y: (viewport.height - image.height * scale) / 2,
    };
}

export function screenToImage(point: Point, t: Transform): Point {
    return { x: (point.x - t.x) / t.scale, y: (point.y - t.y) / t.scale };
}

/** Returns null when the point lies outside the image. */
export function screenToPercent(point: Point, t: Transform, image: Size): Point | null {
    const p = screenToImage(point, t);
    if (p.x < 0 || p.y < 0 || p.x > image.width || p.y > image.height) return null;
    return { x: round4((p.x / image.width) * 100), y: round4((p.y / image.height) * 100) };
}

/** Like screenToPercent, but a point outside the image becomes the nearest point on its edge. */
export function screenToPercentClamped(point: Point, t: Transform, image: Size): Point {
    const p = screenToImage(point, t);
    return {
        x: round4(clamp((p.x / image.width) * 100, 0, 100)),
        y: round4(clamp((p.y / image.height) * 100, 0, 100)),
    };
}

export function percentToScreen(percent: Point, t: Transform, image: Size): Point {
    return {
        x: (percent.x / 100) * image.width * t.scale + t.x,
        y: (percent.y / 100) * image.height * t.scale + t.y,
    };
}

/** Keeps the centre of the viewport on the image; at fit scale the image is centred. */
export function constrain(t: Transform, viewport: Size, image: Size, maxScale: number): Transform {
    const min = fitScale(viewport, image);
    const scale = clamp(t.scale, min, Math.max(min, maxScale));
    if (scale === min) return fit(viewport, image);
    const cx = viewport.width / 2;
    const cy = viewport.height / 2;
    return {
        scale,
        x: clamp(t.x, cx - image.width * scale, cx),
        y: clamp(t.y, cy - image.height * scale, cy),
    };
}

/** Zooms while the image point under `anchor` stays under `anchor`. */
export function zoomAt(
    t: Transform,
    factor: number,
    anchor: Point,
    viewport: Size,
    image: Size,
    maxScale: number
): Transform {
    const min = fitScale(viewport, image);
    const scale = clamp(t.scale * factor, min, Math.max(min, maxScale));
    const p = screenToImage(anchor, t);
    return constrain({ scale, x: anchor.x - p.x * scale, y: anchor.y - p.y * scale }, viewport, image, maxScale);
}

/** After a resize or screen rotation: a fitted image stays fitted, otherwise the centre point stays centred. */
export function resize(t: Transform, from: Size, to: Size, image: Size, maxScale: number): Transform {
    if (t.scale <= fitScale(from, image) * 1.001) return fit(to, image);
    const centre = screenToImage({ x: from.width / 2, y: from.height / 2 }, t);
    return constrain(
        { scale: t.scale, x: to.width / 2 - centre.x * t.scale, y: to.height / 2 - centre.y * t.scale },
        to,
        image,
        maxScale
    );
}

/** Size of the working copy: never larger than the source, the edge cap or the pixel cap. */
export function workingSize(source: Size, maxEdge: number, maxPixels: number): Size {
    const factor = Math.min(
        1,
        maxEdge / Math.max(source.width, source.height),
        Math.sqrt(maxPixels / (source.width * source.height))
    );
    return {
        width: Math.max(1, Math.floor(source.width * factor)),
        height: Math.max(1, Math.floor(source.height * factor)),
    };
}
