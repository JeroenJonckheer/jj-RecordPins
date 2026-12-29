import { Theme } from "@fluentui/react-components";
import * as React from "react";
import { RecordPinsApp } from "./components/RecordPinsApp";
import { PinView, Settings, Translate } from "./components/types";
import { PAGE_SIZE, PIN, PIN_COLUMNS } from "./config";
import { IInputs, IOutputs } from "./generated/ManifestTypes";
import { cleanId, DataverseDataService, findParent } from "./services/DataverseDataService";
import { IDataService } from "./services/IDataService";
import { MockDataService } from "./services/MockDataService";

type DataSet = ComponentFramework.PropertyTypes.DataSet;

/** Lifecycle glue only: reads the dataset, picks the data service, renders the app. */
export class RecordPins implements ComponentFramework.ReactControl<IInputs, IOutputs> {
    private service: IDataService;
    private mock?: MockDataService;
    private refresh: () => void;
    private translate: Translate;
    private prepared = false;
    private revision = 0;
    private wasLoading = true;
    /** Row count at the last page request; prevents asking forever when a page adds nothing. */
    private requestedAt = -1;

    public init(context: ComponentFramework.Context<IInputs>, notifyOutputChanged: () => void): void {
        this.translate = (key) => context.resources.getString(key);
        if (["localhost", "127.0.0.1"].includes(window.location.hostname)) {
            this.mock = new MockDataService(notifyOutputChanged);
            this.service = this.mock;
        } else {
            this.service = new DataverseDataService(
                context.webAPI,
                context.utils,
                context.navigation,
                context.userSettings.userId
            );
        }
    }

    public updateView(context: ComponentFramework.Context<IInputs>): React.ReactElement {
        const { pins: dataset } = context.parameters;
        this.refresh = () => {
            this.requestedAt = -1;
            // Not every host reports loading = true first; make sure the next complete view counts as new.
            this.wasLoading = true;
            dataset.refresh();
        };
        const complete = this.mock ? true : this.loadEverything(dataset);
        if (complete && this.wasLoading) this.revision++;
        this.wasLoading = !complete;

        const rows = this.mock
            ? [...this.mock.pins]
            : dataset.sortedRecordIds.map((id) => toPin(id, dataset.records[id]));
        const placed = rows.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
        const stuck = complete && !this.mock && dataset.paging.hasNextPage;
        return React.createElement(RecordPinsApp, {
            service: this.service,
            parent: this.mock ? { table: "mock", id: "mock", source: "mock" } : findParent(context.mode),
            me: this.mock
                ? { id: "u1", name: "Sam Tester" }
                : { id: cleanId(context.userSettings.userId), name: context.userSettings.userName },
            settings: toSettings(context.parameters),
            pins: placed,
            unplaced: complete ? rows.length - placed.length : 0,
            datasetError: dataset.error ? dataset.errorMessage : stuck ? this.translate("Error_Incomplete") : "",
            complete,
            revision: this.revision,
            readOnly: context.mode.isControlDisabled,
            theme: context.fluentDesignLanguage?.tokenTheme as Theme | undefined,
            t: this.translate,
            formatDate: (date: Date) => context.formatting.formatDateShort(date, true),
            refresh: this.refresh,
        });
    }

    /** Requests missing columns and all pages. Returns true when there is nothing left to wait for. */
    private loadEverything(dataset: DataSet): boolean {
        if (dataset.loading) return false;
        if (dataset.error) return true;
        if (!this.prepared) {
            this.prepared = true;
            const present = new Set(dataset.columns.map((c) => c.name));
            PIN_COLUMNS.filter((name) => !present.has(name)).forEach((name) => dataset.addColumn?.(name));
            dataset.paging.setPageSize(PAGE_SIZE);
            dataset.refresh();
            return false;
        }
        const count = dataset.sortedRecordIds.length;
        if (dataset.paging.hasNextPage && count !== this.requestedAt) {
            this.requestedAt = count;
            dataset.paging.loadNextPage();
            return false;
        }
        return true;
    }

    public getOutputs(): IOutputs {
        return {};
    }

    public destroy(): void {
        // React unmounts the tree; Viewport removes its own listeners.
    }
}

/** Every setting has a default, so a control that was configured with an older version keeps working. */
function toSettings(p: IInputs): Settings {
    const on = (property: { raw: string | null } | undefined, standard = true) =>
        property?.raw ? property.raw === "yes" : standard;
    const text = (property: { raw: string | null } | undefined) => {
        const value = property?.raw?.trim();
        return value === "" ? undefined : value;
    };
    const height = p.height?.raw ?? 0;
    return {
        imageColumn: text(p.imageColumn),
        parentLookup: text(p.parentLookup),
        colorBy: p.colorBy?.raw === "priority" ? "priority" : "status",
        pinSize: p.pinSize?.raw ?? "medium",
        pinLabels: on(p.pinLabels, false),
        showPriority: on(p.showPriority),
        showResponsible: on(p.showResponsible),
        showDates: on(p.showDates),
        showLegend: on(p.showLegend),
        allowImages: on(p.allowImages),
        allowCreate: on(p.allowCreate),
        allowEdit: on(p.allowEdit),
        allowMove: on(p.allowMove),
        allowDelete: on(p.allowDelete),
        wheelZoom: on(p.wheelZoom),
        height: height > 0 ? Math.max(200, height) : undefined,
        doneStatus: p.doneStatus?.raw ?? undefined,
        showDebug: on(p.showDebug, false),
    };
}

function toPin(id: string, record: ComponentFramework.PropertyHelper.DataSetApi.EntityRecord): PinView {
    const number = (column: string) => {
        const value = record.getValue(column) as number | string | null | undefined;
        return value === null || value === undefined || value === "" ? NaN : Number(value);
    };
    const text = (column: string) => (record.getValue(column) as string | null) ?? "";
    const choice = (column: string) => {
        const value = number(column);
        return Number.isFinite(value) ? value : null;
    };
    const lookup = (column: string) => {
        const value = record.getValue(column) as unknown as { id: string | { guid: string }; name?: string } | null;
        if (!value?.id) return null;
        return { id: cleanId(typeof value.id === "string" ? value.id : value.id.guid), name: value.name ?? "" };
    };
    const date = (column: string) => {
        const value = record.getValue(column) as Date | string | number | null;
        return value ? new Date(value) : null;
    };
    return {
        id,
        name: text(PIN.name),
        x: number(PIN.x),
        y: number(PIN.y),
        note: text(PIN.note),
        status: choice(PIN.status),
        priority: choice(PIN.priority),
        responsible: lookup(PIN.responsible),
        pictureId: lookup(PIN.picture)?.id ?? null,
        imageRef: text(PIN.imageRef),
        createdOn: date(PIN.created),
        modifiedOn: date(PIN.modified),
    };
}
