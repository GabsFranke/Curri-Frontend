import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ThemeProvider, createTheme } from "@mui/material/styles";
import { ActionToolbar } from "../ActionToolbar";

const theme = createTheme();

const renderWithTheme = (component: React.ReactElement) => {
  return render(<ThemeProvider theme={theme}>{component}</ThemeProvider>);
};

describe("ActionToolbar", () => {
  const mockProps = {
    visible: true,
    position: { x: 100, y: 100 },
    isEditingMode: false,
    onEdit: jest.fn(),
    onDelete: jest.fn(),
    onSave: jest.fn(),
    onCancel: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders edit and delete buttons when not in editing mode", () => {
    renderWithTheme(<ActionToolbar {...mockProps} />);

    expect(screen.getByLabelText("Edit element")).toBeInTheDocument();
    expect(screen.getByLabelText("Delete element")).toBeInTheDocument();
    expect(screen.queryByLabelText("Save changes")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Cancel changes")).not.toBeInTheDocument();
  });

  it("renders save and cancel buttons when in editing mode", () => {
    renderWithTheme(<ActionToolbar {...mockProps} isEditingMode={true} />);

    expect(screen.getByLabelText("Save changes")).toBeInTheDocument();
    expect(screen.getByLabelText("Cancel changes")).toBeInTheDocument();
    expect(screen.queryByLabelText("Edit element")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Delete element")).not.toBeInTheDocument();
  });

  it("does not render when not visible", () => {
    renderWithTheme(<ActionToolbar {...mockProps} visible={false} />);

    expect(screen.queryByLabelText("Edit element")).not.toBeInTheDocument();
  });

  it("does not render when position is null", () => {
    renderWithTheme(<ActionToolbar {...mockProps} position={null} />);

    expect(screen.queryByLabelText("Edit element")).not.toBeInTheDocument();
  });

  it("hides delete button when canDelete is false", () => {
    renderWithTheme(<ActionToolbar {...mockProps} canDelete={false} />);

    expect(screen.getByLabelText("Edit element")).toBeInTheDocument();
    expect(screen.queryByLabelText("Delete element")).not.toBeInTheDocument();
  });

  it("calls onEdit when edit button is clicked", () => {
    renderWithTheme(<ActionToolbar {...mockProps} />);

    fireEvent.click(screen.getByLabelText("Edit element"));
    expect(mockProps.onEdit).toHaveBeenCalledTimes(1);
  });

  it("calls onDelete when delete button is clicked", () => {
    renderWithTheme(<ActionToolbar {...mockProps} />);

    fireEvent.click(screen.getByLabelText("Delete element"));
    expect(mockProps.onDelete).toHaveBeenCalledTimes(1);
  });

  it('renders "Delete Item" button when isDeletable is true', () => {
    renderWithTheme(<ActionToolbar {...mockProps} isDeletable={true} />);

    expect(screen.getByLabelText("Delete item")).toBeInTheDocument();
  });

  it("calls onSave when save button is clicked", () => {
    renderWithTheme(<ActionToolbar {...mockProps} isEditingMode={true} />);

    fireEvent.click(screen.getByLabelText("Save changes"));
    expect(mockProps.onSave).toHaveBeenCalledTimes(1);
  });

  it("calls onCancel when cancel button is clicked", () => {
    renderWithTheme(<ActionToolbar {...mockProps} isEditingMode={true} />);

    fireEvent.click(screen.getByLabelText("Cancel changes"));
    expect(mockProps.onCancel).toHaveBeenCalledTimes(1);
  });
});
