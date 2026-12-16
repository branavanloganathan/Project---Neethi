// Deterministic Sri Lankan Legal Rules Engine
// IMPORTANT: Statutory calculations, thresholds, prescription periods, and courtroom objections
// MUST be evaluated deterministically in TypeScript code rather than delegated to AI.
// Rules marked with verifyByLawyer: true must display a review banner for an Attorney-at-Law.

export type RuleLanguage = 'en' | 'si' | 'ta';

export type CourtCode = 'dc' | 'mc' | 'hc' | 'ca' | 'sc';

export type CaseTrackCategory =
  | 'civil'
  | 'criminal'
  | 'labour'
  | 'appellate'
  | 'family'
  | 'commercial_ip'
  | 'writ'
  | 'fr';

export const COMMUNITY_MEDIATION_CEILING_LKR = 1_000_000;
export const SMALL_CLAIMS_MAX_LKR = 2_000_000;
export const CHC_WESTERN_COMMERCIAL_MIN_LKR = 50_000_000;
export const PUBLIC_PROPERTY_BAIL_THRESHOLD_LKR = 25_000;

export interface PrescriptionRule {
  id: string;
  labelEn: string;
  labelSi: string;
  labelTa: string;
  years?: number;
  months?: number;
  days?: number;
  excludeWeekendsAndPublicHolidays?: boolean;
  statuteRef: string;
  sectionRef: string;
  notesEn: string;
  verifyByLawyer: boolean;
}

export const PRESCRIPTION_RULES: Record<string, PrescriptionRule> = {
  land_mortgage: {
    id: 'land_mortgage',
    labelEn: 'Land / Immovable Property Title & Mortgage Bonds',
    labelSi: 'ඉඩම් / නිශ්චල දේපළ සහ උකස් බැඳුම්කර',
    labelTa: 'காணி / அசையாச் சொத்து மற்றும் அடமானப் பத்திரங்கள்',
    years: 10,
    statuteRef: 'Prescription Ordinance (Cap. 68)',
    sectionRef: 'ss. 3, 5',
    notesEn: '10 years adverse possession or action on mortgage bond / deed.',
    verifyByLawyer: false,
  },
  written_contract: {
    id: 'written_contract',
    labelEn: 'Written Contract / Promissory Note / Bond',
    labelSi: 'ලිඛිත ගිවිසුම් / පොරොන්දු නෝට්ටු',
    labelTa: 'எழுத்து ஒப்பந்தம் / வாக்குறுதிப் பத்திரம்',
    years: 6,
    statuteRef: 'Prescription Ordinance (Cap. 68)',
    sectionRef: 's. 6',
    notesEn: '6 years from breach or maturity date.',
    verifyByLawyer: false,
  },
  unwritten_contract_debt: {
    id: 'unwritten_contract_debt',
    labelEn: 'Unwritten Contract / Simple Debt / Goods Sold',
    labelSi: 'අලිඛිත ගිවිසුම් / සාමාන්‍ය ණය / භාණ්ඩ මිලදී ගැනීම්',
    labelTa: 'வாய்மொழி ஒப்பந்தம் / கடன் / விற்கப்பட்ட பொருட்கள்',
    years: 3,
    statuteRef: 'Prescription Ordinance (Cap. 68)',
    sectionRef: 's. 7',
    notesEn: '3 years from cause of action unless written acknowledgement/part payment interrupts.',
    verifyByLawyer: false,
  },
  delict_tort: {
    id: 'delict_tort',
    labelEn: 'Delict (Tort) / Negligence / Personal Injury / Defamation',
    labelSi: 'සිවිල් වරද (Delict) / නොසැලකිල්ල / අලාභහානි',
    labelTa: 'சிவில் தீங்கு (Delict) / அலட்சியம் / நஷ்டம்',
    years: 2,
    statuteRef: 'Prescription Ordinance (Cap. 68)',
    sectionRef: 's. 9',
    notesEn: 'Strict 2-year statutory limitation for loss, injury, or damages in delict.',
    verifyByLawyer: false,
  },
  fundamental_rights: {
    id: 'fundamental_rights',
    labelEn: 'Fundamental Rights Application (Supreme Court)',
    labelSi: 'මූලික අයිතිවාසිකම් පෙත්සම (ශ්‍රේෂ්ඨාධිකරණය)',
    labelTa: 'அடிப்படை உரிமை மனு (உயர் நீதிமன்றம்)',
    months: 1,
    statuteRef: '1978 Constitution of Sri Lanka & HRCSL Act No. 21 of 1996',
    sectionRef: 'Art. 126(2) & HRCSL s. 13(1)',
    notesEn:
      'Strict 1 calendar month from executive/administrative infringement; tolled while pending before HRCSL (confirm exact HRCSL tolling dates with Counsel).',
    verifyByLawyer: true,
  },
  labour_tribunal: {
    id: 'labour_tribunal',
    labelEn: 'Labour Tribunal Application (Unjust Termination)',
    labelSi: 'කම්කරු විනිශ්චය සභා අයදුම්පත',
    labelTa: 'தொழில் நியாயசபை விண்ணப்பம்',
    months: 6,
    statuteRef: 'Industrial Disputes Act (Cap. 131)',
    sectionRef: 's. 31B(7)',
    notesEn: 'Strict 6 months from date of termination of services.',
    verifyByLawyer: false,
  },
  civil_appeal_notice: {
    id: 'civil_appeal_notice',
    labelEn: 'Civil Notice of Appeal',
    labelSi: 'සිවිල් අභියාචනා නොතීසිය',
    labelTa: 'குடியியல் மேன்முறையீட்டு அறிவிப்பு',
    days: 14,
    excludeWeekendsAndPublicHolidays: true,
    statuteRef: 'Civil Procedure Code (Cap. 101)',
    sectionRef: 's. 754(4)',
    notesEn:
      '14 days from judgment/decree excluding intervening Sundays and public holidays (confirm intervening Gazette public holidays).',
    verifyByLawyer: true,
  },
  civil_appeal_petition: {
    id: 'civil_appeal_petition',
    labelEn: 'Civil Petition of Appeal',
    labelSi: 'සිවිල් අභියාචනා පෙත්සම',
    labelTa: 'குடியியல் மேன்முறையீட்டு மனு',
    days: 60,
    statuteRef: 'Civil Procedure Code (Cap. 101)',
    sectionRef: 's. 755(3)',
    notesEn: '60 days from judgment/decree to file Petition of Appeal in original court.',
    verifyByLawyer: true,
  },
  criminal_appeal: {
    id: 'criminal_appeal',
    labelEn: 'Criminal Appeal (Magistrate / High Court)',
    labelSi: 'අපරාධ අභියාචනය',
    labelTa: 'குற்றவியல் மேன்முறையீடு',
    days: 14,
    excludeWeekendsAndPublicHolidays: false,
    statuteRef: 'Code of Criminal Procedure Act No. 15 of 1979',
    sectionRef: 's. 331 (Note: separate from CPC civil appeals)',
    notesEn:
      '14 days from conviction/sentence/order under CCPA s. 331 (check specific court holiday exclusions and leave-to-appeal rule for acquittals with an Attorney-at-Law).',
    verifyByLawyer: true,
  },
};

