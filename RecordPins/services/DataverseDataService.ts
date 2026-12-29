import { Person } from "../components/types";
import { API_PATH, PICTURE, PIN, PIN_NAV } from "../config";
import {
    Binding,
    COLUMN_PICTURE,
    DownloadedImage,
    IDataService,
    LocalizedError,
    ParentRef,
    Picture,
    PinChanges,
    Position,
    Progress,
    Rights,
} from "./IDataService";
import { loadChoices, resolveBinding } from "./MetadataResolver";

/**
 * Members the platform offers at runtime but that are absent from the PCF reference.
 * Every use is feature detected and has a fallback. See the wiki page Architecture.
 */
interface XrmLike {
    Utility?: {
        getGlobalContext?: () => { getClientUrl?: () => string };
        getPageContext?: () => { input?: { entityName?: string; entityId?: string } };
    };
    WebApi?: { online?: { execute?: (request: unknown) => Promise<Response> } };
}
const xrm = () => (window as unknown as { Xrm?: XrmLike }).Xrm;

export const cleanId = (id: string) => id.replace(/[{}]/g, "").toLowerCase();

/** Undefined means: no saved parent record, so placing pins must stay blocked. */
export function findParent(mode: ComponentFramework.Mode): ParentRef | undefined {
    const info = (mode as unknown as { contextInfo?: { entityId?: string; entityTypeName?: string } }).contextInfo;
    if (info?.entityTypeName) {
        // The platform knows the form but there is no id yet: a new record. Do not look further.
        return info.entityId
            ? { table: info.entityTypeName, id: cleanId(info.entityId), source: "mode.contextInfo" }
            : undefined;
    }
    const input = xrm()?.Utility?.getPageContext?.().input;
    return input?.entityName && input.entityId
        ? { table: input.entityName, id: cleanId(input.entityId), source: "Xrm.getPageContext" }
        : undefined;
}

export class DataverseDataService implements IDataService {
    private readonly base: string;

    constructor(
        private readonly webAPI: ComponentFramework.WebApi,
        private readonly utils: ComponentFramework.Utility,
        private readonly navigation: ComponentFramework.Navigation,
        private readonly userId: string
    ) {
        const url = xrm()?.Utility?.getGlobalContext?.().getClientUrl?.() ?? window.location.origin;
        this.base = url.replace(/\/$/, "") + API_PATH;
    }

    private readonly getJson = async <T>(path: string): Promise<T> => {
        const response = await fetch(this.base + path, {
            credentials: "same-origin",
            cache: "no-store",
            headers: { Accept: "application/json", "OData-Version": "4.0", "OData-MaxVersion": "4.0" },
        });
        if (!response.ok) throw new Error(`${response.status} ${await errorText(response)}`);
        return (await response.json()) as T;
    };

    public resolveBinding(parent: ParentRef, settings: { imageColumn?: string; parentLookup?: string }) {
        return resolveBinding(this.getJson, parent.table, settings);
    }

    /**
     * The timestamp is the version of the image; the image id stays the same when the image is replaced.
     * An upload through the file API does not change the row version, so a cached answer may be outdated:
     * read around the cache. Number() because the value exceeds 2^53 and both routes must give the same text.
     */
    public async getPictures(parent: ParentRef, { entitySet, imageColumn, pictures }: Binding): Promise<Picture[]> {
        const result: Picture[] = [];
        const version = (row: Row, column: string) => String(Number(row[`${column}_timestamp`]));
        const thumbnail = (row: Row, column: string) => `data:image/jpeg;base64,${row[column]}`;
        if (imageColumn) {
            const query = `?$select=${imageColumn},${imageColumn}_timestamp`;
            let row: Row;
            try {
                row = await this.getJson<Row>(`${entitySet}(${parent.id})${query}`);
            } catch {
                row = (await this.webAPI.retrieveRecord(parent.table, parent.id, query)) as Row;
            }
            if (row[imageColumn]) {
                result.push({
                    id: COLUMN_PICTURE,
                    name: "",
                    ref: version(row, imageColumn),
                    thumbnail: thumbnail(row, imageColumn),
                    table: parent.table,
                    recordId: parent.id,
                    entitySet,
                    column: imageColumn,
                });
            }
        }
        if (pictures) {
            const { id, name, image, order } = PICTURE;
            const query =
                `?$select=${name},${image},${image}_timestamp&$orderby=${order} asc,createdon asc` +
                `&$filter=_${pictures.lookupColumn}_value eq ${parent.id} and statecode eq 0`;
            let rows: Row[];
            try {
                rows = (await this.getJson<{ value: Row[] }>(pictures.entitySet + query)).value;
            } catch {
                rows = (await this.webAPI.retrieveMultipleRecords(PICTURE.table, query)).entities as Row[];
            }
            for (const row of rows) {
                if (!row[image]) continue;
                const recordId = cleanId(String(row[id]));
                result.push({
                    id: recordId,
                    name: String(row[name] ?? ""),
                    ref: version(row, image),
                    thumbnail: thumbnail(row, image),
                    table: PICTURE.table,
                    recordId,
                    entitySet: pictures.entitySet,
                    column: image,
                });
            }
        }
        return result;
    }

