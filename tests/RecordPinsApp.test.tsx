/** @jest-environment jsdom */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import * as React from "react";
import { RecordPinsApp, RecordPinsProps } from "../RecordPins/components/RecordPinsApp";
import { PinView, Settings } from "../RecordPins/components/types";
import { Binding, IDataService, Picture } from "../RecordPins/services/IDataService";

jest.mock("../RecordPins/services/ImageLoader", () => ({
    loadImage: async (_key: string, download: () => Promise<unknown>) => {
        await download();
        const canvas = document.createElement("canvas");
        [canvas.width, canvas.height] = [1000, 500];
        return { canvas, original: { width: 1000, height: 500 }, bytes: 1, orientation: 1, route: "fetch" };
    },
    prepareUpload: (file: Blob) => Promise.resolve(file),
}));

const names = { entitySet: "parents", lookupColumn: "parent", navigationProperty: "Parent" };
const binding: Binding = { ...names, pictures: names };
const picture = (id: string): Picture => ({
    id,
    name: id,
    ref: "1",
    thumbnail: "data:,",
    table: "picture",
    recordId: id,
    entitySet: "pictures",
    column: "image",
});
const pin = (id: string, more: Partial<PinView> = {}): PinView => ({
    id,
    name: id,
    x: 50,
    y: 50,
    note: "Leak",
    status: 0,
    priority: 1,
    responsible: null,
    pictureId: "front",
    imageRef: "1",
    createdOn: null,
    modifiedOn: null,
    ...more,
});
const settings: Settings = {
    colorBy: "status",
    pinSize: "medium",
    pinLabels: false,
    showPriority: true,
    showResponsible: true,
    showDates: true,
    showLegend: false,
    allowImages: true,
    allowCreate: true,
    allowEdit: true,
    allowMove: true,
    allowDelete: true,
    wheelZoom: true,
    showDebug: false,
};

function makeService() {
    const all = { create: true, write: true, remove: true, addPicture: true, removePicture: true };
    return {
        resolveBinding: jest.fn().mockResolvedValue(binding),
        getPictures: jest.fn().mockResolvedValue([picture("front"), picture("back")]),
        downloadImage: jest.fn().mockResolvedValue({}),
        addPicture: jest.fn().mockResolvedValue("new"),
        countPins: jest.fn().mockResolvedValue(7),
        deletePicture: jest.fn().mockResolvedValue(undefined),
        createPin: jest.fn().mockResolvedValue("created"),
        updatePin: jest.fn().mockResolvedValue(undefined),
        movePin: jest.fn().mockResolvedValue(undefined),
        deletePin: jest.fn().mockResolvedValue(undefined),
        openRecord: jest.fn().mockResolvedValue(undefined),
        pickPerson: jest.fn().mockResolvedValue(undefined),
        getRights: jest.fn().mockResolvedValue(all),
        getChoices: jest.fn().mockResolvedValue({
            status: ["Open", "Busy", "Resolved"].map((label, value) => ({ label, value, color: "#000" })),
            priority: ["Low", "Normal"].map((label, value) => ({ label, value, color: "#000" })),
        }),
    };
}

let parents = 0;
let service: ReturnType<typeof makeService>;
let props: RecordPinsProps;
beforeEach(() => {
    service = makeService();
    props = {
        service: service as unknown as IDataService,
        // A new record per test: unsaved text is remembered per record.
        parent: { table: "parent", id: `p${++parents}`, source: "test" },
        me: { id: "u1", name: "Sam" },
        settings,
        pins: [pin("a"), pin("b", { pictureId: "back" })],
        unplaced: 0,
        datasetError: "",
        complete: true,
        revision: 1,
        readOnly: false,
        t: (key) => key,
        formatDate: String,
        refresh: jest.fn(),
    };
});
afterEach(cleanup);

const button = (name: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name });
const note = () => screen.getByRole<HTMLTextAreaElement>("textbox");
const type = (value: string) => fireEvent.change(note(), { target: { value } });
const marker = (id: string) => document.querySelector<HTMLElement>(`[data-pin="${id}"]`)!;

/** jsdom has no PointerEvent: a mouse event with the two extra fields does the same job. */
function pointer(kind: string, target: Element, x: number, y: number, pointerType = "mouse") {
    const event = new MouseEvent(kind, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 });
    Object.assign(event, { pointerId: 1, pointerType });
    act(() => void target.dispatchEvent(event));
}
const drag = (id: string, dx: number, dy: number, pointerType = "mouse") => {
    pointer("pointerdown", marker(id), 500, 250, pointerType);
    const area = screen.getByRole("group", { name: "Viewport" });
    pointer("pointermove", area, 500 + dx, 250 + dy, pointerType);
    pointer("pointerup", area, 500 + dx, 250 + dy, pointerType);
};
async function start() {
    const view = render(<RecordPinsApp {...props} />);
    await waitFor(() => button("AddPin"));
    // The first frame puts the image on its place.
    await act(() => new Promise((resolve) => setTimeout(resolve, 40)));
    return view;
}
async function open(id = "a") {
    const view = await start();
    fireEvent.keyDown(marker(id), { key: "Enter" });
    return view;
}
async function draft() {
    const view = await start();
    pointer("pointerdown", button("AddPin"), 0, 0);
    fireEvent.click(button("AddPin"));
    const area = screen.getByRole("group", { name: "Viewport" });
    pointer("pointerdown", area, 250, 100);
    pointer("pointerup", area, 250, 100);
    return view;
}

