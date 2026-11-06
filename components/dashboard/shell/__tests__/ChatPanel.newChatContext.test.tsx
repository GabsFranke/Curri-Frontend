import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { SWRConfig } from "swr";
import { createAppTheme } from "@/styles/theme";
import { toInvokeContext, useChatContextStore } from "@/store/chatContextStore";
import { useChatSessionStore } from "@/store/chatSessionStore";
import { useChatStore } from "@/store/chatStore";
import { startNewChat } from "@/components/dashboard/chat/newChat";
import ChatContextChips from "@/components/dashboard/chat/components/ChatContextChips";
import ChatPanel from "../ChatPanel";

let mockPathname = "/dashboard/jobs-for-you";
jest.mock("next/navigation", () => ({ usePathname: () => mockPathname }));
jest.mock("@/lib/swrFetchers", () => ({
  fetcherCvs: jest.fn().mockResolvedValue([
    { id: "cv-1", cv_name: "Backend CV", job_title: "Engineer", template_id: "tpl-9" },
    { id: "cv-2", cv_name: "Stripe - Frontend Engineer" },
  ]),
}));
jest.mock("@/hooks/useTemplateData", () => ({
  useTemplateData: (id: string | null) => ({ template: id ? { id, name: "Modern", description: "Clean" } : null }),
}));
// The chat window is the chips: what a user would see above the input.
jest.mock("next/dynamic", () => () => ChatContextChips);

let savedChats: Array<{ id: string; activeContext?: Record<string, unknown> }> = [];
// Without the session list the chat cannot tell an empty chat from a saved one.
let listKnown = true;

const ui = () => (
  <SWRConfig value={{ provider: () => new Map(), dedupingInterval: 0, fallback: listKnown ? { "/api/v1/chat/sessions": savedChats } : {} }}>
    <ThemeProvider theme={createAppTheme()}>
      <ChatPanel open onClose={jest.fn()} variant="side" />
    </ThemeProvider>
  </SWRConfig>
);

/** Renders the panel on `path`; `goTo` moves the page under the mounted chat. */
function mountOn(path: string) {
  mockPathname = path;
  const view = render(ui());
  return {
    goTo: (next: string) => {
      mockPathname = next;
      view.rerender(ui());
    },
  };
}

const chips = () => screen.queryAllByTestId("chat-context-chip").map((chip) => chip.textContent);
const heading = () => screen.getByRole("heading", { level: 2 }).textContent?.replace(/ /g, " ");
const newChat = () => fireEvent.click(screen.getByRole("button", { name: "New chat" }));
const backendCv = () => screen.findByRole("heading", { name: /^Backend CV\s· CV$/ });
const userChip = () =>
  act(() => {
    useChatContextStore.getState().addToContext({ id: "job-1", type: "job", data: { jobTitle: "Staff" }, label: "Staff Engineer" });
  });
const user = (id: string, metadata: Record<string, unknown> | null) => ({
  id,
  role: "USER" as const,
  content: "Hello",
  timestamp: "2026-11-05T10:00:00Z",
  agent_type: null,
  metadata,
});

beforeEach(() => {
  mockPathname = "/dashboard/jobs-for-you";
  savedChats = [];
  listKnown = true;
  useChatSessionStore.setState({ activeSessionIds: [], focusedSessionId: null, initialMessageForSession: {} });
  useChatStore.setState({ sessions: {} });
  useChatContextStore.getState().reset();
  act(() => {
    startNewChat();
  });
});