    public async addPicture(
        parent: ParentRef,
        { entitySet, pictures }: Binding,
        image: Blob,
        name: string,
        order: number
    ): Promise<string> {
        if (!pictures) throw new LocalizedError("Error_PictureLookup", "-");
        const created = await this.webAPI.createRecord(PICTURE.table, {
            [PICTURE.name]: name,
            [PICTURE.order]: order,
            [`${pictures.navigationProperty}@odata.bind`]: `/${entitySet}(${parent.id})`,
        });
        const id = createdId(created);
        try {
            const response = await fetch(`${this.base}${pictures.entitySet}(${id})/${PICTURE.image}`, {
                method: "PATCH",
                credentials: "same-origin",
                headers: {
                    "Content-Type": "application/octet-stream",
                    "x-ms-file-name": encodeURIComponent(name) + (image.type === "image/png" ? ".png" : ".jpg"),
                },
                body: image,
            });
            if (!response.ok) throw new Error(`${response.status} ${await errorText(response)}`);
        } catch (e) {
            // Without a connection this fails too; the first error is the one that matters.
            await Promise.resolve(this.webAPI.deleteRecord(PICTURE.table, id)).catch(() => undefined);
            throw e;
        }
        return id;
    }

    public async countPins(pictureId: string): Promise<number> {
        const { EntitySetName } = await this.getJson<{ EntitySetName: string }>(
            `EntityDefinitions(LogicalName='${PIN.table}')?$select=EntitySetName`
        );
        const answer = await this.getJson<{ "@odata.count": number }>(
            `${EntitySetName}?$select=${PIN.name}&$top=1&$count=true&$filter=_${PIN.picture}_value eq ${pictureId}`
        );
        return answer["@odata.count"];
    }

    public async deletePicture(id: string): Promise<void> {
        await this.webAPI.deleteRecord(PICTURE.table, id);
    }

    public async downloadImage(picture: Picture, onProgress: Progress): Promise<DownloadedImage> {
        const failures: string[] = [];
        let thumbnailOnly = false;
        for (const route of [this.viaFetch, this.viaBlocks]) {
            try {
                const image = await route(picture, onProgress);
                if (image) return image;
                thumbnailOnly = true;
                failures.push("empty");
            } catch (e) {
                failures.push(message(e));
            }
        }
        console.warn("[RecordPins] full image not available:", failures.join(" | "));
        // Only when Dataverse says there is no full image. After a lost connection the user must be able to retry.
        const thumbnail = thumbnailOnly && (await this.viaThumbnail(picture));
        if (thumbnail) return thumbnail;
        throw new LocalizedError("Error_Download", failures.join(" | "));
    }