export interface PrescriptionCalculation {
  ruleId: string;
  accrualDate: string;
  expiryDate: string;
  daysRemaining: number;
  isExpired: boolean;
  isUrgent: boolean;
  tolledDaysApplied: number;
  statuteRef: string;
  sectionRef: string;
  verifyByLawyer: boolean;
  advisoryEn: string;
}

export function addCalendarMonths(isoDate: string, months: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
  const [y, m, d] = parts;
  const target = new Date(Date.UTC(y, m - 1 + months, d));
  // Clamp month-end overflow (e.g., Jan 31 + 1 month -> Feb 28/29)
  const expectedMonth = (((m - 1 + months) % 12) + 12) % 12;
  if (target.getUTCMonth() !== expectedMonth) {
    target.setUTCDate(0);
  }
  return target.toISOString().slice(0, 10);
}

export function addCalendarYears(isoDate: string, years: number): string {
  return addCalendarMonths(isoDate, years * 12);
}

export function addDaysIso(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function calculatePrescriptionDeadline(params: {
  ruleId: string;
  accrualDate: string;
  tolledDays?: number;
}): PrescriptionCalculation | null {
  const rule = PRESCRIPTION_RULES[params.ruleId];
  if (!rule || !params.accrualDate) return null;
  const parsed = new Date(`${params.accrualDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return null;

  let baseExpiry = '';
  if (rule.years) {
    baseExpiry = addCalendarYears(params.accrualDate, rule.years);
  } else if (rule.months) {
    baseExpiry = addCalendarMonths(params.accrualDate, rule.months);
  } else if (rule.days) {
    baseExpiry = addDaysIso(params.accrualDate, rule.days);
  }
  if (!baseExpiry) return null;

  const tolled = Math.max(0, Math.floor(params.tolledDays || 0));
  const finalExpiry = tolled > 0 ? addDaysIso(baseExpiry, tolled) : baseExpiry;

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const expiryUtc = Date.parse(`${finalExpiry}T00:00:00Z`);
  const daysRemaining = Math.ceil((expiryUtc - todayUtc) / 86_400_000);

  return {
    ruleId: rule.id,
    accrualDate: params.accrualDate,
    expiryDate: finalExpiry,
    daysRemaining,
    isExpired: daysRemaining < 0,
    isUrgent: daysRemaining >= 0 && daysRemaining <= 30,
    tolledDaysApplied: tolled,
    statuteRef: rule.statuteRef,
    sectionRef: rule.sectionRef,
    verifyByLawyer: rule.verifyByLawyer,
    advisoryEn: rule.excludeWeekendsAndPublicHolidays
      ? `${rule.statuteRef} (${rule.sectionRef}) excludes intervening Sundays and Gazetted public holidays; confirm exact public holiday calendar before filing.`
      : rule.notesEn,
  };
}

/**
 * CPC Section 461 Calculator:
 * No civil action against the Attorney-General or a public officer until the expiration
 * of ONE CALENDAR MONTH next after notice in writing has been delivered.
 * Earliest safe filing date = 1 calendar month + 1 day after service/delivery of notice.
 */
export function calculateCpc461EarliestFilingDate(noticeServedDate: string): {
  noticeServedDate: string;
  monthExpiryDate: string;
  earliestFilingDate: string;
  daysUntilClear: number;
  isClearedToday: boolean;
  statuteRef: string;
} | null {
  if (!noticeServedDate) return null;
  const monthExpiryDate = addCalendarMonths(noticeServedDate, 1);
  if (!monthExpiryDate) return null;
  const earliestFilingDate = addDaysIso(monthExpiryDate, 1);
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const earliestUtc = Date.parse(`${earliestFilingDate}T00:00:00Z`);
  const daysUntilClear = Math.ceil((earliestUtc - todayUtc) / 86_400_000);
  return {
    noticeServedDate,
    monthExpiryDate,
    earliestFilingDate,
    daysUntilClear,
    isClearedToday: daysUntilClear <= 0,
    statuteRef: 'Civil Procedure Code (Cap. 101), s. 461',
  };
}

export interface ForumAssessment {
  recommendedForumCode: string;
  recommendedForumName: string;
  mediationRequired: boolean;
  mediationExemptionNotice: string;
  smallClaimsEligible: boolean;
  abandonsExcessEligible: boolean;
  chcEligible: boolean;
  statutes: string[];
  notes: string[];
  verifyByLawyer: boolean;
}

export function assessForumAndMediation(params: {
  category: CaseTrackCategory;
  claimValueLkr: number;
  district: string;
  isLiquidClaimCh53?: boolean;
  isUrgentInjunction?: boolean;
  isThirdScheduleExempt?: boolean;
  isCompaniesOrIpMatter?: boolean;
  westernProvinceNexus?: boolean;
  abandonExcessTo2M?: boolean;
}): ForumAssessment {
  const value = Math.max(0, Number(params.claimValueLkr || 0));
  const westernDistricts = ['Colombo', 'Gampaha', 'Kalutara'];
  const inWesternProvince =
    params.westernProvinceNexus ?? westernDistricts.includes(params.district);

  if (params.category === 'fr') {
    return {
      recommendedForumCode: 'SC',
      recommendedForumName: 'Supreme Court of Sri Lanka (Art. 126 FR Petition)',
      mediationRequired: false,
      mediationExemptionNotice: 'Constitutional Fundamental Rights jurisdiction - Mediation exempt.',
      smallClaimsEligible: false,
      abandonsExcessEligible: false,
      chcEligible: false,
      statutes: ['1978 Constitution Articles 17 & 126', 'Art. 134(1) AG Notice'],
      notes: ['Strict 1-calendar-month bar unless tolled by valid HRCSL complaint.'],
      verifyByLawyer: false,
    };
  }

  if (params.category === 'writ') {
    return {
      recommendedForumCode: inWesternProvince ? 'CA_OR_PHC' : 'CA_OR_PHC',
      recommendedForumName:
        'Court of Appeal (Art. 140) or Provincial High Court (Art. 154P(4) where statutory nexus exists)',
      mediationRequired: false,
      mediationExemptionNotice: 'Prerogative Writ jurisdiction - Mediation exempt.',
      smallClaimsEligible: false,
      abandonsExcessEligible: false,
      chcEligible: false,
      statutes: ['1978 Constitution Art. 140', 'Art. 154P(4)', 'Court of Appeal (Appellate Procedure) Rules 1990'],
      notes: ['Verify whether provincial subject-matter falls under Art. 154P(4) or national Art. 140.'],
      verifyByLawyer: true,
    };
  }

  if (params.category === 'labour') {
    return {
      recommendedForumCode: 'LT',
      recommendedForumName: 'Labour Tribunal (Industrial Disputes Act s. 31B)',
      mediationRequired: false,
      mediationExemptionNotice: 'Statutory Labour Tribunal / Commissioner of Labour forum.',
      smallClaimsEligible: false,
      abandonsExcessEligible: false,
      chcEligible: false,
      statutes: ['Industrial Disputes Act (Cap. 131) s. 31B', 'Gratuity Act No. 12 of 1983'],
      notes: ['Must be filed within 6 months from date of termination.'],
      verifyByLawyer: false,
    };
  }

  if (params.category === 'criminal') {
    return {
      recommendedForumCode: 'MC_OR_HC',
      recommendedForumName: "Magistrate's Court (Summary/Non-Summary) or High Court (Indictment / Special Bail)",
      mediationRequired: false,
      mediationExemptionNotice:
        'Criminal offences outside Second Schedule of Mediation Boards Act are non-compoundable; check Second Schedule minor offences.',
      smallClaimsEligible: false,
      abandonsExcessEligible: false,
      chcEligible: false,
      statutes: ['Code of Criminal Procedure Act No. 15 of 1979', 'Bail Act No. 30 of 1996'],
      notes: [
        'Special statutes (PO&DDO, Firearms, Public Property > LKR 25,000) require High Court Bail on exceptional circumstances.',
      ],
      verifyByLawyer: true,
    };
  }

  if (params.category === 'appellate') {
    return {
      recommendedForumCode: 'PHC_CA_SC',
      recommendedForumName: 'Civil Appellate High Court / Provincial High Court / Court of Appeal / Supreme Court',
      mediationRequired: false,
      mediationExemptionNotice: 'Appellate track - governed by statutory deadlines.',
      smallClaimsEligible: false,
      abandonsExcessEligible: false,
      chcEligible: false,
      statutes: ['CPC ss. 754, 755, 763', 'CCPA s. 331', 'High Court of the Provinces Act'],
      notes: ['14-day Notice of Appeal and 60-day Petition of Appeal apply in civil matters.'],
      verifyByLawyer: true,
    };
  }

  // Commercial / IP track
  if (params.category === 'commercial_ip') {
    const chcEligible = Boolean(
      params.isCompaniesOrIpMatter || (inWesternProvince && value > CHC_WESTERN_COMMERCIAL_MIN_LKR)
    );
    if (chcEligible) {
      return {
        recommendedForumCode: 'CHC_COLOMBO',
        recommendedForumName: 'Commercial High Court of the Western Province (Colombo)',
        mediationRequired: false,
        mediationExemptionNotice:
          'Exceeds LKR 1M threshold (or Companies/IP statutory jurisdiction); Commercial Mediation Act No. 13 of 2026 optional/recommended.',
        smallClaimsEligible: false,
        abandonsExcessEligible: false,
        chcEligible: true,
        statutes: [
          'High Court of the Provinces (Special Provisions) Act No. 10 of 1996',
          'Companies Act No. 7 of 2007 / IP Act No. 36 of 2003',
          'Commercial Mediation Act No. 13 of 2026',
        ],
        notes: [
          'General commercial disputes in Western Province require > LKR 50,000,000; Companies Act & IP Act have zero monetary floor.',
        ],
        verifyByLawyer: false,
      };
    }
  }

  // Civil / Family monetary routing
  const mediationRequired =
    value > 0 &&
    value <= COMMUNITY_MEDIATION_CEILING_LKR &&
    !params.isUrgentInjunction &&
    !params.isThirdScheduleExempt &&
    params.category !== 'family';

  const effectiveClaim =
    params.abandonExcessTo2M && value > SMALL_CLAIMS_MAX_LKR ? SMALL_CLAIMS_MAX_LKR : value;

  const smallClaimsEligible =
    effectiveClaim > 0 &&
    effectiveClaim <= SMALL_CLAIMS_MAX_LKR &&
    !params.isLiquidClaimCh53 &&
    params.category !== 'family';

  return {
    recommendedForumCode: smallClaimsEligible ? 'SMALL_CLAIMS' : 'DC',
    recommendedForumName: smallClaimsEligible
      ? `Small Claims Court (${params.district}) - Act No. 33 of 2022`
      : `District Court (${params.district})`,
    mediationRequired,
    mediationExemptionNotice: mediationRequired
      ? `Mandatory Community Mediation applies for civil claims <= LKR ${COMMUNITY_MEDIATION_CEILING_LKR.toLocaleString()} unless Third Schedule / urgent interim relief exemption applies.`
      : 'Mediation Boards Act No. 72 of 1988 threshold exceeded or statutory exemption pleaded.',
    smallClaimsEligible,
    abandonsExcessEligible: value > SMALL_CLAIMS_MAX_LKR && value <= 2_500_000,
    chcEligible: false,
    statutes: [
      'Judicature Act No. 2 of 1978',
      'Civil Procedure Code (Cap. 101)',
      ...(smallClaimsEligible ? ['Small Claims Courts Procedure Act No. 33 of 2022'] : []),
      ...(mediationRequired ? ['Mediation Boards Act No. 72 of 1988 (2024 Amendment)'] : []),
    ],
    notes: smallClaimsEligible
      ? [
          'Claims <= LKR 2,000,000 (excluding interest and Ch. LIII liquid claims) route to Small Claims Court.',
        ]
      : ['Standard District Court jurisdiction applies (verify territorial nexus under CPC s. 9).'],
    verifyByLawyer: false,
  };
}

export interface TrialObjectionRule {
  code: string;
  titleEn: string;
  statuteRef: string;
  appliesDuring: Array<'chief' | 'cross' | 're_exam' | 'submissions' | 'all'>;
  sustainedMessageEn: string;
  overruledMessageEn: string;
  verifyByLawyer: boolean;
}

export const TRIAL_OBJECTION_RULES: Record<string, TrialObjectionRule> = {
  leading_in_chief: {
    code: 'leading_in_chief',
    titleEn: 'Leading Question in Examination-in-Chief',
    statuteRef: 'Evidence Ordinance (Cap. 14) ss. 141-142 [VERIFY SECTION]',
    appliesDuring: ['chief', 're_exam'],
    sustainedMessageEn:
      'Objection SUSTAINED: Counsel cannot put leading questions suggesting the answer during Examination-in-Chief or Re-Examination on disputed facts without leave of Court.',
    overruledMessageEn:
      'Objection OVERRULED: Question is introductory, undisputed, or permitted during Cross-Examination.',
    verifyByLawyer: true,
  },
  hearsay: {
    code: 'hearsay',
    titleEn: 'Hearsay / Second-Hand Testimony',
    statuteRef: 'Evidence Ordinance (Cap. 14) s. 60 [VERIFY SECTION]',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: Witness is testifying to what another person told them rather than direct perception (s. 60 oral evidence must be direct).',
    overruledMessageEn:
      'Objection OVERRULED: Statement falls within an exception (res gestae / dying declaration / admission) or is offered only for fact of utterance.',
    verifyByLawyer: true,
  },
  outside_pleadings: {
    code: 'outside_pleadings',
    titleEn: 'Outside Pleadings / Framed Issues',
    statuteRef: 'Civil Procedure Code (Cap. 101) s. 146',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: Evidence seeks to prove a new factual case not covered by the Plaint, Answer, or settled Issues.',
    overruledMessageEn:
      'Objection OVERRULED: Inquiry reasonably relates to settled Issues or witness credibility.',
    verifyByLawyer: false,
  },
  unlisted_document: {
    code: 'unlisted_document',
    titleEn: 'Unlisted Document Without Prior Leave',
    statuteRef: 'Civil Procedure Code (Cap. 101) ss. 121, 175 [VERIFY SECTION]',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: Document was not listed under s. 121 / pre-trial list and no leave of Court with good cause was obtained.',
    overruledMessageEn:
      'Objection OVERRULED: Court grants leave for cross-examination contradiction or document was properly listed.',
    verifyByLawyer: true,
  },
  oral_varying_written: {
    code: 'oral_varying_written',
    titleEn: 'Oral Evidence Varying Written Instrument',
    statuteRef: 'Evidence Ordinance (Cap. 14) ss. 91-92 [VERIFY SECTION]',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: Parol evidence cannot contradict, vary, add to, or subtract from a written contract/deed unless a s. 92 proviso applies.',
    overruledMessageEn:
      'Objection OVERRULED: Offered under a recognized s. 92 proviso (fraud, mistake, separate oral condition precedent).',
    verifyByLawyer: true,
  },
  police_confession_bar: {
    code: 'police_confession_bar',
    titleEn: 'Confession to Police Officer / Custody Statement',
    statuteRef: 'Evidence Ordinance (Cap. 14) ss. 25-27 [VERIFY SECTION]',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: No confession made to a police officer may be proved against an accused (s. 25), except strictly the fact discovered under s. 27.',
    overruledMessageEn:
      'Objection OVERRULED: Limited strictly to non-confessional background or verifiable s. 27 recovery leading to discovery of a fact.',
    verifyByLawyer: true,
  },
  argumentative_or_compound: {
    code: 'argumentative_or_compound',
    titleEn: 'Argumentative, Compound, or Insulting Question',
    statuteRef: 'Evidence Ordinance (Cap. 14) ss. 148-152 [VERIFY SECTION]',
    appliesDuring: ['all'],
    sustainedMessageEn:
      'Objection SUSTAINED: Counsel must ask single, non-argumentative factual questions.',
    overruledMessageEn: 'Objection OVERRULED: Question is fair testing in cross-examination.',
    verifyByLawyer: true,
  },
};

export interface CourtStructureRule {
  courtType: CourtCode;
  nameEn: string;
  nameSi: string;
  nameTa: string;
  benchCountDefault: number;
  supportsJuryOption: boolean;
  criminalOrCivil: 'civil' | 'criminal' | 'both' | 'appellate';
  defaultSentenceNote: string;
  steps9: Array<{ stepNumber: number; titleEn: string; rolePrompt: string }>;
}

export const COURT_STRUCTURE_RULES: Record<CourtCode, CourtStructureRule> = {
  dc: {
    courtType: 'dc',
    nameEn: 'District Court (Civil Trial)',
    nameSi: 'දිසා අධිකරණය (සිවිල් නඩු විභාගය)',
    nameTa: 'மாவட்ட நீதிமன்றம் (குடியியல் விசாரணை)',
    benchCountDefault: 1,
    supportsJuryOption: false,
    criminalOrCivil: 'civil',
    defaultSentenceNote: 'Civil decree / costs / interest - no criminal sentence.',
    steps9: [
      { stepNumber: 1, titleEn: 'Call & Appearances', rolePrompt: 'Announce appearance and confirm readiness.' },
      { stepNumber: 2, titleEn: 'Admissions & Issues', rolePrompt: 'Record admissions and settle issues under CPC s. 146.' },
      { stepNumber: 3, titleEn: 'Opening Statement', rolePrompt: 'Outline Plaintiff case & burden of proof.' },
      { stepNumber: 4, titleEn: 'Examination-in-Chief', rolePrompt: 'Examine witness without leading questions; tender P1/P2.' },
      { stepNumber: 5, titleEn: 'Cross-Examination', rolePrompt: 'Put your case squarely and challenge inconsistencies.' },
      { stepNumber: 6, titleEn: 'Re-Examination', rolePrompt: 'Clarify matters raised in cross-examination only.' },
      { stepNumber: 7, titleEn: 'Defence Case / No Case', rolePrompt: 'Respond to defence evidence or close of plaintiff case.' },
      { stepNumber: 8, titleEn: 'Oral / Written Submissions', rolePrompt: 'Address law, prescription, and relief prayed.' },
      { stepNumber: 9, titleEn: 'Judgment & Decree Order', rolePrompt: 'Receive practice evaluation and decree direction.' },
    ],
  },
  mc: {
    courtType: 'mc',
    nameEn: "Magistrate's Court (Summary Criminal / Bail / B-Report)",
    nameSi: 'මහේස්ත්‍රාත් අධිකරණය (අපරාධ / ඇප / B-වාර්තාව)',
    nameTa: 'நீதவான் நீதிமன்றம் (குற்றவியல் / பிணை / B-அறிக்கை)',
    benchCountDefault: 1,
    supportsJuryOption: false,
    criminalOrCivil: 'criminal',
    defaultSentenceNote: '[SENTENCE RANGE TO BE CONFIRMED] - verify exact Penal Code / statute maximum.',
    steps9: [
      { stepNumber: 1, titleEn: 'Case Call & Dock Identification', rolePrompt: 'State appearance for State/Complainant or Accused.' },
      { stepNumber: 2, titleEn: 'Charge Sheet / B-Report Read', rolePrompt: 'Confirm plea or preliminary objection on B-Report.' },
      { stepNumber: 3, titleEn: 'Bail / Remand Submissions', rolePrompt: 'Argue Bail Act s. 14 presumption or remand grounds.' },
      { stepNumber: 4, titleEn: 'Prosecution Witness Chief', rolePrompt: 'Lead police/complainant witness with direct evidence.' },
      { stepNumber: 5, titleEn: 'Cross-Examination (Notes & Contradictions)', rolePrompt: 'Test credibility against first complaint / B-Report.' },
      { stepNumber: 6, titleEn: 'Close of Prosecution & s. 200 Ruling', rolePrompt: 'Make or oppose No-Case-to-Answer submission.' },
      { stepNumber: 7, titleEn: 'Defence / Dock Statement', rolePrompt: 'Address accused dock statement or sworn testimony.' },
      { stepNumber: 8, titleEn: 'Final Submissions & Mitigation', rolePrompt: 'Submit on reasonable doubt or mitigation.' },
      { stepNumber: 9, titleEn: 'Verdict / Practice Sentence Order', rolePrompt: 'Review outcome and 14-day CCPA s. 331 clock.' },
    ],
  },
  hc: {
    courtType: 'hc',
    nameEn: 'High Court (Indictment / Trial-at-Bar / Special Bail / Civil Appellate)',
    nameSi: 'මහාධිකරණය (අධිචෝදනා / විශේෂ ඇප)',
    nameTa: 'மேல் நீதிமன்றம் (குற்றப்பத்திரிகை / சிறப்பு பிணை)',
    benchCountDefault: 1,
    supportsJuryOption: true,
    criminalOrCivil: 'both',
    defaultSentenceNote: '[SENTENCE RANGE TO BE CONFIRMED] - verify Indictment Penal statute.',
    steps9: [
      { stepNumber: 1, titleEn: 'Emannelling Bench / Jury Election', rolePrompt: 'Confirm appearances and jury/non-jury election.' },
      { stepNumber: 2, titleEn: 'Indictment & Plea / Bail Threshold', rolePrompt: 'Read indictment counts or argue exceptional circumstances.' },
      { stepNumber: 3, titleEn: 'Voir Dire / Admissibility Check', rolePrompt: 'Address Evidence Ordinance ss. 25-27 admissibility.' },
      { stepNumber: 4, titleEn: 'Prosecution Evidence', rolePrompt: 'Lead material prosecution witnesses and mark P-exhibits.' },
      { stepNumber: 5, titleEn: 'Cross-Examination', rolePrompt: 'Challenge chain of custody and witness omissions.' },
      { stepNumber: 6, titleEn: 'Close of Prosecution', rolePrompt: 'Submit on prima facie sufficiency.' },
      { stepNumber: 7, titleEn: 'Defence Case & Alibi Check', rolePrompt: 'Lead defence witness / dock statement.' },
      { stepNumber: 8, titleEn: 'Closing Address (Bench / Jury)', rolePrompt: 'Summarize standard of proof beyond reasonable doubt.' },
      { stepNumber: 9, titleEn: 'Judgment / Practice Order', rolePrompt: 'Review High Court determination and appeal window.' },
    ],
  },
  ca: {
    courtType: 'ca',
    nameEn: 'Court of Appeal (Appellate Argument / Art. 140 Writ)',
    nameSi: 'අභියාචනාධිකරණය (අභියාචනා / 140 රිට් ආඥා)',
    nameTa: 'மேன்முறையீட்டு நீதிமன்றம் (மேன்முறையீடு / பிரிவு 140 நீதிப்பேராணை)',
    benchCountDefault: 2,
    supportsJuryOption: false,
    criminalOrCivil: 'appellate',
    defaultSentenceNote: 'Appellate / Prerogative Writ relief (Certiorari, Mandamus, Prohibition).',
    steps9: [
      { stepNumber: 1, titleEn: 'Appearance before Two-Judge Bench', rolePrompt: 'Address Their Lordships with formal appellate etiquette.' },
      { stepNumber: 2, titleEn: 'Threshold Maintainability Check', rolePrompt: 'Address delay/laches, alternative remedy, or Rule 3 compliance.' },
      { stepNumber: 3, titleEn: 'Statement of Impugned Order', rolePrompt: 'Identify exact error of law or jurisdictional defect.' },
      { stepNumber: 4, titleEn: 'Record Citations & Affidavits', rolePrompt: 'Direct Bench to verified pages in brief.' },
      { stepNumber: 5, titleEn: 'Bench Questioning (Intervention)', rolePrompt: 'Respond directly to Judge questions without evasion.' },
      { stepNumber: 6, titleEn: 'Respondent / State Reply', rolePrompt: 'Counter Respondent statutory defence.' },
      { stepNumber: 7, titleEn: 'Rejoinder on Law', rolePrompt: 'Narrow reply strictly to new legal points raised.' },
      { stepNumber: 8, titleEn: 'Relief & Stay Terms', rolePrompt: 'Specify precise writ or appellate variation sought.' },
      { stepNumber: 9, titleEn: 'Appellate Bench Feedback', rolePrompt: 'Review bench readiness score and leave options.' },
    ],
  },
  sc: {
    courtType: 'sc',
    nameEn: 'Supreme Court of Sri Lanka (Art. 126 FR / Special Leave / Final Appeal)',
    nameSi: 'ශ්‍රේෂ්ඨාධිකරණය (මූලික අයිතිවාසිකම් / අවසන් අභියාචනා)',
    nameTa: 'உயர் நீதிமன்றம் (அடிப்படை உரிமை / இறுதி மேன்முறையீடு)',
    benchCountDefault: 3,
    supportsJuryOption: false,
    criminalOrCivil: 'appellate',
    defaultSentenceNote: 'Constitutional / Final Appellate declaration & just and equitable compensation.',
    steps9: [
      { stepNumber: 1, titleEn: 'Appearances before Three-Judge Bench', rolePrompt: 'Address Chief Justice / Presiding Justice and Bench.' },
      { stepNumber: 2, titleEn: 'Leave to Proceed / 1-Month Time Bar', rolePrompt: 'Establish Art. 126(2) timeliness or Art. 128 substantial question.' },
      { stepNumber: 3, titleEn: 'Executive / Judicial Action Nexus', rolePrompt: 'Demonstrate prima facie infringement under Arts. 11-14.' },
      { stepNumber: 4, titleEn: 'Affidavit & Rule Compliance', rolePrompt: 'Confirm Attorney-General made party under Art. 134(1).' },
      { stepNumber: 5, titleEn: 'Intensive Bench Interrogation', rolePrompt: 'Answer constitutional proportionality and precedent probes.' },
      { stepNumber: 6, titleEn: 'Attorney-General / Respondent Reply', rolePrompt: 'Meet state justification and statutory defence.' },
      { stepNumber: 7, titleEn: 'Counsel Reply on Constitutional Law', rolePrompt: 'Distinguish opposing authorities concisely.' },
      { stepNumber: 8, titleEn: 'Just & Equitable Relief Prayer', rolePrompt: 'Articulate declaratory relief and compensation basis.' },
      { stepNumber: 9, titleEn: 'Supreme Court Bench Evaluation', rolePrompt: 'Review constitutional rubric and debrief.' },
    ],
  },
};

export interface JunkInputCheckResult {
  valid: boolean;
  reason?: string;
}

const KEYBOARD_MASH_RE = /(asdf|qwer|zxcv|sdfg|hjkl|12345|aaaaa|sssss|zzzzz|xxxxx)/i;

export function validateMeaningfulInput(
  text: unknown,
  options?: { minLength?: number; minWords?: number; fieldLabel?: string }
): JunkInputCheckResult {
  const minLength = options?.minLength ?? 6;
  const minWords = options?.minWords ?? 2;
  const label = options?.fieldLabel || 'Input';

  if (typeof text !== 'string') {
    return { valid: false, reason: `${label} is required.` };
  }
  const trimmed = text.trim();
  if (trimmed.length < minLength) {
    return {
      valid: false,
      reason: `${label} is too short (minimum ${minLength} characters required).`,
    };
  }
  if (/^[\d\W_]+$/.test(trimmed)) {
    return {
      valid: false,
      reason: `${label} cannot consist only of numbers or punctuation symbols.`,
    };
  }
  if (/(.)\1{4,}/.test(trimmed)) {
    return {
      valid: false,
      reason: `${label} contains repeated characters and appears invalid.`,
    };
  }
  if (KEYBOARD_MASH_RE.test(trimmed) && trimmed.split(/\s+/).length < 4) {
    return {
      valid: false,
      reason: `${label} appears to be placeholder or keyboard-mash text. Please enter genuine factual details.`,
    };
  }
  const words = trimmed.split(/\s+/).filter((w) => w.length >= 2);
  if (words.length < minWords) {
    return {
      valid: false,
      reason: `${label} must contain at least ${minWords} meaningful words.`,
    };
  }
  return { valid: true };
}
