import { z } from "zod";

/** Retailers the agent can search. Mirrors the Prisma `Retailer` enum. */
export const RetailerSchema = z.enum(["BESTBUY", "EBAY"]);
export type Retailer = z.infer<typeof RetailerSchema>;

/**
 * Structured shopping requirements extracted from the conversation.
 * Claude fills this via structured outputs; the user can edit it in the
 * requirements card before starting a search.
 *
 * Every field is explicit (nullable rather than optional) because structured
 * outputs work best when the model has to decide each field.
 */
export const ShoppingRequirementsSchema = z.object({
  /** Short product category, e.g. "wireless noise-cancelling headphones". */
  category: z.string().nullable(),
  /** One-line search query the agent will start from. */
  searchQuery: z.string().nullable(),
  budgetMin: z.number().nonnegative().nullable(),
  budgetMax: z.number().nonnegative().nullable(),
  currency: z.literal("USD"),
  mustHave: z.array(z.string()),
  niceToHave: z.array(z.string()),
  avoid: z.array(z.string()),
  preferredBrands: z.array(z.string()),
  excludedBrands: z.array(z.string()),
  /** Minimum average star rating (0–5), if the user cares. */
  minRating: z.number().min(0).max(5).nullable(),
  condition: z.enum(["new", "used", "any"]),
  /** What is still unknown and worth asking about. Empty when ready. */
  missingInfo: z.array(z.string()),
  /** True once there is enough to run a useful search (category + some constraint). */
  readyToSearch: z.boolean(),
});
export type ShoppingRequirements = z.infer<typeof ShoppingRequirementsSchema>;

export const emptyRequirements = (): ShoppingRequirements => ({
  category: null,
  searchQuery: null,
  budgetMin: null,
  budgetMax: null,
  currency: "USD",
  mustHave: [],
  niceToHave: [],
  avoid: [],
  preferredBrands: [],
  excludedBrands: [],
  minRating: null,
  condition: "new",
  missingInfo: [],
  readyToSearch: false,
});

/**
 * Checks that don't fit in a JSON schema. Returns human-readable problems,
 * empty when the requirements can be searched.
 */
export function validateForSearch(r: ShoppingRequirements): string[] {
  const problems: string[] = [];
  if (!r.category?.trim() && !r.searchQuery?.trim()) {
    problems.push("Say what kind of product you're looking for.");
  }
  if (r.budgetMin != null && r.budgetMax != null && r.budgetMin > r.budgetMax) {
    problems.push("Minimum budget is higher than maximum budget.");
  }
  const clash = r.preferredBrands.find((b) =>
    r.excludedBrands.some((x) => x.toLowerCase() === b.toLowerCase()),
  );
  if (clash) problems.push(`"${clash}" is both preferred and excluded.`);
  return problems;
}