    /** Null when Dataverse answers 204: the column does not store full images. */
    private readonly viaFetch = async (
        { entitySet, recordId, column }: Picture,
        onProgress: Progress
    ): Promise<DownloadedImage | null> => {
        const url = `${this.base}${entitySet}(${recordId})/${column}/$value?size=full`;
        const response = await fetch(url, { credentials: "same-origin", cache: "no-store" });
        if (response.status === 204) return null;
        if (!response.ok) throw new Error(`${response.status} ${await errorText(response)}`);
        const total = Number(response.headers.get("x-ms-file-size") ?? response.headers.get("content-length") ?? 0);
        const type = response.headers.get("mimetype") ?? "image/jpeg";
        if (!response.body) return { blob: await response.blob(), route: "fetch" };
        const reader = response.body.getReader();
        const parts: BlobPart[] = [];
        let loaded = 0;
        for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            parts.push(value as BlobPart);
            loaded += value.length;
            onProgress(loaded, total);
        }
        if (total > 0 && loaded !== total) throw new Error(`incomplete download: ${loaded} of ${total}`);
        return { blob: new Blob(parts, { type }), route: "fetch" };
    };

    /** For hosts where fetch cannot reach the org: the documented block messages through Xrm.WebApi. */
    private readonly viaBlocks = async (
        { table, recordId, column }: Picture,
        onProgress: Progress
    ): Promise<DownloadedImage | null> => {
        const online = xrm()?.WebApi?.online;
        if (!online?.execute) throw new Error("Xrm.WebApi.online.execute not available");
        const run = async <T>(name: string, values: object, types: object): Promise<T> => {
            const metadata = { boundParameter: null, operationName: name, operationType: 0, parameterTypes: types };
            const response = await online.execute!({ ...values, getMetadata: () => metadata });
            return (await response.json()) as T;
        };
        const text = { typeName: "Edm.String", structuralProperty: 1 };
        const start = await run<{ FileSizeInBytes: number; FileContinuationToken: string }>(
            "InitializeFileBlocksDownload",
            { Target: { entityType: table, id: recordId }, FileAttributeName: column },
            { Target: { typeName: "mscrm.crmbaseentity", structuralProperty: 5 }, FileAttributeName: text }
        );
        const block = 4 * 1024 * 1024;
        const parts: BlobPart[] = [];
        for (let offset = 0; offset < start.FileSizeInBytes; offset += block) {
            const { Data } = await run<{ Data: string }>(
                "DownloadBlock",
                { Offset: offset, BlockLength: block, FileContinuationToken: start.FileContinuationToken },
                {
                    Offset: { typeName: "Edm.Int64", structuralProperty: 1 },
                    BlockLength: { typeName: "Edm.Int64", structuralProperty: 1 },
                    FileContinuationToken: text,
                }
            );
            parts.push(fromBase64(Data));
            onProgress(Math.min(offset + block, start.FileSizeInBytes), start.FileSizeInBytes);
        }
        return parts.length ? { blob: new Blob(parts), route: "blocks" } : null;
    };

    private async viaThumbnail({ table, recordId, column }: Picture): Promise<DownloadedImage | null> {
        const row = (await this.webAPI.retrieveRecord(table, recordId, `?$select=${column}`)) as Row;
        const data = row[column];
        return data ? { blob: new Blob([fromBase64(String(data))]), route: "thumbnail" } : null;
    }

    public async createPin(
        parent: ParentRef,
        { entitySet, navigationProperty }: Binding,
        picture: Picture,
        pin: PinChanges & Position
    ): Promise<string> {
        const { responsible, ...rest } = columns(pin);
        const created = await this.webAPI.createRecord(PIN.table, {
            ...rest,
            ...(pin.responsible ? responsible : {}),
            ...position(pin),
            ...(picture.id === COLUMN_PICTURE
                ? {}
                : { [`${PIN_NAV.picture}@odata.bind`]: `/${picture.entitySet}(${picture.recordId})` }),
            [`${navigationProperty}@odata.bind`]: `/${entitySet}(${parent.id})`,
        });
        return createdId(created);
    }

    public async movePin(id: string, to: Position): Promise<void> {
        await this.webAPI.updateRecord(PIN.table, id, position(to));
    }

    public async pickPerson(): Promise<Person | undefined> {
        const [found] = (await this.utils.lookupObjects({
            allowMultiSelect: false,
            defaultEntityType: "systemuser",
            entityTypes: ["systemuser"],
        })) as (ComponentFramework.LookupValue | undefined)[];
        return found && { id: cleanId(found.id), name: found.name ?? "" };
    }

    public async updatePin(id: string, changes: Partial<PinChanges>): Promise<void> {
        await this.webAPI.updateRecord(PIN.table, id, changedColumns(changes));
    }

    public async deletePin(id: string): Promise<void> {
        await this.webAPI.deleteRecord(PIN.table, id);
    }

    public async openRecord(kind: "pin" | "picture", id: string): Promise<void> {
        await this.navigation.openForm({ entityName: kind === "pin" ? PIN.table : PICTURE.table, entityId: id });
    }

    public getChoices() {
        return loadChoices(this.getJson);
    }

    /**
     * Asks the server, because the client keeps an old list of privileges: right after the import of this
     * product hasEntityPrivilege says that even an administrator may not use the new tables.
     */
    private async privileges(tables: string[]): Promise<(table: string, privilege: Privilege) => boolean> {
        // Also needed for hasEntityPrivilege, which answers false for a table whose metadata was never loaded.
        const metadata = await Promise.all(tables.map((table) => this.utils.getEntityMetadata(table)));
        try {
            const known = metadata.map((m) => (m as unknown as { Privileges: PrivilegeInfo[] }).Privileges);
            const names = JSON.stringify(known.flatMap((list) => list.map((p) => p.Name)));
            const { RolePrivileges } = await this.getJson<{ RolePrivileges: { PrivilegeName: string }[] }>(
                `systemusers(${cleanId(this.userId)})/Microsoft.Dynamics.CRM.RetrieveUserSetOfPrivilegesByNames` +
                    `(PrivilegeNames=@p)?@p=${encodeURIComponent(names)}`
            );
            const held = new Set(RolePrivileges.map((p) => p.PrivilegeName.toLowerCase()));
            return (table, privilege) =>
                known[tables.indexOf(table)].some(
                    (p) => p.PrivilegeType === (privilege as number) && held.has(p.Name.toLowerCase())
                );
        } catch (e) {
            console.warn("[RecordPins] privileges from the client cache:", message(e));
            const BASIC = 0;
            return (table, privilege) => this.utils.hasEntityPrivilege(table, privilege, BASIC);
        }
    }

    public async getRights(parentTable: string, { pictures }: Binding): Promise<Rights> {
        const can = await this.privileges([PIN.table, PICTURE.table, parentTable]);
        const [CREATE, WRITE, DELETE, APPEND, APPEND_TO] = [1, 3, 4, 7, 8] as const;
        return {
            create:
                can(PIN.table, CREATE) &&
                can(PIN.table, APPEND) &&
                can(parentTable, APPEND_TO) &&
                (!pictures || can(PICTURE.table, APPEND_TO)),
            write: can(PIN.table, WRITE),
            remove: can(PIN.table, DELETE),
            addPicture:
                !!pictures &&
                can(PICTURE.table, CREATE) &&
                can(PICTURE.table, WRITE) &&
                can(PICTURE.table, APPEND) &&
                can(parentTable, APPEND_TO),
            removePicture: !!pictures && can(PICTURE.table, DELETE),
        };
    }
}

