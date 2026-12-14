import assert from "node:assert/strict";

export async function readResponse<T>(response: Response, schema: { parse(value: unknown): T }): Promise<T> {
  const body = await response.json();
  const parsed = schema.parse(body);
  assert.deepEqual(body, parsed);
  return parsed;
}
