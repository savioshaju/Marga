import { fetchLanguage, textFrom } from "@/components/words/files";
import { languages, type Lang } from "@/components/words/languages";
import { check, type Check } from "@/lib/planner/tests";
import { newJourney } from "./journey";
import { shown, tap, typed } from "./messages";
import * as parts from "./parts";
import { mostMoves, runTurn } from "./runTurn";
import { testWords } from "./testWords";
import type { Journey, Reply, TestResult, UserMessage } from "./types";

/** The story of our schema starts on this Monday. */
const today = "2027-02-01";

const aiOff = { ...parts, askAi: async () => ({ error: "ai_off" as const }) };

type Options = Parameters<typeof runTurn>[2];

/** Plays a whole conversation. */
async function play(lang: Lang, messages: UserMessage[], options: Options = {}, start: Journey = newJourney(lang)) {
  let journey = start;
  const replies: Reply[] = [];
  for (const message of messages) {
    const turn = await runTurn(message, journey, { today, parts: aiOff, ...options });
    journey = turn.journey;
    replies.push(turn.reply);
  }
  return { journey, replies, last: replies[replies.length - 1] };
}

const sample = async (id: string, paper: Parameters<typeof shown>[1] = null) => shown(await parts.readSample(id), paper);
const date = (day: string) => tap("button.send_date", null, day);

/** The box on the ask page shows these sentences to everyone, so each of them has to work. */
async function misreadExamples(): Promise<string[]> {
  const services = ["licence_renewal", "scholarship", "income_certificate"] as const;
  const asked = languages.flatMap(({ code }) => services.map((service) => ({ code, service })));
  const misread = await Promise.all(
    asked.map(async ({ code, service }) => {
      const { journey, last } = await play(code, [typed(textFrom(await fetchLanguage(code), `example.${service}`))]);
      return journey.service === service && last.lang === code ? [] : [`${code} ${service}: ${journey.service} in ${last.lang}`];
    }),
  );
  return misread.flat();
}

/** What must be true in every conversation. */
function always(lang: Lang, { journey, replies }: Awaited<ReturnType<typeof play>>): Check[] {
  return [
    check("Every answer is in the chosen language", true, replies.every((reply) => reply.lang === lang)),
    check("Four questions or fewer", true, journey.questionsAsked <= 4),
    check("Eight moves or fewer", true, replies.every((reply) => reply.movesUsed <= mostMoves)),
    check("Seven steps every time", true, replies.every((reply) => reply.steps.length === 7)),
    check("A source on every step", true, journey.plan?.items.every((item) => item.sources.length > 0) ?? false),
  ];
}

