import { Choice } from "../components/types";
import { PICTURE, PIN } from "../config";
import { Binding, Choices, LocalizedError } from "./IDataService";

interface Relationship {
    ReferencingAttribute: string;
    ReferencingEntityNavigationPropertyName: string;
}
export type GetJson = <T>(path: string) => Promise<T>;

/** Picks the one candidate, or the configured one. Exported for tests. */
export function pick<T>(items: T[], name: (item: T) => string, setting: string | undefined, error: string): T {
    const wanted = setting?.trim().toLowerCase();
    const matches = wanted ? items.filter((item) => name(item).toLowerCase() === wanted) : items;
    if (matches.length === 1) return matches[0];
    throw new LocalizedError(error, items.map(name).join(", ") || "-");
}

/** Accessible on white and with white; used for options without a colour in the metadata. */
const PALETTE = ["#C50F1F", "#8A5A00", "#0E700E", "#0F6CBD", "#7A3E9D", "#5C2E00"];

interface PicklistMetadata {
    OptionSet: {
        Options: { Value: number; Color: string | null; Label: { UserLocalizedLabel: { Label: string } | null } }[];
    };
}

let choices: Promise<Choices> | undefined;
export function loadChoices(getJson: GetJson): Promise<Choices> {
    const read = async (column: string): Promise<Choice[]> => {
        const { OptionSet } = await getJson<PicklistMetadata>(
            `EntityDefinitions(LogicalName='${PIN.table}')/Attributes(LogicalName='${column}')` +
                `/Microsoft.Dynamics.CRM.PicklistAttributeMetadata?$select=LogicalName&$expand=OptionSet($select=Options)`
        );
        return OptionSet.Options.map((o, i) => ({
            value: o.Value,
            label: o.Label.UserLocalizedLabel?.Label ?? String(o.Value),
            color: o.Color ?? PALETTE[i % PALETTE.length],
        }));
    };
    choices ??= Promise.all([read(PIN.status), read(PIN.priority)]).then(([status, priority]) => ({
        status,
        priority,
    }));
    choices.catch(() => (choices = undefined));
    return choices;
}

const cache = new Map<string, Promise<Binding>>();

export function resolveBinding(
    getJson: GetJson,
    table: string,
    settings: { imageColumn?: string; parentLookup?: string }
): Promise<Binding> {
    const key = [table, settings.imageColumn, settings.parentLookup].join("|");
    let result = cache.get(key);
    if (!result) {
        result = load(getJson, table, settings);
        cache.set(key, result);
        result.catch(() => cache.delete(key));
    }
    return result;
}

async function load(
    getJson: GetJson,
    table: string,
    settings: { imageColumn?: string; parentLookup?: string }
): Promise<Binding> {
    const relations = (from: string) =>
        getJson<{ value: Relationship[] }>(
            `EntityDefinitions(LogicalName='${from}')/ManyToOneRelationships` +
                `?$select=ReferencingAttribute,ReferencingEntityNavigationPropertyName` +
                `&$filter=ReferencedEntity eq '${table}' and IsCustomRelationship eq true`
        );
    const entitySet = (name: string) =>
        getJson<{ EntitySetName: string }>(`EntityDefinitions(LogicalName='${name}')?$select=EntitySetName`);
    const [parent, pictureTable, fromPin, fromPicture, images] = await Promise.all([
        entitySet(table),
        entitySet(PICTURE.table),
        relations(PIN.table),
        relations(PICTURE.table),
        getJson<{ value: { LogicalName: string }[] }>(
            `EntityDefinitions(LogicalName='${table}')/Attributes/Microsoft.Dynamics.CRM.ImageAttributeMetadata` +
                `?$select=LogicalName`
        ),
    ]);
    const lookupName = (r: Relationship) => r.ReferencingAttribute;
    const relationship = pick(fromPin.value, lookupName, settings.parentLookup, "Error_ParentLookup");
    const several = fromPicture.value.length > 0;
    const picture = several
        ? pick(
              fromPicture.value,
              lookupName,
              fromPicture.value.length > 1 ? relationship.ReferencingAttribute : undefined,
              "Error_PictureLookup"
          )
        : undefined;
    // With the image table in use, the image column only takes part when the maker asks for it.
    const useColumn = !several || !!settings.imageColumn?.trim();
    return {
        entitySet: parent.EntitySetName,
        navigationProperty: relationship.ReferencingEntityNavigationPropertyName,
        imageColumn: useColumn
            ? pick(images.value, (i) => i.LogicalName, settings.imageColumn, "Error_ImageColumn").LogicalName
            : undefined,
        pictures: picture && {
            entitySet: pictureTable.EntitySetName,
            lookupColumn: picture.ReferencingAttribute,
            navigationProperty: picture.ReferencingEntityNavigationPropertyName,
        },
    };
}
