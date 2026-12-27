import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { registerHooks } from "node:module";

// Allow Node 22 to resolve extensionless relative .ts imports (matching Next.js convention)
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !path.extname(specifier)
    ) {
      const parentDir = path.dirname(fileURLToPath(context.parentURL));
      const tsPath = path.join(parentDir, `${specifier}.ts`);
      const indexTsPath = path.join(parentDir, specifier, "index.ts");
      if (fs.existsSync(tsPath)) {
        return nextResolve(`${specifier}.ts`, context);
      }
      if (fs.existsSync(indexTsPath)) {
        return nextResolve(`${specifier}/index.ts`, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const { SAMPLE_RULES, getRules, findChanges } = await import(
  "../lib/rules/index.ts"
);
const { compareOfficialLine, computeRuleState, checkRuleUrl } = await import(
  "../lib/rules/watcher.ts"
);
const { buildReminderRows, formatReminderMessage } = await import(
  "../lib/reminders/index.ts"
);
const { buildGoogleCalendarUrl, buildIcsContent } = await import(
  "../lib/reminders/calendar.ts"
);
const {
  GUEST_ACCOUNT,
  ACCOUNT_STORAGE_KEY,
  GUEST_JOURNEY_KEY,
  getAccount,
  saveAccount,
  clearAccount,
  journeyStorageKey,
  migrateGuestJourneyToUser,
} = await import("../lib/account/index.ts");
const { checkMessage, checkForm } = await import("../lib/checks/index.ts");

const EXPECTED_RULE_KEYS = [
  "id",
  "version",
  "service",
  "place",
  "kind",
  "when",
  "value",
  "plainRule",
  "officialLine",
  "officialLang",
  "url",
  "status",
  "startsOn",
  "endsOn",
  "lastChecked",
  "office",
  "isSample",
].sort();

const VALID_SERVICES = new Set(["scholarship", "income_certificate", "licence_renewal"]);
const VALID_PLACES = new Set(["IN", "IN-KL"]);
const VALID_STATUSES = new Set(["in_force", "proposed", "sources_differ"]);
const VALID_KINDS = new Set([
  "paper_needed",
  "test_needed",
  "time_window",
  "working_days",
  "validity",
  "fee",
  "where_to_get",
  "upload_limit",
  "last_date",
]);

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(rootDir, relPath), "utf8"));
}

test("P3: all 20 RuleRecord example JSONs match schema and SAMPLE_RULES", () => {
  const examplesDir = path.join(rootDir, "lib/rules/examples");
  const files = fs
    .readdirSync(examplesDir)
    .filter((f) => /\.v\d+\.json$/.test(f))
    .sort();

  assert.equal(files.length, 20);
  assert.equal(SAMPLE_RULES.length, 20);

  for (const file of files) {
    const rec = JSON.parse(fs.readFileSync(path.join(examplesDir, file), "utf8"));
    assert.deepEqual(Object.keys(rec).sort(), EXPECTED_RULE_KEYS, `Keys mismatch in ${file}`);
    assert.ok(VALID_SERVICES.has(rec.service), `Invalid service in ${file}`);
    assert.ok(VALID_PLACES.has(rec.place), `Invalid place in ${file}`);
    assert.ok(VALID_STATUSES.has(rec.status), `Invalid status in ${file}`);
    assert.ok(VALID_KINDS.has(rec.kind), `Invalid kind in ${file}`);
    assert.equal(typeof rec.version, "number");
    assert.equal(typeof rec.isSample, "boolean");

    const matchingTs = SAMPLE_RULES.find(
      (r) => r.id === rec.id && r.version === rec.version
    );
    assert.deepEqual(matchingTs, rec, `SAMPLE_RULES drift in ${file}`);
  }
});

test("P3: other shared example JSONs match schema keys", () => {
  assert.deepEqual(Object.keys(readJson("lib/rules/examples/rule-state.json")).sort(), [
    "beingChecked",
    "confirmWithOffice",
    "lastChecked",
    "rule",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/rules/examples/sample-change.json")).sort(), [
    "approvedOn",
    "newDate",
    "newLine",
    "newRule",
    "oldLine",
    "oldRule",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/rules/examples/change-note.json")).sort(), [
    "after",
    "before",
    "effect",
    "newRule",
    "oldRule",
    "paper",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/account/examples/account.json")).sort(), [
    "agreedOn",
    "email",
    "isGuest",
    "name",
    "uid",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/account/examples/account-2.json")).sort(), [
    "agreedOn",
    "email",
    "isGuest",
    "name",
    "uid",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/checks/examples/message-check.json")).sort(), [
    "matchedRule",
    "result",
    "ruleToday",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/checks/examples/form-check.json")).sort(), [
    "officialRule",
    "result",
    "signs",
  ]);
  assert.deepEqual(Object.keys(readJson("lib/reminders/examples/reminder-request.json")).sort(), [
    "agreed",
    "email",
    "items",
    "lang",
    "phone",
    "phoneBy",
  ]);
});

