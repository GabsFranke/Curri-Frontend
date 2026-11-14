/**
 * The privacy policy's Jobs For You copy: what is stored, the IP address and
 * user agent collected, which job sites receive a search, and the date it
 * changed, the same in the sitemap.
 */

import React from "react";
import { render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import PrivacyPolicyPage from "../page";
import sitemap from "../../../sitemap";

// The sitemap appends the blog's posts; none here.
jest.mock("@/lib/blog/blogServer", () => ({ fetchBlogSitemapEntries: jest.fn().mockResolvedValue([]) }));

const theme = createAppTheme("dark");
const render = (ui: React.ReactElement) => rtlRender(<ThemeProvider theme={theme}>{ui}</ThemeProvider>);

describe("privacy policy", () => {
  it("is dated November 13, 2026, in the page and in the sitemap", async () => {
    render(<PrivacyPolicyPage />);

    expect(screen.getByText("Last Updated: November 13, 2026")).toBeInTheDocument();
    const entry = (await sitemap()).find(({ url }) => url === "https://curri-ai.com/privacy");
    expect(entry?.lastModified).toEqual(new Date("2026-11-13"));
  });

  it("lists what Jobs For You stores, exported and deleted with the account", () => {
    render(<PrivacyPolicyPage />);

    expect(screen.getByRole("heading", { name: "2.4 Jobs For You" })).toBeInTheDocument();
    for (const label of ["Searches:", "Job Activity:", "Run History:", "Settings:", "Jobs For You Data:"]) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(
      screen.getByText("This data is included in your data export and deleted with your account.")
    ).toBeInTheDocument();
  });

  it("lists the IP address and user agent among the data collected automatically, with what they are used for", () => {
    render(<PrivacyPolicyPage />);

    const heading = screen.getByRole("heading", { name: "2.2 Automatically Collected Information" });
    const list = heading.nextElementSibling as HTMLElement;
    expect(within(list).getByText("IP Address and Browser User Agent:").closest("li")).toHaveTextContent(
      "IP Address and Browser User Agent: The IP address is used to limit request rates; the IP address and browser user agent are sent to Careerjet with job searches (see 4.2)"
    );
  });

  it("names the job sites that receive a search, and what Careerjet also receives", () => {
    render(<PrivacyPolicyPage />);

    expect(screen.getByRole("heading", { name: "4.2 Job Sources" })).toBeInTheDocument();
    const sources = screen.getByText(/^When you search for jobs/).textContent;
    for (const site of [
      "Himalayas",
      "Jobicy",
      "Workable",
      "Careerjet",
      "TheirStack",
      "Jobven",
      "Reed",
      "SerpApi",
      "OpenWeb Ninja",
    ]) {
      expect(sources).toContain(site);
    }
    // Signed in or not, a search of the public board never reaches them.
    expect(sources).toContain(
      "TheirStack, Jobven, Reed (United Kingdom searches only), SerpApi (which searches Google Jobs) and OpenWeb Ninja (which searches Indeed, LinkedIn, Google Jobs, Bing, Monster, Glassdoor and ZipRecruiter) are used only for Jobs For You searches, which need an account."
    );
    expect(sources).not.toContain("signed-in");
    expect(screen.getByText(/receives your IP address and\s+browser user agent/)).toBeInTheDocument();
    expect(screen.getByText(/receive no search words/)).toHaveTextContent(
      /RemoteOK and company job boards on Greenhouse, Lever, Ashby and SmartRecruiters/
    );
    // The headings after it keep their order.
    expect(screen.getByRole("heading", { name: "4.3 Legal Requirements" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "4.4 Business Transfers" })).toBeInTheDocument();
  });
});
