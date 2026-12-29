/** The only place in the control where the publisher prefix is set (see also product.config.json). */
export const PREFIX = "jj";

export const PIN = {
    table: `${PREFIX}_pin`,
    name: `${PREFIX}_name`,
    x: `${PREFIX}_x`,
    y: `${PREFIX}_y`,
    note: `${PREFIX}_note`,
    status: `${PREFIX}_status`,
    priority: `${PREFIX}_priority`,
    responsible: `${PREFIX}_responsible`,
    picture: `${PREFIX}_picture`,
    imageRef: `${PREFIX}_imageref`,
    created: "createdon",
    modified: "modifiedon",
} as const;
export const PIN_COLUMNS: string[] = Object.keys(PIN)
    .filter((key) => key !== "table")
    .map((key) => PIN[key as keyof typeof PIN]);

/** Navigation names of the lookups that ship with the product; other lookups are read from the metadata. */
export const PIN_NAV = { responsible: `${PREFIX}_Responsible`, picture: `${PREFIX}_Picture` } as const;

/** One row per image. Its lookup to the parent table is made by the maker, like the one on the pin table. */
export const PICTURE = {
    table: `${PREFIX}_pinpicture`,
    id: `${PREFIX}_pinpictureid`,
    name: `${PREFIX}_name`,
    image: `${PREFIX}_image`,
    order: `${PREFIX}_order`,
} as const;

/** Longest edge of the working copy, and a pixel cap below the iOS canvas limit of 16,777,216. */
export const MAX_EDGE = 4096;
export const MAX_PIXELS = 16_000_000;
export const MAX_UPLOAD_BYTES = 30 * 1024 * 1024;

/** Zoom ceiling: CSS pixels per pixel of the working copy. */
export const MAX_SCALE = 8;
export const PAGE_SIZE = 5000;
export const LONG_PRESS_MS = 450;
export const UNDO_MS = 6000;
export const API_PATH = "/api/data/v9.2/";
