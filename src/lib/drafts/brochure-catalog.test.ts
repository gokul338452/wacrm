import { describe, expect, it } from "vitest";
import { BROCHURE_CATALOG, findBrochure, type BrochureEntry } from "./brochure-catalog";

const all: [string, BrochureEntry][] = Object.entries(BROCHURE_CATALOG).flatMap(([u, list]) =>
  list.map((e): [string, BrochureEntry] => [u, e]),
);

describe("brochure catalog", () => {
  it("covers only the 7 approved universities", () => {
    expect(Object.keys(BROCHURE_CATALOG)).toEqual([
      "Shoolini University", "GLA University", "Manipal Jaipur", "Sikkim Manipal", "LPU", "Amrita", "Amity University",
    ]);
  });

  it("finds the exact university and course, ignoring case and punctuation", () => {
    expect(findBrochure("Shoolini University", "MBA")).toBe("Shoolini-Online-MBA-Brochure-2026.pdf");
    expect(findBrochure("gla university", "B.Com (Hons)")).toBe("GLA-Online-BCom-Hons-Brochure.pdf");
    expect(findBrochure("Manipal Jaipur", "MCA")).toBe("MUJ-MCA-2026-27.pdf");
    expect(findBrochure("LPU", "MBA Finance")).toBe("brochures/LPU-Online-MBA-Finance-Brochure.pdf");
  });

  it("returns null, for a person to handle, when there is no exact match", () => {
    for (const [university, course] of [
      ["Shoolini University", "MBA Finance"],
      ["Amity University", "MBA"],
      ["Manipal", "MBA"],
      ["Manipal Academy of Higher Education", "MBA"],
      ["Unknown University", "MBA"],
      ["LPU", ""],
      ["", ""],
      ["constructor", "MBA"],
    ]) {
      expect(findBrochure(university, course)).toBeNull();
    }
  });

  it("returns every checked entry, and never one that needs verification", () => {
    for (const [university, e] of all) {
      expect(findBrochure(university, e.course)).toBe(e.needsVerification ? null : e.file);
      if (/older|\bold\b|non-official|program-guide/i.test(e.file)) expect(e.needsVerification).toBe(true);
    }
    expect(all.filter(([, e]) => e.needsVerification)).toHaveLength(16);
  });

  it("holds PDF file names only: no links, and no non-online GLA brochures", () => {
    for (const [, e] of all) {
      expect(e.file).toMatch(/^[\w/-]+\.pdf$/);
      expect(e.file).not.toMatch(/http|drive|Certificate|PG-Diploma/i);
    }
  });
});
