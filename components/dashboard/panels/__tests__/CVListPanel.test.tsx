import React from "react";
import { act, render } from "@testing-library/react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import CVListPanel from "../panels/CVListPanel";
import { APPLICATIONS_PATH, MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { useCVManagementStore } from "@/store/cvManagementStore";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
  useSearchParams: jest.fn(),
}));

let mockMasterProps: {
  selectedCvId: string | null;
  onCvSelect: (cvId: string | null) => void;
  openOnSelect?: boolean;
} | null = null;

jest.mock("@/components/dashboard/cv-management/CVListMaster", () => ({
  __esModule: true,
  default: (props: NonNullable<typeof mockMasterProps>) => {
    mockMasterProps = props;
    return null;
  },
}));

const mockPush = jest.fn();
const mockReplace = jest.fn();

const withSearch = (search: string) => (useSearchParams as jest.Mock).mockReturnValue(new URLSearchParams(search));

beforeEach(() => {
  jest.clearAllMocks();
  mockMasterProps = null;
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush, replace: mockReplace });
  withSearch("");
  useCVManagementStore.setState({ selectedCvId: null });
});

describe("CVListPanel", () => {
  it("selects the CV without navigating", () => {
    (usePathname as jest.Mock).mockReturnValue("/dashboard/profile");
    render(<CVListPanel />);

    act(() => mockMasterProps?.onCvSelect("cv-1"));

    expect(useCVManagementStore.getState().selectedCvId).toBe("cv-1");
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("lets cards open the CV outside the Applications page", () => {
    (usePathname as jest.Mock).mockReturnValue(MY_CVS_PATH);
    render(<CVListPanel />);

    expect(mockMasterProps?.openOnSelect).toBe(true);
  });

  it("makes a card filter the Applications page to its CV, keeping the open application", () => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
    withSearch("application=app-1");
    render(<CVListPanel />);

    expect(mockMasterProps?.openOnSelect).toBe(false);
    act(() => mockMasterProps?.onCvSelect("cv-1"));

    expect(mockReplace).toHaveBeenCalledWith(`${APPLICATIONS_PATH}?application=app-1&cv=cv-1`, { scroll: false });
    expect(useCVManagementStore.getState().selectedCvId).toBeNull();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("highlights the CV the Applications page is filtered to, and shows all CVs again on it", () => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
    useCVManagementStore.setState({ selectedCvId: "cv-in-a-tab" });
    withSearch("cv=cv-2");
    render(<CVListPanel />);

    expect(mockMasterProps?.selectedCvId).toBe("cv-2");
    act(() => mockMasterProps?.onCvSelect(null));
    expect(mockReplace).toHaveBeenCalledWith(APPLICATIONS_PATH, { scroll: false });
  });

  it("highlights nothing while the page shows the applications without a CV", () => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
    withSearch("cv=none");
    render(<CVListPanel />);

    expect(mockMasterProps?.selectedCvId).toBeNull();
  });
});
