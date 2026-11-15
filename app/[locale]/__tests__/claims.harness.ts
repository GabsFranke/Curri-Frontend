/**
 * Claims the public pages may not make: invented numbers, outcomes no one
 * measured and features Curri does not have. Shared by the content and
 * metadata tests (a `.harness.ts` file is not run as a test on its own).
 */
export const UNBACKED_CLAIMS: RegExp[] = [
  /95%/,
  /thousands of/i,
  /traditional builders/i,
  /\d+% of/,
  /\d[\d,]*\+? (users|job seekers|customers)/i,
  // Unverifiable or untrue: no timing is measured, template previews use a sample CV,
  // and the pricing page lists no chat rates.
  /few minutes/i,
  /in minutes/i,
  /with your own content/i,
  /pricing page lists/i,
  // Outcomes no one can promise: Curri cannot see inside an employer's ATS.
  /\bbeat(s|ing)? (the )?(ats|applicant)/i,
  /\bpass(es|ing)? (the )?ats/i,
  /major ats platforms/i,
  /guarantee/i,
  /job-winning/i,
  /perfectly/i,
  /24\/7/,
  // Curri is one agent since 2026-11-02.
  /multi-agent/i,
];

/** En and em dashes: the site's copy uses neither. */
export const LONG_DASHES = new RegExp("[\u2013\u2014]");
