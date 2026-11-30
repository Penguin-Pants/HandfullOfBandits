// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { mockApi } from "../../../test/ui/mock-api.ts";
import type { Api, DraftChoiceReply, DraftChoiceRequest } from "../api.ts";
import { useDraftChoice } from "./guidance.ts";

afterEach(cleanup);

it("clears a pending result when only the state hash changes and ignores its late reply", async () => {
  const empty = { locations: [], fields: {}, moves: [] };
  const request = (stateHash: string): DraftChoiceRequest => ({
    head: { branchId: "B", actionId: "A", stateHash },
    draft: { faction: "pkk", box: "opOnly", op: empty, sa: empty, subActions: [] },
    step: { kind: "operation" },
  });
  let resolveOld: (value: DraftChoiceReply) => void = () => {};
  const old = new Promise<DraftChoiceReply>(resolve => { resolveOld = resolve; });
  const api = mockApi({ draftChoices: vi.fn<Api["draftChoices"]>((_id, next) => next.head.stateHash === "old" ? old
    : Promise.resolve({ head: next.head, values: ["pkk.rally"], reason: null })) });
  const hook = renderHook(({ hash }: { readonly hash: string }) => useDraftChoice(api, "S", request(hash)), { initialProps: { hash: "old" } });
  expect(hook.result.current.reply).toBeNull();
  hook.rerender({ hash: "new" });
  await waitFor(() => { expect(hook.result.current.reply?.values).toEqual(["pkk.rally"]); });
  await act(async () => {
    resolveOld({ head: request("old").head, values: ["pkk.march"], reason: null });
    await old;
  });
  expect(hook.result.current.reply?.values).toEqual(["pkk.rally"]);
});