test("P2: getRules returns in-force rules, applies whatIf, and respects approval", () => {
  const licenceDefault = getRules("licence_renewal", "IN", "2027-02-01", []);
  const medDefault = licenceDefault.find((r) => r.id === "licence-medical-age");
  assert.equal(medDefault?.version, 1);
  assert.equal(medDefault?.status, "in_force");
  assert.equal(licenceDefault.some((r) => r.status === "proposed"), false);

  const licenceWhatIf = getRules("licence_renewal", "IN", "2027-02-01", [
    "licence-medical-age@2",
  ]);
  const medWhatIf = licenceWhatIf.find((r) => r.id === "licence-medical-age");
  assert.equal(medWhatIf?.version, 2);
  assert.equal(medWhatIf?.status, "proposed");

  const unapprovedChange = readJson("lib/rules/examples/sample-change.json");
  const beforeApprove = getRules("scholarship", "IN-KL", "2027-02-15", [], {
    sampleChanges: [unapprovedChange],
  });
  const collegeBefore = beforeApprove.find((r) => r.id === "scholarship-college-date");
  assert.equal(collegeBefore?.version, 1);
  assert.equal(collegeBefore?.value.date, "2027-02-15");

  const approvedChange = { ...unapprovedChange, approvedOn: "2027-02-01" };
  const afterApprove = getRules("scholarship", "IN-KL", "2027-02-15", [], {
    sampleChanges: [approvedChange],
  });
  const collegeAfter = afterApprove.find((r) => r.id === "scholarship-college-date");
  assert.equal(collegeAfter?.version, 2);
  assert.equal(collegeAfter?.value.date, "2027-02-12");
});

test("P6: findChanges reports day_moved after approval and paper_removed for 43yo", () => {
  const unapprovedChange = readJson("lib/rules/examples/sample-change.json");
  const anilJourney = {
    service: "scholarship",
    place: "IN-KL",
    facts: {
      birthDate: null,
      licenceExpiry: null,
      challanHistory: null,
      collegeDate: "2027-02-15",
      lastDate: "2027-02-22",
      submitOn: null,
    },
    plan: {
      submitOn: "2027-02-15",
      neededBy: "2027-02-15",
      items: [{ paper: "income_certificate", lastSafeDay: "2027-02-06" }],
      rulesUsed: [
        "scholarship-needs-income@1",
        "scholarship-college-date@1",
        "scholarship-last-date@1",
        "income-days@1",
        "income-validity@1",
        "income-where@1",
        "income-needs-ration-card@1",
      ],
    },
    whatIf: [],
  };

  assert.deepEqual(
    findChanges(anilJourney, "2027-02-01", { sampleChanges: [unapprovedChange] }),
    []
  );

  const approvedChange = { ...unapprovedChange, approvedOn: "2027-02-01" };
  const notes = findChanges(anilJourney, "2027-02-01", {
    sampleChanges: [approvedChange],
  });
  assert.deepEqual(notes, [readJson("lib/rules/examples/change-note.json")]);

  const driverJourney = {
    service: "licence_renewal",
    place: "IN",
    facts: {
      birthDate: "1983-05-14",
      licenceExpiry: "2026-08-27",
      challanHistory: null,
      collegeDate: null,
      lastDate: null,
      submitOn: "2027-02-01",
    },
    plan: {
      submitOn: "2027-02-01",
      neededBy: "2027-02-01",
      items: [{ paper: "form_1a", lastSafeDay: "2027-01-30" }],
      rulesUsed: [
        "licence-old-licence@1",
        "licence-form-2@1",
        "licence-form-1@1",
        "licence-photo@1",
        "licence-medical-age@1",
        "licence-fee@1",
        "licence-window@1",
        "licence-test-late@1",
        "licence-where-form-1a@1",
      ],
    },
    whatIf: ["licence-medical-age@2"],
  };

  const driverNotes = findChanges(driverJourney, "2027-02-01", {
    sampleChanges: [],
  });
  assert.equal(driverNotes.length, 1);
  assert.equal(driverNotes[0].effect, "paper_removed");
  assert.equal(driverNotes[0].paper, "form_1a");
});

