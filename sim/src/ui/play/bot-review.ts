import type { BoardView, BotReviewStep, Head, HistoryItem } from "../api.ts";
import { words } from "../common/names.ts";
import { stepName } from "../propaganda/phases.ts";
import { spaceOfTrack } from "../status/tracks.ts";

type ViewPiece = { readonly space: string; readonly piece: string; readonly face?: string };

function entryData(data: string): Readonly<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse(data);
    return value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
  } catch {
    return {};
  }
}

export function reviewCues(step: BotReviewStep, hideCovert: boolean) {
  const spaces = new Set(step.view.spaces.map(s => s.id));
  const locations = new Set([...step.locations, ...step.participants.map(piece => piece.space)]);
  const removed = new Set<string>();
  const pieces: ViewPiece[] = [...step.participants];
  const entries = step.entries.filter(entry => {
    const d = entryData(entry.data);
    if (hideCovert && d["marker"] === "covert") return false;
    if (entry.kind === "ChoiceMade" && d["box"] !== undefined) return false;
    for (const key of ["space", "location", "from", "to", "target"]) {
      const id = d[key];
      if (typeof id === "string" && spaces.has(id)) locations.add(id);
    }
    if (typeof d["track"] === "string") {
      const box = spaceOfTrack(d["track"], step.view.spaces);
      if (box !== undefined) locations.add(box.id);
    }
    for (const ids of [d["spaces"], d["locations"]]) {
      if (Array.isArray(ids)) for (const id of ids) if (typeof id === "string" && spaces.has(id)) locations.add(id);
    }
    if (entry.kind === "EffectApplied" && typeof d["piece"] === "string") {
      const effect = d["effect"];
      if (effect === "removePieces" && typeof d["space"] === "string") removed.add(d["space"]);
      const space = effect === "movePieces" ? d["to"] : d["space"];
      const face = effect === "movePieces" ? d["arrive"] : effect === "setPieceState" ? d["to"] : d["face"];
      if (effect !== "removePieces" && typeof space === "string") {
        pieces.push({ space, piece: d["piece"], ...(typeof face === "string" ? { face } : {}) });
      }
    }
    return true;
  });
  return {
    entries,
    locations: [...locations].filter(id => spaces.has(id)),
    removed: [...removed],
    pieces,
  };
}

export function reviewName(step: BotReviewStep): string {
  if (step.name === "ChooseEvent") return step.label === undefined ? "Event" : `Event · ${step.label}`;
  if (step.name === "PlayPivotal") return step.label === undefined ? "Pivotal Event" : `Pivotal Event · ${step.label}`;
  if (step.name === "ResolveDecision") return "Decline Pivotal Event";
  return step.label ?? (step.name.includes(".") ? words(step.name.split(".").at(-1) ?? step.name) : words(stepName(step.name)));
}

/** A confirmed action may have no detailed snapshot. Use only entries for this commit. */
export function confirmedStep(item: HistoryItem | undefined, faction: string, source: Head, head: Head): BotReviewStep {
  const status = source.view.status;
  const phase = status.phase === "propaganda" ? status.propagandaPhases[status.propagandaStep] : undefined;
  const latest = (item?.entries ?? []).filter(e => e.state_seq === head.state.meta.stateSeq);
  const boundary = latest.findIndex(e => ["EligibilityChanged", "CardRevealed", "PhaseEnded"].includes(e.kind));
  let entries = boundary < 0 ? latest : latest.slice(0, boundary);
  const choice = entries.find(e => e.kind === "ChoiceMade");
  const choiceData = choice === undefined ? {} : entryData(choice.data);
  if (phase === "redeploy") {
    entries = entries.filter(e => {
      const d = entryData(e.data);
      return faction === "pkk" ? d["piece"] === "guerrilla" || d["faction"] === "pkk" : d["piece"] === "troops" || d["piece"] === "police";
    });
  } else if (phase === "legalPolitics") {
    entries = []; // The joint history does not identify which faction produced each effect.
  } else if (phase === "legitimacy") {
    entries = entries.filter(e => e.rule_ref === "07 s8.2" || e.rule_ref === "05 s6.4 step 8");
  }
  const name = phase ?? (typeof choiceData["op"] === "string" ? choiceData["op"] : item?.action.summary.split(" ")[0] ?? "Bot action");
  const eventTitle = name === "ChooseEvent" || name === "PlayPivotal" ? choice?.cardTitle ?? status.card?.title : undefined;
  return {
    name, ...(eventTitle === undefined ? {} : { label: eventTitle }), faction,
    locations: [], participants: [], entries, view: head.view,
    notice: "Command committed. Showing the live board and available action details.",
  };
}

export function reviewFaction(view: BoardView, faction: string): string {
  return view.factions.find(f => f.id === faction)?.name ?? words(faction);
}
