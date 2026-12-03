import type { ShoppingRequirements } from "./requirements";

/**
 * Events streamed from POST /api/chat as newline-delimited JSON.
 * One JSON object per line; the client parses line by line.
 */
export type ChatStreamEvent =
  | { type: "conversation"; conversationId: string; userMessageId: string }
  | { type: "requirements"; requirements: ShoppingRequirements }
  | { type: "delta"; text: string }
  | { type: "done"; messageId: string }
  | { type: "error"; message: string };