describe("an empty chat carries the page's CV or template", () => {
  it("adds the CV on arriving at its page, as a chip the payload carries, and names the chat after it", async () => {
    mountOn("/dashboard/my-cvs/cv-1");

    expect(await backendCv()).toBeInTheDocument();
    expect(chips()).toEqual(["CVBackend CV"]);
    expect(toInvokeContext(useChatContextStore.getState().items)).toEqual({
      items: [expect.objectContaining({ type: "cv", cvId: "cv-1", cvName: "Backend CV", templateId: "tpl-9", label: "Backend CV" })],
    });
  });

  it("adds the template of a template page", () => {
    mountOn("/dashboard/cv-templates/tpl-1");

    expect(chips()).toEqual(["TemplateModern"]);
    expect(heading()).toBe("Modern · template");
  });

  it("adds it to a chat made on another page, once the user comes to the CV", async () => {
    const { goTo } = mountOn("/dashboard/jobs-for-you");
    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");

    goTo("/dashboard/my-cvs/cv-1");

    expect(await backendCv()).toBeInTheDocument();
    expect(chips()).toEqual(["CVBackend CV"]);
  });

  it("moves the chip to the next CV, and takes it out on a page with no subject", async () => {
    const { goTo } = mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();

    goTo("/dashboard/my-cvs/cv-2");
    expect(await screen.findByRole("heading", { name: /^Stripe\s· CV$/ })).toBeInTheDocument();
    expect(chips()).toEqual(["CVStripe - Frontend Engineer"]);

    goTo("/dashboard/applications");
    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");
  });

  it("leaves a chip the user added alone through arriving, moving, removing and leaving", async () => {
    userChip();
    const { goTo } = mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();
    expect(chips()).toEqual(["JobStaff Engineer", "CVBackend CV"]);

    goTo("/dashboard/my-cvs/cv-2");
    await screen.findByRole("heading", { name: /^Stripe\s· CV$/ });
    expect(chips()).toEqual(["JobStaff Engineer", "CVStripe - Frontend Engineer"]);

    fireEvent.click(screen.getByRole("button", { name: "Remove Stripe - Frontend Engineer from chat context" }));
    goTo("/dashboard/cv-templates/tpl-1");
    goTo("/dashboard/applications");
    expect(chips()).toEqual(["JobStaff Engineer"]);
  });

  it("leaves a CV the user added themselves when they leave its page", async () => {
    act(() => {
      useChatContextStore.getState().addCvToContext({ id: "cv-1", cv_name: "Backend CV" } as never);
    });
    const { goTo } = mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();

    goTo("/dashboard/applications");

    expect(chips()).toEqual(["CVBackend CV"]);
  });

  it("leaves a CV the user added again after the chat added it", async () => {
    const { goTo } = mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();

    act(() => {
      useChatContextStore.getState().addCvToContext({ id: "cv-1", cv_name: "Backend CV" } as never);
    });
    goTo("/dashboard/applications");

    expect(chips()).toEqual(["CVBackend CV"]);
  });

  it("does not add the chip again after the user removed it, until New chat", async () => {
    const { goTo } = mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();

    fireEvent.click(screen.getByRole("button", { name: "Remove Backend CV from chat context" }));
    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");
    goTo("/dashboard/applications");
    goTo("/dashboard/my-cvs/cv-1");
    expect(chips()).toEqual([]);

    newChat();
    expect(chips()).toEqual(["CVBackend CV"]);
  });
});

describe("a chat that has messages", () => {
  const withMessage = (metadata: Record<string, unknown> | null) =>
    act(() => {
      useChatStore.getState().addMessage(useChatSessionStore.getState().focusedSessionId!, user("u1", metadata));
    });

  it("gets no chip, and the page's CV does not name it", async () => {
    withMessage(null);
    mountOn("/dashboard/my-cvs/cv-1");
    await screen.findByRole("heading", { level: 2 });

    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");
  });

  it("is named after the CV when its messages carried that CV, with no chip", async () => {
    withMessage({ contextItems: [{ type: "cv", label: "Backend CV", cvId: "cv-1" }] });
    mountOn("/dashboard/my-cvs/cv-1");

    expect(await backendCv()).toBeInTheDocument();
    expect(chips()).toEqual([]);
  });

  it("is not named after the CV when its messages carried another one", async () => {
    withMessage({ contextItems: [{ type: "cv", label: "Stripe", cvId: "cv-2" }] });
    mountOn("/dashboard/my-cvs/cv-1");
    await screen.findByRole("heading", { level: 2 });
    await act(async () => {});

    expect(heading()).toBe("Curri");
  });

  it("is named after the CV from a saved chat's active context, and gets no chip", async () => {
    savedChats = [{ id: useChatSessionStore.getState().focusedSessionId!, activeContext: { cvId: "cv-1", cvName: "Backend CV" } }];
    mountOn("/dashboard/my-cvs/cv-1");

    expect(await backendCv()).toBeInTheDocument();
    expect(chips()).toEqual([]);
  });

  it("takes the chip back out when the user moves to a chat that has messages", async () => {
    mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();
    expect(chips()).toEqual(["CVBackend CV"]);

    act(() => {
      useChatStore.getState().createNewSession("sent", "fast");
      useChatStore.getState().addMessage("sent", user("u1", null));
      useChatSessionStore.getState().openSession("sent");
    });

    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");
  });

  it("does not add the chip again after the message that carried it was sent", async () => {
    mountOn("/dashboard/my-cvs/cv-1");
    await backendCv();

    act(() => {
      useChatStore.getState().addMessage(useChatSessionStore.getState().focusedSessionId!, user("u1", null));
      useChatContextStore.getState().markContextAsSent();
    });

    expect(chips()).toEqual([]);
  });
});

describe("when the chat cannot tell, and elsewhere", () => {
  it("adds nothing before the chat's session list is read", async () => {
    listKnown = false;
    mountOn("/dashboard/my-cvs/cv-1");
    await screen.findByRole("heading", { level: 2 });
    await act(async () => {});

    expect(chips()).toEqual([]);
    expect(heading()).toBe("Curri");
  });

  it.each(["/dashboard/jobs-for-you", "/dashboard/my-cvs", "/dashboard/my-cvs/new", "/dashboard/cv-templates"])("a new chat stays empty on %s", (path) => {
    mountOn(path);

    newChat();

    expect(chips()).toEqual([]);
  });
});
