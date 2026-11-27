import React from "react";
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import HomePage from "./page";

test("renders primary navigation and workspace overview", () => {
  render(<HomePage />);
  expect(screen.getByRole("heading", { name: "Workspaces" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Dashboard" })).toBeTruthy();
});
