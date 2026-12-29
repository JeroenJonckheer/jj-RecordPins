import { Person, PinView } from "../components/types";
import { Binding, Choices, DownloadedImage, IDataService, Picture, PinChanges, Position, Rights } from "./IDataService";

/** Local test harness only: drawn floor plans and pins in memory. Open with #300 for a load test. */
export class MockDataService implements IDataService {
    public pins: PinView[] = [];
    protected readonly pictures: Picture[] = [];
    private readonly blobs = new Map<string, Blob>();
    private count = 0;

    constructor(private readonly changed: () => void) {
        this.pin("floor-1", 25, 25, "Centre of room 1", 0);
        this.pin("floor-1", 75, 75, "Centre of room 4", 2);
        this.pin("floor-2", 50, 50, "Centre of floor 2", 1);
        const extra = Number(window.location.hash.slice(1)) || 0;
        for (let i = 0; i < extra; i++) this.pin("floor-1", (i * 37.7) % 100, (i * 61.3) % 100, `Load ${i}`, i % 3);
    }

    protected pin(pictureId: string, x: number, y: number, note: string, status: number) {
        const now = new Date();
        const id = `m${++this.count}`;
        const rest = { priority: 1, responsible: null, imageRef: "1", createdOn: now, modifiedOn: now };
        this.pins.push({ id, name: note, pictureId, x, y, note, status, ...rest });
    }

    protected async store(id: string, name: string, blob: Blob) {
        const canvas = document.createElement("canvas");
        [canvas.width, canvas.height] = [144, 96];
        const bitmap = await createImageBitmap(blob);
        canvas.getContext("2d")!.drawImage(bitmap, 0, 0, 144, 96);
        this.blobs.set(id, blob);
        const place = { table: "mock", recordId: id, entitySet: "mocks", column: "mock" };
        this.pictures.push({ id, name, ref: "1", thumbnail: canvas.toDataURL(), ...place });
    }

    public resolveBinding(): Promise<Binding> {
        const names = { entitySet: "mocks", lookupColumn: "mock_parent", navigationProperty: "mock_Parent" };
        return Promise.resolve({ ...names, pictures: names });
    }

    public async getPictures(): Promise<Picture[]> {
        if (!this.blobs.size) {
            await this.store("floor-1", "Floor 1", await drawFloor(4));
            await this.store("floor-2", "Floor 2", await drawFloor(1));
        }
        return [...this.pictures];
    }

    public downloadImage(picture: Picture): Promise<DownloadedImage> {
        return Promise.resolve({ blob: this.blobs.get(picture.id)!, route: "mock" });
    }

    public async addPicture(_parent: unknown, _binding: unknown, image: Blob, name: string): Promise<string> {
        const id = `picture-${++this.count}`;
        await this.store(id, name, image);
        return id;
    }

    public countPins(id: string): Promise<number> {
        return Promise.resolve(this.pins.filter((p) => p.pictureId === id).length);
    }

    public deletePicture(id: string): Promise<void> {
        const index = this.pictures.findIndex((p) => p.id === id);
        this.pictures.splice(index, 1);
        this.pins = this.pins.filter((p) => p.pictureId !== id);
        return this.done();
    }

    public async createPin(_p: unknown, _b: unknown, picture: Picture, pin: PinChanges & Position): Promise<string> {
        const id = `m${++this.count}`;
        this.pins.push({ ...pin, id, pictureId: picture.id, createdOn: new Date(), modifiedOn: new Date() });
        await this.done();
        return id;
    }

    private change(id: string, values: Partial<PinView>): Promise<void> {
        this.pins = this.pins.map((p) => (p.id === id ? { ...p, ...values, modifiedOn: new Date() } : p));
        return this.done();
    }
    public updatePin(id: string, changes: Partial<PinChanges>): Promise<void> {
        return this.change(id, changes);
    }
    public movePin(id: string, { x, y, imageRef }: Position): Promise<void> {
        return this.change(id, { x, y, imageRef });
    }

    public deletePin(id: string): Promise<void> {
        this.pins = this.pins.filter((p) => p.id !== id);
        return this.done();
    }

    public openRecord(kind: string, id: string): Promise<void> {
        console.info("[RecordPins] open", kind, id);
        return Promise.resolve();
    }

    public pickPerson(): Promise<Person> {
        return Promise.resolve({ id: "u1", name: "Sam Tester" });
    }

    public getRights(): Promise<Rights> {
        return Promise.resolve({ create: true, write: true, remove: true, addPicture: true, removePicture: true });
    }

    public getChoices(): Promise<Choices> {
        return Promise.resolve({
            status: [
                { value: 0, label: "Open", color: "#C50F1F" },
                { value: 1, label: "In progress", color: "#8A5A00" },
                { value: 2, label: "Resolved", color: "#0E700E" },
            ],
            priority: [
                { value: 0, label: "Low", color: "#0F6CBD" },
                { value: 1, label: "Normal", color: "#616161" },
                { value: 2, label: "High", color: "#8A5A00" },
            ],
        });
    }

    private done(): Promise<void> {
        this.changed();
        return Promise.resolve();
    }
}

async function drawFloor(rooms: number): Promise<Blob> {
    const canvas = document.createElement("canvas");
    [canvas.width, canvas.height] = [1600, 1000];
    const c = canvas.getContext("2d")!;
    c.fillStyle = "#fff";
    c.fillRect(0, 0, 1600, 1000);
    c.fillStyle = "#000";
    c.lineWidth = 8;
    c.font = "48px sans-serif";
    const [w, h] = rooms === 1 ? [1600, 1000] : [800, 500];
    for (let i = 0; i < rooms; i++) {
        const [x, y] = [(i % 2) * w, Math.floor(i / 2) * h];
        c.strokeRect(x + 4, y + 4, w - 8, h - 8);
        c.fillText(`Room ${i + 1}`, x + 40, y + 80);
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    return blob!;
}
