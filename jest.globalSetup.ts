/**
 * Runs once before the test workers start, which inherit its environment:
 * every test runs three hours behind UTC (as Sao Paulo), on any machine and
 * in CI, so a test about days and times means the same everywhere.
 */
export default function globalSetup() {
  process.env.TZ = "America/Sao_Paulo";
}
