import { LocalizedError } from "../RecordPins/services/IDataService";
import { pick, resolveBinding } from "../RecordPins/services/MetadataResolver";

const id = (s: string) => s;

describe("pick", () => {
    it("takes the only candidate without a setting", () => expect(pick(["a"], id, undefined, "E")).toBe("a"));
    it("uses the setting, ignoring case and spaces", () => expect(pick(["a", "b"], id, " B ", "E")).toBe("b"));
    it.each([
        [["a", "b"], undefined, "a, b"],
        [["a"], "wrong", "a"],
        [[], undefined, "-"],
    ])("names the candidates when %j with setting %s is not conclusive", (items, setting, detail) => {
        expect.assertions(2);
        try {
            pick(items, id, setting, "E");
        } catch (e) {
            expect(e).toBeInstanceOf(LocalizedError);
            expect((e as LocalizedError).detail).toBe(detail);
        }
    });
});

type GetJson = Parameters<typeof resolveBinding>[0];
const metadata = (pictureLookups: string[]) =>
    ((path: string) => {
        const relation = (name: string) => ({
            ReferencingAttribute: name.toLowerCase(),
            ReferencingEntityNavigationPropertyName: name,
        });
        if (path.includes("ManyToOne"))
            return Promise.resolve({
                value: path.includes("jj_pinpicture") ? pictureLookups.map(relation) : [relation("jj_Account")],
            });
        if (path.includes("ImageAttribute"))
            return Promise.resolve({ value: [{ LogicalName: "entityimage" }, { LogicalName: "jj_photo" }] });
        return Promise.resolve({ EntitySetName: path.includes("jj_pinpicture") ? "jj_pinpictures" : "accounts" });
    }) as GetJson;

it("uses the image column when the image table is not linked, with the navigation name for the lookup", async () => {
    await expect(resolveBinding(metadata([]), "one", { imageColumn: "jj_photo" })).resolves.toEqual({
        entitySet: "accounts",
        navigationProperty: "jj_Account",
        imageColumn: "jj_photo",
        pictures: undefined,
    });
});

it("uses the image table when it is linked and ignores unclear image columns", async () => {
    await expect(resolveBinding(metadata(["jj_Account"]), "two", {})).resolves.toEqual({
        entitySet: "accounts",
        navigationProperty: "jj_Account",
        imageColumn: undefined,
        pictures: {
            entitySet: "jj_pinpictures",
            lookupColumn: "jj_account",
            navigationProperty: "jj_Account",
        },
    });
});

it("asks for the image column when there is nothing else to go on", async () => {
    await expect(resolveBinding(metadata([]), "three", {})).rejects.toMatchObject({ key: "Error_ImageColumn" });
});
