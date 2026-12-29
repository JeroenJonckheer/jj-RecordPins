/*
 * Author: Jeroen Jonckheer
 * Choreography of the README demo: add a pin on the crack, zoom in, move a pin, close it, switch image.
 * One screenshot per step of the cursor gives an even frame rate, whatever the speed of the machine.
 */
import { expect, Locator, Page, test } from "@playwright/test";
import * as fs from "fs";

const FRAMES = "demo-output/frames";
let shot = 0;
let at = { x: 540, y: 60 };

async function frame(page: Page, count = 1) {
    for (let i = 0; i < count; i++) await page.screenshot({ path: `${FRAMES}/${String(shot++).padStart(4, "0")}.png` });
}
async function glide(page: Page, x: number, y: number, steps = 9) {
    const from = at;
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        const eased = t * t * (3 - 2 * t);
        await page.mouse.move(from.x + (x - from.x) * eased, from.y + (y - from.y) * eased);
        await frame(page);
    }
    at = { x, y };
}
async function centre(target: Locator) {
    const box = (await target.boundingBox())!;
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}
async function click(page: Page, target: Locator) {
    const { x, y } = await centre(target);
    await glide(page, x, y);
    await page.mouse.down();
    await frame(page);
    await page.mouse.up();
    await page.waitForTimeout(200);
    await frame(page, 3);
}
/** Screen position of a spot on the image. */
async function spot(page: Page, x: number, y: number) {
    const box = (await page.locator("canvas.jj-record-pins-image").boundingBox())!;
    return { x: box.x + (box.width * x) / 100, y: box.y + (box.height * y) / 100 };
}

test("record pins demo", async ({ page }) => {
    fs.rmSync(FRAMES, { recursive: true, force: true });
    fs.mkdirSync(FRAMES, { recursive: true });
    await page.goto("/harness/index.html");
    const pins = page.locator("[data-pin]");
    await expect(pins).toHaveCount(2);
    await page.mouse.move(at.x, at.y);
    await page.waitForTimeout(300);
    await frame(page, 8);

    // A new pin, exactly on the crack.
    await click(page, page.getByRole("button", { name: "Add pin" }));
    const crack = await spot(page, 41.3, 46.8);
    await glide(page, crack.x, crack.y, 12);
    await page.mouse.down();
    await page.mouse.up();
    await page.waitForTimeout(250);
    await frame(page, 3);
    const text = "Crack in the housing";
    for (let i = 0; i < text.length; i += 2) {
        await page.keyboard.type(text.slice(i, i + 2));
        await frame(page);
    }
    await frame(page, 3);
    await click(page, page.getByRole("button", { name: "Me", exact: true }));
    await page.screenshot({ path: "media/screenshot.png" });
    await click(page, page.getByRole("button", { name: "Save" }));
    await expect(pins).toHaveCount(3);
    await frame(page, 6);

    // Zoom in: the pin stays on its spot.
    const near = await spot(page, 41.3, 46.8);
    await glide(page, near.x, near.y + 6);
    for (let i = 0; i < 12; i++) {
        await page.mouse.wheel(0, -60);
        await page.waitForTimeout(40);
        await frame(page);
    }
    await frame(page, 8);
    await click(page, page.getByRole("button", { name: "Fit" }));

    // Drag a pin to another spot.
    const plate = page.locator('[data-pin][aria-label^="Type plate"]');
    const from = await centre(plate);
    await glide(page, from.x, from.y);
    await page.mouse.down();
    const to = await spot(page, 70.5, 44.5);
    await glide(page, to.x, to.y - 18, 12);
    await page.mouse.up();
    await page.waitForTimeout(150);
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible();
    await frame(page, 10);

    // Close it with one button.
    await click(page, plate);
    await frame(page, 4);
    await click(page, page.getByRole("button", { name: "Resolved", exact: true }));
    await frame(page, 8);

    // The next image of the same record.
    await click(page, page.getByRole("button", { name: /^Pump room/ }));
    await page.waitForTimeout(300);
    await expect(pins).toHaveCount(1);
    await frame(page, 14);
});
