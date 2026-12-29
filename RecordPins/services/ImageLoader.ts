import { MAX_EDGE, MAX_PIXELS, MAX_UPLOAD_BYTES } from "../config";
import { Size, workingSize } from "../geometry/coords";
import { DownloadedImage, LocalizedError } from "./IDataService";
import { orientationMatrix, readJpegInfo, swapsSides, withOrientation } from "./exif";

export interface WorkingImage {
    canvas: HTMLCanvasElement;
    /** Upright size of the original, before scaling down. */
    original: Size;
    bytes: number;
    orientation: number;
    decoder: "createImageBitmap" | "img";
    route: DownloadedImage["route"];
    downloadMs: number;
    decodeMs: number;
}

interface Decoded {
    source: CanvasImageSource;
    width: number;
    height: number;
    release: () => void;
}
type Decoder = (blob: Blob) => Promise<Decoded>;

const viaBitmap: Decoder = async (blob) => {
    const bitmap = await createImageBitmap(blob, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
};

const viaImg: Decoder = async (blob) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    try {
        await new Promise<void>((resolve, reject) => {
            img.onload = () => resolve();
            img.onerror = () => reject(new LocalizedError("Error_Decode"));
            img.src = url;
        });
    } catch (e) {
        URL.revokeObjectURL(url);
        throw e;
    }
    const release = () => {
        img.src = "";
        URL.revokeObjectURL(url);
    };
    return { source: img, width: img.naturalWidth, height: img.naturalHeight, release };
};

/**
 * Does this decoder apply EXIF rotation itself? Measured once with a 2 x 1 photo marked "rotate 90 degrees",
 * because browsers and web views differ. If it does not, the canvas matrix rotates. Never both.
 */
const probes = new Map<Decoder, Promise<boolean>>();
function rotatesItself(decoder: Decoder): Promise<boolean> {
    let probe = probes.get(decoder);
    if (!probe) {
        probe = (async () => {
            const canvas = document.createElement("canvas");
            canvas.width = 2;
            canvas.height = 1;
            canvas.getContext("2d")?.fillRect(0, 0, 2, 1);
            const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg"));
            if (!jpeg) throw new Error("toBlob failed");
            const rotated = withOrientation(await jpeg.arrayBuffer(), 6);
            const decoded = await decoder(new Blob([rotated as BlobPart], { type: "image/jpeg" }));
            const result = decoded.height === 2;
            decoded.release();
            return result;
        })();
        probes.set(decoder, probe);
        probe.catch(() => probes.delete(decoder));
    }
    return probe;
}

async function draw(
    blob: Blob,
    decoder: Decoder,
    orientation: number
): Promise<{ canvas: HTMLCanvasElement; original: Size }> {
    const rotate = orientation > 1 && !(await rotatesItself(decoder)) ? orientation : 1;
    const decoded = await decoder(blob);
    try {
        const { width, height } = decoded;
        if (!width || !height) throw new LocalizedError("Error_Decode");
        const size = workingSize(decoded, MAX_EDGE, MAX_PIXELS);
        const swap = swapsSides(rotate);
        const canvas = document.createElement("canvas");
        canvas.width = swap ? size.height : size.width;
        canvas.height = swap ? size.width : size.height;
        const context = canvas.getContext("2d");
        if (!context) throw new LocalizedError("Error_Decode");
        context.imageSmoothingQuality = "high";
        context.setTransform(...orientationMatrix(rotate, size.width, size.height));
        context.drawImage(decoded.source, 0, 0, size.width, size.height);
        return { canvas, original: swap ? { width: height, height: width } : { width, height } };
    } finally {
        decoded.release();
    }
}

async function decode(image: DownloadedImage, downloadMs: number): Promise<WorkingImage> {
    const start = performance.now();
    // The header is enough; EXIF with a thumbnail stays below 64 KB, several blocks may precede it.
    const info = readJpegInfo(await image.blob.slice(0, 512 * 1024).arrayBuffer());
    const orientation = info?.orientation ?? 1;
    let decoder: WorkingImage["decoder"] = "createImageBitmap";
    let result;
    try {
        result = await draw(image.blob, viaBitmap, orientation);
    } catch {
        decoder = "img";
        result = await draw(image.blob, viaImg, orientation);
    }
    return {
        ...result,
        bytes: image.blob.size,
        orientation,
        decoder,
        route: image.route,
        downloadMs,
        decodeMs: Math.round(performance.now() - start),
    };
}

/** Working copies of this session, newest last. Two is enough to switch tabs and saves phone memory. */
const cache = new Map<string, Promise<WorkingImage>>();
const CACHE_SIZE = 2;

export function loadImage(key: string, download: () => Promise<DownloadedImage>): Promise<WorkingImage> {
    let entry = cache.get(key);
    cache.delete(key);
    if (!entry) {
        entry = (async () => {
            const start = performance.now();
            const image = await download();
            return decode(image, Math.round(performance.now() - start));
        })();
        entry.catch(() => cache.delete(key));
    }
    cache.set(key, entry);
    while (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value!);
    return entry;
}

const ACCEPTED = ["image/jpeg", "image/png", "image/gif", "image/bmp"];

/**
 * Dataverse takes JPEG, PNG, GIF and BMP up to 30 MB. Those go up untouched. Anything else the browser can
 * open, such as HEIC on an iPhone or WebP, becomes an upright JPEG.
 */
export async function prepareUpload(file: Blob): Promise<Blob> {
    if (ACCEPTED.includes(file.type) && file.size <= MAX_UPLOAD_BYTES) return file;
    const { canvas } = await decode({ blob: file, route: "fetch" }, 0);
    const jpeg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!jpeg) throw new LocalizedError("Error_Decode");
    return jpeg;
}
