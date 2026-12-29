/** Minimal JPEG header reader: only what is needed to rotate a photo exactly once. */
export interface JpegInfo {
    width: number;
    height: number;
    /** EXIF orientation 1-8, 1 when absent. */
    orientation: number;
}

export function readJpegInfo(buffer: ArrayBuffer): JpegInfo | null {
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
    let orientation = 1;
    let offset = 2;
    while (offset + 9 < view.byteLength) {
        if (view.getUint8(offset) !== 0xff) return null;
        const marker = view.getUint8(offset + 1);
        if (marker === 0xff) {
            offset++;
            continue;
        }
        const length = view.getUint16(offset + 2);
        if (marker === 0xe1) orientation = readOrientation(view, offset + 4, length - 2) ?? orientation;
        // SOF0-SOF15, without DHT (C4), JPG (C8) and DAC (CC)
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
            return { height: view.getUint16(offset + 5), width: view.getUint16(offset + 7), orientation };
        }
        offset += 2 + length;
    }
    return null;
}

function readOrientation(view: DataView, start: number, length: number): number | null {
    if (length < 14 || start + length > view.byteLength || view.getUint32(start) !== 0x45786966) return null;
    const tiff = start + 6;
    const end = start + length;
    const little = view.getUint16(tiff) === 0x4949;
    const ifd = tiff + view.getUint32(tiff + 4, little);
    if (ifd + 2 > end) return null;
    const count = view.getUint16(ifd, little);
    for (let i = 0; i < count; i++) {
        const entry = ifd + 2 + i * 12;
        if (entry + 12 > end) return null;
        if (view.getUint16(entry, little) === 0x0112) {
            const value = view.getUint16(entry + 8, little);
            return value >= 1 && value <= 8 ? value : null;
        }
    }
    return null;
}

/** Inserts an EXIF block with the given orientation right after the JPEG start marker. */
export function withOrientation(jpeg: ArrayBuffer, orientation: number): Uint8Array {
    const exif = [
        0xff,
        0xe1,
        0x00,
        0x22,
        0x45,
        0x78,
        0x69,
        0x66,
        0x00,
        0x00,
        0x4d,
        0x4d,
        0x00,
        0x2a,
        0x00,
        0x00,
        0x00,
        0x08,
        0x00,
        0x01,
        0x01,
        0x12,
        0x00,
        0x03,
        0x00,
        0x00,
        0x00,
        0x01,
        0x00,
        orientation,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
        0x00,
    ];
    const source = new Uint8Array(jpeg);
    const result = new Uint8Array(source.length + exif.length);
    result.set(source.subarray(0, 2), 0);
    result.set(exif, 2);
    result.set(source.subarray(2), 2 + exif.length);
    return result;
}

export const swapsSides = (orientation: number) => orientation >= 5;

/** Canvas matrix that turns the stored pixels upright. w and h are the drawn size before rotation. */
export function orientationMatrix(
    orientation: number,
    w: number,
    h: number
): [number, number, number, number, number, number] {
    switch (orientation) {
        case 2:
            return [-1, 0, 0, 1, w, 0];
        case 3:
            return [-1, 0, 0, -1, w, h];
        case 4:
            return [1, 0, 0, -1, 0, h];
        case 5:
            return [0, 1, 1, 0, 0, 0];
        case 6:
            return [0, 1, -1, 0, h, 0];
        case 7:
            return [0, -1, -1, 0, h, w];
        case 8:
            return [0, -1, 1, 0, 0, w];
        default:
            return [1, 0, 0, 1, 0, 0];
    }
}
