/** What jsdom lacks and the control needs. Skipped for the tests that run in plain Node. */
if (typeof window !== "undefined") {
    class NoResizeObserver {
        observe() {}
        unobserve() {}
        disconnect() {}
    }
    Object.assign(window, { ResizeObserver: NoResizeObserver });
    Object.assign(HTMLElement.prototype, { setPointerCapture: () => undefined });
    // The image area is 1000 x 500 on screen; the test image has the same size, so 10 px is 1 % wide.
    Object.defineProperty(HTMLElement.prototype, "clientWidth", { value: 1000 });
    Object.defineProperty(HTMLElement.prototype, "clientHeight", { value: 500 });
}
export {};
