import {
    Button,
    FluentProvider,
    MessageBar,
    MessageBarBody,
    Spinner,
    Switch,
    Theme,
    webLightTheme,
} from "@fluentui/react-components";
import * as React from "react";
import { UNDO_MS } from "../config";
import { Point } from "../geometry/coords";
import { message } from "../services/DataverseDataService";
import {
    Choices,
    COLUMN_PICTURE,
    IDataService,
    LocalizedError,
    ParentRef,
    PinChanges,
    Position,
    Rights,
} from "../services/IDataService";
import { prepareUpload } from "../services/ImageLoader";
import { DebugInfo, measureDeviation } from "./DebugInfo";
import { Gallery } from "./Gallery";
import { Legend } from "./Legend";
import { PinLayer } from "./PinLayer";
import { PinPanel } from "./PinPanel";
import { doneChoice, nextNumber, Person, PinValues, PinView, Settings, titleFrom, Translate } from "./types";
import { useGallery, useWorkingImage } from "./useGallery";
import { Viewport, ViewportHandle } from "./Viewport";

export interface RecordPinsProps {
    service: IDataService;
    parent?: ParentRef;
    /** The signed-in user. */
    me: Person;
    settings: Settings;
    pins: PinView[];
    /** Number of rows without a usable position. They are reported, never dropped silently. */
    unplaced: number;
    /** Text of a dataset error, or empty. */
    datasetError: string;
    /** False while pages are still coming in. */
    complete: boolean;
    /** Changes each time the dataset finished loading. */
    revision: number;
    readOnly: boolean;
    theme?: Theme;
    t: Translate;
    formatDate: (date: Date) => string;
    refresh: () => void;
}

const DRAFT = "draft";
const NO_RIGHTS: Rights = { create: false, write: false, remove: false, addPicture: false, removePicture: false };
const NO_CHOICES: Choices = { status: [], priority: [] };

/**
 * Per parent record, for as long as the app is open. The form does not know about an unsaved pin and offers no way
 * to stop the user from leaving, so the text waits here until the user returns.
 */
const unsaved = new Map<string, { pin: PinView; values: PinValues }>();
const lastPicture = new Map<string, string>();

const offline = () => !navigator.onLine;
/** Browsers report a lost connection as a TypeError with a text of their own. */
const lostConnection = (e: unknown) =>
    offline() || (e instanceof TypeError && /fetch|network|load failed/i.test(e.message));

