import React from "react";
import { act, render as rtlRender, screen, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import JobCardGrid from "../JobCardGrid";

const appTheme = createAppTheme();
const ThemeWrapper = ({ children }: { children: React.ReactNode }) => (
  <ThemeProvider theme={appTheme}>{children}</ThemeProvider>
);
const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: ThemeWrapper });

const grid = (names: string[], props: Partial<React.ComponentProps<typeof JobCardGrid>> = {}) => (
  <JobCardGrid aria-label="Jobs" {...props}>
    {names.map((name) => (
      <div key={name}>{name}</div>
    ))}
  </JobCardGrid>
);

interface FakeAnimation {
  keyframes: Keyframe[];
  options: KeyframeAnimationOptions;
  finish: () => Promise<void>;
  cancel: jest.Mock;
}

/** Stubs `Element.prototype.animate` with animations that finish when the test says so. */
function stubAnimate() {
  const animations: FakeAnimation[] = [];
  const animate = jest.fn(function (keyframes: Keyframe[], options: KeyframeAnimationOptions) {
    let resolve!: () => void;
    const finished = new Promise<void>((done) => {
      resolve = done;
    });
    const fake: FakeAnimation = {
      keyframes,
      options,
      cancel: jest.fn(),
      finish: async () => {
        await act(async () => {
          resolve();
          await finished;
        });
      },
    };
    animations.push(fake);
    return { finished, cancel: fake.cancel };
  });
  Object.defineProperty(Element.prototype, "animate", { configurable: true, writable: true, value: animate });
  return { animate, animations };
}

/** Each cell sits 100px below the one before it; returns the undo. */
function stubCellTops() {
  const top = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetTop");
  Object.defineProperty(HTMLElement.prototype, "offsetTop", {
    configurable: true,
    get(this: HTMLElement) {
      return this instanceof HTMLLIElement ? Array.from(this.parentElement!.children).indexOf(this) * 100 : 0;
    },
  });
  return () => {
    if (top) Object.defineProperty(HTMLElement.prototype, "offsetTop", top);
  };
}

function stubReducedMotion(reduce: boolean) {
  window.matchMedia = jest.fn().mockImplementation((query: string) => ({
    matches: reduce,
    media: query,
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  })) as unknown as typeof window.matchMedia;
}

afterEach(() => {
  delete (Element.prototype as Partial<Element>).animate;
  // @ts-expect-error jsdom has no matchMedia: back to none
  delete window.matchMedia;
});

