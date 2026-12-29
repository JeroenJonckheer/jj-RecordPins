import {
    constrain,
    fit,
    fitScale,
    percentToScreen,
    resize,
    screenToImage,
    screenToPercent,
    screenToPercentClamped,
    Transform,
    workingSize,
    zoomAt,
} from "../RecordPins/geometry/coords";

const portrait = { width: 3072, height: 4096 };
const desktop = { width: 1200, height: 600 };
const phone = { width: 360, height: 500 };

describe("coords", () => {
    it("centres a fitted image", () => {
        const t = fit(desktop, portrait);
        expect(t.scale).toBeCloseTo(600 / 4096);
        expect(t.y).toBeCloseTo(0);
        expect(t.x).toBeCloseTo((1200 - 450) / 2);
    });

    it("round trips percent -> screen -> percent on every screen and zoom level", () => {
        const pin = { x: 12.3456, y: 87.6543 };
        for (const viewport of [desktop, phone]) {
            for (const factor of [1, 2.5, 20]) {
                const t = zoomAt(fit(viewport, portrait), factor, { x: 100, y: 200 }, viewport, portrait, 8);
                const back = screenToPercent(percentToScreen(pin, t, portrait), t, portrait);
                expect(back?.x).toBeCloseTo(pin.x, 3);
                expect(back?.y).toBeCloseTo(pin.y, 3);
            }
        }
    });

    it("rejects points outside the image, accepts the exact corners", () => {
        const t = fit(desktop, portrait);
        expect(screenToPercent({ x: 10, y: 300 }, t, portrait)).toBeNull();
        const unit: Transform = { scale: 1, x: 0, y: 0 };
        expect(screenToPercent({ x: 0, y: 0 }, unit, portrait)).toEqual({ x: 0, y: 0 });
        expect(screenToPercent({ x: 3072, y: 4096 }, unit, portrait)).toEqual({ x: 100, y: 100 });
    });

    it("rounds to four decimals", () => {
        const p = screenToPercent({ x: 1000, y: 1000 }, { scale: 1, x: 0, y: 0 }, portrait);
        expect(p).toEqual({ x: 32.5521, y: 24.4141 });
    });

    it("keeps the anchor in place while zooming", () => {
        const start = zoomAt(fit(desktop, portrait), 4, { x: 600, y: 300 }, desktop, portrait, 8);
        const anchor = { x: 640, y: 280 };
        const before = screenToImage(anchor, start);
        const after = screenToImage(anchor, zoomAt(start, 1.5, anchor, desktop, portrait, 8));
        expect(after.x).toBeCloseTo(before.x, 6);
        expect(after.y).toBeCloseTo(before.y, 6);
    });

    it("limits zoom between fit and the maximum", () => {
        const t = fit(desktop, portrait);
        expect(zoomAt(t, 0.01, { x: 0, y: 0 }, desktop, portrait, 8)).toEqual(t);
        expect(zoomAt(t, 1e6, { x: 600, y: 300 }, desktop, portrait, 8).scale).toBe(8);
    });

    it("keeps the viewport centre on the image when panning far away", () => {
        const t = constrain({ scale: 1, x: 99999, y: -99999 }, desktop, portrait, 8);
        expect(t.x).toBe(600);
        expect(t.y).toBe(300 - 4096);
    });

    it("refits on rotation when fitted, keeps the centre when zoomed", () => {
        expect(resize(fit(phone, portrait), phone, desktop, portrait, 8)).toEqual(fit(desktop, portrait));
        const zoomed = zoomAt(fit(phone, portrait), 6, { x: 200, y: 200 }, phone, portrait, 8);
        const before = screenToImage({ x: 180, y: 250 }, zoomed);
        const after = screenToImage({ x: 600, y: 300 }, resize(zoomed, phone, desktop, portrait, 8));
        expect(after.x).toBeCloseTo(before.x, 6);
        expect(after.y).toBeCloseTo(before.y, 6);
    });

    it("caps the working copy on edge and pixels, never enlarges", () => {
        expect(workingSize({ width: 8064, height: 6048 }, 4096, 16e6)).toEqual({ width: 4096, height: 3072 });
        const square = workingSize({ width: 7000, height: 7000 }, 4096, 16e6);
        expect(square.width * square.height).toBeLessThanOrEqual(16e6);
        expect(workingSize({ width: 800, height: 600 }, 4096, 16e6)).toEqual({ width: 800, height: 600 });
    });

    it("fits small images by enlarging them", () => {
        expect(fitScale(desktop, { width: 100, height: 100 })).toBe(6);
    });

    it("clamps a dragged pin to the image", () => {
        const t = { scale: 1, x: 0, y: 0 };
        expect(screenToPercentClamped({ x: -50, y: 5000 }, t, portrait)).toEqual({ x: 0, y: 100 });
        expect(screenToPercentClamped({ x: 1536, y: 1024 }, t, portrait)).toEqual({ x: 50, y: 25 });
    });
});
