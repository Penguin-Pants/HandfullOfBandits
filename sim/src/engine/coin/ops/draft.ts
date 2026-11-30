// Read-only inputs to action guidance (05 s3.1, s4.2). The stored ActionPlan is a separate type.
export type DraftValue = string | number | null;
export type Timing = "before" | "after";
export type DraftSide = "op" | "sa";

export interface DraftMove {
  readonly from: string;
  readonly to: string;
  readonly count?: number | undefined;
  readonly face?: string | null | undefined;
}

export interface DraftPart {
  readonly locations: readonly string[];
  readonly fields: Readonly<Record<string, Readonly<Record<string, DraftValue>>>>;
  readonly moves: readonly DraftMove[];
}

export interface DraftSubAction {
  readonly space: string;
  readonly fields: Readonly<Record<string, DraftValue>>;
}

export interface OperationDraft {
  readonly faction: string;
  readonly box: "limitedOp" | "opOnly" | "opSa";
  readonly operation?: string | undefined;
  /** Absent until the player chooses whether to add an SA. Null means no SA. */
  readonly activity?: string | null | undefined;
  readonly timing?: Timing | undefined;
  readonly op: DraftPart;
  readonly sa: DraftPart;
  readonly subActions: readonly DraftSubAction[];
}

export type DraftStep =
  | { readonly kind: "operation" | "activity" | "timing" | "subSpace" | "finish" }
  | { readonly kind: "location"; readonly side: DraftSide; readonly replace?: string | undefined }
  | { readonly kind: "field"; readonly side: DraftSide; readonly location: string; readonly field: string }
  | { readonly kind: "subField"; readonly location: string; readonly field: string }
  | { readonly kind: "route"; readonly side: DraftSide; readonly from?: string | undefined; readonly count?: number | undefined; readonly face?: string | null | undefined }
  | { readonly kind: "moveField"; readonly side: DraftSide; readonly index: number; readonly field: "count" | "face" };

export interface DraftChoices {
  readonly values: readonly DraftValue[];
  readonly routes?: Readonly<Record<string, readonly string[]>>;
  readonly reason: string | null;
}