describe("typed text is never lost silently", () => {
    it("asks before Cancel drops a new pin", async () => {
        await draft();
        type("Crack in the weld");
        fireEvent.click(button("Cancel"));
        expect(note().value).toBe("Crack in the weld");
        fireEvent.click(button("Discard"));
        expect(screen.queryByRole("textbox")).toBeNull();
    });
    it("keeps the panel when a refresh fails", async () => {
        const view = await open();
        type("Half a sentence");
        service.getPictures.mockRejectedValue(new TypeError("Failed to fetch"));
        view.rerender(<RecordPinsApp {...props} revision={2} />);
        await screen.findByText("Error_Offline");
        expect(note().value).toBe("Half a sentence");
    });
    it("restores the text after the form was left and opened again", async () => {
        const view = await open();
        type("Not saved");
        view.unmount();
        await start();
        expect(note().value).toBe("Not saved");
        screen.getByText("Restored");
        fireEvent.click(button("Save"));
        await waitFor(() => expect(screen.queryByRole("textbox")).toBeNull());
        expect(service.updatePin).toHaveBeenCalledWith("a", { note: "Not saved" });
    });
    it("keeps the text when saving fails", async () => {
        await open();
        type("Again");
        service.updatePin.mockRejectedValue(new TypeError("Failed to fetch"));
        fireEvent.click(button("Save"));
        await screen.findByText("Error_Offline");
        expect(note().value).toBe("Again");
    });
});

describe("trying again", () => {
    it("downloads the image again after a failure", async () => {
        service.downloadImage.mockRejectedValueOnce(new Error("broken"));
        render(<RecordPinsApp {...props} />);
        await screen.findByText("Error_Generic");
        fireEvent.click(button("Refresh"));
        await waitFor(() => button("AddPin"));
        expect(service.downloadImage).toHaveBeenCalledTimes(2);
    });
    it("asks for the rights again after a failure", async () => {
        service.getRights.mockRejectedValueOnce(new Error("broken"));
        render(<RecordPinsApp {...props} />);
        await screen.findByText("Error_Generic");
        expect(screen.queryByRole("button", { name: "AddPin" })).toBeNull();
        fireEvent.click(button("Refresh"));
        await waitFor(() => button("AddPin"));
    });
});

describe("saving", () => {
    it("sends only what changed", async () => {
        await open();
        fireEvent.click(screen.getByRole("radio", { name: "Busy" }));
        fireEvent.click(button("Save"));
        await waitFor(() => expect(service.updatePin).toHaveBeenCalledWith("a", { status: 1 }));
    });
    it("closes a pin with one button", async () => {
        await open();
        fireEvent.click(button("Resolved"));
        await waitFor(() => expect(service.updatePin).toHaveBeenCalledWith("a", { status: 2 }));
    });
    it("assigns the pin to the user with one button", async () => {
        await open();
        fireEvent.click(button("Me"));
        fireEvent.click(button("Save"));
        await waitFor(() => expect(service.updatePin).toHaveBeenCalledWith("a", { responsible: props.me }));
    });
    it("does not move the focus to the note of an existing pin", async () => {
        await open();
        expect(document.activeElement).not.toBe(note());
    });
});

describe("moving a pin", () => {
    it("follows the mouse at once", async () => {
        await start();
        drag("a", 100, 50);
        await waitFor(() => expect(service.movePin).toHaveBeenCalledTimes(1));
        const [id, to] = service.movePin.mock.calls[0] as [string, { x: number; y: number }];
        expect([id, to.x, to.y].map((v) => (typeof v === "number" ? Math.round(v) : v))).toEqual(["a", 60, 60]);
        await screen.findByText("Undo");
    });
    it("opens the pin instead when the mouse hardly moved", async () => {
        await start();
        drag("a", 2, 1);
        expect(service.movePin).not.toHaveBeenCalled();
        note();
    });
    it("does not follow a quick swipe with a finger", async () => {
        await start();
        drag("a", 100, 50, "touch");
        expect(service.movePin).not.toHaveBeenCalled();
    });
    it("follows a finger at once when the pin is selected, and keeps the typed text", async () => {
        await open();
        type("Typing");
        drag("a", 100, 50, "touch");
        await waitFor(() => expect(service.movePin).toHaveBeenCalledTimes(1));
        expect(note().value).toBe("Typing");
    });
    it("moves a new pin before it is saved", async () => {
        await draft();
        type("New");
        drag("draft", 100, 0);
        expect(service.movePin).not.toHaveBeenCalled();
        fireEvent.click(button("Save"));
        await waitFor(() => expect(service.createPin).toHaveBeenCalledTimes(1));
        const created = (service.createPin.mock.calls[0] as unknown[])[3] as PinView;
        expect([Math.round(created.x), created.note]).toEqual([35, "New"]);
    });
    it("stays put when moving is switched off", async () => {
        props.settings = { ...settings, allowMove: false };
        await start();
        drag("a", 100, 50);
        expect(service.movePin).not.toHaveBeenCalled();
    });
});

it("counts the pins on the server before an image is deleted", async () => {
    props.t = (key) => (key === "ConfirmDeleteImage" ? "{0} pins" : key);
    await start();
    fireEvent.click(button("DeleteImage"));
    await screen.findByText("7 pins");
    fireEvent.click(button("Delete"));
    await waitFor(() => expect(service.deletePicture).toHaveBeenCalledWith("front"));
});
