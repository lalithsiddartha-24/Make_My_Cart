import { describe, expect, it } from "vitest";

import { readNdjson } from "../ndjson";

function streamOf(chunks: string[]) {
  const enc = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(c) {
      for (const ch of chunks) c.enqueue(enc.encode(ch));
      c.close();
    },
  });
}

async function collect(chunks: string[]) {
  const out: unknown[] = [];
  for await (const v of readNdjson(streamOf(chunks))) out.push(v);
  return out;
}

describe("readNdjson", () => {
  it("handles lines split across chunks and a final unterminated line", async () => {
    expect(await collect(['{"a":', '1}\n{"b"', ":2}\n\n", '{"c":3}'])).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });

  it("keeps multi-byte characters split across chunks", async () => {
    const bytes = new TextEncoder().encode('{"t":"café ✓"}\n');
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        c.enqueue(bytes.slice(0, 13));
        c.enqueue(bytes.slice(13));
        c.close();
      },
    });
    const out: unknown[] = [];
    for await (const v of readNdjson(stream)) out.push(v);
    expect(out).toEqual([{ t: "café ✓" }]);
  });
});
