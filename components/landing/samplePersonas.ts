/**
 * The home page's sample session, by person: the posting Curri tailors for,
 * how the Job tab scores it, and what Curri thinks, plans and says. The CV
 * itself (the persona's tailored CV, the order Curri writes it in and the
 * rendered templates) comes from `public/landing-sample/`, which the backend's
 * `npm run landing:samples` writes from `src/cv/scripts/landing-samples/samples.ts`.
 *
 * In a requirement, `{key:text}` marks a keyword of the posting: picked out in
 * the Job tab and marked in the CV wherever it appears as a whole word. So
 * each language's keywords are words its CV (the persona's translation and the
 * tailored text of the backend's `locales/`) has as whole words.
 *
 * This file is English; the other languages are in `samplePeople/<locale>.ts`,
 * the same people with the same statuses, and `samplePeople(locale)` picks them.
 */

import { SAMPLE_PEOPLE_DE } from "./samplePeople/de";
import { SAMPLE_PEOPLE_ES } from "./samplePeople/es";
import { SAMPLE_PEOPLE_FR } from "./samplePeople/fr";
import { SAMPLE_PEOPLE_IT } from "./samplePeople/it";
import { SAMPLE_PEOPLE_PT } from "./samplePeople/pt";

export type RequirementStatus = "met" | "partial" | "missing";

export interface SampleRequirement {
  text: string;
  status: RequirementStatus;
  /** Why, from the profile: the line under the requirement. */
  note: string;
}

export interface SamplePerson {
  /** The persona id: the files under `public/landing-sample/`. */
  id: string;
  name: string;
  /** What the chip says after the name. */
  role: string;
  posting: {
    company: string;
    title: string;
    /** Location and terms, as the Job tab's facts line reads. */
    meta: string;
    /** The match score, 0 to 100. */
    match: number;
    /** The match summary beside the ring. */
    summary: string;
    requirements: SampleRequirement[];
  };
  /** Curri's plan, in its order. */
  plan: string[];
  /** Curri's thinking before it writes the plan. */
  thinking: string;
  /** Curri's thinking when it checks the finished CV. */
  check: string;
  /** Curri's answer, in Markdown. */
  answer: string;
  /** What the CV is called: the posting's title at its company. */
  cvName: string;
  /** The text of Curri's own chat rows (the ones that are not CV writes). */
  rows: { planning: string; setup: string; updating: string; finishing: string };
}

