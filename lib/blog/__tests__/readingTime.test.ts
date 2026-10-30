import { readingMinutes } from "../readingTime";

const words = (count: number) => Array.from({ length: count }, () => "word").join(" ");

describe("readingMinutes", () => {
  it.each([
    [0, 1],
    [1, 1],
    [230, 1],
    [231, 2],
    [460, 2],
    [461, 3],
  ])("reads %i words in %i minute(s), rounded up, at least 1", (count, minutes) => {
    expect(readingMinutes(words(count))).toBe(minutes);
  });

  it("leaves out markdown marks, images and link URLs", () => {
    const marks = "\n\n## \n\n- \n\n> \n\n---\n\n| | |\n\n![A screenshot of the editor](/blog/images/a/editor.png)\n";
    expect(readingMinutes(words(230) + marks)).toBe(1);
    expect(readingMinutes(`${words(229)} [pricing](https://curri-ai.com/pricing)`)).toBe(1);
  });

  it("counts a link's text and the words of headings, lists and tables", () => {
    expect(readingMinutes(`${words(230)} [see pricing](/pricing)`)).toBe(2);
    expect(readingMinutes(`## ${words(100)}\n\n- ${words(100)}\n\n| ${words(31)} |`)).toBe(2);
  });
});
