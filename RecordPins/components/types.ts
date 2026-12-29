export interface Choice {
    value: number;
    label: string;
    color: string;
}

export interface Person {
    id: string;
    name: string;
}

/** What the user edits in the panel. */
export interface PinValues {
    note: string;
    status: number | null;
    priority: number | null;
    responsible: Person | null;
}

export interface PinView extends PinValues {
    id: string;
    name: string;
    x: number;
    y: number;
    /** Null for pins on the image column of the parent table. */
    pictureId: string | null;
    imageRef: string;
    createdOn: Date | null;
    modifiedOn: Date | null;
}

export interface Settings {
    imageColumn?: string;
    parentLookup?: string;
    colorBy: "status" | "priority";
    pinSize: "small" | "medium" | "large";
    pinLabels: boolean;
    showPriority: boolean;
    showResponsible: boolean;
    showDates: boolean;
    showLegend: boolean;
    allowImages: boolean;
    allowCreate: boolean;
    allowEdit: boolean;
    allowMove: boolean;
    allowDelete: boolean;
    /** False: the wheel scrolls the form and zooms only with Ctrl. */
    wheelZoom: boolean;
    /** Height of the image area in pixels; undefined follows the window. */
    height?: number;
    /** Value of the status that closes a pin; undefined: the last one. */
    doneStatus?: number;
    showDebug: boolean;
}

/** Reads a text from the resource files. */
export type Translate = (key: string) => string;

/** The status that closes a pin: the configured one, or else the last in the list. */
export function doneChoice(status: Choice[], configured?: number): Choice | undefined {
    if (configured !== undefined) return status.find((s) => s.value === configured);
    return status.length > 1 ? status[status.length - 1] : undefined;
}

/** First number after the highest "Pin {n}", so that a deleted pin does not lead to two pins with one name. */
export function nextNumber(names: string[]): number {
    return 1 + Math.max(0, ...names.map((name) => Number(/^Pin (\d+)$/.exec(name)?.[1] ?? 0)));
}

const TITLE_LENGTH = 60;

/** Title of a pin: the start of the first line of the note, or "Pin {n}". */
export function titleFrom(note: string, fallback: string): string {
    const line = note.trim().split(/\r?\n/)[0].trim();
    if (!line) return fallback;
    return line.length > TITLE_LENGTH ? `${line.slice(0, TITLE_LENGTH - 1).trimEnd()}…` : line;
}
