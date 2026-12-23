import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import * as v from "valibot";
import { ApiFailure } from "./failure.ts";

const MAX_BODY_BYTES = 16_384;

export const limitBody = bodyLimit({
  maxSize: MAX_BODY_BYTES,
  onError: () => new ApiFailure("bad-request", "the request body is too large").toResponse(),
});

export async function readBody<const S extends v.GenericSchema>(
  context: Context,
  schema: S,
): Promise<v.InferOutput<S>> {
  let body: unknown;
  try {
    body = JSON.parse(await context.req.text());
  } catch {
    throw new ApiFailure("bad-request", "the request body is not valid JSON");
  }
  const result = v.safeParse(schema, body);
  if (result.success) return result.output;
  const field = v.getDotPath(result.issues[0]);
  throw new ApiFailure("bad-request", `invalid ${field ?? "request body"}`);
}
