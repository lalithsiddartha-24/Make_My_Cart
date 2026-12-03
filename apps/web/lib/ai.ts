import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import {
  ShoppingRequirementsSchema,
  emptyRequirements,
  type ShoppingRequirements,
} from "@make-my-cart/shared";

let client: Anthropic | undefined;

/**
 * Server-only client; reads ANTHROPIC_API_KEY. Created on first use so a
 * missing key fails the request (with a friendly message), not module load.
 */
export function anthropic(): Anthropic {
  if (!process.env.ANTHROPIC_API_KEY) throw new AiNotConfiguredError();
  return (client ??= new Anthropic({ maxRetries: 2 }));
}

export class AiNotConfiguredError extends Error {
  constructor() {
    super("ANTHROPIC_API_KEY is not set");
  }
}

/** Cheap, fast model for extraction and chat. Configurable per environment. */
export const CHAT_MODEL = process.env.EXTRACT_MODEL ?? "claude-haiku-5-5";

export type ChatTurn = { role: "user" | "assistant"; content: string };

const EXTRACT_SYSTEM = `You extract structured shopping requirements from a conversation between a shopper and a shopping assistant.

Rules:
- Use only what the shopper actually said. Never invent budgets, brands or features.
- Later messages override earlier ones (e.g. a revised budget).
- Prices are in USD. "under $200" means budgetMax 200 and budgetMin null.
- searchQuery is a short retailer search phrase (3-8 words) built from the category and the most important must-haves.
- missingInfo lists at most 2 things that would most improve the search (usually budget, then the main use case). Leave it empty when nothing important is missing.
- readyToSearch is true when the category is known and at least one constraint (budget, must-have, brand) is known, or when the shopper asks to search now.
- If the conversation is not about buying a product, set category and searchQuery to null and readyToSearch to false.`;

/**
 * Extracts requirements from the whole conversation in one structured call.
 * Returns the previous requirements unchanged if the model refuses or
 * returns nothing parseable, so a bad turn never wipes the card.
 */
export async function extractRequirements(
  turns: ChatTurn[],
  previous: ShoppingRequirements | null,
): Promise<{ requirements: ShoppingRequirements; usage: Anthropic.Usage }> {
  const transcript = turns
    .map((t) => `<${t.role}>\n${t.content}\n</${t.role}>`)
    .join("\n");
  const response = await anthropic().messages.parse({
    model: CHAT_MODEL,
    max_tokens: 4096,
    system: EXTRACT_SYSTEM,
    output_config: { effort: "low", format: zodOutputFormat(ShoppingRequirementsSchema) },
    messages: [
      {
        role: "user",
        content: `<conversation>\n${transcript}\n</conversation>\n\nExtract the shopper's current requirements.`,
      },
    ],
  });
  const fallback = previous ?? emptyRequirements();
  if (response.stop_reason === "refusal" || !response.parsed_output) {
    return { requirements: fallback, usage: response.usage };
  }
  return { requirements: response.parsed_output, usage: response.usage };
}

export function chatSystemPrompt(requirements: ShoppingRequirements, readyProblems: string[]) {
  return `You are Make My Cart, a friendly shopping assistant. You help the shopper pin down what they want; a separate browsing agent then searches real retailers (Best Buy, and eBay on Pro) for live prices.

What you know so far (extracted from the conversation):
<requirements>
${JSON.stringify(requirements, null, 2)}
</requirements>
${readyProblems.length ? `\nProblems to resolve before searching: ${readyProblems.join(" ")}\n` : ""}
How to reply:
- Keep it short: 1-3 sentences, plain text, no markdown headings or tables.
- If important information is missing, ask about the single most useful missing item.
- If readyToSearch is true, briefly confirm what you'll look for and tell them to press "Start search" (they can edit the requirements card first).
- Never name specific prices, models, stock levels or ratings: you have no live data, and the browsing agent will fetch real ones. You may describe what features generally matter for the category.
- If the request isn't about shopping, gently steer back to what they'd like to buy.
- Never ask for payment details, passwords or addresses. Make My Cart never buys anything.`;
}

/** Friendly message for API failures; details go to the server log only. */
export function describeAiError(err: unknown): string {
  if (err instanceof AiNotConfiguredError || err instanceof Anthropic.AuthenticationError) return "The AI service isn't configured yet.";
  if (err instanceof Anthropic.RateLimitError) return "The AI service is busy. Try again in a moment.";
  if (err instanceof Anthropic.APIError && (err.status ?? 0) >= 500)
    return "The AI service had a hiccup. Try again.";
  return "Something went wrong while generating a reply.";
}
