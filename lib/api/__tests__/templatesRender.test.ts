import { axiosInstance } from "../client";
import { renderTemplate } from "../templates";
import type { StyleVariables } from "@/types/style.types";

jest.mock("../client", () => ({
  axiosInstance: { post: jest.fn() },
}));

const mockPost = axiosInstance.post as jest.Mock;

describe("renderTemplate", () => {
  beforeEach(() => jest.clearAllMocks());

  it("sends style_variables only when they are given", () => {
    const styles = { primary: "#123456" } as unknown as StyleVariables;

    renderTemplate("tpl-1", { n: 1 }, "cv-1");
    expect(mockPost).toHaveBeenLastCalledWith("/api/v1/templates/tpl-1/render", { data: { n: 1 }, cvId: "cv-1" });

    renderTemplate("tpl-1", { n: 1 }, "cv-1", undefined, styles);
    expect(mockPost).toHaveBeenLastCalledWith("/api/v1/templates/tpl-1/render", {
      data: { n: 1 },
      cvId: "cv-1",
      style_variables: styles,
    });
  });

  it("sends scenes: false only when it is asked for, so the server draws no 3D pictures", () => {
    renderTemplate("tpl-1", { n: 1 }, "cv-1", undefined, undefined, false);
    expect(mockPost).toHaveBeenLastCalledWith("/api/v1/templates/tpl-1/render", { data: { n: 1 }, cvId: "cv-1", scenes: false });

    renderTemplate("tpl-1", { n: 1 }, "cv-1", undefined, undefined, undefined);
    expect(mockPost).toHaveBeenLastCalledWith("/api/v1/templates/tpl-1/render", { data: { n: 1 }, cvId: "cv-1" });
  });
});
