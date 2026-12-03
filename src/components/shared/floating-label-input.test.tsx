// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { FloatingLabelInput, FloatingLabelPasswordInput } from "./floating-label-input";

describe("FloatingLabelInput", () => {
  it("labels the field", () => {
    render(<FloatingLabelInput label="Email" />);
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("announces an error and links it to the field", () => {
    render(<FloatingLabelInput label="Email" error="Enter a valid email address." />);

    const input = screen.getByLabelText("Email");
    const alert = screen.getByRole("alert");

    expect(alert).toHaveTextContent("Enter a valid email address.");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(input).toHaveAccessibleDescription("Enter a valid email address.");
  });

  it("has no alert and is valid without an error", () => {
    render(<FloatingLabelInput label="Email" />);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toHaveAttribute("aria-invalid", "false");
  });
});

describe("FloatingLabelPasswordInput", () => {
  it("toggles visibility with a keyboard-reachable button", async () => {
    const user = userEvent.setup();
    render(<FloatingLabelPasswordInput label="Password" />);

    const input = screen.getByLabelText("Password");
    expect(input).toHaveAttribute("type", "password");

    await user.tab(); // first stop is the field
    await user.tab(); // second stop must be the toggle (it used to be tabIndex -1)
    const toggle = screen.getByRole("button", { name: "Show password" });
    expect(toggle).toHaveFocus();

    await user.keyboard("{Enter}");
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide password" })).toHaveAttribute("aria-pressed", "true");
  });
});
