// Faction draft choices (08 ss3.1–3.2) use one query per step and current draft version.
import { useEffect, useState } from "react";
import { ApiError, type Api, type DraftChoiceReply, type DraftChoiceRequest, type DraftHead, type FormField } from "../api.ts";
import type { SidePlan, Values } from "./plan.ts";

type DraftPart = DraftChoiceRequest["draft"]["op"];
type DraftValue = DraftChoiceReply["values"][number];

interface ChoiceQuery {
  readonly key: string;
  readonly reply: DraftChoiceReply | null;
  readonly error: string | null;
}

export function sameHead(a: DraftHead, b: DraftHead): boolean {
  return a.branchId === b.branchId && a.actionId === b.actionId && a.stateHash === b.stateHash;
}

export function useDraftChoice(api: Api, sessionId: string, request: DraftChoiceRequest | null, refresh?: () => void): Omit<ChoiceQuery, "key"> {
  const key = request === null ? null : JSON.stringify(request);
  const [result, setResult] = useState<ChoiceQuery | null>(null);
  useEffect(() => {
    if (request === null || key === null) {
      setResult(null);
      return;
    }
    let relevant = true;
    void api.draftChoices(sessionId, request).then(reply => {
      if (relevant && sameHead(reply.head, request.head)) setResult({ key, reply, error: null });
    }).catch((error: unknown) => {
      if (!relevant) return;
      setResult({ key, reply: null, error: error instanceof Error ? error.message : "Could not get legal choices." });
      if (error instanceof ApiError && error.status === 409) refresh?.();
    });
    return () => { relevant = false; };
  }, [api, sessionId, key]);
  return result !== null && result.key === key ? result : { reply: null, error: null };
}

export function draftFields(form: readonly FormField[], values: Values): Readonly<Record<string, DraftValue>> {
  return Object.fromEntries(form.flatMap(field => {
    const value = values[field.key];
    if (field.kind === "moves" || value === undefined) return [];
    return [[field.key, value === "" ? null : field.kind === "number" ? Number(value) : value]];
  }));
}

export function draftPart(form: readonly FormField[], part: SidePlan): DraftPart {
  return {
    locations: part.locations,
    fields: Object.fromEntries(part.locations.map(loc => [loc, draftFields(form, part.values[loc] ?? {})])),
    moves: part.locations.flatMap(loc => (part.moves[loc] ?? []).map(m => ({
      from: m.from, to: m.to ?? loc, count: m.count, face: m.face ?? null,
    }))),
  };
}

export interface MapDraftGuide {
  readonly head: DraftHead;
  readonly available: readonly string[];
  readonly origin: string | null;
  readonly routes: Readonly<Record<string, readonly string[]>> | null;
  readonly select: (location: string, add: boolean) => void;
  readonly start: (origin: string) => void;
  readonly drop: (origin: string, destination: string) => void;
}
