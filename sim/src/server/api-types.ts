// Engine types the UI reads through the API (03 s5: the UI imports server and service types only).
export type { AnyCommand, Card, DerivedView, GameState, JsonValue, Question, Ruleset, ValidationResult, Violation } from "../engine/core/types.ts";
export type { RuleLookup } from "../annotate/rule-index.ts";

export type CommandValidation = import("../engine/core/types.ts").ValidationResult & {
  readonly rallyAgitation?: Readonly<Record<string, import("./view.ts").AgitationControls>>;
};
