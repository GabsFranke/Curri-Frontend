import type { FeatureContent, TourContent } from "@/components/features/types";
import { AVAILABLE_FONTS } from "@/config/fonts";
import { MODEL_PRICES, SIGNUP_CREDIT, formatMoney } from "@/lib/pricing";

/*
 * The words of the features overview (the tour) and the feature pages. Plain facts
 * about what Curri does: no user counts, success rates, ratings or borrowed
 * statistics (a test checks for the usual ones).
 */

const glm = MODEL_PRICES.glm;
const claude = MODEL_PRICES.claude;
const ALL_FEATURES = { label: "All features", href: "/features" };

/** The features overview (/features) as a tour of Curri: one band per part, each with its visual. */
export const tourContent: TourContent = {
  seo: {
    path: "/features",
    title: "AI Resume Builder Features",
    description:
      "Curri keeps your career in one profile, finds jobs that fit it, writes a CV tailored to each posting and tracks where you applied.",
    featureList: [
      "Profile built from a PDF or a chat",
      "CVs tailored to each job posting",
      "Each requirement checked against your profile",
      "Templates with editable fonts, colours and spacing",
      "Job board with match scores",
      "Application tracker",
      "Career coaching chat that reads your profile",
    ],
  },
  eyebrow: "Features",
  title: "One profile. A tailored CV for every job.",
  lede: "Curri keeps your career history in one profile, finds jobs that fit it, writes a CV tailored to each posting and keeps track of where you applied.",
  blogKeywords: ["tailor", "ats", "template", "versions"],
  faqTitle: "Questions people ask first.",
  faqs: [
    {
      question: "How much does Curri cost?",
      answer: `You pay per use from your credit. A tailored CV costs about ${formatMoney(glm.cv)} with ${glm.label} or about ${formatMoney(claude.cv)} with ${claude.label}, and new accounts start with $${SIGNUP_CREDIT} of credit. No subscription is needed.`,
    },
    {
      question: "Do I need a CV to start?",
      answer: "No. You can upload a PDF, paste text, or build your profile by answering questions in the chat.",
    },
    {
      question: "Can I edit what Curri writes?",
      answer: "Yes. Edit any section directly, change the template, or ask the chat for changes.",
    },
    {
      question: "Who handles sign-in and payments?",
      answer: "Sign-in runs on Auth0 and payments on Lemon Squeezy, so your card details never reach Curri.",
    },
  ],
  ctaTitle: "Start with the CV you already have.",
  bands: [
    {
      id: "profile",
      label: "Profile",
      title: "Start from the CV you already have.",
      text: "Upload a PDF or answer a few questions in the chat. Curri turns it into one profile, and every CV you make starts from it.",
      facts: [
        "Reads a PDF, or text you paste into the chat, for example from LinkedIn",
        "Experience, education, skills, projects, certifications, languages and more",
        "Edit any entry in place, or ask the chat to change it",
      ],
      links: [{ label: "Resume builder", href: "/features/resume-builder" }],
    },
    {
      id: "tailoring",
      label: "Tailoring",
      title: "A CV written for each posting.",
      text: "Paste a posting or pick a job. Curri lists what it asks for, checks each requirement against your profile and rewrites your CV around the ones you meet.",
      facts: [
        "Must-haves and nice-to-haves kept apart",
        "Each requirement marked met or missing, and your years of experience checked",
        "Each change shows as a tracked change you accept or undo",
      ],
      links: [{ label: "ATS optimization", href: "/features/ats-optimization" }],
    },
    {
      id: "templates",
      label: "Templates",
      title: "Pick a design, or ask Curri for one.",
      text: "Switch templates at any time without touching your content. Change fonts, colours and spacing, or describe the design you want and Curri writes it.",
      facts: [
        `${AVAILABLE_FONTS.length} fonts, any colour, your own spacing`,
        "3D templates, and Curri can write a 3D scene for yours",
        "A design you make can be reused on your other CVs",
      ],
      links: [{ label: "Browse templates", href: "/templates" }],
    },
    {
      id: "jobs",
      label: "Jobs",
      title: "Jobs matched to your profile.",
      text: "Curri gathers postings from several job boards into one list, updated daily. Each job shows the skills you have and the ones you are missing.",
      facts: [
        "A match score: Strong match from 80, Good match from 60",
        "Tailor a CV to any job from its card",
        "Save a job, mark it applied, or hide it",
      ],
      links: [
        { label: "Job search", href: "/features/job-search" },
        { label: "Browse jobs", href: "/jobs" },
      ],
    },
    {
      id: "applications",
      label: "Applications",
      title: "Every application in one place.",
      text: "Track where you applied and how each application is going, on a board or in a list.",
      facts: [
        "Saved, Applied, Interviewing, Offer and Closed",
        "Flags follow-ups that are due and applications with no reply after three weeks",
        "A chart of your search, from applied to offer",
      ],
      links: [{ label: "Application tracker", href: "/features/application-tracker" }],
    },
    {
      id: "coaching",
      label: "Coaching",
      title: "Advice that starts from your profile.",
      text: "Ask about gaps, positioning, a career change or an interview. Curri reads your profile before it answers, and can write what you tell it into your profile.",
      facts: [
        "Points out entries without results and skills a target role expects",
        "Interview practice built on your own experience",
        "Advice turns into edits instead of copy and paste",
      ],
      links: [{ label: "Career coaching", href: "/features/career-coaching" }],
    },
  ],
};

