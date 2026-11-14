import fs from "fs";
import path from "path";
import { keywordCoverage } from "@/components/dashboard/cv-workspace/jobKeywords";
import { SAMPLE_PEOPLE, samplePeople, type SamplePerson } from "../samplePersonas";
import { toSegments } from "../heroData";
import type { PersonaFile, TemplateFile } from "../sample/sampleFiles";

/*
 * The sample's files come from the backend's `npm run landing:samples`. Until they
 * are written the checks that read them skip with a message; the rest of the
 * content checks (the people alone) always run.
 */
const DIR = path.join(process.cwd(), "public", "landing-sample");
const filesExist = SAMPLE_PEOPLE.every((person) => fs.existsSync(path.join(DIR, `${person.id}.json`)));
const readJson = <T>(...parts: string[]): T => JSON.parse(fs.readFileSync(path.join(DIR, ...parts), "utf8")) as T;

const keywordsOf = (person: SamplePerson, statuses: string[]) =>
  person.posting.requirements
    .filter((requirement) => statuses.includes(requirement.status))
    .flatMap((requirement) => toSegments(requirement.text).flatMap((segment) => (segment.key ? [segment.text] : [])));

/** The CV's text as Curri writes it: the write inputs, without the chat row's own label. */
const cvOf = (file: PersonaFile) => file.writes.map(({ input }) => ({ ...input, user_facing_msg: undefined }));

describe("sample people", () => {
  it.each(SAMPLE_PEOPLE)("$name has a plan, requirements with notes and a keyword in every marked requirement", (person) => {
    expect(person.plan.length).toBeGreaterThanOrEqual(3);
    expect(person.posting.requirements.length).toBeGreaterThanOrEqual(5);
    expect(person.posting.requirements.every((requirement) => requirement.note.trim() !== "")).toBe(true);
    expect(keywordsOf(person, ["met", "partial", "missing"]).length).toBeGreaterThanOrEqual(5);
    expect([person.name, person.role, person.thinking, person.check, person.answer].join(" ")).not.toContain(String.fromCharCode(8212));
  });
});

(filesExist ? describe : describe.skip)(
  filesExist ? "sample files" : "sample files (skipped: public/landing-sample/ is not written yet, run npm run landing:samples in the backend)",
  () => {
    it.each(SAMPLE_PEOPLE)("$name's tailored CV holds every keyword of the requirements it meets or partly meets", (person) => {
      const file = readJson<PersonaFile>(`${person.id}.json`);
      const { matched, total } = keywordCoverage(keywordsOf(person, ["met", "partial"]), cvOf(file));

      expect(total).toBeGreaterThan(0);
      expect(matched).toHaveLength(total);
    });

    it.each(SAMPLE_PEOPLE)("$name's CV does not claim the keywords the profile lacks", (person) => {
      const file = readJson<PersonaFile>(`${person.id}.json`);
      const missing = keywordsOf(person, ["missing"]);

      // A person who meets everything has nothing to leave out.
      expect(keywordCoverage(missing, cvOf(file)).matched).toEqual([]);
    });

    it.each(SAMPLE_PEOPLE)("$name has the own template first, a frame for every write and a picture for each template", (person) => {
      const file = readJson<PersonaFile>(`${person.id}.json`);

      expect(file.persona).toBe(person.id);
      expect(file.name).toBe(person.name);
      expect(file.photo.startsWith("data:image/")).toBe(true);
      expect(file.templates.length).toBeGreaterThanOrEqual(2);
      expect(file.writes.length).toBeGreaterThan(0);
      for (const { tool, input } of file.writes) {
        expect(tool).toMatch(/^(update_about_me|update_summary|add_experience_item|add_education_item|add_certification_item|add_skill_category)$/);
        expect(typeof input.user_facing_msg).toBe("string");
      }
      for (const { slug } of file.templates) {
        const template = readJson<TemplateFile>(person.id, `${slug}.json`);
        expect(template.slug).toBe(slug);
        expect(template.frames).toHaveLength(file.writes.length + 1);
        expect(fs.existsSync(path.join(DIR, person.id, `${slug}.webp`))).toBe(true);
      }
    });
  }
);