describe("JobCardGrid motion", () => {
  it("removes a card at once where the Web Animations API is missing", () => {
    const { rerender } = render(grid(["A", "B"]));
    rerender(grid(["B"]));

    expect(screen.queryByText("A")).not.toBeInTheDocument();
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(1);
  });

  it("keeps a removed card as an inert ghost until its animation finishes", async () => {
    const { animations } = stubAnimate();
    const { rerender } = render(grid(["A", "B"]));
    expect(animations).toHaveLength(0);

    rerender(grid(["B"]));

    const ghost = screen.getByText("A").parentElement as HTMLElement;
    expect(ghost).toHaveAttribute("aria-hidden", "true");
    expect(ghost).toHaveAttribute("inert");
    expect(ghost).toHaveAttribute("role", "presentation");
    expect(ghost).toHaveStyle({ position: "absolute", pointerEvents: "none" });
    // Only the card that stays is a list item.
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("list").querySelectorAll(":scope > li")).toHaveLength(1);

    expect(animations).toHaveLength(1);
    expect(animations[0].keyframes).toEqual([
      { opacity: 1, transform: "scale(1)" },
      { opacity: 0, transform: "scale(0.98)" },
    ]);
    expect(animations[0].options).toMatchObject({ duration: appTheme.tokens.motion.base, fill: "forwards" });

    await animations[0].finish();
    expect(screen.queryByText("A")).not.toBeInTheDocument();
    expect(screen.getByText("B")).toBeInTheDocument();
  });

  it("drops the ghost of a card that comes back", () => {
    const { animations } = stubAnimate();
    const { rerender } = render(grid(["A", "B"]));
    rerender(grid(["B"]));
    expect(screen.getAllByText("A")).toHaveLength(1);

    rerender(grid(["A", "B"]));

    expect(screen.getAllByText("A")).toHaveLength(1);
    expect(screen.getByText("A").closest("li")).not.toBeNull();
    expect(animations[0].cancel).toHaveBeenCalled();
  });

  it("fades in cards that arrive, one after another, but not the first list on screen", () => {
    const { animations } = stubAnimate();
    const { rerender } = render(grid(["A"]));
    expect(animations).toHaveLength(0);

    rerender(grid(["A", "B", "C"]));

    expect(animations).toHaveLength(2);
    expect(animations[0].keyframes).toEqual([
      { opacity: 0, transform: "translateY(6px)" },
      { opacity: 1, transform: "none" },
    ]);
    expect(animations[0].options).toMatchObject({ duration: appTheme.tokens.motion.slow, delay: 0, fill: "backwards" });
    expect(animations[1].options.delay).toBeGreaterThan(0);
    expect(animations[1].options.delay).toBeLessThanOrEqual(150);
  });

  it("fades in the cards that replace the skeletons", () => {
    const { animations } = stubAnimate();
    const { rerender } = render(<JobCardGrid loading />);
    rerender(grid(["A", "B"]));

    expect(animations).toHaveLength(2);
  });

  it("caps the stagger of a large arrival", () => {
    const { animations } = stubAnimate();
    const { rerender } = render(grid(["A"]));
    rerender(grid(["A", ...Array.from({ length: 30 }, (_, index) => `N${index}`)]));

    const delays = animations.map((animation) => Number(animation.options.delay));
    expect(Math.max(...delays)).toBeLessThanOrEqual(150);
  });

  it("glides the cards that stay to their new place", () => {
    const restore = stubCellTops();
    try {
      const { animations } = stubAnimate();
      const { rerender } = render(grid(["A", "B", "C"]));
      rerender(grid(["B", "C"]));

      const glides = animations.filter((animation) => "translate" in animation.keyframes[0]);
      expect(glides).toHaveLength(2);
      expect(glides[0].keyframes).toEqual([{ translate: "0px 100px" }, { translate: "none" }]);
      expect(glides[0].options).toMatchObject({ duration: appTheme.tokens.motion.slow });
    } finally {
      restore();
    }
  });

  it("starts a glide from where the card is on screen when an earlier glide is still running", () => {
    const restore = stubCellTops();
    try {
      const { animations } = stubAnimate();
      const { rerender } = render(grid(["A", "B", "C"]));
      rerender(grid(["B", "C"]));
      const glides = () => animations.filter((animation) => "translate" in animation.keyframes[0]);
      expect(glides()).toHaveLength(2);
      const [, glideOfC] = glides();
      // The commit that follows (the ghost's) moves nothing: the glides carry on.
      expect(glideOfC.cancel).not.toHaveBeenCalled();

      // C is 40px off its place, mid-glide, when B leaves.
      const computed = jest.spyOn(window, "getComputedStyle").mockImplementation(
        () => ({ translate: "0px 40px" }) as unknown as CSSStyleDeclaration
      );
      rerender(grid(["C"]));
      computed.mockRestore();

      // C was at 100 and is now at 0: 100 + 40 from where it is on screen. Its first glide is cancelled.
      expect(glides()).toHaveLength(3);
      expect(glides()[2].keyframes).toEqual([{ translate: "0px 140px" }, { translate: "none" }]);
      expect(glideOfC.cancel).toHaveBeenCalled();
    } finally {
      restore();
    }
  });

  it("lets a card that is still fading in keep fading while it moves", () => {
    const restore = stubCellTops();
    try {
      const { animations } = stubAnimate();
      const { rerender } = render(grid(["A", "B"]));
      rerender(grid(["A", "B", "C"]));
      const fadeIn = animations.find((animation) => "opacity" in animation.keyframes[0] && animation.keyframes[0].opacity === 0)!;

      // A leaves while C is still arriving: C moves up.
      rerender(grid(["B", "C"]));

      expect(fadeIn.cancel).not.toHaveBeenCalled();
      expect(animations.some((animation) => "translate" in animation.keyframes[0])).toBe(true);
    } finally {
      restore();
    }
  });

  it("does not animate, and removes at once, for visitors who prefer reduced motion", () => {
    stubReducedMotion(true);
    const { animate } = stubAnimate();
    const { rerender } = render(grid(["A", "B"]));
    rerender(grid(["B", "C"]));

    expect(animate).not.toHaveBeenCalled();
    expect(screen.queryByText("A")).not.toBeInTheDocument();
  });

  it("is hidden from assistive tech while it holds no cards", () => {
    const { rerender } = render(grid(["A"]));
    expect(screen.getByRole("list")).toBeInTheDocument();

    rerender(grid([]));
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
    expect(document.querySelector("ul")).toHaveAttribute("aria-hidden", "true");
  });

  it("still fades the last cards out when the list empties", async () => {
    const { animations } = stubAnimate();
    const { rerender } = render(grid(["A", "B"]));
    rerender(grid([]));

    expect(screen.getByText("A").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("B").parentElement).toHaveAttribute("aria-hidden", "true");
    expect(animations).toHaveLength(2);

    await animations[0].finish();
    await animations[1].finish();
    expect(screen.queryByText("A")).not.toBeInTheDocument();
    expect(screen.queryByText("B")).not.toBeInTheDocument();
  });

  it("dims the list while it is stale", () => {
    const { rerender } = render(grid(["A"]));
    const list = screen.getByRole("list");
    expect(list).toHaveStyle({ opacity: "1" });

    rerender(grid(["A"], { stale: true }));
    expect(list).toHaveStyle({ opacity: "0.6" });

    rerender(grid(["A"], { stale: false }));
    expect(list).toHaveStyle({ opacity: "1" });
  });
});
