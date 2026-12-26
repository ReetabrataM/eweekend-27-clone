export type EventInfo = {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  card: string;
};

// Schedule and venue are intentionally "TBD" until E-Weekend '27 is finalised.
export const schedule = [
  ["Prelims", "TBD"],
  ["Finals", "TBD"],
  ["Time", "TBD"],
  ["Venue", "TBD"],
] as const;

export const events: EventInfo[] = [
  {
    slug: "pitchgenix",
    name: "PitchGenix",
    tagline: "Startup pitching",
    description:
      "A premier startup pitching competition. Present your original business idea to a panel of investors, venture capitalists and industry experts, and prove its uniqueness and market potential.",
    card: "/art/card-pitchgenix.webp",
  },
  {
    slug: "technokraft",
    name: "Technokraft",
    tagline: "Product and strategy",
    description:
      "A two-stage test of strategic thinking and product decisions. Qualify through a quiz, then build and present a product as a team, judged on innovation, market fit and business strategy.",
    card: "/art/card-technokraft.webp",
  },
  {
    slug: "corporate-devs",
    name: "Corporate Devs",
    tagline: "Case solving",
    description:
      "A case-solving and pitching event that tests you on finance, markets, business strategy and real-world problem solving.",
    card: "/art/card-corporateclash.webp",
  },
  {
    slug: "data-binge",
    name: "Data Binge",
    tagline: "Analytics and visualisation",
    description:
      "A data analytics and visualisation competition where freshers analyse datasets, find patterns and present meaningful insights using logic and visuals.",
    card: "/art/card-databinge.webp",
  },
];


export const eventMeta: Record<string, { teamSize: string; prelim: string }> = {
  pitchgenix: { teamSize: "1–4 members", prelim: "30-question MCQ prelim" },
  technokraft: { teamSize: "2–4 members", prelim: "30-question MCQ qualifier" },
  "corporate-devs": { teamSize: "2–4 members", prelim: "30-question MCQ prelim" },
  "data-binge": { teamSize: "1–3 members", prelim: "30-question MCQ prelim" },
};
export function eventBySlug(slug: string) { return events.find(e => e.slug === slug); }
