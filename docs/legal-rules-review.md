# Sri Lankan Legal Rules & Attorney-at-Law Verification Register

**Application Modules:** `Practice Your Case` (Phases 1-8 + 5-Court Interactive Simulation) & `ADR Desk` (Phase 9 Modules 1-4)
**Engineering Policy:** All prescription periods, LKR thresholds, statutory notice clocks, forum routing rules, Constitutional court languages, and courtroom evidence objections are evaluated deterministically in TypeScript (`/src/lib/legal-rules.ts` and `/src/db/seed.ts`) rather than delegated to generative AI.
**Scope Notice:** All generated pleadings, notices, and debrief reports carry `"Draft for review by an Attorney-at-Law"`. Simulation verdicts carry `"Practice outcome, not a prediction"`. Quazi Courts (Muslim Marriage and Divorce Act) are deferred to a dedicated future phase.

---

## 1. Fixed Statutory Calculators & Thresholds (`src/lib/legal-rules.ts`)

| Rule / Constant | Fixed Value / Formula | Primary Statute / Section | Attorney-at-Law Review Flag |
| :--- | :--- | :--- | :--- |
| Land / Immovable Property & Mortgage Bonds | 10 calendar years from adverse possession / bond accrual | Prescription Ordinance (Cap. 68), ss. 3, 5 | Standard (`verifyByLawyer: false`) |
| Written Contract / Promissory Note / Bond | 6 calendar years from breach / maturity | Prescription Ordinance (Cap. 68), s. 6 | Standard (`verifyByLawyer: false`) |
| Unwritten Contract / Simple Debt / Goods Sold | 3 calendar years from cause of action | Prescription Ordinance (Cap. 68), s. 7 | Standard (`verifyByLawyer: false`) |
| Delict (Tort) / Negligence / Personal Injury / Defamation | 2 calendar years from accrual of injury/loss | Prescription Ordinance (Cap. 68), s. 9 | Standard (`verifyByLawyer: false`) |
| Fundamental Rights Petition (Supreme Court) | 1 calendar month (+ optional HRCSL tolling days) | 1978 Constitution Art. 126(2); HRCSL Act No. 21 of 1996 s. 13(1) | `verifyByLawyer: true` - confirm exact HRCSL complaint filing & disposal dates |
| Labour Tribunal Application | 6 calendar months from termination | Industrial Disputes Act (Cap. 131), s. 31B(7) | Standard (`verifyByLawyer: false`) |
| Civil Notice of Appeal | 14 days from judgment/decree (excluding intervening Sundays & Gazetted public holidays) | Civil Procedure Code (Cap. 101), s. 754(4) | `verifyByLawyer: true` - confirm Gazetted public holidays for exact filing year |
| Civil Petition of Appeal | 60 days from judgment/decree | Civil Procedure Code (Cap. 101), s. 755(3) | `verifyByLawyer: true` - confirm original court registry endorsement |
| Criminal Appeal (Magistrate / High Court) | 14 days from conviction/sentence/order | Code of Criminal Procedure Act No. 15 of 1979, s. 331 | `verifyByLawyer: true` - confirm leave-to-appeal requirements on acquittals & court holidays |
| CPC Section 461 Public Officer / AG Notice | Earliest filing date = 1 calendar month + 1 day after written delivery | Civil Procedure Code (Cap. 101), s. 461 | Fixed deterministic calendar formula |
| Community Mediation Mandatory Ceiling | Civil claims <= LKR 1,000,000 (unless Third Schedule / urgent interim relief exempt) | Mediation Boards Act No. 72 of 1988 (2024 Amendment) | Fixed threshold |
| Small Claims Court Ceiling | Claims <= LKR 2,000,000 (excluding interest & Chapter LIII liquid claims) | Small Claims Courts Procedure Act No. 33 of 2022 | Fixed threshold |
| Commercial High Court (Western Province) | > LKR 50,000,000 (or zero monetary floor for Companies Act / IP Act disputes) | High Court of the Provinces (Special Provisions) Act No. 10 of 1996 | Fixed threshold |
| Public Property Bail Threshold | > LKR 25,000 triggers High Court special bail jurisdiction | Offences Against Public Property Act No. 12 of 1982 | Fixed threshold (`verifyByLawyer: true` on special criminal statutes) |

---

## 2. Separated Alternative Dispute Resolution (ADR) Statutory Regime

1. **Community Mediation (`Module 1`):** Governed by the Mediation Boards Act No. 72 of 1988 (as amended in 2024). Enforces the LKR 1,000,000 threshold, no legal representation before the Board (`s. 15`), strict confidentiality/inadmissibility (`s. 16` / `s. 21`), and outputs a Certificate of Non-Settlement feeding directly into Practice Your Case Phase 2.
2. **Commercial Mediation (`Module 2`):** Strictly separates the **Commercial Mediation Act No. 13 of 2026** (domestic/institutional commercial mediation stay & enforcement framework) from the **Recognition and Enforcement of International Settlement Agreements Resulting from Mediation Act No. 5 of 2024** (Singapore Convention cross-border enforcement).
3. **Arbitration (`Module 3`):** Governed by the Arbitration Act No. 11 of 1995 (s. 5 mandatory stay of court proceedings; Kompetenz-Kompetenz under s. 11).
4. **Award Enforcement & Setting Aside (`Module 4`):** Governed by Arbitration Act No. 11 of 1995 ss. 31-32 (14-day / 60-day time windows strictly flagged for Attorney-at-Law verification prior to High Court filing) with Phase 6 execution handoff.

