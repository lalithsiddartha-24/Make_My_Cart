import { describe, expect, it } from "vitest";

import { ShoppingRequirementsSchema, emptyRequirements, validateForSearch } from "./requirements";

describe("ShoppingRequirementsSchema", () => {
  it("accepts the empty default", () => {
    expect(ShoppingRequirementsSchema.safeParse(emptyRequirements()).success).toBe(true);
  });

  it("rejects negative budgets and out-of-range ratings", () => {
    const base = emptyRequirements();
    expect(ShoppingRequirementsSchema.safeParse({ ...base, budgetMax: -5 }).success).toBe(false);
    expect(ShoppingRequirementsSchema.safeParse({ ...base, minRating: 6 }).success).toBe(false);
  });

  it("rejects non-USD currency", () => {
    expect(ShoppingRequirementsSchema.safeParse({ ...emptyRequirements(), currency: "EUR" }).success).toBe(false);
  });
});

describe("validateForSearch", () => {
  const ok = { ...emptyRequirements(), category: "headphones", budgetMax: 200 };

  it("passes a valid request", () => {
    expect(validateForSearch(ok)).toEqual([]);
  });

  it("needs a category or search phrase", () => {
    expect(validateForSearch({ ...ok, category: "  ", searchQuery: null })).toHaveLength(1);
    expect(validateForSearch({ ...ok, category: null, searchQuery: "usb mic" })).toEqual([]);
  });

  it("flags inverted budgets", () => {
    expect(validateForSearch({ ...ok, budgetMin: 300, budgetMax: 200 })[0]).toMatch(/higher/);
  });

  it("flags a brand that is both preferred and excluded, case-insensitively", () => {
    const problems = validateForSearch({ ...ok, preferredBrands: ["Sony"], excludedBrands: ["sony"] });
    expect(problems[0]).toMatch(/Sony/);
  });
});