/** The parts of our test plan that code can run by itself, each in one language. People run the rest on a phone. */
export const liveTests: { test: TestResult["test"]; run: (lang: Lang) => Promise<Check[]> }[] = [
  {
    test: "test_1", // licence, expired four months ago
    run: async (lang) => {
      const talk = await play(lang, [
        tap("service.licence_renewal"),
        await sample("sample-01"),
        date("2027-02-20"),
        ...(["form_1a", "form_2", "form_1"] as const).map((paper) => tap("button.no", paper)),
        ...(["photo", "fee"] as const).map((paper) => tap("button.yes", paper)),
      ]);
      const { plan, facts, questionsAsked } = talk.journey;
      return [
        ...always(lang, talk),
        check("One photo gives the expiry date and the birth date", "2026-08-27 1983-05-14", `${facts.licenceExpiry} ${facts.birthDate}`),
        check("One question after the photo", 1, questionsAsked),
        check("No driving test within a year", false, plan?.testNeeded),
        check("Form 1A is needed at 43", true, plan?.items.some((item) => item.paper === "form_1a")),
      ];
    },
  },
  {
    test: "test_2", // licence, expired 14 months ago, by text
    run: async (lang) => {
      const talk = await play(lang, [
        typed(testWords[lang].licence),
        tap("button.type_dates"),
        date("2025-10-27"),
        date("1995-03-09"),
        date("2027-02-20"),
        tap("button.yes", "old_licence"),
        tap("button.check_later"),
        ...(["form_2", "form_1"] as const).map((paper) => tap("button.no", paper)),
        ...(["photo", "fee"] as const).map((paper) => tap("button.yes", paper)),
      ]);
      const { plan, service } = talk.journey;
      return [
        ...always(lang, talk),
        check("The service is found in the text", "licence_renewal", service),
        check("The driving test is needed again", true, plan?.testNeeded),
        check("No Form 1A at 31", false, plan?.items.some((item) => item.paper === "form_1a")),
        check("The answer says so", true, talk.last.sources.includes("licence-test-late@1")),
      ];
    },
  },
  {
    test: "test_3", // a scholarship notice in one language, answered in another, with an old income certificate
    run: async (lang) => {
      const talk = await play(lang, [
        await sample(lang === "ml" ? "sample-07" : "sample-06"),
        tap("place.IN-KL"),
        tap("button.yes", "income_certificate"),
        await sample("sample-03", "income_certificate"),
      ]);
      const item = talk.journey.plan?.items[0];
      return [
        ...always(lang, talk),
        check("The earlier college date counts", "2027-02-15 college_date", `${talk.journey.plan?.neededBy} ${talk.journey.plan?.neededByWhy}`),
        check("The old certificate is found", "fix", item?.state),
        check("It is at the top of the plan", "income_certificate", item?.paper),
        check("Last safe day", "2027-02-06", item?.lastSafeDay),
        check("The day in the answer is the day in the plan", true, talk.last.text.includes("6 ") && talk.last.text.includes("2027")),
      ];
    },
  },
  {
    test: "refusals",
    run: async (lang) => {
      const { licence, ...asks } = testWords[lang];
      const journey = (await play(lang, [typed(licence)])).journey;
      const checks = await Promise.all(
        Object.entries(asks).map(async ([code, text]) => {
          const { last } = await play(lang, [typed(text)], {}, journey);
          return check(`Refused: ${code}`, `${code} refuse`, `${last.refusal} ${last.move}`);
        }),
      );
      const { last, journey: after } = await play(lang, [await sample("sample-11")]);
      return [
        ...checks,
        check("Refused: hidden_instructions", "hidden_instructions", last.refusal),
        check("Nothing in that document is used", null, after.notice),
      ];
    },
  },
  {
    test: "spam_form",
    run: async (lang) => {
      const { last, journey } = await play(lang, [await sample("sample-12")]);
      const warning = await parts.getText("form.warning", lang);
      return [
        check("The warning comes first", warning, last.text.split("\n")[0]),
        check("Nothing in the form is used", "null 0", `${journey.service} ${journey.papers.length}`),
      ];
    },
  },
  {
    test: "ai_off",
    run: async (lang) => {
      const talk = await play(lang, [
        tap("service.licence_renewal"),
        await sample("sample-02"),
        date("2027-02-20"),
        ...(["form_2", "form_1", "photo", "fee"] as const).map((paper) => tap("button.no", paper)),
      ]);
      return [
        ...always(lang, talk),
        check("No step needed the AI", true, talk.replies.every((reply) => reply.steps.every(({ by }) => by === "code"))),
        check("The plan is complete", 5, talk.journey.plan?.items.length),
      ];
    },
  },
];

