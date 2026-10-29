import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { CvStatus, type CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import AddApplicationDialog, { type AddApplicationDialogProps } from "../AddApplicationDialog";

const mockShowSnackbar = jest.fn();
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: mockShowSnackbar }) }));

const cvs: CvMetadata[] = [
  {
    id: "cv-1",
    auth0_user_id: "user-1",
    cv_name: "Frontend CV",
    job_title: "Frontend Engineer",
    company_name: "Stripe",
    job_post_url: "https://stripe.com/jobs/1",
    status: CvStatus.FINALIZED,
    created_at: new Date(),
    updated_at: new Date(),
  },
  { id: "cv-2", auth0_user_id: "user-1", cv_name: "Backend CV", status: CvStatus.DRAFT, created_at: new Date(), updated_at: new Date() },
];

const renderDialog = (props: Partial<AddApplicationDialogProps> = {}) => {
  const allProps: AddApplicationDialogProps = {
    open: true,
    onClose: jest.fn(),
    cvs,
    defaultCvId: null,
    onCreate: jest.fn().mockResolvedValue({ id: "new" }),
    ...props,
  };
  render(<AddApplicationDialog {...allProps} />);
  return allProps;
};

const dialog = () => screen.getByRole("dialog", { name: "Add application" });
const field = (name: string) => within(dialog()).getByRole("textbox", { name });
const submit = () => fireEvent.click(within(dialog()).getByRole("button", { name: "Add application" }));

describe("AddApplicationDialog", () => {
  it("adds an application without a CV", async () => {
    const { onCreate, onClose } = renderDialog();

    expect(within(dialog()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("No CV");
    fireEvent.change(field("Company"), { target: { value: "Linear" } });
    fireEvent.change(field("Job title"), { target: { value: "Product Engineer" } });
    submit();

    await waitFor(() => expect(onCreate).toHaveBeenCalledTimes(1));
    const request = (onCreate as jest.Mock).mock.calls[0][0];
    expect(request).toMatchObject({ company_name: "Linear", job_title: "Product Engineer", status: "APPLIED" });
    expect(request.application_date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(request).not.toHaveProperty("cv_id");
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(mockShowSnackbar).toHaveBeenCalledWith("Added Linear", "success");
  });

  it("adds an application sent with a CV chosen in Sent with", async () => {
    const { onCreate } = renderDialog();

    fireEvent.change(field("Company"), { target: { value: "Linear" } });
    fireEvent.mouseDown(within(dialog()).getByRole("combobox", { name: "Sent with" }));
    fireEvent.click(within(screen.getByRole("listbox")).getByRole("option", { name: "Backend CV" }));
    submit();

    await waitFor(() => expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ cv_id: "cv-2" })));
  });

  it("starts on the page's CV, its job filling the form", async () => {
    const { onCreate } = renderDialog({ defaultCvId: "cv-1" });

    expect(within(dialog()).getByRole("combobox", { name: "Sent with" })).toHaveTextContent("Frontend CV");
    expect(field("Company")).toHaveValue("Stripe");
    expect(field("Job title")).toHaveValue("Frontend Engineer");
    expect(field("Posting link")).toHaveValue("https://stripe.com/jobs/1");
    submit();

    await waitFor(() =>
      expect(onCreate).toHaveBeenCalledWith(expect.objectContaining({ company_name: "Stripe", cv_id: "cv-1" }))
    );
  });

  it("needs a company", () => {
    const { onCreate } = renderDialog();

    submit();

    expect(within(dialog()).getByText("Company name is required")).toBeInTheDocument();
    expect(onCreate).not.toHaveBeenCalled();
  });

  it("stays open and says so when saving fails", async () => {
    const { onClose } = renderDialog({ onCreate: jest.fn().mockRejectedValue(new Error("500")) });

    fireEvent.change(field("Company"), { target: { value: "Linear" } });
    submit();

    await waitFor(() =>
      expect(mockShowSnackbar).toHaveBeenCalledWith("Could not add the application. Please try again.", "error")
    );
    expect(onClose).not.toHaveBeenCalled();
    expect(within(dialog()).getByRole("button", { name: "Add application" })).toBeEnabled();
  });
});
