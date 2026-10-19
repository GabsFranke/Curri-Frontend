import { act, renderHook } from "@testing-library/react";
import { useCvSelection } from "../useCvSelection";

const setup = (initial: readonly string[] | undefined) =>
  renderHook(({ ids }: { ids: readonly string[] | undefined }) => useCvSelection(ids), {
    initialProps: { ids: initial },
  });

const selected = (result: { current: ReturnType<typeof useCvSelection> }) => [...result.current.selectedIds].sort();

describe("useCvSelection", () => {
  it("toggles a CV on and off", () => {
    const { result } = setup(["a", "b"]);

    act(() => result.current.toggle("a"));
    expect(selected(result)).toEqual(["a"]);

    act(() => result.current.toggle("a"));
    expect(selected(result)).toEqual([]);
  });

  it("adds a Shift range in render order, duplicates removed", () => {
    // "b" shows twice (two tag groups): the range counts it once, at its first place.
    const { result } = setup(["a", "b", "c", "b", "d", "e"]);

    act(() => result.current.toggle("a"));
    act(() => result.current.selectRange("d"));
    expect(selected(result)).toEqual(["a", "b", "c", "d"]);

    // Backwards from the new anchor ("d").
    act(() => result.current.clear());
    act(() => result.current.toggle("e"));
    act(() => result.current.selectRange("c"));
    expect(selected(result)).toEqual(["c", "d", "e"]);
  });

  it("toggles on a Shift click without an anchor", () => {
    const { result } = setup(["a", "b", "c"]);

    act(() => result.current.selectRange("b"));

    expect(selected(result)).toEqual(["b"]);
  });

  it("selects all rendered CVs once, and a group's CVs on and off", () => {
    const { result } = setup(["a", "b", "a", "c"]);

    act(() => result.current.selectAll());
    expect(selected(result)).toEqual(["a", "b", "c"]);

    act(() => result.current.setMany(["a", "b"], false));
    expect(selected(result)).toEqual(["c"]);

    act(() => result.current.setMany(["a"], true));
    expect(selected(result)).toEqual(["a", "c"]);
  });

  it("drops CVs that stop rendering (a filter or a collapsed group), and keeps them out", () => {
    const { result, rerender } = setup(["a", "b", "c"]);
    act(() => result.current.selectAll());

    // A group with "b" and "c" collapses.
    rerender({ ids: ["a"] });
    expect(selected(result)).toEqual(["a"]);

    // It opens again: "b" and "c" are not selected any more.
    rerender({ ids: ["a", "b", "c"] });
    expect(selected(result)).toEqual(["a"]);
  });

  it("drops nothing while the list is still loading", () => {
    const { result, rerender } = setup(["a", "b"]);
    act(() => result.current.selectAll());

    rerender({ ids: undefined });
    expect(selected(result)).toEqual(["a", "b"]);

    rerender({ ids: ["a", "b"] });
    expect(selected(result)).toEqual(["a", "b"]);
  });

  it("clears and replaces the selection", () => {
    const { result } = setup(["a", "b", "c"]);
    act(() => result.current.selectAll());

    act(() => result.current.replace(["b"]));
    expect(selected(result)).toEqual(["b"]);

    act(() => result.current.clear());
    expect(selected(result)).toEqual([]);
  });
});
