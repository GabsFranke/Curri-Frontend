import React, { useRef, useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import InlineConfirm from "../InlineConfirm";

/** A trigger and its confirm. With `hideTrigger` the trigger leaves the page while the confirm is open, as on Billing. */
function Harness({ withField = false, hideTrigger = false }: { withField?: boolean; hideTrigger?: boolean }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <>
      {!(hideTrigger && open) && (
        <button ref={triggerRef} onClick={() => setOpen(true)}>
          Cancel plan
        </button>
      )}
      <button>Elsewhere</button>
      {open && (
        <InlineConfirm
          label="Cancel subscription?"
          tone="error"
          onClose={() => setOpen(false)}
          returnFocusRef={triggerRef}
          actions={
            <>
              <button onClick={() => setOpen(false)}>Cancel subscription</button>
              <button onClick={() => setOpen(false)}>Keep subscription</button>
            </>
          }
        >
          <p>Your plan ends with the billing period.</p>
          {withField && <input aria-label="Type CANCEL to confirm" />}
        </InlineConfirm>
      )}
    </>
  );
}

const renderHarness = (props: { withField?: boolean; hideTrigger?: boolean } = {}) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <Harness {...props} />
    </ThemeProvider>
  );

const openConfirm = () => {
  const trigger = screen.getByRole("button", { name: "Cancel plan" });
  trigger.focus();
  fireEvent.click(trigger);
  return screen.getByRole("group", { name: "Cancel subscription?" });
};

describe("InlineConfirm", () => {
  it("focuses its first action when it opens", () => {
    renderHarness();
    openConfirm();

    expect(screen.getByRole("button", { name: "Cancel subscription" })).toHaveFocus();
  });

  it("focuses its first field when it has one", () => {
    renderHarness({ withField: true });
    openConfirm();

    expect(screen.getByRole("textbox", { name: "Type CANCEL to confirm" })).toHaveFocus();
  });

  it("closes on Escape and puts focus back on the trigger", () => {
    renderHarness();
    const confirm = openConfirm();

    fireEvent.keyDown(screen.getByRole("button", { name: "Keep subscription" }), { key: "Escape" });

    expect(confirm).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel plan" })).toHaveFocus();
  });

  it("puts focus back on a trigger that left the page while it was open", () => {
    renderHarness({ hideTrigger: true });
    openConfirm();
    expect(screen.queryByRole("button", { name: "Cancel plan" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Keep subscription" }));

    expect(screen.queryByRole("group", { name: "Cancel subscription?" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel plan" })).toHaveFocus();
  });

  it("leaves focus alone when it went somewhere else", () => {
    renderHarness();
    const confirm = openConfirm();
    screen.getByRole("button", { name: "Elsewhere" }).focus();

    fireEvent.keyDown(confirm, { key: "Escape" });

    expect(confirm).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Elsewhere" })).toHaveFocus();
  });

  it("announces changes to what it says politely", () => {
    renderHarness();
    openConfirm();

    const message = screen.getByText("Your plan ends with the billing period.");
    expect(message.closest("[aria-live]")).toHaveAttribute("aria-live", "polite");
  });
});
