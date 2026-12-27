import rules from "@/lib/agent/parts/rules.json";
import { getRules } from "@/lib/agent/parts/rules";
import type { Office, RuleRecord } from "@/lib/agent/parts/types";
import type { Journey } from "@/lib/agent/types";
import journeyExample from "@/lib/agent/examples/journey.json";
import { addMonths, ageOn, isDay, todayInIndia, weekdayOf } from "./dates";
import planExample from "./examples/plan.json";
import { lastSafeDay, lastValidDay } from "./lastSafeDay";
import { makePlan } from "./makePlan";
import type { Plan } from "./types";

/** One thing we checked: what we wanted and what we got. */
export type Check = { name: string; wanted: string; got: string; passed: boolean };

export function check(name: string, wanted: unknown, got: unknown): Check {
  const [a, b] = [wanted, got].map((value) => (typeof value === "string" ? value : JSON.stringify(value)));
  return { name, wanted: a, got: b, passed: a === b };
}

const open: Office["days"] = ["mon", "tue", "wed", "thu", "fri", "sat"];
const office = (...closedDates: string[]): Office => ({ name: "Sample Village Office", days: open, closedDates });

/** The four counts that our schema asks for. Each paper takes 6 working days. */
export const counts: { office: string; closed: string[]; neededBy: string; answer: string }[] = [
  { office: "Open Monday to Saturday", closed: [], neededBy: "2027-02-15", answer: "2027-02-06" },
  { office: "The same office, after the sample date changes", closed: [], neededBy: "2027-02-12", answer: "2027-02-03" },
  { office: "Closed on Saturday 13 February", closed: ["2027-02-13"], neededBy: "2027-02-15", answer: "2027-02-05" },
  { office: "Closed on 2 and 9 January", closed: ["2027-01-02", "2027-01-09"], neededBy: "2027-01-11", answer: "2026-12-31" },
];

/** The same plan with its lists in one order, because the order of rules and sources does not matter. */
function inOrder(plan: Plan): Plan {
  return {
    ...plan,
    rulesUsed: [...plan.rulesUsed].sort(),
    items: plan.items.map((item) => ({ ...item, sources: [...item.sources].sort() })),
  };
}

const licence = (facts: Partial<Journey["facts"]>, whatIf: string[] = []): Journey => ({
  ...(journeyExample as Journey),
  service: "licence_renewal",
  papers: [],
  whatIf,
  facts: { ...(journeyExample as Journey).facts, noticeId: null, collegeDate: null, lastDate: null, ...facts },
});
const licencePlan = (journey: Journey) =>
  makePlan(journey, getRules("licence_renewal", "IN", journey.facts.submitOn!, journey.whatIf), "2027-02-01");
const papersOf = (plan: Plan) => plan.items.map((item) => item.paper).join(" ");

export function planTests(): Check[] {
  const journey = journeyExample as Journey;
  const story = (rules as unknown as RuleRecord[]).filter(
    ({ service, place }) => place === "IN-KL" && (service === "scholarship" || service === "income_certificate"),
  );
  const born = "1983-05-14"; // 43 years old in February 2027
  const inTime = licencePlan(licence({ licenceExpiry: "2026-08-27", birthDate: born, submitOn: "2027-02-20" }));
  const atLimit = licencePlan(licence({ licenceExpiry: "2026-08-27", birthDate: born, submitOn: "2027-08-27" }));
  const tooLate = licencePlan(licence({ licenceExpiry: "2026-08-27", birthDate: born, submitOn: "2027-08-28" }));
  const young = licencePlan(licence({ licenceExpiry: "2026-08-27", birthDate: "1995-03-09", submitOn: "2027-02-20" }));
  const early = licencePlan(licence({ licenceExpiry: "2028-06-10", birthDate: born, submitOn: "2027-02-20" }));
  const proposed = licencePlan(
    licence({ licenceExpiry: "2026-08-27", birthDate: born, submitOn: "2027-02-20" }, ["licence-medical-age@2"]),
  );
  const lateStart = makePlan(journey, story, "2027-02-08");

  return [
    ...counts.map((one) =>
      check(`Last safe day: ${one.office}`, one.answer, lastSafeDay(one.neededBy, 6, office(...one.closed))),
    ),
    check("No working days: ready two days before", "2027-02-13", lastSafeDay("2027-02-15", 0, null)),
    check("6 February 2027 is a Saturday", "sat", weekdayOf("2027-02-06")),
    check("31 January and one month", "2027-02-28", addMonths("2027-01-31", 1)),
    check("One year back from a leap day", "2027-02-28", addMonths("2028-02-29", -12)),
    check("30 February is not a day", false, isDay("2027-02-30")),
    check("Age on the day before a birthday", 42, ageOn(born, "2026-05-13")),
    check("Age on a birthday", 43, ageOn(born, "2026-05-14")),
    check("Just after midnight in India is already the next day", "2027-02-01", todayInIndia(new Date("2027-01-31T18:31:00Z"))),
    check("A certificate with no expiry date ends after a year", "2026-11-30", lastValidDay("2025-12-01", null, 12)),
    check("The plan of our shared schema, field by field", inOrder(planExample as Plan), inOrder(makePlan(journey, story, "2027-02-01"))),
    check("A last safe day in the past is marked late", true, lateStart.items[0].isLate),
    check("Licence, age 43: papers", "form_1a old_licence form_2 form_1 photo fee".split(" ").sort().join(" "), papersOf(inTime).split(" ").sort().join(" ")),
    check("Licence, age 31: no medical certificate", false, papersOf(young).includes("form_1a")),
    check("Same date one year later: no driving test", false, atLimit.testNeeded),
    check("One day more than a year: driving test", true, tooLate.testNeeded),
    check("Too early to renew: opens a year before the expiry date", "2027-06-10", early.opensOn),
    check("What if the medical age is 60: Form 1A goes", false, papersOf(proposed).includes("form_1a")),
    check("The switch is written in the plan", ["licence-medical-age@2"], proposed.whatIf),
  ];
}