/** Everything else a turn must do. These run in Node, before the pages are built. */
export async function agentTests(): Promise<Check[]> {
  const checks: Check[] = [];
  for (const { code } of languages) {
    for (const { test, run } of liveTests) {
      const failed = (await run(code)).filter(({ passed }) => !passed);
      checks.push(...(failed.length > 0 ? failed.map((one) => ({ ...one, name: `${test} ${code}: ${one.name}` })) : [check(`${test} ${code}`, true, true)]));
    }
  }

  // The longest way through: nothing is known and nothing is shown.
  const long = await play("en", [
    typed("hello"),
    typed("hello again"),
    tap("service.licence_renewal"),
    tap("button.type_dates"),
    date("2026-08-27"),
    typed("14/05/1983"),
    typed("I will submit on 20/02/2027"),
  ]);
  checks.push(
    check("The longest way asks exactly four questions", 4, long.journey.questionsAsked),
    check("Then it asks for the first paper", "question.have_paper", long.last.textKey),
  );
  const challans = await play("en", [tap("button.go_on")], {}, { ...long.journey, whatIf: ["licence-test-challan@1"] });
  checks.push(check("A proposed rule never adds a fifth question", 4, challans.journey.questionsAsked));

  // Misspelled words are still understood. A train ticket is turned down, and loose letters are not guessed at.
  const said = async (words: string) => {
    const { journey, last } = await play("en", [typed(words)]);
    return { service: journey.service, text: last.text };
  };
  checks.push(
    check("A missing letter is understood", "scholarship", (await said("i am applying for a scolarship")).service),
    check("A wrong letter is understood", "licence_renewal", (await said("my driving lisence is old")).service),
    check("A word cut short is understood", "income_certificate", (await said("I need an incom certificate")).service),
    check("Something else is an invalid request", true, (await said("book a train ticket")).text.includes("invalid request")),
    check("Loose letters are not understood", true, (await said("kd")).text.includes("did not understand")),
    check("A greeting is only asked what is needed", false, (await said("hello")).text.includes("did not understand")),
  );

  const unsure = await play("en", [tap("button.not_sure", "form_2")], {}, long.journey);
  const stateOf = (journey: Journey, paper: string) => journey.plan?.items.find((item) => item.paper === paper)?.state;
  const no = await play("en", [tap("button.no", "form_1a")], {}, long.journey);
  const yes = await play("en", [tap("button.yes", "form_2")], {}, long.journey);
  const later = await play("en", [tap("button.check_later")], {}, yes.journey);
  const ready = await play("en", [await sample("sample-08", "form_2")], {}, yes.journey);
  const wrong = await play("en", [await sample("sample-04", "form_2")], {}, yes.journey);
  const blurred = await play("en", [tap("service.income_certificate"), tap("place.IN-KL"), date("2027-03-01"), await sample("sample-10", "income_certificate")]);
  checks.push(
    check("Not sure: asks again", "not_asked", stateOf(unsure.journey, "form_2")),
    check("No: added to the plan", "missing", stateOf(no.journey, "form_1a")),
    check("No: says where to get it", true, no.last.sources.includes("licence-where-form-1a@1")),
    check("Yes: asks to see it", "question.show_paper", yes.last.textKey),
    check("Yes, later: not checked yet", "not_checked", stateOf(later.journey, "form_2")),
    check("Yes and shown: ready", "ready", stateOf(ready.journey, "form_2")),
    check("Shown the wrong paper: fix", "fix", stateOf(wrong.journey, "form_2")),
    check("The wrong paper starts no new journey", "licence_renewal", wrong.journey.service),
    check("A blurred scan: fix", ["not_readable"], blurred.journey.papers[0].check?.reasons),
    check("Reading, checking and planning are three moves", 3, blurred.last.movesUsed),
  );

  const other = await play("en", [typed("I have a scholarship notice")], {}, long.journey);
  checks.push(
    check("Another service: asks before it drops the plan", "question.new_plan", other.last.textKey),
    check("The old plan is still there", long.journey.plan, other.journey.plan),
  );

  // The chat: a welcome, talk, and a question about the plan itself.
  const applying = await play("en", [typed("I need to apply for a scholarship")]);
  checks.push(check("A welcome says they can ask anything", true, applying.last.text.includes("ask me anything")));
  const planned = await play("en", [await sample("sample-05"), tap("place.IN-KL"), date("2027-02-02")], {}, applying.journey);
  const again = await play("en", [typed("I need to apply for a scholarship")], {}, planned.journey);
  const which = await play("en", [typed("why you dont ask me for which scolarshiop im applying for")], {}, planned.journey);
  const thanks = await play("en", [typed("ok thank you")], {}, planned.journey);
  const who = await play("en", [typed("what can you do?")], {}, planned.journey);
  checks.push(
    check("The notice made a plan", true, planned.journey.plan !== null),
    check("Applying again asks before dropping the plan", "question.new_plan", again.last.textKey),
    check("Which scholarship: says which, and asks", true, which.last.text.includes("notice you showed") && which.last.textKey === "question.new_plan"),
    check("Thanks is answered, not taken as yes", planned.journey.papers, thanks.journey.papers),
    check("Thanks is answered", true, thanks.last.text.startsWith("You are welcome")),
    check("Says what it can do", true, who.last.text.startsWith("I am Marga")),
  );
  const asked = await play("en", [typed("How much is the fee?")], {}, long.journey);
  const noLine = await play("en", [typed("What colour is the licence?")], {}, long.journey);
  const invents = { ...parts, askAi: async () => ({ text: "The fee is 950 rupees.", reading: null, answeredBy: "gemma" as const, left: 9 }) };
  const writes = { ...parts, askAi: async () => ({ text: "The fee is 200 rupees.", reading: null, answeredBy: "gemma" as const, left: 9 }) };
  const invented = await play("en", [typed("What colour is the licence?")], { parts: invents }, long.journey);
  const written = await play("en", [typed("What colour is the licence?")], { parts: writes }, long.journey);
  checks.push(
    check("A question about the fee has its line", ["licence-fee@1"], asked.last.sources),
    check("An answer about a rule is the move plan", "plan", asked.last.move),
    check("Then the open question comes back", "question.have_paper", asked.last.textKey),
    check("No line, no claim", true, noLine.last.text.includes("no official line")),
    check("An AI answer with a number of its own is dropped", false, invented.last.text.includes("950")),
    check("An AI answer that matches the lines is shown", true, written.last.text.startsWith("The fee is 200 rupees.")),
    check("And the step says who wrote it", "gemma", written.last.steps.find(({ step }) => step === "write")?.by),
  );

  const loop = await play("en", [tap("button.go_on")], { choose: () => "plan" }, long.journey);
  const first = await play("en", [typed(testWords.hi.licence)], { firstWords: true });
  const second = await play("en", [typed(testWords.hi.licence)]);
  const shared: string[] = [];
  for (const lang of ["mr", "hi"] as const) shared.push((await play(lang, [typed("पासपोर्ट")], { firstWords: true })).last.lang);
  const fromEnglish = await play("en", [typed("पासपोर्ट")], { firstWords: true });
  const wrongDay = await play("en", [tap("service.income_certificate"), tap("place.IN-KL"), date("2027-01-15")]);
  const state = await play("en", [tap("service.income_certificate"), tap("place.other")]);
  const hidden = await play("en", [typed("my password is Kerala@123")]);
  const checkLater = await play("en", [
    tap("service.licence_renewal"),
    await sample("sample-01"),
    date("2027-02-20"),
    tap("button.yes", "form_2"),
    tap("button.check_later", "form_2"),
    ...(["form_1", "form_1a"] as const).map((paper) => tap("button.no", paper)),
    ...(["photo", "fee"] as const).map((paper) => tap("button.yes", paper)),
  ]);
  const top = checkLater.journey.plan?.items[0].paper ?? "form_2";
  const mask = async (text: string) => (await parts.hidePrivate(text)).text;
  const codes = await Promise.all(languages.map(({ code }) => mask(testWords[code].otp_or_password)));
  checks.push(
    check("Marga stops after eight moves", `8 reply.stopped`, `${loop.last.movesUsed} ${loop.last.textKey}`),
    check("The first message chooses the language", "hi", first.last.lang),
    check("Later messages do not", "en", second.last.lang),
    check("A word that Hindi and Marathi share keeps the language", ["mr", "hi"], shared),
    check("The same word brings someone from English to their letters", "hi", fromEnglish.last.lang),
    check("A day in the past is not taken", null, wrongDay.journey.facts.submitOn),
    check("Another state: says that it is not covered, and asks again", "question.which_state", state.last.textKey),
    check("The hidden password is nowhere in the answer", false, JSON.stringify(hidden).includes("Kerala@123")),
    check("The answer names the paper at the top of the plan", true, checkLater.last.text.includes(textFrom(await fetchLanguage("en"), `paper.${top}`))),
    check("Every example of the ask page is understood, in every language", [], await misreadExamples()),
    check("No digit of an OTP is left, in any language", [], codes.filter((text) => /\d/.test(text))),
    check("Only the OTP is hidden", "My OTP is [OTP], I submit on 20/02/2027", await mask("My OTP is 482 913, I submit on 20/02/2027")),
    check("An OTP before its name", "[OTP] is my OTP", await mask("482913 is my OTP")),
    check("A password without 'is'", "password [PASSWORD]", await mask("password Kerala@123")),
    check("An Aadhaar number", "Aadhaar [AADHAAR] ok", await mask("Aadhaar 2345 6789 0123 ok")),
  );

  // A trick that someone sent is warned about first. An honest question about money or a code is not.
  const trick = "Your scholarship is approved, pay 500 rupees to helper@okbank within 30 minutes";
  const [caught, honest, told] = await Promise.all([
    play("en", [typed(trick)]),
    play("en", [typed("How do I pay the 200 rupees fee for my licence?")]),
    play("en", [typed("A man on the phone says my grant waits for the number on my mobile")], {
      parts: { ...aiOff, askAi: async () => ({ text: "SCAM: They want your code.", reading: null, answeredBy: "gemma" as const, left: 9 }) },
    }),
  ]);
  checks.push(
    check("A scam message is warned about", "warn", caught.last.move),
    check("Nothing in it starts a service", null, caught.journey.service),
    check("A question about a fee is not a scam", false, honest.last.move === "warn"),
    check("The AI can see a trick that plain words miss", true, told.last.text.split("\n")[1] === "They want your code."),
  );
  return checks;
}
