import React from "react";
import { render, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import TemplateCard from "../TemplateCard";
import type { Template } from "@/types/style.types";

const TEMPLATE = { id: "tpl-1", name: "Classic", is_public: true, auth0_user_id: "auth0|curri", style_variables: {} } as unknown as Template;

const renderCard = (template: Template, curri = true) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <TemplateCard template={template} curri={curri} onOpen={jest.fn()} onDuplicate={jest.fn()} onDelete={jest.fn()} />
    </ThemeProvider>
  );

describe("TemplateCard tags", () => {
  it("tags a template with a photo spot Photo, after who owns it", () => {
    renderCard({ ...TEMPLATE, has_photo_spot: true }, false);

    const card = screen.getByRole("article", { name: "Classic" });
    expect(within(card).getByText("Yours")).toBeInTheDocument();
    expect(within(card).getByText("Photo")).toBeInTheDocument();
  });

  it.each([[{ has_photo_spot: false }], [{}]])("adds no Photo tag for %p", (extra) => {
    renderCard({ ...TEMPLATE, ...extra });

    const card = screen.getByRole("article", { name: "Classic" });
    expect(within(card).getByText("Curri")).toBeInTheDocument();
    expect(within(card).queryByText("Photo")).not.toBeInTheDocument();
  });
});
