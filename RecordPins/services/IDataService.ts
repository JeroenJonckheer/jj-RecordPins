import { Choice, Person, PinValues } from "../components/types";

export interface ParentRef {
    table: string;
    id: string;
    /** How the parent was found; shown in the debug view. */
    source: string;
}

export interface Relation {
    entitySet: string;
    lookupColumn: string;
    navigationProperty: string;
}

/** Everything the control derives about the parent table, so the maker does not have to configure it. */
export interface Binding {
    entitySet: string;
    navigationProperty: string;
    /** Image column on the parent table, when used. */
    imageColumn?: string;
    /** Set when the image table has a lookup to the parent table: any number of images per record. */
    pictures?: Relation;
}

/** One image that pins can be placed on. */
export interface Picture {
    /** Row id, or COLUMN_PICTURE for the image column of the parent record. */
    id: string;
    name: string;
    /** Version of the image: changes when the image is replaced. */
    ref: string;
    /** Data URL of the 144 px version. */
    thumbnail: string;
    table: string;
    recordId: string;
    entitySet: string;
    column: string;
}
export const COLUMN_PICTURE = "column";

export interface PinChanges extends PinValues {
    name: string;
}
export interface Position {
    x: number;
    y: number;
    imageRef: string;
}

/** What the security roles allow. Dataverse still has the last word on every save. */
export interface Rights {
    create: boolean;
    write: boolean;
    remove: boolean;
    addPicture: boolean;
    removePicture: boolean;
}

export interface Choices {
    status: Choice[];
    priority: Choice[];
}

export interface DownloadedImage {
    blob: Blob;
    /** "fetch" and "blocks" give the full image, "thumbnail" is the 144 px version. */
    route: "fetch" | "blocks" | "thumbnail" | "mock";
}

export type Progress = (loaded: number, total: number) => void;

export interface IDataService {
    resolveBinding(parent: ParentRef, settings: { imageColumn?: string; parentLookup?: string }): Promise<Binding>;
    getPictures(parent: ParentRef, binding: Binding): Promise<Picture[]>;
    downloadImage(picture: Picture, onProgress: Progress): Promise<DownloadedImage>;
    /** Creates the row and uploads the image. Leaves nothing behind when the upload fails. */
    addPicture(parent: ParentRef, binding: Binding, image: Blob, name: string, order: number): Promise<string>;
    /** All pins on the image, also those the current view leaves out. */
    countPins(pictureId: string): Promise<number>;
    /** Dataverse deletes the pins of the image too. */
    deletePicture(id: string): Promise<void>;
    createPin(parent: ParentRef, binding: Binding, picture: Picture, pin: PinChanges & Position): Promise<string>;
    /** Send only what changed, so the work of a colleague on the other fields stays. */
    updatePin(id: string, changes: Partial<PinChanges>): Promise<void>;
    movePin(id: string, position: Position): Promise<void>;
    deletePin(id: string): Promise<void>;
    openRecord(kind: "pin" | "picture", id: string): Promise<void>;
    /** Undefined when the user cancels. */
    pickPerson(): Promise<Person | undefined>;
    getRights(parentTable: string, binding: Binding): Promise<Rights>;
    getChoices(): Promise<Choices>;
}

/** Error whose text comes from the resource files. */
export class LocalizedError extends Error {
    constructor(
        public readonly key: string,
        public readonly detail = ""
    ) {
        super(`${key} ${detail}`);
        Object.setPrototypeOf(this, LocalizedError.prototype);
    }
}
