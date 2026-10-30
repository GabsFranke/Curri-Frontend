import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { useUser } from "@auth0/nextjs-auth0";
import { createAppTheme } from "@/styles/theme";
import CVTemplatesView from "../CVTemplatesView";
import { useChatContextStore } from "@/store/chatContextStore";
import type { Template } from "@/types/style.types";

const USER_ID = "auth0|me";
const CURRI = {
  id: "tpl-curri",
  name: "Classic",
  description: "Serif text",
  is_public: true,
  auth0_user_id: "auth0|curri",
  style_variables: {},
} as unknown as Template;
const MINE = {
  ...CURRI,
  id: "tpl-mine",
  name: "Classic (mine)",
  description: undefined,
  is_public: false,
  auth0_user_id: USER_ID,
} as Template;

let mockTemplatesState: { templates: Template[]; total?: number; isLoading: boolean; error?: Error };
const mockPush = jest.fn();
const mockMutate = jest.fn();
const mockDuplicate = jest.fn();
const mockDelete = jest.fn();

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: mockPush }) }));
jest.mock("@/hooks/useTemplates", () => ({
  useTemplates: () => ({ ...mockTemplatesState, mutate: mockMutate }),
}));
jest.mock("@/hooks/useTemplateActions", () => ({
  useTemplateActions: () => ({ duplicateTemplate: mockDuplicate, deleteTemplate: mockDelete }),
}));
jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));

const renderGallery = () =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <CVTemplatesView />
    </ThemeProvider>
  );

const card = (name: string) => screen.getByRole("article", { name });

beforeEach(() => {
  jest.clearAllMocks();
  mockTemplatesState = { templates: [CURRI, MINE], total: 2, isLoading: false };
  (useUser as jest.Mock).mockReturnValue({ user: { sub: USER_ID }, isLoading: false });
  mockDuplicate.mockResolvedValue(MINE);
  mockDelete.mockResolvedValue(undefined);
  useChatContextStore.getState().reset();
});

describe("CVTemplatesView", () => {
  it("links to the New template page from the header", () => {
    renderGallery();

    expect(screen.getByRole("link", { name: "New template" })).toHaveAttribute("href", "/dashboard/cv-templates/new");
  });

  it("shows every template as a card marked Curri or Yours", () => {
    renderGallery();

    expect(screen.getByRole("heading", { name: "Templates" })).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("2 templates");
    expect(within(card("Classic")).getByText("Curri")).toBeInTheDocument();
    expect(within(card("Classic (mine)")).getByText("Yours")).toBeInTheDocument();
    expect(within(card("Classic")).getByText("Serif text")).toBeInTheDocument();
  });

  it("decides Curri or Yours by owner, not by whether the template is public", () => {
    mockTemplatesState = { templates: [{ ...CURRI, auth0_user_id: USER_ID }, { ...MINE, auth0_user_id: "auth0|other" }], isLoading: false };
    renderGallery();

    expect(within(card("Classic")).getByText("Yours")).toBeInTheDocument();
    expect(within(card("Classic (mine)")).getByText("Curri")).toBeInTheDocument();
  });

  it("counts every template the API has, not only the first page", () => {
    mockTemplatesState = { templates: [CURRI, MINE], total: 120, isLoading: false };
    renderGallery();

    expect(screen.getByRole("status")).toHaveTextContent("Showing 2 of 120 templates");
  });

  it("says it is loading until the templates and the user are known", () => {
    (useUser as jest.Mock).mockReturnValue({ user: undefined, isLoading: true });
    renderGallery();

    expect(screen.getByRole("status")).toHaveTextContent("Loading templates");
    expect(screen.queryByRole("article")).not.toBeInTheDocument();
  });

  it("filters by owner and by search, and clears both from the empty state", () => {
    renderGallery();

    fireEvent.click(screen.getByRole("button", { name: "Yours" }));
    expect(screen.queryByRole("article", { name: "Classic" })).not.toBeInTheDocument();
    expect(card("Classic (mine)")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Showing 1 of 2 templates");

    fireEvent.click(screen.getByRole("button", { name: "All" }));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "serif" } });
    expect(card("Classic")).toBeInTheDocument();
    expect(screen.queryByRole("article", { name: "Classic (mine)" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("searchbox", { name: "Search templates" }), { target: { value: "modern" } });
    expect(screen.getByRole("heading", { name: "No templates found" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getAllByRole("article")).toHaveLength(2);
  });

  it("links the card to the template workspace, and opens it from the menu", () => {
    renderGallery();

    expect(within(card("Classic")).getByRole("link", { name: "Open Classic" })).toHaveAttribute(
      "href",
      "/dashboard/cv-templates/tpl-curri"
    );
    expect(within(card("Classic")).getByRole("link", { name: "Classic" })).toHaveAttribute(
      "href",
      "/dashboard/cv-templates/tpl-curri"
    );
    fireEvent.click(within(card("Classic")).getByRole("button", { name: "More for Classic" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Open" }));
    expect(mockPush).toHaveBeenCalledWith("/dashboard/cv-templates/tpl-curri");
  });

  it("adds a template to the chat", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("button", { name: "Add Classic to chat" }));
    expect(useChatContextStore.getState().activeContext).toEqual(
      expect.objectContaining({ id: "template-tpl-curri", type: "template", label: "Classic" })
    );
  });

  it("duplicates any template and deletes only the user's own, after the inline confirm", () => {
    renderGallery();

    fireEvent.click(within(card("Classic")).getByRole("button", { name: "More for Classic" }));
    let menu = screen.getByRole("menu");
    expect(within(menu).queryByRole("menuitem", { name: "Delete" })).not.toBeInTheDocument();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Duplicate" }));
    expect(mockDuplicate).toHaveBeenCalledWith("tpl-curri");

    fireEvent.click(within(card("Classic (mine)")).getByRole("button", { name: "More for Classic (mine)" }));
    menu = screen.getByRole("menu");
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    expect(within(menu).getByText("Delete this template?")).toBeInTheDocument();
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Delete" }));
    expect(mockDelete).toHaveBeenCalledWith("tpl-mine");
  });

  it("offers a retry when the templates fail to load", () => {
    mockTemplatesState = { templates: [], isLoading: false, error: new Error("down") };
    renderGallery();

    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(mockMutate).toHaveBeenCalled();
  });
});
