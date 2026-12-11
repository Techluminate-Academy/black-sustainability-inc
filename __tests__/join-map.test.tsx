import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import JoinMapPage from "@/pages/join-map";

jest.mock("@/features/freeSignup/FreeSignupFormContainer", () => ({
  __esModule: true,
  default: () => <form aria-label="New map listing" />,
}));

it("directs Mighty Networks members to sign-in and opens the signup form on request", () => {
  render(<JoinMapPage />);

  expect(screen.getByRole("link", { name: "Sign in with your email" })).toHaveAttribute("href", "/signin");
  expect(screen.queryByRole("form", { name: "New map listing" })).not.toBeInTheDocument();

  fireEvent.click(screen.getByRole("button", { name: /create a map listing/i }));

  expect(screen.getByRole("form", { name: "New map listing" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Sign in with your email" })).toBeInTheDocument();
});
