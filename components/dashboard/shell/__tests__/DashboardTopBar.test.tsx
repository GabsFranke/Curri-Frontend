import React from "react";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { SWRConfig } from "swr";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { useUiStore } from "@/store/uiStore";
import DashboardTopBar from "../DashboardTopBar";

let mockPathname = "/dashboard/jobs-for-you";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname, useRouter: () => ({ push: jest.fn() }) }));
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn().mockResolvedValue([{ id: "cv-1", cv_name: "Frontend Developer" }]),
  swrFetcher: jest.fn().mockResolvedValue(undefined),
}));
jest.mock("@/components/common/ThemeSelector", () => function ThemeSelector() {
  return <button type="button">Theme</button>;
});
jest.mock("@/components/common/UserProfileMenu", () => function UserProfileMenu() {
  return <button type="button">Account</button>;
});

const theme = createAppTheme();
const renderBar = (compact = false) =>
  render(
    <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0 }}>
      <ThemeProvider theme={theme}>
        <DashboardTopBar compact={compact} />
      </ThemeProvider>
    </SWRConfig>
  );

const chatButton = () => screen.getByRole("button", { name: "Chat" });

function startRun() {
  useChatStore.getState().createNewSession("s1", "auto", "fast");
  useChatStore.getState().updateSessionState("s1", { streamState: "streaming" });
  useChatSessionStore.setState({ focusedSessionId: "s1" });
}

beforeEach(() => {
  mockPathname = "/dashboard/jobs-for-you";
  useUiStore.setState({ isChatDrawerOpen: false, chatRouteKey: null, chatOpenByRoute: {} });
  useChatSessionStore.setState({ focusedSessionId: null });
  useChatStore.setState({ sessions: {} });
});

describe("DashboardTopBar", () => {
  it("shows the section as the only crumb on a list", () => {
    renderBar();

    expect(screen.getByRole("navigation", { name: "Breadcrumb" })).toHaveTextContent("Jobs");
    expect(screen.getByText("Jobs").closest("li")).toHaveAttribute("aria-current", "page");
  });

  it("shows the section and the CV name in a CV workspace", async () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderBar();

    const name = await screen.findByText("Frontend Developer");
    expect(name.closest("li")).toHaveAttribute("aria-current", "page");
    expect(name).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("link", { name: "CVs" })).toHaveAttribute("href", "/dashboard/my-cvs");
  });

  it("keeps the CV crumb's focus ring clear of the crumb's clipping", async () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderBar();

    const crumb = (await screen.findByRole("button", { name: "Frontend Developer" })).closest("li") as HTMLElement;
    expect(getComputedStyle(crumb).overflow).not.toBe("hidden");
    expect(getComputedStyle(within(crumb).getByText("Frontend Developer")).overflow).toBe("hidden");
    // The section's crumb keeps its width; the CV's name is the one ellipsized.
    expect(getComputedStyle(screen.getByRole("link", { name: "CVs" }).closest("li") as HTMLElement).flexShrink).toBe("0");
  });

  it("makes the CVs gallery's crumb a menu of the open CVs while any is open", async () => {
    mockPathname = "/dashboard/my-cvs";
    useCvViewStore.setState({ openCvIds: [], tabHistory: [] });
    const view = renderBar();
    expect(screen.getByText("CVs").closest("li")).toHaveAttribute("aria-current", "page");
    expect(screen.queryByRole("button", { name: "CVs" })).not.toBeInTheDocument();
    view.unmount();

    useCvViewStore.setState({ openCvIds: ["cv-1"], tabHistory: ["cv-1"] });
    renderBar();
    fireEvent.click(await screen.findByRole("button", { name: "CVs" }));
    expect(await screen.findByRole("menuitem", { name: "Frontend Developer" })).toBeInTheDocument();
  });

  it("makes the CV crumb a menu of the open CVs in a CV workspace", async () => {
    mockPathname = "/dashboard/my-cvs/cv-1";
    renderBar();

    fireEvent.click(await screen.findByRole("button", { name: "Frontend Developer" }));

    expect(screen.getByRole("menu", { name: "Open CVs" })).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Frontend Developer" })).toHaveAttribute("aria-checked", "true");
  });

  it("shows CVs and New CV on the New CV page", () => {
    mockPathname = "/dashboard/my-cvs/new";
    renderBar();

    expect(screen.getByText("New CV").closest("li")).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "CVs" })).toHaveAttribute("href", "/dashboard/my-cvs");
  });

  it("toggles the chat", () => {
    renderBar();

    expect(chatButton()).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(chatButton());
    expect(useUiStore.getState().isChatDrawerOpen).toBe(true);
    expect(chatButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("names the toggle Chat in both states and while a run is active", () => {
    renderBar();
    expect(chatButton()).toHaveAccessibleName("Chat");
    expect(chatButton()).toHaveAttribute("aria-expanded", "false");
    expect(chatButton()).toHaveAttribute("aria-controls", "curri-chat");

    act(() => startRun());
    expect(chatButton()).toHaveAccessibleName("Chat");

    fireEvent.click(chatButton());
    expect(chatButton()).toHaveAccessibleName("Chat");
    expect(chatButton()).toHaveAttribute("aria-expanded", "true");
  });

  it("swaps the outlined bubble for the filled one while the chat is open and has no Curri mark", () => {
    renderBar();
    expect(within(chatButton()).getByTestId("chat-toggle-icon-closed")).toBeInTheDocument();
    expect(within(chatButton()).queryByTestId("chat-toggle-icon-open")).not.toBeInTheDocument();
    // The mark is a "C" in its own element, so any mark left in the button would change the text.
    expect(chatButton()).toHaveTextContent(/^Chat$/);

    fireEvent.click(chatButton());

    expect(within(chatButton()).getByTestId("chat-toggle-icon-open")).toBeInTheDocument();
    expect(within(chatButton()).queryByTestId("chat-toggle-icon-closed")).not.toBeInTheDocument();
  });

  it("announces Curri's step in a live region apart from the button", () => {
    renderBar();
    const status = screen.getByRole("status");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status).toBeEmptyDOMElement();
    expect(chatButton()).not.toContainElement(status);

    act(() => startRun());

    expect(status).toHaveTextContent("Curri is working: Processing your request...");

    act(() => useUiStore.getState().setChatDrawerOpen(true));
    expect(status).toBeEmptyDOMElement();
  });

  it("shows Curri's current step while the chat is closed and a run is active", () => {
    renderBar();
    expect(screen.queryByTestId("curri-run-status")).not.toBeInTheDocument();

    act(() => startRun());

    expect(screen.getByTestId("curri-run-status")).toHaveTextContent("Processing your request...");
    expect(screen.getByRole("progressbar", { hidden: true })).toBeInTheDocument();
  });

  it("hides the status while the chat is open", () => {
    useUiStore.setState({ isChatDrawerOpen: true });
    renderBar();

    act(() => startRun());

    expect(screen.queryByTestId("curri-run-status")).not.toBeInTheDocument();
  });

  it("keeps only the spinner in the compact bar, with the theme and account menu", () => {
    renderBar(true);
    act(() => startRun());

    expect(screen.getByRole("progressbar", { hidden: true })).toBeInTheDocument();
    expect(screen.queryByText("Processing your request...")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Theme" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Account" })).toBeInTheDocument();
  });
});
