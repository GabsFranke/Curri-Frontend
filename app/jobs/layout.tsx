import JobsHeader from "./JobsHeader";

export default function JobsLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <>
      <JobsHeader />
      {children}
    </>
  );
}
