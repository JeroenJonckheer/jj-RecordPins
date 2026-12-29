import { orientationMatrix, readJpegInfo, withOrientation } from "../RecordPins/services/exif";

/** SOI + SOF0 for a 4032 x 3024 image + padding */
const plain = new Uint8Array([
    0xff, 0xd8, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x0b, 0xd0, 0x0f, 0xc0, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
]).buffer;

it("reads size and defaults to orientation 1", () => {
    expect(readJpegInfo(plain)).toEqual({ width: 4032, height: 3024, orientation: 1 });
});

it.each([1, 2, 3, 4, 5, 6, 7, 8])("reads orientation %i", (orientation) => {
    expect(readJpegInfo(withOrientation(plain, orientation).buffer as ArrayBuffer)).toEqual({
        width: 4032,
        height: 3024,
        orientation,
    });
});

it("returns null for something that is not a JPEG", () => {
    expect(readJpegInfo(new Uint8Array(32).buffer)).toBeNull();
});

it.each([1, 2, 3, 4, 5, 6, 7, 8])("matrix %i maps the image exactly onto the upright canvas", (orientation) => {
    const [w, h] = [40, 30];
    const [a, b, c, d, e, f] = orientationMatrix(orientation, w, h);
    const corners = [
        [0, 0],
        [w, 0],
        [0, h],
        [w, h],
    ].map(([x, y]) => [a * x + c * y + e, b * x + d * y + f]);
    const xs = corners.map((p) => p[0]);
    const ys = corners.map((p) => p[1]);
    const upright = orientation >= 5 ? [h, w] : [w, h];
    expect([Math.min(...xs), Math.min(...ys)]).toEqual([0, 0]);
    expect([Math.max(...xs), Math.max(...ys)]).toEqual(upright);
});

it("orientation 6 puts the stored left edge on top", () => {
    const [a, b, c, d, e, f] = orientationMatrix(6, 40, 30);
    // stored bottom left (0,30) becomes the upright top left
    expect([c * 30 + e + a * 0, d * 30 + f + b * 0]).toEqual([0, 0]);
});