type Privilege = 1 | 3 | 4 | 7 | 8;
interface PrivilegeInfo {
    Name: string;
    PrivilegeType: number;
}
type Row = Record<string, string | number | null>;

/** The responsible is kept apart: null clears a lookup on update, but is not wanted on create. */
const columns = (pin: Partial<PinChanges>) => ({
    [PIN.name]: pin.name,
    [PIN.note]: pin.note,
    [PIN.status]: pin.status,
    [PIN.priority]: pin.priority,
    responsible: {
        [`${PIN_NAV.responsible}@odata.bind`]: pin.responsible ? `/systemusers(${pin.responsible.id})` : null,
    } as Record<string, string | null>,
});
function changedColumns(changes: Partial<PinChanges>) {
    const { responsible, ...rest } = columns(changes);
    const values = Object.entries(rest).filter(([, value]) => value !== undefined);
    return { ...Object.fromEntries(values), ...(changes.responsible === undefined ? {} : responsible) };
}
const position = ({ x, y, imageRef }: Position) => ({ [PIN.x]: x, [PIN.y]: y, [PIN.imageRef]: imageRef });

/** Typed as a lookup; at runtime the id is a string or an object with a guid. */
function createdId(created: ComponentFramework.LookupValue): string {
    const id = created.id as unknown as string | { guid: string };
    return cleanId(typeof id === "string" ? id : id.guid);
}

function fromBase64(data: string): BlobPart {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
}

async function errorText(response: Response): Promise<string> {
    const body = await response.text();
    try {
        return (JSON.parse(body) as { error: { message: string } }).error.message;
    } catch {
        return body.slice(0, 200);
    }
}

export function message(e: unknown): string {
    return typeof e === "object" && e !== null && "message" in e
        ? String((e as { message: unknown }).message)
        : String(e);
}
