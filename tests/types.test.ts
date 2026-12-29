import { doneChoice, nextNumber, titleFrom } from "../RecordPins/components/types";

it("uses the first line of the note", () => expect(titleFrom("  Weld damaged \nmore", "Pin 1")).toBe("Weld damaged"));
it("falls back without a note", () => expect(titleFrom("  \n ", "Pin 3")).toBe("Pin 3"));
it("shortens long notes", () => {
    const title = titleFrom("a".repeat(200), "Pin 1");
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
});

describe("doneChoice", () => {
    const status = ["Open", "Resolved", "Rejected"].map((label, value) => ({ label, value, color: "" }));
    it("takes the last status", () => expect(doneChoice(status)?.label).toBe("Rejected"));
    it("takes the configured status", () => expect(doneChoice(status, 1)?.label).toBe("Resolved"));
    it("offers nothing for an unknown status", () => expect(doneChoice(status, 9)).toBeUndefined());
});
it("numbers after the highest pin", () => expect(nextNumber(["Pin 3", "Leak", "Pin 2"])).toBe(4));