/*
 * The other languages: the same people as the English ones (ids, scores, statuses), their own words,
 * and the keywords their requirements mark are words their rendered CV has.
 */
const LOCALES = ["es", "pt", "fr", "de", "it"];
const dirOf = (locale: string) => path.join(DIR, locale);
const localeFilesExist = (locale: string) => SAMPLE_PEOPLE.every((person) => fs.existsSync(path.join(dirOf(locale), `${person.id}.json`)));

describe.each(LOCALES)("sample people in %s", (locale) => {
  const people = samplePeople(locale);

  it("are the same people with the same scores and statuses, in their own words", () => {
    expect(people).not.toBe(SAMPLE_PEOPLE);
    expect(people.map((person) => person.id)).toEqual(SAMPLE_PEOPLE.map((person) => person.id));
    people.forEach((person, index) => {
      const english = SAMPLE_PEOPLE[index];
      expect(person.name).toBe(english.name);
      expect(person.posting.company).toBe(english.posting.company);
      expect(person.posting.match).toBe(english.posting.match);
      expect(person.posting.requirements.map((requirement) => requirement.status)).toEqual(english.posting.requirements.map((requirement) => requirement.status));
      expect(keywordsOf(person, ["met", "partial", "missing"]).length).toBe(keywordsOf(english, ["met", "partial", "missing"]).length);
      expect(person.plan).toHaveLength(english.plan.length);
      expect(person.answer).not.toBe(english.answer);
      expect(Object.values(person.rows).every((row) => row.trim() !== "")).toBe(true);
      expect(person.cvName).toContain(person.posting.title);
      expect(person.cvName).toContain(person.posting.company);
    });
  });

  it("have no em dash", () => {
    const text = JSON.stringify(people);
    expect(text).not.toContain(String.fromCharCode(8212));
  });
});

(LOCALES.every(localeFilesExist) ? describe : describe.skip)(
  LOCALES.every(localeFilesExist) ? "sample files by language" : "sample files by language (skipped: run npm run landing:samples in the backend)",
  () => {
    describe.each(LOCALES)("%s", (locale) => {
      const people = samplePeople(locale);

      it.each(people.map((person) => [person.name, person] as const))("%s's CV holds every keyword of the requirements it meets and nothing it lacks", (_name, person) => {
        const file = readJson<PersonaFile>(locale, `${person.id}.json`);
        const cv = cvOf(file);
        const wanted = keywordsOf(person, ["met", "partial"]);

        expect(keywordCoverage(wanted, cv).matched).toHaveLength(keywordCoverage(wanted, cv).total);
        expect(keywordCoverage(keywordsOf(person, ["missing"]), cv).matched).toEqual([]);
      });

      it.each(people.map((person) => [person.name, person] as const))("%s has a chat row for every write, in the language, and a frame and a picture for each template", (_name, person) => {
        const file = readJson<PersonaFile>(locale, `${person.id}.json`);
        const english = readJson<PersonaFile>(`${person.id}.json`);

        expect(file.persona).toBe(person.id);
        expect(file.writes.map((write) => write.tool)).toEqual(english.writes.map((write) => write.tool));
        file.writes.forEach((write, index) => {
          expect(write.label).not.toBe(english.writes[index].label);
          expect(write.input.user_facing_msg).toBe(write.label);
        });
        expect(file.templates).toEqual(english.templates);
        for (const { slug } of file.templates) {
          const template = readJson<TemplateFile>(locale, person.id, `${slug}.json`);
          expect(template.frames).toHaveLength(file.writes.length + 1);
          expect(fs.existsSync(path.join(dirOf(locale), person.id, `${slug}.webp`))).toBe(true);
        }
      });

      it("writes no em dash", () => {
        for (const person of people) {
          expect(JSON.stringify(readJson<PersonaFile>(locale, `${person.id}.json`).writes)).not.toContain(String.fromCharCode(8212));
        }
      });
    });
  }
);
