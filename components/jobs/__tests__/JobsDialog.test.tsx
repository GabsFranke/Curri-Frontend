import React, { useState } from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { Button } from "@mui/material";
import JobsDialog, { useDialogMount } from "../JobsDialog";

const renderDialog = (props: Partial<React.ComponentProps<typeof JobsDialog>> = {}) => {
  const onClose = jest.fn();
  const view = render(
    <JobsDialog
      open
      onClose={onClose}
      title="Track this application?"
      subtitle="Data Engineer at Globex"
      actions={<Button variant="contained">Track application</Button>}
      {...props}
    >
      <p>Body</p>
    </JobsDialog>
  );
  return { onClose, ...view };
};

describe("JobsDialog", () => {
  it("is labelled by its title, described by its subtitle, and closes with Close and Escape", () => {
    const { onClose } = renderDialog();
    const dialog = screen.getByRole("dialog", { name: "Track this application?" });
    expect(dialog).toHaveAccessibleDescription("Data Engineer at Globex");
    expect(within(dialog).getByRole("heading", { level: 2, name: "Track this application?" })).toBeInTheDocument();
    expect(within(dialog).getByText("Body")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Track application" })).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
  });

  it("has no description without a subtitle", () => {
    renderDialog({ subtitle: undefined });
    expect(screen.getByRole("dialog", { name: "Track this application?" })).not.toHaveAttribute("aria-describedby");
  });

  it("cannot be closed while busy: Close is disabled and Escape does nothing", () => {
    const { onClose } = renderDialog({ busy: true });
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeDisabled();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();
  });

  it("cannot be dismissed without onClose: no Close button, and Escape keeps it open", () => {
    renderDialog({ onClose: undefined });
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("is a centered dialog on a desktop viewport", () => {
    renderDialog();
    expect(screen.getByRole("dialog")).not.toHaveClass("MuiDialog-paperFullScreen");
  });

  it("is full screen below sm unless told otherwise", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      matches: query.includes("max-width"),
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));
    try {
      const { unmount } = renderDialog();
      expect(screen.getByRole("dialog")).toHaveClass("MuiDialog-paperFullScreen");
      unmount();
      renderDialog({ fullScreen: false });
      expect(screen.getByRole("dialog")).not.toHaveClass("MuiDialog-paperFullScreen");
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });

  it("makes header, body and footer one form when it has onSubmit", () => {
    const onSubmit = jest.fn((event: React.FormEvent<HTMLFormElement>) => event.preventDefault());
    renderDialog({ onSubmit, actions: <Button type="submit">Save</Button> });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });
});

describe("useDialogMount", () => {
  /** A dialog whose content (a counter) mounts with it. */
  function Harness({ open }: { open: boolean }) {
    const { mounted, onExited, session } = useDialogMount(open);
    return mounted ? <Content key={session} open={open} onExited={onExited} /> : null;
  }

  function Content({ open, onExited }: { open: boolean; onExited: () => void }) {
    const [count, setCount] = useState(0);
    return (
      <JobsDialog open={open} onClose={jest.fn()} title="Counter" slotProps={{ transition: { onExited } }}>
        <Button onClick={() => setCount((current) => current + 1)}>{`Count ${count}`}</Button>
      </JobsDialog>
    );
  }

  it("keeps the content until the close transition ends, then starts fresh at the next opening", async () => {
    const { rerender } = render(<Harness open={false} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    rerender(<Harness open />);
    fireEvent.click(screen.getByRole("button", { name: "Count 0" }));
    expect(screen.getByRole("button", { name: "Count 1" })).toBeInTheDocument();

    rerender(<Harness open={false} />);
    // Still there while it fades out.
    expect(screen.getByText("Count 1")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Count 1")).not.toBeInTheDocument());

    rerender(<Harness open />);
    expect(screen.getByRole("button", { name: "Count 0" })).toBeInTheDocument();
  });

  it("starts fresh when reopened while the previous content still fades out", () => {
    const { rerender } = render(<Harness open />);
    fireEvent.click(screen.getByRole("button", { name: "Count 0" }));
    expect(screen.getByRole("button", { name: "Count 1" })).toBeInTheDocument();

    rerender(<Harness open={false} />);
    expect(screen.getByText("Count 1")).toBeInTheDocument();
    // Reopened before the close transition ends.
    rerender(<Harness open />);
    expect(screen.getByRole("button", { name: "Count 0" })).toBeInTheDocument();
    expect(screen.queryByText("Count 1")).not.toBeInTheDocument();
  });

  it("describes a body-less dialog (a confirmation) by its sentence", () => {
    render(
      <JobsDialog
        open
        onClose={jest.fn()}
        title="Delete saved search?"
        subtitle={'"Mine" will be removed.'}
        actions={<Button>Confirm</Button>}
      />
    );
    const dialog = screen.getByRole("dialog", { name: "Delete saved search?" });
    expect(dialog).toHaveAccessibleDescription('"Mine" will be removed.');
    expect(dialog.querySelector(".MuiDialogContent-root")).toBeNull();
  });
});
