import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import dayjs from "dayjs";
import ApplicationForm from "../ApplicationForm";

// A plain input in place of the date picker: the value typed is parsed by dayjs, so "30/02" is an invalid date.
jest.mock("@mui/x-date-pickers/DatePicker", () => ({
  DatePicker: ({
    label,
    onChange,
    slotProps,
  }: {
    label: string;
    onChange: (value: unknown) => void;
    slotProps?: { textField?: { helperText?: string } };
  }) => (
    <div>
      <input aria-label={label} onChange={(event) => onChange(event.target.value ? dayjs(event.target.value) : null)} />
      <span>{slotProps?.textField?.helperText}</span>
    </div>
  ),
}));

const renderForm = () => {
  const onSubmit = jest.fn();
  render(
    <>
      <ApplicationForm id="application-form" onSubmit={onSubmit} initialData={{ company_name: "Acme" }} />
      <button type="submit" form="application-form">
        Add
      </button>
    </>
  );
  return onSubmit;
};

describe("ApplicationForm dates", () => {
  it("sends a valid date as a calendar day", () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "2026-03-05" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(onSubmit).toHaveBeenCalledWith(expect.objectContaining({ application_date: "2026-03-05" }));
  });

  it("refuses an invalid applied on date instead of sending Invalid Date", () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByLabelText("Applied on"), { target: { value: "2026-02-30x" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a valid date")).toBeInTheDocument();
  });

  it("refuses an invalid follow up date", () => {
    const onSubmit = renderForm();
    fireEvent.change(screen.getByLabelText("Follow up on"), { target: { value: "not a date" } });
    fireEvent.click(screen.getByRole("button", { name: "Add" }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText("Enter a valid date")).toBeInTheDocument();
  });
});
