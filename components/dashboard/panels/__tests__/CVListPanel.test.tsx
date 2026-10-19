import React from "react";
import { act, render } from "@testing-library/react";
import { usePathname, useRouter } from "next/navigation";
import CVListPanel from "../panels/CVListPanel";
import { APPLICATIONS_PATH, MY_CVS_PATH } from "@/components/dashboard/cv-management/cvRoutes";
import { useCVManagementStore } from "@/store/cvManagementStore";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
  usePathname: jest.fn(),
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

beforeEach(() => {
  jest.clearAllMocks();
  mockMasterProps = null;
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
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

  it("makes cards only select on the Applications page", () => {
    (usePathname as jest.Mock).mockReturnValue(APPLICATIONS_PATH);
    render(<CVListPanel />);

    expect(mockMasterProps?.openOnSelect).toBe(false);
  });
});
