// The draft query accepts only bounded, typed values. It never submits a command.
import { z } from "zod";
import type { DraftChoices, DraftStep, OperationDraft } from "../engine/coin/ops/draft.ts";
import type { Ruleset } from "../engine/core/types.ts";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9.-]{0,127}$/u);
const headId = z.string().min(1).max(128);
const count = z.number().int().nonnegative();
const value = z.union([id, count, z.null()]);
const fields = z.record(id, value);
const side = z.enum(["op", "sa"]);
const part = z.strictObject({
  locations: z.array(id),
  fields: z.record(id, fields),
  moves: z.array(z.strictObject({
    from: id, to: id, count: count.positive().optional(), face: id.nullable().optional(),
  })),
});

export const draftHeadSchema = z.strictObject({
  branchId: headId,
  actionId: headId,
  stateHash: headId,
});

export const draftRequestSchema = z.strictObject({
  head: draftHeadSchema,
  draft: z.strictObject({
    faction: id,
    box: z.enum(["limitedOp", "opOnly", "opSa"]),
    operation: id.optional(),
    activity: id.nullable().optional(),
    timing: z.enum(["before", "after"]).optional(),
    op: part,
    sa: part,
    subActions: z.array(z.strictObject({ space: id, fields })),
  }),
  step: z.discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal(["operation", "activity", "timing", "subSpace", "finish"]) }),
    z.strictObject({ kind: z.literal("location"), side, replace: id.optional() }),
    z.strictObject({ kind: z.literal("field"), side, location: id, field: id }),
    z.strictObject({ kind: z.literal("subField"), location: id, field: id }),
    z.strictObject({ kind: z.literal("route"), side, from: id.optional(), count: count.positive().optional(), face: id.nullable().optional() }),
    z.strictObject({ kind: z.literal("moveField"), side, index: count, field: z.enum(["count", "face"]) }),
  ]),
});

export interface DraftChoiceRequest {
  readonly head: DraftHead;
  readonly draft: OperationDraft;
  readonly step: DraftStep;
}
export type DraftHead = z.infer<typeof draftHeadSchema>;
export type DraftChoiceReply = DraftChoices & { readonly head: DraftHead };

export function withinDraftLimits(ruleset: Ruleset, draft: DraftChoiceRequest["draft"]): boolean {
  const spaces = ruleset.spaces.length;
  const pieces = ruleset.pieces.reduce((total, piece) => total + piece.count, 0);
  return draft.subActions.length <= spaces && [draft.op, draft.sa].every(part =>
    part.locations.length <= spaces && Object.keys(part.fields).length <= spaces && part.moves.length <= pieces
      && part.moves.every(move => (move.count ?? 0) <= pieces),
  );
}
