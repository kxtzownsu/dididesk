import type { Context } from "hono";
import * as v from "valibot";
import { ApiFailure } from "./failure.ts";

export function readParam<const S extends v.GenericSchema>(
  context: Context,
  name: string,
  schema: S,
): v.InferOutput<S> {
  const result = v.safeParse(schema, context.req.param(name));
  if (!result.success) throw new ApiFailure("bad-request", `invalid ${name}`);
  return result.output;
}