test("P7: checkMessage classifies official, proposed (Test 5), and not_found", () => {
  const proposedMedical = checkMessage({
    text: "Forward: No medical certificate is needed until age 60 for driving licence renewal.",
    hidden: [],
  });
  assert.deepEqual(
    proposedMedical,
    readJson("lib/checks/examples/message-check.json")
  );

  const officialMedical = checkMessage({
    text: "Form 1A medical certificate is required above age 40.",
    hidden: [],
  });
  assert.deepEqual(officialMedical, {
    result: "official",
    matchedRule: "licence-medical-age@1",
    ruleToday: "licence-medical-age@1",
  });

  const proposed75 = checkMessage({
    text: "Driving test at renewal will be required from age 75.",
    hidden: [],
  });
  assert.deepEqual(proposed75, {
    result: "proposed",
    matchedRule: "licence-test-age@1",
    ruleToday: null,
  });

  const notFound = checkMessage({
    text: "Forward this to 10 friends to get a free scooter tomorrow.",
    hidden: [],
  });
  assert.deepEqual(notFound, {
    result: "not_found",
    matchedRule: null,
    ruleToday: null,
  });
});

test("P8: checkForm flags spam forms and passes real Form 2", () => {
  const spamCheck = checkForm({
    docType: "other_form",
    docLang: "en",
    pages: 1,
    readable: true,
    readBy: "saved",
    noticeId: null,
    details: [],
    text: "Enter the OTP sent to your phone. Pay to sample-helper@examplebank immediately.",
    isSample: true,
  });
  assert.equal(spamCheck.result, "warning");
  assert.ok(spamCheck.signs.some((s) => s.sign === "asks_secret"));
  assert.ok(spamCheck.signs.some((s) => s.sign === "personal_payment"));
  assert.ok(spamCheck.signs.some((s) => s.sign === "pushes_to_hurry"));

  const realForm2 = checkForm({
    docType: "form_2",
    docLang: "en",
    pages: 1,
    readable: true,
    readBy: "saved",
    noticeId: null,
    details: [
      { name: "form_number", value: "Form 2", original: "Form 2", lang: "en", sure: "high", confirmed: true },
      { name: "fee_rupees", value: 200, original: "Rs. 200", lang: "en", sure: "high", confirmed: true },
      { name: "web_address", value: "https://parivahan.gov.in", original: "https://parivahan.gov.in", lang: "en", sure: "high", confirmed: true },
    ],
    text: "Form 2 application for renewal of driving licence. Official portal https://parivahan.gov.in Fee Rs. 200.",
    isSample: true,
  });
  assert.deepEqual(realForm2, {
    result: "matches_official",
    signs: [],
    officialRule: "licence-form-2@1",
  });

  const unknownClean = checkForm({
    docType: "other_form",
    docLang: "en",
    pages: 1,
    readable: true,
    readBy: "saved",
    noticeId: null,
    details: [],
    text: "Application for a local library card.",
    isSample: true,
  });
  assert.deepEqual(unknownClean, {
    result: "cannot_confirm",
    signs: [],
    officialRule: null,
  });

  const oneMinorSign = checkForm({
    docType: "form_2",
    docLang: "en",
    pages: 1,
    readable: true,
    readBy: "saved",
    noticeId: null,
    details: [
      { name: "web_address", value: "https://helper-portal.example.org", original: "https://helper-portal.example.org", lang: "en", sure: "high", confirmed: true },
    ],
    text: "Download Form 2 from https://helper-portal.example.org",
    isSample: true,
  });
  assert.equal(oneMinorSign.result, "cannot_confirm");
  assert.equal(oneMinorSign.signs.length, 1);
  assert.equal(oneMinorSign.signs[0].sign, "address_unknown");

  const twoMinorSigns = checkForm({
    docType: "form_2",
    docLang: "en",
    pages: 1,
    readable: true,
    readBy: "saved",
    noticeId: null,
    details: [
      { name: "fee_rupees", value: 999, original: "Rs. 999", lang: "en", sure: "high", confirmed: true },
      { name: "web_address", value: "https://helper-portal.example.org", original: "https://helper-portal.example.org", lang: "en", sure: "high", confirmed: true },
    ],
    text: "Form 2 fee Rs. 999 at https://helper-portal.example.org",
    isSample: true,
  });
  assert.equal(twoMinorSigns.result, "warning");
  assert.equal(twoMinorSigns.signs.length, 2);
});

