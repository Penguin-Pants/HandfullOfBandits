// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { okPackage } from "../../../test/ui/mock-api.ts";
import { PackageCheck } from "./PackageCheck.tsx";

afterEach(cleanup);

describe("PackageCheck", () => {
  it("shows a COIN heading and the validation report", () => {
    render(<PackageCheck pkg={okPackage} onBack={vi.fn()} />);
    expect(screen.getByRole("heading", { name: "Package check" }).closest(".coin-theme")).not.toBeNull();
    expect(screen.getByRole("table", { name: "Validation report" })).toBeTruthy();
  });
});
