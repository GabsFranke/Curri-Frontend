import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ApplicationCard from "../ApplicationCard";
import type { CvApplication } from "@/lib/api/cv";

const application: CvApplication = {
  id: "app-1",
  cv_metadata_id: "cv-1",
  company_name: "micro1",
  job_title: "AI/ML Engineer, Internal Platforms",
  application_date: new Date("2026-10-19T12:00:00"),
  status: "APPLIED",
  notes: "Spoke with the recruiter.",
  application_url: "https://example.com/jobs/1",
  contact_person: "Dana",
  follow_up_date: null,
  priority: "HIGH",
  source: "jobs-for-you",
  created_at: new Date("2026-10-19T12:00:00"),
  updated_at: new Date("2026-10-19T12:00:00"),
};

describe("ApplicationCard", () => {
  it("shows the company, the status in sentence case, the job and the date applied", () => {
    render(<ApplicationCard application={application} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByRole("article", { name: "micro1" })).toBeInTheDocument();
    expect(screen.getByText("Applied")).toBeInTheDocument();
    expect(screen.getByText("AI/ML Engineer, Internal Platforms · Applied Oct 19, 2026")).toBeInTheDocument();
  });

  it("shows the posting, source, contact and priority", () => {
    render(<ApplicationCard application={application} onEdit={jest.fn()} onDelete={jest.fn()} />);

    expect(screen.getByRole("link", { name: "View posting" })).toHaveAttribute("href", "https://example.com/jobs/1");
    expect(screen.getByText("Source: jobs-for-you")).toBeInTheDocument();
    expect(screen.getByText("Dana")).toBeInTheDocument();
    expect(screen.getByText("High priority")).toBeInTheDocument();
  });

  it("edits and deletes through named buttons", () => {
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    render(<ApplicationCard application={application} onEdit={onEdit} onDelete={onDelete} />);

    fireEvent.click(screen.getByRole("button", { name: "Edit application" }));
    fireEvent.click(screen.getByRole("button", { name: "Delete application" }));

    expect(onEdit).toHaveBeenCalledWith(application);
    expect(onDelete).toHaveBeenCalledWith(application);
  });

  it("shows the notes behind a disclosure", () => {
    render(<ApplicationCard application={application} onEdit={jest.fn()} onDelete={jest.fn()} />);

    const toggle = screen.getByRole("button", { name: "Notes" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("Spoke with the recruiter.")).toBeVisible();
  });
});