export const resumeBuilderContent: FeatureContent = {
  seo: {
    path: "/features/resume-builder",
    title: "AI Resume Builder: Turn Your CV Into One Profile",
    description:
      "Upload your CV or build your profile in a chat. Curri turns it into one profile of your roles, schools, skills and links, and every CV starts from it.",
    featureList: [
      "PDF import into a structured profile",
      "Profile building in a chat",
      "Import from text pasted into the chat",
      "Editing of every entry in place or through the chat",
      "Experience, education, skills, projects, certifications, awards, publications, volunteer work and languages",
    ],
  },
  eyebrow: "Resume builder",
  title: "Your whole career in one profile.",
  lede: "Upload the CV you have, or answer a few questions in the chat. Curri turns it into one profile, and every CV you make starts from it.",
  secondary: ALL_FEATURES,
  stepsTitle: "Three ways in, one profile out.",
  steps: [
    {
      title: "Upload a PDF",
      text: "Curri reads your CV and fills in your roles, schools, skills, projects and links.",
    },
    {
      title: "Or build it in a chat",
      text: "Curri asks about each role and helps you put numbers on what you did.",
    },
    {
      title: "Keep it current",
      text: "Edit any entry in place, or ask the chat to add, change or remove something.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "From a line in your PDF to a profile entry.",
    text: "Curri keeps the facts, rewrites the wording around what you did, and notes the skills it finds.",
    input: {
      label: "From your PDF",
      lines: ["Frontend Dev @ Northside Clinic, 2023 to now", "did the booking pages, react, fixed a11y stuff"],
    },
    output: {
      label: "Your profile",
      heading: "Experience · Northside Clinic",
      text: "Frontend Developer. Built the patient booking pages in React and fixed accessibility issues across the forms.",
      marks: ["React", "accessibility"],
    },
  },
  blogKeywords: ["summary", "bullet", "versions", "results"],
  faqTitle: "Questions about your profile.",
  faqs: [
    {
      question: "What can I upload?",
      answer: "A PDF of your CV. You can also paste text into the chat, for example from LinkedIn.",
    },
    {
      question: "What does an import cost?",
      answer: `About ${formatMoney(glm.profileImport)} with ${glm.label} or about ${formatMoney(claude.profileImport)} with ${claude.label}, paid from your credit.`,
    },
    {
      question: "Does Curri change my content?",
      answer: "Imported entries are rewritten with clear action verbs and the results your CV mentions. You can edit any entry afterwards.",
    },
    {
      question: "What if my CV has an unusual layout?",
      answer: "Heavy graphics, tables and columns can confuse the import. Check your profile afterwards and fix or add anything in place or through the chat.",
    },
    {
      question: "Which sections does the profile hold?",
      answer: "Experience, education, skills, projects, certifications, awards, publications, volunteer work, languages and contact details.",
    },
  ],
  ctaTitle: "Bring the CV you already have.",
};

export const atsOptimizationContent: FeatureContent = {
  seo: {
    path: "/features/ats-optimization",
    title: "ATS Resume Optimization: Tailor Your CV to Each Job",
    description:
      "Curri reads each job posting, checks every requirement against your profile and rewrites your CV around the ones you meet, in the employer's own words.",
    featureList: [
      "Requirement and keyword extraction from job postings",
      "Must-haves and nice-to-haves marked apart",
      "Each requirement checked against your profile",
      "Tailored rewriting from the facts in your profile",
      "Keywords placed in sentences, not in keyword lists",
      "Templates with standard section headings",
    ],
  },
  eyebrow: "ATS optimization",
  title: "Written for the posting, readable by the software.",
  lede: "Curri reads each job posting, separates must-haves from nice-to-haves, and tailors your CV to the words the employer uses, in a layout applicant tracking systems can read.",
  secondary: ALL_FEATURES,
  stepsTitle: "How a CV gets tailored.",
  steps: [
    {
      title: "Paste the posting",
      text: "Curri pulls out the requirements, skills and keywords, and marks which ones are must-haves.",
    },
    {
      title: "Score the match",
      text: "Each requirement is checked against your profile, so you see what you meet and what is missing.",
    },
    {
      title: "Get a tailored CV",
      text: "Curri rewrites and reorders your content around the requirements you meet, using the facts in your profile.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "The posting's words, in your experience.",
    text: "When your profile backs a requirement up, Curri describes it in the employer's own terms.",
    input: {
      label: "From the posting",
      lines: ["Must have: CI/CD with GitHub Actions", "Nice to have: Docker"],
    },
    output: {
      label: "Your tailored CV",
      heading: "Experience",
      text: "Set up CI/CD with GitHub Actions for the booking app, running the tests and a Docker build on every pull request.",
      marks: ["CI/CD with GitHub Actions", "Docker"],
    },
  },
  blogKeywords: ["ats", "applicant tracking", "tailor", "must-have", "job description"],
  faqTitle: "Questions about ATS.",
  faqs: [
    {
      question: "What is an ATS?",
      answer: "An applicant tracking system is the software employers use to collect, search and filter applications. Recruiters often search it by keyword, so the words in your CV matter.",
    },
    {
      question: "How does Curri tailor a CV?",
      answer: "It reads the posting, lists the requirements and keywords, checks them against your profile, and rewrites your content around the ones you meet.",
    },
    {
      question: "Will it stuff keywords into my CV?",
      answer: "No. Keywords go into sentences about work in your profile, not into a list at the bottom.",
    },
    {
      question: "Are the templates ATS-friendly?",
      answer: "Templates are built from plain HTML with standard section headings, which parsers read well. Layouts with columns or graphics can be harder to parse, so pick a simple one when you apply through an ATS.",
    },
    {
      question: "Do I need a new CV for each job?",
      answer: `For the best match, yes. Each tailored CV comes from your one profile, and another one costs about ${formatMoney(glm.cv)} with ${glm.label}.`,
    },
  ],
  ctaTitle: "Tailor your next application.",
};

/** /templates: the gallery of every template, then how changing and designing one works. */
export const templatesContent: FeatureContent = {
  seo: {
    path: "/templates",
    title: "Resume Templates: Pick One or Have Curri Design Yours",
    description:
      "Every Curri resume template on a sample CV. Switch at any time without touching your content, change fonts and colours, or have Curri design one.",
    featureList: [
      "Template switching without changing content",
      `${AVAILABLE_FONTS.length} fonts`,
      "Colour, spacing, border and section style controls",
      "Templates designed by Curri from a description",
      "3D templates",
      "Custom templates reusable on every CV",
    ],
  },
  // No eyebrow: the h1 is the search phrase itself.
  title: "Resume templates",
  lede: "Every template Curri offers, shown on a sample CV. Switch at any time without touching your content, change fonts, colours and spacing, or describe a design and Curri writes it.",
  secondary: ALL_FEATURES,
  stepsTitle: "From a template to your design.",
  steps: [
    {
      title: "Pick a template",
      text: "Browse the gallery and preview each template on a sample CV.",
    },
    {
      title: "Adjust the design",
      text: "Change fonts, colours, spacing and section styles in the design panel.",
    },
    {
      title: "Or describe it",
      text: "Ask for a design in the chat and Curri writes the template's HTML and CSS.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "A design request, applied.",
    text: "Ask for a change in plain words and Curri edits the template's styles to match.",
    input: {
      label: "You ask in the chat",
      lines: ["Use a serif font for my name", "Put a thin amber rule under each heading"],
    },
    output: {
      label: "Template updated",
      heading: "Design changes",
      text: "Name set in Source Serif. Each section heading now has a thin amber rule underneath.",
      marks: ["Source Serif", "thin amber rule"],
    },
  },
  blogKeywords: ["template", "format", "layout"],
  faqTitle: "Questions about templates.",
  faqs: [
    {
      question: "Can I switch templates after making a CV?",
      answer: "Yes. Apply any template to any CV at any time. Only the design changes, never the content.",
    },
    {
      question: "What can I customize?",
      answer: "Fonts, sizes, colours, spacing, borders and section styles, from the design panel or by asking the chat.",
    },
    {
      question: "Can Curri design a template from scratch?",
      answer: "Yes. Describe what you want and Curri plans the design and writes the template's HTML and CSS. Keep asking for changes until it looks right.",
    },
    {
      question: "Which template should I pick for an ATS?",
      answer: "A simple one: plain structure and standard headings read well in applicant tracking systems. Creative layouts with columns or graphics are better for applications a person reads first.",
    },
    {
      question: "Is my design saved?",
      answer: "Yes. Changes are saved with the CV, and a custom template can be reused on your other CVs.",
    },
  ],
  ctaTitle: "Find a look that fits your field.",
};

export const careerCoachingContent: FeatureContent = {
  seo: {
    path: "/features/career-coaching",
    title: "AI Career Coach: Advice From Your Own Profile",
    description:
      "Ask Curri about gaps, positioning, a career change or an interview. It reads your profile before it answers and can turn its advice into edits.",
    featureList: [
      "Coaching chat that reads your saved profile",
      "Profile audit: entries without results and missing sections",
      "Gaps against a target role",
      "Interview practice with STAR stories from your own experience",
      "Advice applied as edits to your profile",
    ],
  },
  eyebrow: "Career coaching",
  title: "Advice that starts from your own profile.",
  lede: "Ask Curri about gaps, positioning, a career change or an interview. It reads your profile before it answers, so the advice is about you.",
  secondary: ALL_FEATURES,
  stepsTitle: "How coaching works.",
  steps: [
    {
      title: "Ask in the chat",
      text: "Ask about your profile, a role you want, or an interview coming up.",
    },
    {
      title: "Get an audit",
      text: "Curri points out entries without results, missing sections and skills a target role expects.",
    },
    {
      title: "Practise and improve",
      text: "Rehearse interview questions and turn your answers into stronger CV lines.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "A question that finds a result.",
    text: "Curri asks about the work behind a vague line, then writes what you tell it into your profile.",
    input: {
      label: "In the chat",
      lines: [
        "Curri: Did your tests ever catch a problem before release?",
        "You: The Jest suite caught a double-booking bug a week before launch.",
      ],
    },
    output: {
      label: "Your profile",
      heading: "Experience",
      text: "Wrote the Jest suite for the booking flow, which caught a double-booking bug a week before launch.",
      marks: ["Jest suite", "a week before launch"],
    },
  },
  blogKeywords: ["interview", "career", "requirement", "follow"],
  faqTitle: "Questions about coaching.",
  faqs: [
    {
      question: "How does the career coach work?",
      answer: "It is a chat that reads your profile before answering. Ask in your own words about strategy, gaps, a career change or interviews.",
    },
    {
      question: "Can it help me prepare for interviews?",
      answer: "Yes. It asks likely questions for a role, helps you shape answers from your own experience, and suggests which achievements to bring up.",
    },
    {
      question: "Will it tell me what I'm missing?",
      answer: "Yes. Name a target role and it compares your profile with what that role usually asks for, then suggests courses, certifications or projects to close the gaps.",
    },
    {
      question: "How is this different from a general chatbot?",
      answer: "It works on your saved profile and can change it for you, so advice turns into edits instead of copy and paste.",
    },
    {
      question: "What does a coaching chat cost?",
      answer: "Chat messages are paid from your credit by usage, at the price of the model you choose in settings.",
    },
  ],
  ctaTitle: "Ask your first question.",
};

/** The backend's FREE_SCORES (jobs-dashboard.constants.ts): the scores every account gets before scores are paid. */
const FREE_SCORES = 25;

export const jobSearchContent: FeatureContent = {
  seo: {
    path: "/features/job-search",
    title: "AI Job Search: Jobs Matched to Your Profile",
    description:
      "Search jobs from job boards and company careers pages in one list, updated daily. Curri scores them against your profile and tailors a CV to any of them.",
    featureList: [
      "Jobs from job boards and company careers pages, updated daily",
      "Match score against your profile",
      "The skills you have and the ones you are missing, for each job",
      "Filters for place, remote work, title, keywords and companies",
      "A tailored CV from any job",
      "Saved and applied jobs in the application tracker",
    ],
  },
  eyebrow: "Job search",
  title: "Jobs that fit the profile you already have.",
  lede: "Search postings from job boards and companies' own careers pages in one list, updated daily. Curri scores the jobs against your profile and shows the skills you have and the ones you are missing.",
  secondary: { label: "Browse jobs", href: "/jobs" },
  stepsTitle: "From a search to an application.",
  steps: [
    {
      title: "Search",
      text: "Type a role and a place. Results arrive as they are found, from job boards and companies' careers pages.",
    },
    {
      title: "See the match",
      text: "Each job gets a score against your profile, with the requirements you meet and the ones you miss.",
    },
    {
      title: "Tailor and apply",
      text: "Tailor a CV to the job from its card, apply on the company's site and mark it applied to track it.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "A posting, checked against your profile.",
    text: "Curri lists what the job asks for and marks each requirement against what your profile says.",
    input: {
      label: "From the posting",
      lines: ["Must have: React and TypeScript", "Must have: CI/CD with GitHub Actions", "Nice to have: GraphQL"],
    },
    output: {
      label: "Your match",
      heading: "Good match · 78",
      text: "You meet React and TypeScript and CI/CD with GitHub Actions. GraphQL is not found in your profile.",
      marks: ["React and TypeScript", "CI/CD with GitHub Actions", "GraphQL"],
    },
  },
  blogKeywords: ["job", "apply", "posting", "requirement"],
  faqTitle: "Questions about job search.",
  faqs: [
    {
      question: "Where do the jobs come from?",
      answer: "From job boards and from the careers pages of companies that publish their openings online. The list is updated daily, and a search adds new results as they are found.",
    },
    {
      question: "Do I need an account to browse jobs?",
      answer: "No. The job board is open to everyone. Scoring, tailoring, saving and tracking need an account.",
    },
    {
      question: "What does the match score mean?",
      answer: "How much of what a job asks for your profile shows, out of 100. Strong match starts at 80, Good match at 60, and anything lower is a Stretch.",
    },
    {
      question: "What does scoring cost?",
      answer: `Every account gets ${FREE_SCORES} free scores. After that a score is paid from your credit, and automatic scoring stops at a limit you set for each search.`,
    },
    {
      question: "Can I search in any country?",
      answer: "Yes. Filter by city or area, by the countries a job is open to, or for remote work.",
    },
  ],
  ctaTitle: "Find the next job worth tailoring for.",
};

export const applicationTrackerContent: FeatureContent = {
  seo: {
    path: "/features/application-tracker",
    title: "Job Application Tracker: Board, List and Follow-Ups",
    description:
      "Track every job application on a board or in a list: its status, the CV you sent, notes, contacts and follow-up dates, with the ones waiting on you flagged.",
    featureList: [
      "Board with Saved, Applied, Interviewing, Offer and Closed",
      "List view with moves and deletes for many applications at once",
      "Follow-up dates and no-reply flags",
      "The CV sent with each application",
      "Notes, contacts, links and priority",
      "A summary of outcomes as a chart or a table",
    ],
  },
  eyebrow: "Application tracker",
  title: "Every application, and what to do next.",
  lede: "Keep each application on a board or in a list with the CV you sent, your notes and a follow-up date. Curri points out the ones waiting on you.",
  secondary: ALL_FEATURES,
  stepsTitle: "How tracking works.",
  steps: [
    {
      title: "Save or apply",
      text: "Save a job from the job list or mark it applied. Add any other application by hand.",
    },
    {
      title: "Move it along",
      text: "Drag a card from Applied to Interviewing to Offer, or move many at once from the list.",
    },
    {
      title: "Follow up",
      text: "Set a follow-up date. Late follow-ups and applications with no reply after three weeks show under Needs attention.",
    },
  ],
  example: {
    eyebrow: "Example",
    title: "An application that needs a nudge.",
    text: "Needs attention lists the open applications waiting on you, with the reason.",
    input: {
      label: "On your board",
      lines: ["Bloom Health Tech, Frontend Developer", "Applied 23 days ago, no answer yet"],
    },
    output: {
      label: "Needs attention",
      heading: "Bloom Health Tech",
      text: "No reply in 23 days. Follow up, or move it to Closed if you have heard back elsewhere.",
      marks: ["No reply in 23 days"],
    },
  },
  blogKeywords: ["follow", "interview", "offer", "application"],
  faqTitle: "Questions about tracking.",
  faqs: [
    {
      question: "What can I keep with each application?",
      answer: "The company, the role, the date you applied, its status, the CV you sent, notes, the posting's link, a contact person, a follow-up date, a priority and its source. Every status change is kept in its history.",
    },
    {
      question: "Do I need a CV made in Curri?",
      answer: "No. An application can be tracked with or without one of your Curri CVs.",
    },
    {
      question: "How does Needs attention work?",
      answer: "An open application shows there when its follow-up date is today or past, or when it has had no reply for three weeks. Following up, or any change to it, puts the no-reply flag off for a week.",
    },
    {
      question: "Does tracking cost anything?",
      answer: "No. The tracker uses no credit. Credit pays for what Curri's AI does, such as tailoring a CV or scoring a job.",
    },
    {
      question: "Can I see how my search is going?",
      answer: "Yes. The summary shows how many applications reached each stage and how they closed, as a chart or a table.",
    },
  ],
  ctaTitle: "Start tracking your applications.",
};

/** Every page's content, for the content checks. */
export const allFeatureContent = {
  resumeBuilder: resumeBuilderContent,
  atsOptimization: atsOptimizationContent,
  templates: templatesContent,
  jobSearch: jobSearchContent,
  applicationTracker: applicationTrackerContent,
  careerCoaching: careerCoachingContent,
};
