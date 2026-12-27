# Marga document and service guide

Use these examples in Ask or the source browser. Ask for a state when the answer depends on local rules. A state name alone answers a pending state question. The lists below are starting points. Read the cited authority for the applicant category and any special circumstances.

| Ask | What the answer covers | Official source |
|---|---|---|
| What documents do I need for a new driving licence? | Form 2, evidence of age and address, and the applicable health and photograph entries in the annexure | [Parivahan](https://parivahan.gov.in/parivahan/sites/default/files/DownloadForm/cmvr/FORM-2.pdf#page=5) |
| What papers do I need to renew my driving licence? | Existing licence, application, fitness declaration and the medical certificate question. Check local fees separately. | [Form 2](https://mparivahan.parivahan.gov.in/docs/Form-2.pdf#page=5) |
| Do I need Form 1A at age 40? | The two sources use different age wording. Confirm the requirement with the licensing office. For the signing authority or download, give your state. | [India Code](https://www.indiacode.nic.in/bitstream/123456789/15636/1/a1988_59.pdf#page=17) and [Parivahan](https://mparivahan.parivahan.gov.in/docs/Form-2.pdf#page=5) |
| Which documents do I need for a fresh passport? | Current address, date of birth, applicable Non-ECR evidence, originals and self-attested copies. Check the category table for exceptions. | [Passport Seva](https://passportindia.gov.in/AppOnlineProject/pdf/ApplicationformInstructionBooklet-V3.0.pdf#page=6) |
| What documents do I need for ITR-1? | Bank records, interest certificates, Form 16, Form 26AS and deduction records as applicable. For attachment questions the server checks the official FAQ. | [ITR-1 FAQ](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/ITR1-FAQ) |
| What documents do I need for a PAN card? | The Instant e-PAN route for eligible first-time applicants, including Aadhaar, linked mobile and DigiLocker. Other routes have different requirements. | [Income Tax Department](https://www.incometax.gov.in/iec/foportal/help/all-topics/e-filing-services/Instant%20e-PAN-faq) |
| What do I need for Aadhaar enrolment? | UIDAI identity and address evidence, and when to check the birth and relationship categories | [UIDAI](https://uidai.gov.in/hi/enrolment-and-update) |
| What documents do I need for a scholarship? | National Scholarship Portal registration, mobile, email, Aadhaar or enrolment ID and face authentication. Use the actual scheme notice for deadlines and certificates. | [NSP](https://scholarships.gov.in/otrapplication/) |
| How long does an income certificate take? | Ask for the state before showing a local timeline. Kerala has indexed rules. Selected district questions use official websites. | [Kerala eDistrict](https://edistrict.kerala.gov.in/) |

## Evidence and maintenance

The national checklists use the versioned references in lib/sources/national.json. The 16 indexed rules use BM25 and Qdrant. Exact directory lookup covers additional services. Live retrieval is limited to supported queries and known government pages. Missing evidence produces a clarification or a localized unknown answer. Never enter an OTP, PAN, Aadhaar number or other private identifiers in a question.

New web findings go into a local review queue. Review changed evidence, update translations and rerun the tests before publishing changes. See [Kishan’s notes](KISHAN.md) for the build and indexing steps. The sample scholarship dates are fictional.
