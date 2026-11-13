import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import JobTab from "../JobTab";

jest.mock("@/hooks/useSnackbar", () => ({ useSnackbar: () => ({ showSnackbar: jest.fn() }) }));
jest.mock("@/components/dashboard/views/jobs-for-you/hooks/usePostingDetail", () => ({
  usePostingDetail: () => ({ item: null, error: null, notFound: false, refresh: jest.fn() }),
}));

const renderTab = (url: string) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <JobTab cv={{ job_title: "Frontend Engineer", company_name: "Acme", job_post_url: url }} />
    </ThemeProvider>
  );

describe("JobTab posting link", () => {
  it("links an https posting", () => {
    renderTab("https://example.com/job");

    expect(screen.getByRole("link", { name: /View the full posting/ })).toHaveAttribute("href", "https://example.com/job");
  });

  it.each(["ftp://x", "javascript:alert(1)"])("shows no link for %s", (url) => {
    renderTab(url);

    expect(screen.getByRole("heading", { name: "Frontend Engineer" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /View the full posting/ })).not.toBeInTheDocument();
  });
});