---

## 3. Items Flagged `[VERIFY SECTION]` / `verifyByLawyer: true` / `[SENTENCE RANGE TO BE CONFIRMED]`

Practising Sri Lankan Attorneys-at-Law reviewing this codebase should sign off on the following items in `/src/lib/legal-rules.ts` and `/src/lib/court-glossary.ts`:

### A. Trial Objection & Evidence Rules (`TRIAL_OBJECTION_RULES`)
1. `leading_in_chief` - Evidence Ordinance (Cap. 14) ss. 141-142 `[VERIFY SECTION]` (`verifyByLawyer: true`).
2. `hearsay` - Evidence Ordinance (Cap. 14) s. 60 `[VERIFY SECTION]` (`verifyByLawyer: true`).
3. `unlisted_document` - Civil Procedure Code (Cap. 101) ss. 121, 175 `[VERIFY SECTION]` (`verifyByLawyer: true`).
4. `oral_varying_written` - Evidence Ordinance (Cap. 14) ss. 91-92 `[VERIFY SECTION]` (`verifyByLawyer: true`).
5. `police_confession_bar` - Evidence Ordinance (Cap. 14) ss. 25-27 `[VERIFY SECTION]` (`verifyByLawyer: true`).
6. `argumentative_or_compound` - Evidence Ordinance (Cap. 14) ss. 148-152 `[VERIFY SECTION]` (`verifyByLawyer: true`).

### B. Court Structure & Criminal Sentencing (`COURT_STRUCTURE_RULES`)
- **Magistrate's Court (`mc`):** Marked `[SENTENCE RANGE TO BE CONFIRMED] - verify exact Penal Code / statute maximum` and Magistrates' statutory sentencing limits under Code of Criminal Procedure Act No. 15 of 1979.
- **High Court (`hc`):** Marked `[SENTENCE RANGE TO BE CONFIRMED] - verify Indictment Penal statute` (including jury election eligibility under Judicature Act / CCPA).
- **Provincial Writs (`writ` in `assessForumAndMediation`):** Marked `verifyByLawyer: true` to confirm whether subject-matter falls under Article 154P(4) Provincial High Court or Article 140 Court of Appeal.
- **Criminal Forum (`criminal` in `assessForumAndMediation`):** Marked `verifyByLawyer: true` for Second Schedule compoundable offences vs. special bail regimes (PO&DDO, Firearms, Public Property > LKR 25,000).
- **Appellate Forum (`appellate` in `assessForumAndMediation`):** Marked `verifyByLawyer: true` for Civil Appellate High Court vs. Court of Appeal / Supreme Court leave-to-appeal leave filters.

### C. Constitutional Court Language Rules (`court_language_rules` table, 25 Districts)
- **Northern & Eastern Provinces (8 Districts):** Jaffna, Kilinochchi, Mannar, Mullaitivu, Vavuniya, Ampara, Batticaloa, Trincomalee -> `'ta'` (Tamil) pursuant to Constitution Article 24(1).
- **Remaining 17 Districts:** Sinhala (`'si'`) as court language of record, with **Colombo District** carrying `englishPermittedUnderArt24_4: true` reflecting Article 24(4) & Commercial High Court practice. Regional Gazette / Ministry of Justice notifications for bilingual/designated courts remain subject to local Attorney-at-Law confirmation.

### D. Trilingual Courtroom Etiquette Glossary (`src/lib/court-glossary.ts`)
- All 5 court forms of address, opening formulas, objection formulas, exhibit tender phrases, and Registrar/Witness/Interpreter scripts carry `GLOSSARY_REVIEW_NOTICE`:
  `"To be reviewed by a practising Attorney-at-Law before formal court presentation."`

### E. AI Case Citation & Rule Boundary Guardrails (`src/lib/gemini.ts` & `src/routes/workflowRoutes.ts`)
- Simulation AI (`classifyCourtroomUtteranceAI` and `phraseCourtroomResponseAI`) uses a two-stage pipeline separated by deterministic TypeScript rule checks (`evaluateFixedTrialRules`).
- Any unverified statutory/case citation or sentence range not supplied in the user's Case Bible MUST emit `[AUTHORITY TO BE ADDED]` or `[SENTENCE RANGE TO BE CONFIRMED]` and never fabricate an NLR/SLR citation.
- All workflow text/matter endpoints enforce `validateMeaningfulInput` prior to invoking Gemini so keyboard mash or empty filler is rejected cleanly with HTTP `400`.