export const SAMPLE_PEOPLE: SamplePerson[] = [
  {
    id: "arjun-mehta",
    name: "Arjun Mehta",
    role: "Backend engineer",
    posting: {
      company: "Settlr",
      title: "Senior Backend Engineer, Payments",
      meta: "Remote (India) · Full time",
      match: 86,
      summary: "Ten years on payment and ordering systems in Go, PostgreSQL and Kafka. No PCI DSS work on the profile.",
      requirements: [
        { text: "7+ years building backend services in {go:Go} or Java", status: "met", note: "Ten years, in Go and Java" },
        { text: "Designed {idem:idempotency} and retries for payment APIs", status: "met", note: "Idempotency keys at Paysetu" },
        { text: "Deep {pg:PostgreSQL}, including zero-downtime migrations", status: "met", note: "Per-service databases with zero downtime, and pgshift" },
        { text: "Event streaming with {kafka:Kafka}", status: "met", note: "Kafka event streams at Kirana Cart and in the ledger rewrite" },
        { text: "Runs services on {k8s:Kubernetes} in {aws:AWS}", status: "met", note: "CKAD and AWS Solutions Architect" },
        { text: "Has worked under {pci:PCI DSS}", status: "missing", note: "Not on the profile" },
      ],
    },
    plan: [
      "Set up the CV for the Settlr role",
      "Write the header and a tailored summary",
      "Add experience and education",
      "Add skills and review the CV",
    ],
    thinking:
      "The posting wants payments depth: idempotency, PostgreSQL migrations, Kafka and Kubernetes. The user's Paysetu work covers almost all of it, so the summary should lead with the payments core and that stack, and the Paysetu bullets should open with idempotency and the zero-downtime database move. PCI DSS is the one requirement with nothing behind it on the profile. I won't claim it; I'll ask.",
    check: "Every section is in, and the posting's keywords show in the summary and the Paysetu bullets.",
    answer: [
      "I made a CV for the Settlr role. It's a strong match: 5 of the 6 requirements are on your profile.",
      "",
      "**What's in the CV**",
      "- **Header:** Senior Backend Engineer, Payments, as the posting names it.",
      "- **Summary:** leads with the Paysetu payments core and your Go, PostgreSQL and Kafka work.",
      "- **Experience:** at Paysetu, idempotency and the zero-downtime database move come first.",
      "- **Skills:** Kubernetes moves to the front of Infrastructure.",
      "",
      "The posting asks for PCI DSS, and your profile doesn't mention it. If you've worked under PCI DSS, tell me and I'll add it.",
    ].join("\n"),
    cvName: "Senior Backend Engineer, Payments at Settlr",
    rows: { planning: "Planning the Settlr CV", setup: "Setting up your Settlr CV", updating: "Updating the plan", finishing: "Marking all CV tasks complete" },
  },
  {
    id: "amara-nwosu",
    name: "Amara Nwosu",
    role: "ICU nurse",
    posting: {
      company: "Pinewood Heart & Vascular",
      title: "Charge Nurse, Cardiovascular ICU",
      meta: "Houston, TX · Full time · Nights",
      match: 82,
      summary: "A charge nurse and CCRN with CVICU and device experience. Under three years in a CVICU, and no ACLS on the profile.",
      requirements: [
        { text: "Active {ccrn:CCRN} certification", status: "met", note: "CCRN (Adult) since 2019" },
        { text: "3+ years in a {cvicu:CVICU} or open-heart recovery", status: "partial", note: "2 years 9 months at Gulf Coast Heart Institute" },
        { text: "{charge:Charge nurse} experience", status: "met", note: "Relief charge nurse for a 36-bed ICU" },
        { text: "Manages {iabp:IABP} and {impella:Impella} patients", status: "met", note: "IABPs in the CVICU, Impella in your skills" },
        { text: "Ready to {precept:precept} new nurses", status: "met", note: "Precepted 14 new graduate and transfer nurses" },
        { text: "Current {acls:ACLS} and BLS", status: "missing", note: "Not on the profile" },
      ],
    },
    plan: [
      "Set up the CV for the Pinewood role",
      "Write the header and a tailored summary",
      "Add experience, education and certifications",
      "Add skills and review the CV",
    ],
    thinking:
      "The unit wants a CVICU charge nurse: CCRN, open-heart recovery, IABP and Impella, precepting. The user's charge and precepting work in the medical ICU and the Gulf Coast CVICU years cover most of it, so the summary should lead with the CCRN and the CVICU, and the charge nurse bullet goes first. The CVICU stint is under three years, so I'll state it as it is. ACLS and BLS aren't on the profile; I'll ask rather than add them.",
    check: "All sections are in. The certifications show the CCRN, and the summary carries the posting's keywords.",
    answer: [
      "I made a CV for the Pinewood role. It's a strong match: 4 of the 6 requirements are met and one is partly met.",
      "",
      "**What's in the CV**",
      "- **Header:** Charge Nurse, Cardiovascular ICU.",
      "- **Summary:** opens with your CCRN and the Gulf Coast CVICU, then your charge and precepting work.",
      "- **Experience:** at Bayou City, relief charge and precepting come first.",
      "- **Certifications:** I turned this section on, so your CCRN shows.",
      "- **Skills:** post-cardiac surgery care and your devices lead.",
      "",
      "The posting asks for current ACLS and BLS, and your profile lists neither. If you hold them, add them to your profile and I'll put them on the CV.",
    ].join("\n"),
    cvName: "Charge Nurse, Cardiovascular ICU at Pinewood Heart & Vascular",
    rows: { planning: "Planning the Pinewood Heart & Vascular CV", setup: "Setting up your Pinewood Heart & Vascular CV", updating: "Updating the plan", finishing: "Marking all CV tasks complete" },
  },
  {
    id: "kenji-watanabe",
    name: "Kenji Watanabe",
    role: "Executive chef",
    posting: {
      company: "Alder & Pine Lodge",
      title: "Executive Chef, Restaurant & Banquets",
      meta: "Whistler, BC · Full time",
      match: 91,
      summary: "More than 20 years leading kitchens, hotel banquets for up to 400 and food cost at 28%. Every requirement is on the profile.",
      requirements: [
        { text: "10+ years running professional kitchens", status: "met", note: "More than 20 years, executive chef since 2019" },
        { text: "{banquets:Banquets} for events of 300+", status: "met", note: "Banquets for up to 400 guests at the Driftwood Room" },
        { text: "Owns {foodcost:food cost} and labour budgets", status: "met", note: "Food cost from 33% to 28% at Kaigan" },
        { text: "Menus built with {local:local} fishers and farmers", status: "met", note: "Kaigan's menu follows what local fishers and farmers bring in" },
        { text: "Leads a {brigade:brigade} of 30+", status: "met", note: "A team of 32 at the Driftwood Room" },
        { text: "{redseal:Red Seal} certified", status: "met", note: "Red Seal Cook (Interprovincial)" },
      ],
    },
    plan: [
      "Set up the CV for the Alder & Pine role",
      "Write the header and a tailored summary",
      "Add experience, education and certifications",
      "Add skills and review the CV",
    ],
    thinking:
      "A lodge restaurant with banquets: the posting cares about banquet volume, food cost, a large brigade, local sourcing and Red Seal. The Driftwood Room years carry the banquets and the team of 32; Kaigan carries food cost and local sourcing. The summary should lead with both, kitchen operations should open the skills, and the Certifications section has to be on so the Red Seal shows.",
    check: "Everything is in, and the Red Seal shows under Certifications.",
    answer: [
      "I made a CV for the Alder & Pine Lodge role. It's a strong match: all 6 requirements are on your profile.",
      "",
      "**What's in the CV**",
      "- **Header:** Executive Chef, Restaurant & Banquets.",
      "- **Summary:** leads with banquets for up to 400, your team of 32 and food cost at 28%.",
      "- **Experience:** food cost comes first at Kaigan; the team and the budget at the Driftwood Room.",
      "- **Certifications:** I turned this section on, so your Red Seal shows.",
      "- **Skills:** Kitchen Operations comes first, with banquet production at the top.",
      "",
      "Nothing the posting asks for is missing from your profile.",
    ].join("\n"),
    cvName: "Executive Chef, Restaurant & Banquets at Alder & Pine Lodge",
    rows: { planning: "Planning the Alder & Pine Lodge CV", setup: "Setting up your Alder & Pine Lodge CV", updating: "Updating the plan", finishing: "Marking all CV tasks complete" },
  },
];

const PEOPLE_BY_LOCALE: Record<string, SamplePerson[]> = {
  es: SAMPLE_PEOPLE_ES,
  pt: SAMPLE_PEOPLE_PT,
  fr: SAMPLE_PEOPLE_FR,
  de: SAMPLE_PEOPLE_DE,
  it: SAMPLE_PEOPLE_IT,
};

/** The sample people in the locale's language: English for English and for a locale without them. */
export const samplePeople = (locale: string): SamplePerson[] => PEOPLE_BY_LOCALE[locale] ?? SAMPLE_PEOPLE;
