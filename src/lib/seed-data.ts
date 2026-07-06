import type { Deal, Interaction } from "./types";

// Realistic-but-fictional accounts from the Indian QSR + enterprise L&D world.
// Two "hero" accounts (Bikaji, Chai Point) carry a full interaction history so
// the memory delta is obvious in a 60-second demo. Two accounts are near-cold so
// judges can see the generic-vs-informed contrast side by side.

interface SeedDeal extends Omit<Deal, "createdAt"> {
  interactions: Array<Omit<Interaction, "id" | "dealId" | "at"> & { daysAgo: number }>;
}

export const SEED: SeedDeal[] = [
  {
    id: "bikaji",
    bank: "deal-bikaji",
    account: "Bikaji Foods",
    industry: "FMCG / Snacks",
    champion: "Priya Nair — Head of L&D",
    valueInr: 1800000,
    stage: "negotiation",
    heat: 82,
    interactions: [
      {
        kind: "call",
        summary: "Intro call with Priya (L&D Head)",
        content:
          "First call with Priya Nair, Head of L&D at Bikaji. They run onboarding for ~2,400 plant + field staff across Bikaner, Guwahati and Tumkur. Current tool is a homegrown Moodle instance nobody maintains. Priya is the economic buyer but needs plant-head buy-in.",
        daysAgo: 34,
      },
      {
        kind: "meeting",
        summary: "Discovery workshop",
        content:
          "Discovery workshop. Hard requirement: data residency inside India — legal will not approve any tool that stores learner PII outside the country. Also need offline-capable mobile app because plant floor has patchy connectivity. Priya flagged that the last vendor (Disprz) lost the deal on exactly the residency point.",
        daysAgo: 27,
      },
      {
        kind: "email",
        summary: "Budget signal from Priya",
        content:
          "Priya emailed that she has budget sign-off for FY of about 18 lakh INR for the learning platform, but finance wants a 3-year TCO, not just year one. She asked us to hold pricing until after the plant-head review.",
        daysAgo: 19,
      },
      {
        kind: "demo",
        summary: "Product demo to plant heads",
        content:
          "Demo to three plant heads. They loved the offline mobile sync and the Hindi + Assamese language support. Objection raised: they do not want another separate login — must SSO with their existing DarwinBox HRMS. Priya said SSO is now a go/no-go item.",
        daysAgo: 11,
      },
      {
        kind: "call",
        summary: "Competitive pressure call",
        content:
          "Priya mentioned Disprz came back with a cheaper re-quote and is claiming they now have India data centres. She is skeptical but the CFO is asking why we cost more. She wants ammunition on why residency + DarwinBox SSO + offline actually de-risk the rollout. Decision expected by end of Q3.",
        daysAgo: 4,
      },
    ],
  },
  {
    id: "chaipoint",
    bank: "deal-chaipoint",
    account: "Chai Point",
    industry: "QSR / Beverages",
    champion: "Rahul Menon — VP Operations",
    valueInr: 2600000,
    stage: "proposal",
    heat: 74,
    interactions: [
      {
        kind: "call",
        summary: "Intro with Rahul (VP Ops)",
        content:
          "Rahul Menon, VP Ops at Chai Point. 480+ outlets, ~68% annual attrition on floor staff. The pain is not training content — it is speed-to-competence: a new barista takes 21 days to hit standard and most quit before day 45.",
        daysAgo: 30,
      },
      {
        kind: "meeting",
        summary: "Attrition deep-dive",
        content:
          "Attrition deep-dive. Rahul wants a 45-second micro-learning format tied to the actual station checklist, not 20-minute videos. Success metric he cares about: reduce time-to-competence from 21 days to under 10. He does not care about fancy dashboards; he cares about that one number.",
        daysAgo: 21,
      },
      {
        kind: "email",
        summary: "Procurement loop",
        content:
          "Rahul looped in procurement. They want a per-outlet price, not per-user, because headcount churns weekly and per-user billing is an ops nightmare for them. Budget indication: 26 lakh INR annual if it moves the attrition number.",
        daysAgo: 12,
      },
      {
        kind: "note",
        summary: "Internal note on risk",
        content:
          "Internal note: Chai Point's real risk is not us — it is that they have tried two LMS vendors before and both died on adoption. Rahul is personally on the hook to his CEO for this. If we cannot show adoption proof in the first 30 days he will not renew.",
        daysAgo: 6,
      },
    ],
  },
  {
    id: "lenskart",
    bank: "deal-lenskart",
    account: "Vision Retail Co.",
    industry: "Retail / Eyewear",
    champion: "Sana Kapoor — Learning Manager",
    valueInr: 1400000,
    stage: "discovery",
    heat: 41,
    interactions: [
      {
        kind: "call",
        summary: "First contact",
        content:
          "Sana Kapoor, Learning Manager. Reached out via a LinkedIn post. Exploring options to standardise store-staff certification across 300 stores. Very early — no budget confirmed, no timeline.",
        daysAgo: 5,
      },
    ],
  },
  {
    id: "policywala",
    bank: "deal-policywala",
    account: "PolicyWala Insurance",
    industry: "BFSI / Insurance",
    champion: "Arjun Rao — Compliance Head",
    valueInr: 3200000,
    stage: "prospect",
    heat: 28,
    interactions: [
      {
        kind: "note",
        summary: "Inbound lead",
        content:
          "Inbound from PolicyWala. Compliance Head Arjun Rao wants IRDAI-aligned agent certification tracking. Only signal so far. No call held yet.",
        daysAgo: 2,
      },
    ],
  },
];