test("P4: buildReminderRows schedules 2 days before and on lastSafeDay, respecting consent", () => {
  const req = readJson("lib/reminders/examples/reminder-request.json");
  const rows = buildReminderRows(req, "2027-02-01", "stop-abc123");
  assert.ok(Array.isArray(rows));
  assert.equal(rows.length, 2);
  assert.deepEqual(
    rows.map((r) => r.send_on),
    ["2027-02-04", "2027-02-06"]
  );
  assert.equal(rows[0].stop_code, "stop-abc123");
  assert.equal(rows[0].channel, "email");
  assert.equal(rows[0].sent_on, null);

  // Skip send_on day that has already passed (on 2027-02-05, only 2027-02-06 remains)
  const partial = buildReminderRows(req, "2027-02-05", "stop-abc123");
  assert.ok(Array.isArray(partial));
  assert.deepEqual(
    partial.map((r) => r.send_on),
    ["2027-02-06"]
  );

  // Both email and WhatsApp -> 4 rows total
  const dual = buildReminderRows(
    { ...req, phone: "+919876543210", phoneBy: "whatsapp" },
    "2027-02-01",
    "stop-dual"
  );
  assert.ok(Array.isArray(dual));
  assert.equal(dual.length, 4);

  // Refuse when agreed !== true
  const unconsented = buildReminderRows(
    { ...req, agreed: false },
    "2027-02-01",
    "stop-no"
  );
  assert.deepEqual(unconsented, { error: "bad_request" });

  // Format reminder message with stop link
  const text = formatReminderMessage(
    "Apply for {paper} by {date}. Official page: {link}. Stop: {stop_link}",
    {
      paperName: "Income certificate",
      lastSafeDay: "2027-02-06",
      officialLink: "https://edistrict.kerala.gov.in",
      baseUrl: "https://marga.example",
      stopCode: "stop-abc123",
    }
  );
  assert.ok(text.includes("Income certificate"));
  assert.ok(text.includes("2027-02-06"));
  assert.ok(text.includes("https://marga.example/reminders?stopCode=stop-abc123"));
  assert.equal(/\botp|password\b/i.test(text), false);
});

test("P5: watcher compares lines, computes RuleState, and respects report_only mode", async () => {
  const rule = SAMPLE_RULES.find((r) => r.id === "income-days" && r.version === 1);
  assert.ok(rule);

  assert.deepEqual(
    compareOfficialLine(rule.officialLine, `<p>${rule.officialLine}</p>`),
    { result: "same", newLine: null }
  );

  const changed = compareOfficialLine(
    rule.officialLine,
    "<p>SAMPLE LINE: Income certificates are issued within 10 working days.</p>"
  );
  assert.equal(changed.result, "different");
  assert.ok(changed.newLine?.includes("10 working days"));

  assert.deepEqual(
    compareOfficialLine(rule.officialLine, "<p>Completely unrelated text.</p>"),
    { result: "missing", newLine: null }
  );

  assert.deepEqual(compareOfficialLine(rule.officialLine, null), {
    result: "page_closed",
    newLine: null,
  });

  // Same line updates lastChecked
  const stateSame = computeRuleState(
    rule,
    [{ rule: "income-days@1", checked_on: "2027-02-01", result: "same", new_line: null }],
    "2027-02-02",
    "mark"
  );
  assert.deepEqual(stateSame, {
    rule: "income-days@1",
    lastChecked: "2027-02-01",
    beingChecked: false,
    confirmWithOffice: false,
  });

  // Different line marks beingChecked in mark mode, stays false in report_only mode
  const diffChecks = [
    { rule: "income-days@1", checked_on: "2027-02-01", result: "same", new_line: null },
    { rule: "income-days@1", checked_on: "2027-02-02", result: "different", new_line: "Changed" },
  ];
  assert.equal(
    computeRuleState(rule, diffChecks, "2027-02-02", "mark").beingChecked,
    true
  );
  assert.equal(
    computeRuleState(rule, diffChecks, "2027-02-02", "report_only").beingChecked,
    false
  );

  // Page closed: <= 7 days is false, > 7 days sets confirmWithOffice: true
  const closedChecks = [
    { rule: "income-days@1", checked_on: "2027-02-01", result: "same", new_line: null },
    { rule: "income-days@1", checked_on: "2027-02-09", result: "page_closed", new_line: null },
  ];
  assert.equal(
    computeRuleState(rule, closedChecks, "2027-02-08", "mark").confirmWithOffice,
    false
  );
  assert.equal(
    computeRuleState(rule, closedChecks, "2027-02-09", "mark").confirmWithOffice,
    true
  );

  // checkRuleUrl handles HTTP 503 as page_closed
  const rowClosed = await checkRuleUrl(rule, "2027-02-01", {
    baseUrl: "https://marga.example",
    fetchImpl: async () => new Response("down", { status: 503 }),
  });
  assert.deepEqual(rowClosed, {
    rule: "income-days@1",
    checked_on: "2027-02-01",
    result: "page_closed",
    new_line: null,
  });

  // checkRuleUrl returns null for relative URL when no baseUrl is passed
  const skipped = await checkRuleUrl(rule, "2027-02-01");
  assert.equal(skipped, null);
});