export function RecordPinsApp(props: RecordPinsProps): React.ReactElement {
    const { service, parent, settings, revision, readOnly, t } = props;
    const [error, setError] = React.useState("");
    const [busy, setBusy] = React.useState("");
    const [debug, setDebug] = React.useState(false);
    const [rights, setRights] = React.useState(NO_RIGHTS);
    const [choices, setChoices] = React.useState(NO_CHOICES);
    const [activeId, setActiveId] = React.useState<string>();
    const [confirmPicture, setConfirmPicture] = React.useState<{ id: string; count: number }>();
    const [isOffline, setOffline] = React.useState(offline);
    /** Goes up when the user, or a returning connection, asks to try again. */
    const [attempt, setAttempt] = React.useState(0);
    /** The pin in the panel. A new pin exists only here until it is saved. */
    const [editing, setEditing] = React.useState<PinView>();
    const [restored, setRestored] = React.useState<PinValues>();
    /** Waiting for a spot: for a new pin, or for the pin that is being moved. */
    const [placing, setPlacing] = React.useState<{ pin?: PinView; crosshair: boolean }>();
    /** What to do once the user agrees to drop unsaved changes. */
    const [pending, setPending] = React.useState<() => void>();
    /** Saved changes the dataset does not show yet; null means deleted. */
    const [overrides, setOverrides] = React.useState<Record<string, PinView | null>>({});
    const [moved, setMoved] = React.useState<{ from: PinView; to: PinView }>();
    const viewport = React.useRef<ViewportHandle>(null);
    const live = React.useRef<HTMLSpanElement>(null);
    const fileInput = React.useRef<HTMLInputElement>(null);
    const lastInput = React.useRef("mouse");
    const dirty = React.useRef(false);
    const typed = React.useRef<PinValues>();
    const isNew = editing?.id === DRAFT;
    const [parentTable, parentId] = [parent?.table, parent?.id];
    const keep = React.useCallback(() => {
        if (!parentId || !editing) return;
        if (dirty.current && typed.current) unsaved.set(parentId, { pin: editing, values: typed.current });
        else unsaved.delete(parentId);
    }, [parentId, editing]);
    const onChange = React.useCallback(
        (values: PinValues, changed: boolean) => {
            typed.current = values;
            dirty.current = changed;
            keep();
        },
        [keep]
    );

    const describe = React.useCallback(
        (e: unknown) =>
            e instanceof LocalizedError
                ? t(e.key).replace("{0}", e.detail)
                : lostConnection(e)
                  ? t("Error_Offline")
                  : t("Error_Generic").replace("{0}", message(e)),
        [t]
    );

    const { gallery, error: galleryError, reload } = useGallery(service, parent, settings, revision);
    const pictures = gallery?.pictures ?? [];
    // A new image is not in the list yet: stay on the current one meanwhile, instead of loading the first.
    const previousId = React.useRef<string>();
    const byId = (id?: string) => pictures.find((p) => p.id === id);
    const active = byId(activeId) ?? byId(previousId.current) ?? pictures[0];
    previousId.current = active?.id;
    const { image, status } = useWorkingImage(service, active, attempt);

    const binding = gallery?.binding;
    React.useEffect(() => {
        if (!parentTable || !binding) return;
        let current = true;
        const run = async () => {
            const options = await service.getChoices();
            if (current) setChoices(options);
            const allowed = await service.getRights(parentTable, binding);
            if (current) setRights(allowed);
        };
        // Without an answer the control stays read-only.
        run().catch((e: unknown) => current && setError(describe(e)));
        return () => {
            current = false;
        };
        // The binding object is new after each refresh; its content only depends on the table.
    }, [service, parentTable, !binding, describe, attempt]);

    // After a failed refresh the dataset still holds the old rows: then what was saved here stays visible.
    React.useEffect(() => {
        if (!props.datasetError) setOverrides({});
    }, [revision]);

    const { refresh } = props;
    const retry = React.useCallback(() => {
        setError("");
        setAttempt((n) => n + 1);
        reload();
        refresh();
    }, [reload, refresh]);
    const latestRetry = React.useRef(retry);
    latestRetry.current = retry;
    React.useEffect(() => {
        const online = () => {
            setOffline(offline());
            if (!offline()) latestRetry.current();
        };
        const leave = (e: BeforeUnloadEvent) => {
            if (dirty.current) e.preventDefault();
        };
        window.addEventListener("online", online);
        window.addEventListener("offline", online);
        window.addEventListener("beforeunload", leave);
        return () => {
            window.removeEventListener("online", online);
            window.removeEventListener("offline", online);
            window.removeEventListener("beforeunload", leave);
        };
    }, []);

    const resetPanel = React.useCallback(() => {
        dirty.current = false;
        setRestored(undefined);
        setPending(undefined);
        setEditing(undefined);
        setPlacing(undefined);
        setError("");
    }, []);
    const closePanel = React.useCallback(() => {
        if (parentId) unsaved.delete(parentId);
        resetPanel();
    }, [parentId, resetPanel]);
    React.useEffect(() => {
        resetPanel();
        setMoved(undefined);
        setConfirmPicture(undefined);
        const waiting = parentId ? unsaved.get(parentId) : undefined;
        setActiveId(waiting ? (waiting.pin.pictureId ?? COLUMN_PICTURE) : lastPicture.get(parentId ?? ""));
        if (!waiting) return;
        setRestored(waiting.values);
        setEditing(waiting.pin);
    }, [parentId, resetPanel]);
    // A pin that moved while its text was not saved yet.
    React.useEffect(keep, [keep]);

    React.useEffect(() => {
        if (!moved) return;
        const timer = window.setTimeout(() => setMoved(undefined), UNDO_MS);
        return () => window.clearTimeout(timer);
    }, [moved]);

    const allPins = React.useMemo(() => {
        const known = new Set(props.pins.map((p) => p.id));
        const merged = props.pins.map((p) => (p.id in overrides ? overrides[p.id] : p));
        const added = Object.keys(overrides)
            .filter((id) => !known.has(id))
            .map((id) => overrides[id]);
        return [...merged, ...added].filter((p): p is PinView => p !== null);
    }, [props.pins, overrides]);
    const activePicture = active?.id;
    const pins = React.useMemo(
        () => allPins.filter((p) => (p.pictureId ?? COLUMN_PICTURE) === activePicture),
        [allPins, activePicture]
    );
    const shown = React.useMemo(
        () => (isNew && (editing.pictureId ?? COLUMN_PICTURE) === activePicture ? [...pins, editing] : pins),
        [pins, editing, isNew, activePicture]
    );
    const counts = new Map<string, number>();
    allPins.forEach((p) => {
        const id = p.pictureId ?? COLUMN_PICTURE;
        counts.set(id, (counts.get(id) ?? 0) + 1);
    });
    const homeless = gallery
        ? allPins.filter((p) => !pictures.some((x) => x.id === (p.pictureId ?? COLUMN_PICTURE)))
        : [];

    const usable = !!image && image.route !== "thumbnail" && !readOnly;
    const can = {
        create: usable && settings.allowCreate && rights.create,
        edit: !readOnly && settings.allowEdit && rights.write,
        move: usable && settings.allowMove && rights.write,
        remove: !readOnly && settings.allowDelete && rights.remove,
        addPicture: !!gallery && !readOnly && settings.allowImages && rights.addPicture,
        removePicture:
            !readOnly && settings.allowImages && rights.removePicture && !!active && active.id !== COLUMN_PICTURE,
    };

    /** Runs the action now, or after the user confirmed that unsaved changes may be dropped. */
    const guard = React.useCallback((action: () => void) => {
        if (dirty.current) setPending(() => action);
        else action();
    }, []);
    const run = async (label: string, action: () => Promise<void>) => {
        setBusy(label);
        setError("");
        try {
            await action();
        } catch (e) {
            setError(describe(e));
        }
        setBusy("");
    };
    const override = (id: string, pin: PinView | null) => setOverrides((all) => ({ ...all, [id]: pin }));

    const select = React.useCallback(
        (id: string) => {
            if (id === DRAFT || id === editing?.id) return;
            const pin = pins.find((p) => p.id === id);
            if (!pin) return;
            guard(() => {
                closePanel();
                setEditing(pin);
            });
        },
        [pins, editing, guard, closePanel]
    );
    const reveal = React.useCallback((pin: PinView) => {
        // A pointer is already on the pin; only the keyboard can reach pins outside the view.
        if (lastInput.current === "keyboard") viewport.current?.reveal(pin);
    }, []);

    // The panel takes room from the image: keep the pin in sight once the new size is known.
    React.useEffect(() => {
        if (!editing) return;
        const timer = window.setTimeout(() => viewport.current?.reveal(editing), 100);
        return () => window.clearTimeout(timer);
    }, [editing]);

    const startPlacing = (pin?: PinView) =>
        guard(() => {
            closePanel();
            setPlacing({ pin, crosshair: lastInput.current !== "mouse" });
        });

    const place = (percent: Point | null) => {
        if (!percent || !placing || !active) return;
        const { pin } = placing;
        setPlacing(undefined);
        if (pin) {
            move(pin, percent);
            return;
        }
        setEditing({
            ...percent,
            id: DRAFT,
            name: t("NewPin"),
            note: "",
            status: choices.status[0]?.value ?? null,
            priority: (choices.priority[1] ?? choices.priority[0])?.value ?? null,
            responsible: null,
            pictureId: active.id === COLUMN_PICTURE ? null : active.id,
            imageRef: active.ref,
            createdOn: null,
            modifiedOn: null,
        });
    };

    const store = (from: PinView, position: Position, offerUndo: boolean) => {
        const to = { ...from, ...position, modifiedOn: new Date() };
        const show = (pin: PinView) => {
            override(from.id, pin);
            // Only the spot: what the user is typing in the panel stays.
            const { x, y, imageRef } = pin;
            setEditing((open) => (open?.id === pin.id ? { ...open, x, y, imageRef } : open));
        };
        show(to);
        setMoved(undefined);
        void run(t("Saving"), async () => {
            try {
                await service.movePin(from.id, position);
            } catch (e) {
                show(from);
                throw e;
            }
            if (offerUndo) setMoved({ from, to });
            props.refresh();
        });
    };
    const move = (pin: PinView, { x, y }: Point) => {
        // Placing it again on this image also settles the "earlier image" mark.
        if (active) store(pin, { x, y, imageRef: active.ref }, true);
    };
    const drop = (id: string, to: Point) => {
        if (id === DRAFT) {
            setEditing((open) => open && { ...open, ...to });
            return;
        }
        const pin = pins.find((p) => p.id === id);
        if (pin) move(pin, to);
    };
    const undo = () => {
        if (!moved) return;
        const { x, y, imageRef } = moved.from;
        store(moved.to, { x, y, imageRef }, false);
    };

    const save = (values: PinValues) => {
        if (!editing || !parent || !binding) return;
        const pin = editing;
        // Not simply the active image: the one the pin was placed on.
        const picture = byId(pin.pictureId ?? COLUMN_PICTURE);
        if (isNew && !picture) {
            setError(t("Error_PictureGone"));
            return;
        }
        void run(t("Saving"), async () => {
            const now = new Date();
            if (isNew && picture) {
                const name = titleFrom(values.note, `Pin ${nextNumber(allPins.map((p) => p.name))}`);
                const created = { ...pin, ...values, name, createdOn: now, modifiedOn: now };
                const id = await service.createPin(parent, binding, picture, created);
                override(id, { ...created, id });
            } else {
                // A title that somebody typed on the full form is kept.
                const automatic = /^Pin \d+$/.test(pin.name) || pin.name === titleFrom(pin.note, pin.name);
                const name = automatic ? titleFrom(values.note, pin.name) : pin.name;
                const next = { ...values, name };
                const keys = (Object.keys(next) as (keyof PinChanges)[]).filter((key) =>
                    key === "responsible" ? next.responsible?.id !== pin.responsible?.id : next[key] !== pin[key]
                );
                const changes = Object.fromEntries(keys.map((key) => [key, next[key]])) as Partial<PinChanges>;
                await service.updatePin(pin.id, changes);
                override(pin.id, { ...(allPins.find((p) => p.id === pin.id) ?? pin), ...changes, modifiedOn: now });
            }
            closePanel();
            props.refresh();
        });
    };
    const remove = () => {
        if (!editing) return;
        const { id } = editing;
        void run(t("Saving"), async () => {
            await service.deletePin(id);
            override(id, null);
            closePanel();
            props.refresh();
        });
    };
    const open = (kind: "pin" | "picture", id: string) =>
        guard(() => {
            closePanel();
            service.openRecord(kind, id).catch((e: unknown) => setError(describe(e)));
        });

    const showPicture = (id: string) => {
        if (id === active?.id) return;
        guard(() => {
            closePanel();
            setConfirmPicture(undefined);
            setActiveId(id);
            if (parentId) lastPicture.set(parentId, id);
        });
    };
    const upload = (files: File[]) => {
        if (!files.length || !parent || !binding) return;
        void run(t("Uploading"), async () => {
            let order = pictures.length;
            let last: string | undefined;
            try {
                for (const file of files) {
                    const name = file.name.replace(/\.[^.]+$/, "") || `${t("Image")} ${order + 1}`;
                    last = await service.addPicture(parent, binding, await prepareUpload(file), name, ++order);
                }
            } finally {
                if (last) setActiveId(last);
                reload();
            }
        });
    };
    const askRemovePicture = (id: string) =>
        guard(() => {
            closePanel();
            // Counted on the server: the view of the subgrid may hide pins that are deleted too.
            void run(t("Loading"), async () => setConfirmPicture({ id, count: await service.countPins(id) }));
        });
    const removePicture = () => {
        if (!confirmPicture) return;
        void run(t("Saving"), async () => {
            await service.deletePicture(confirmPicture.id);
            setConfirmPicture(undefined);
            closePanel();
            setActiveId(undefined);
            reload();
            props.refresh();
        });
    };

    const onView = React.useCallback((scale: number, stage: HTMLElement) => {
        if (live.current)
            live.current.textContent = `zoom ${scale.toFixed(4)} | deviation ${measureDeviation(stage).toFixed(4)} %`;
    }, []);

    const colorChoices = choices[settings.colorBy];
    const warnings = [
        isOffline ? t("Error_Offline") : "",
        editing || (isOffline && error === t("Error_Offline")) ? "" : error,
        gallery && galleryError && !isOffline ? describe(galleryError) : "",
        props.datasetError,
        image?.route === "thumbnail" ? t("Error_Thumbnail") : "",
        props.unplaced ? t("Error_Unplaced").replace("{0}", String(props.unplaced)) : "",
        homeless.length ? t("Error_NoPicture").replace("{0}", String(homeless.length)) : "",
        active && pins.some((p) => p.imageRef !== active.ref) ? t("Warning_OtherImage") : "",
    ].filter(Boolean);

    const empty = !parent
        ? t("Error_NoParent")
        : galleryError && !gallery
          ? describe(galleryError)
          : gallery && !active
            ? t(can.addPicture ? "NoImageYet" : "Error_NoImage")
            : active && !image && status.kind === "error"
              ? describe(status.error)
              : "";
    const percent = status.kind === "loading" && status.percent !== undefined ? ` ${status.percent} %` : "";
    const style = settings.height
        ? ({ "--jj-record-pins-height": `${settings.height}px` } as React.CSSProperties)
        : undefined;

    return (
        <FluentProvider
            theme={props.theme ?? webLightTheme}
            className={`jj-record-pins-root jj-record-pins-size-${settings.pinSize}`}
            style={style}
        >
            {/* FluentProvider drops onPointerDownCapture, so these handlers have their own element. */}
            <div
                onPointerDownCapture={(e: React.PointerEvent) => {
                    lastInput.current = e.pointerType;
                }}
                onKeyDownCapture={(e: React.KeyboardEvent) => {
                    lastInput.current = "keyboard";
                    if (e.key === "Escape") setPlacing(undefined);
                }}
            >
                <div className="jj-record-pins-toolbar">
                    {can.create && !placing && (
                        <Button appearance="primary" disabled={!!busy} onClick={() => startPlacing()}>
                            {t("AddPin")}
                        </Button>
                    )}
                    {placing && (
                        <>
                            <span className="jj-record-pins-hint" role="status">
                                {t(placing.crosshair ? "HintCrosshair" : placing.pin ? "HintMove" : "HintClick")}
                            </span>
                            <Button onClick={() => setPlacing(undefined)}>{t("Cancel")}</Button>
                        </>
                    )}
                    {can.addPicture && !placing && (
                        <>
                            <Button disabled={!!busy} onClick={() => guard(() => fileInput.current?.click())}>
                                {t("AddImage")}
                            </Button>
                            <input
                                ref={fileInput}
                                type="file"
                                accept="image/*"
                                multiple
                                hidden
                                aria-label={t("AddImage")}
                                onChange={(e) => {
                                    const files = Array.from(e.target.files ?? []);
                                    e.target.value = "";
                                    upload(files);
                                }}
                            />
                        </>
                    )}
                    {image && (
                        <span className="jj-record-pins-zoom">
                            <Button
                                aria-label={t("ZoomOut")}
                                title={t("ZoomOut")}
                                onClick={() => viewport.current?.zoom(0.8)}
                            >
                                −
                            </Button>
                            <Button
                                aria-label={t("ZoomIn")}
                                title={t("ZoomIn")}
                                onClick={() => viewport.current?.zoom(1.25)}
                            >
                                +
                            </Button>
                            <Button onClick={() => viewport.current?.fit()}>{t("Fit")}</Button>
                        </span>
                    )}
                    <Button appearance="subtle" onClick={retry}>
                        {t("Refresh")}
                    </Button>
                    {settings.showDebug && (
                        <Switch label="Debug" checked={debug} onChange={(_, data) => setDebug(data.checked)} />
                    )}
                    {(busy || !props.complete) && <Spinner size="tiny" label={busy || undefined} />}
                </div>
                {pictures.length > 0 && binding?.pictures && (
                    <div className="jj-record-pins-pictures">
                        <Gallery
                            pictures={pictures}
                            activeId={active?.id}
                            counts={counts}
                            t={t}
                            onSelect={showPicture}
                        />
                        {active && active.id !== COLUMN_PICTURE && confirmPicture?.id !== active.id && (
                            <span className="jj-record-pins-picture-actions">
                                <Button size="small" appearance="subtle" onClick={() => open("picture", active.id)}>
                                    {t("ImageDetails")}
                                </Button>
                                {can.removePicture && (
                                    <Button
                                        size="small"
                                        appearance="subtle"
                                        disabled={!!busy}
                                        onClick={() => askRemovePicture(active.id)}
                                    >
                                        {t("DeleteImage")}
                                    </Button>
                                )}
                            </span>
                        )}
                    </div>
                )}
                {confirmPicture && confirmPicture.id === active?.id && (
                    <div className="jj-record-pins-confirm jj-record-pins-confirm-bar" role="alert">
                        <span>{t("ConfirmDeleteImage").replace("{0}", String(confirmPicture.count))}</span>
                        <Button appearance="primary" disabled={!!busy} onClick={removePicture}>
                            {t("Delete")}
                        </Button>
                        <Button disabled={!!busy} onClick={() => setConfirmPicture(undefined)}>
                            {t("Cancel")}
                        </Button>
                    </div>
                )}
                {warnings.map((text) => (
                    <MessageBar key={text} intent="warning" layout="multiline">
                        <MessageBarBody>{text}</MessageBarBody>
                    </MessageBar>
                ))}
                <div className={`jj-record-pins-work${editing ? " jj-record-pins-with-panel" : ""}`}>
                    {/* The panel does not depend on the image: whatever happens there, typed text stays. */}
                    {active && image && !empty ? (
                        <div className="jj-record-pins-stage-box">
                            <Viewport
                                ref={viewport}
                                canvas={image.canvas}
                                placing={!!placing}
                                crosshair={!!placing?.crosshair}
                                canDrag={(can.move || isNew) && !busy}
                                selectedId={editing?.id}
                                wheelZoom={settings.wheelZoom}
                                label={t("Viewport")}
                                onPlace={place}
                                onSelect={select}
                                onMove={drop}
                                onView={debug ? onView : undefined}
                            >
                                <PinLayer
                                    pins={shown}
                                    choices={colorChoices}
                                    settings={settings}
                                    imageRef={active.ref}
                                    selectedId={editing?.id ?? placing?.pin?.id}
                                    debug={debug}
                                    t={t}
                                    onSelect={select}
                                    onFocusPin={reveal}
                                />
                            </Viewport>
                            {placing?.crosshair && (
                                <Button
                                    className="jj-record-pins-here"
                                    appearance="primary"
                                    size="large"
                                    onClick={() => place(viewport.current?.centre() ?? null)}
                                >
                                    {t("PlaceHere")}
                                </Button>
                            )}
                            {moved && (
                                <div className="jj-record-pins-toast" role="status">
                                    {t("Moved")}
                                    <Button size="small" onClick={undo}>
                                        {t("Undo")}
                                    </Button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="jj-record-pins-stage-box jj-record-pins-empty" role="status">
                            {empty || <Spinner label={t("Loading") + percent} />}
                        </div>
                    )}
                    {editing && (
                        <PinPanel
                            key={editing.id}
                            pin={editing}
                            isNew={isNew}
                            choices={choices}
                            restored={restored}
                            done={doneChoice(choices.status, settings.doneStatus)}
                            me={props.me}
                            settings={settings}
                            canSave={isNew ? can.create : can.edit}
                            canDelete={can.remove}
                            canMove={can.move}
                            busy={!!busy}
                            error={error}
                            confirmLeave={!!pending}
                            t={t}
                            formatDate={props.formatDate}
                            onChange={onChange}
                            onSave={save}
                            onDelete={remove}
                            onMove={() => startPlacing(editing)}
                            onPickPerson={() =>
                                service.pickPerson().catch((e: unknown) => {
                                    setError(describe(e));
                                    return undefined;
                                })
                            }
                            onClose={() => guard(closePanel)}
                            onOpenForm={() => open("pin", editing.id)}
                            onLeave={() => {
                                const next = pending;
                                closePanel();
                                next?.();
                            }}
                            onStay={() => setPending(undefined)}
                        />
                    )}
                </div>
                {settings.showLegend && image && colorChoices.length > 0 && (
                    <Legend choices={colorChoices} pins={pins} colorBy={settings.colorBy} t={t} />
                )}
                {debug && <DebugInfo live={live} image={image} parent={parent} gallery={gallery} active={active} />}
            </div>
        </FluentProvider>
    );
}
