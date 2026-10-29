/**
 * The robots rules: a crawler follows only its most specific group, so a
 * named Googlebot group must disallow everything the `*` group does.
 */

import robots from "../robots";

type Rule = { userAgent?: string | string[]; allow?: string | string[]; disallow?: string | string[] };

const rules = robots().rules as Rule[];
const groupFor = (userAgent: string) => rules.find((rule) => rule.userAgent === userAgent);
const asList = (value: string | string[] | undefined) => (value === undefined ? [] : Array.isArray(value) ? value : [value]);

describe("robots rules", () => {
  it.each(["/dashboard/", "/api/", "/auth/", "/test-auth-backend", "/dev/"])(
    "Googlebot disallows %s",
    (disallowed) => {
      expect(asList(groupFor("Googlebot")?.disallow)).toContain(disallowed);
    }
  );

  it("Googlebot disallows everything the * group does", () => {
    expect(asList(groupFor("Googlebot")?.disallow)).toEqual(expect.arrayContaining(asList(groupFor("*")?.disallow)));
  });

  it("keeps the Googlebot-Image group crawling the whole site", () => {
    expect(groupFor("Googlebot-Image")).toEqual({ userAgent: "Googlebot-Image", allow: "/" });
  });

  it("lists only the page sitemap: the home page plays no videos", () => {
    expect(robots().sitemap).toEqual(["https://curri-ai.com/sitemap.xml"]);
  });
});