test("P10: account helpers handle guest fallback, storage keys, and guest migration", () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => {
      store.set(k, v);
    },
    removeItem: (k) => {
      store.delete(k);
    },
  };

  // Defaults to guest when nothing saved
  assert.deepEqual(getAccount(mockStorage), GUEST_ACCOUNT);
  assert.equal(journeyStorageKey(GUEST_ACCOUNT), GUEST_JOURNEY_KEY);

  // Saves and loads signed-in example account
  const anil = readJson("lib/account/examples/account.json");
  saveAccount(anil, mockStorage);
  assert.deepEqual(getAccount(mockStorage), anil);
  assert.equal(journeyStorageKey(anil), "marga.journey.firebase-id-1");

  // Migrates guest journey only when user has no plan yet
  mockStorage.setItem(GUEST_JOURNEY_KEY, '{"id":"guest-j"}');
  assert.equal(migrateGuestJourneyToUser("firebase-id-1", mockStorage), true);
  assert.equal(mockStorage.getItem("marga.journey.firebase-id-1"), '{"id":"guest-j"}');
  assert.equal(mockStorage.getItem(GUEST_JOURNEY_KEY), null);

  // Does not overwrite existing user journey
  mockStorage.setItem(GUEST_JOURNEY_KEY, '{"id":"new-guest-j"}');
  assert.equal(migrateGuestJourneyToUser("firebase-id-1", mockStorage), false);
  assert.equal(mockStorage.getItem("marga.journey.firebase-id-1"), '{"id":"guest-j"}');

  // Clear resets back to guest
  assert.deepEqual(clearAccount(mockStorage), GUEST_ACCOUNT);
  assert.equal(mockStorage.getItem(ACCOUNT_STORAGE_KEY), null);
});

test("Calendar: builds Google Calendar URL and RFC 5545 .ics with 2-day alarm", () => {
  const event = {
    uid: "paper-scholarship-income_certificate-2027-02-06",
    title: "Apply: Income certificate (Marga)",
    date: "2027-02-06",
    description: "Where: Sample Village Office\nCarry: Ration card",
    location: "Sample Village Office",
    alarmDaysBefore: 2,
  };

  const url = buildGoogleCalendarUrl(event);
  assert.ok(url.startsWith("https://calendar.google.com/calendar/render?"));
  assert.ok(url.includes("action=TEMPLATE"));
  assert.ok(url.includes("dates=20270206%2F20270207"));
  assert.ok(url.includes("Apply%3A+Income+certificate"));
  assert.ok(url.includes("Sample+Village+Office"));

  const ics = buildIcsContent([event]);
  assert.ok(ics.startsWith("BEGIN:VCALENDAR\r\n"));
  assert.ok(ics.includes("DTSTART;VALUE=DATE:20270206\r\n"));
  assert.ok(ics.includes("DTEND;VALUE=DATE:20270207\r\n"));
  assert.ok(ics.includes("BEGIN:VALARM\r\nTRIGGER:-P2D\r\n"));
  assert.ok(ics.includes("Where: Sample Village Office\\nCarry: Ration card"));
  assert.ok(ics.endsWith("END:VCALENDAR\r\n"));
});
