import * as React from "react";
import { Binding, IDataService, ParentRef, Picture } from "../services/IDataService";
import { loadImage, WorkingImage } from "../services/ImageLoader";
import { Settings } from "./types";

export interface GalleryState {
    parentId: string;
    binding: Binding;
    pictures: Picture[];
}
export type LoadStatus = { kind: "loading"; percent?: number } | { kind: "ready" } | { kind: "error"; error: unknown };

/** Finds the images of the parent record; checks again whenever `revision` changes. */
export function useGallery(
    service: IDataService,
    parent: ParentRef | undefined,
    settings: Settings,
    revision: number
): { gallery?: GalleryState; error: unknown; reload: () => void } {
    const [gallery, setGallery] = React.useState<GalleryState>();
    const [error, setError] = React.useState<unknown>();
    const [tick, setTick] = React.useState(0);
    const [parentTable, parentId] = [parent?.table, parent?.id];
    const { imageColumn, parentLookup } = settings;
    React.useEffect(() => {
        if (!parentTable || !parentId) return;
        let current = true;
        const ref: ParentRef = { table: parentTable, id: parentId, source: "" };
        const run = async () => {
            const binding = await service.resolveBinding(ref, { imageColumn, parentLookup });
            const pictures = await service.getPictures(ref, binding);
            if (!current) return;
            setGallery({ parentId, binding, pictures });
            setError(undefined);
        };
        run().catch((e: unknown) => current && setError(e));
        return () => {
            current = false;
        };
    }, [service, parentTable, parentId, imageColumn, parentLookup, revision, tick]);
    const reload = React.useCallback(() => setTick((n) => n + 1), []);
    // Never offer the images of the previous record while the next one loads.
    return { gallery: gallery?.parentId === parentId ? gallery : undefined, error, reload };
}

/** Loads the full image of the active picture. A new `attempt` tries again after a failure. */
export function useWorkingImage(
    service: IDataService,
    picture: Picture | undefined,
    attempt: number
): { image?: WorkingImage; status: LoadStatus } {
    const key = picture && `${picture.recordId}|${picture.column}|${picture.ref}`;
    const [loaded, setLoaded] = React.useState<{ key: string; image: WorkingImage }>();
    const [status, setStatus] = React.useState<LoadStatus>({ kind: "loading" });
    const loadedKey = React.useRef<string>();
    const latest = React.useRef(picture);
    latest.current = picture;
    React.useEffect(() => {
        const target = latest.current;
        if (!target || !key) return;
        if (loadedKey.current === key) {
            setStatus({ kind: "ready" });
            return;
        }
        let current = true;
        setStatus({ kind: "loading" });
        loadImage(key, () =>
            service.downloadImage(target, (done, total) => {
                if (current && total) setStatus({ kind: "loading", percent: Math.round((done / total) * 100) });
            })
        )
            .then((image) => {
                if (!current) return undefined;
                loadedKey.current = key;
                setLoaded({ key, image });
                setStatus({ kind: "ready" });
                return undefined;
            })
            .catch((error: unknown) => current && setStatus({ kind: "error", error }));
        return () => {
            current = false;
        };
    }, [service, key, attempt]);
    return { image: loaded && loaded.key === key ? loaded.image : undefined, status };
}
