import { relations } from 'drizzle-orm';
import {
  bigint,
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export interface DistrictOfficeEntry {
  id: string;
  district: string;
  province: string;
  officeNameEn: string;
  officeNameSi: string;
  officeNameTa: string;
  addressEn: string;
  addressSi: string;
  addressTa: string;
  phone: string;
  whatsapp?: string;
  email?: string;
  hoursEn: string;
  hoursSi: string;
  hoursTa: string;
  lat: number;
  lng: number;
  isHeadOffice?: boolean;
}

export interface PrecedentClaimEntry {
  id: string;
  titleEn: string;
  titleSi: string;
  titleTa: string;
  claimPeriodEn: string;
  claimPeriodSi: string;
  claimPeriodTa: string;
  awardedOutcomeEn: string;
  awardedOutcomeSi: string;
  awardedOutcomeTa: string;
  wrongdoerConsequencesEn: string;
  wrongdoerConsequencesSi: string;
  wrongdoerConsequencesTa: string;
}

export interface OfflineGuidesPayload {
  counterOfficerEn: string;
  counterOfficerSi: string;
  counterOfficerTa: string;
  physicalCounterEn: string[];
  physicalCounterSi: string[];
  physicalCounterTa: string[];
  registeredPostEn: string[];
  registeredPostSi: string[];
  registeredPostTa: string[];
  requiredAnnexuresEn: string[];
  requiredAnnexuresSi: string[];
  requiredAnnexuresTa: string[];
}

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name').default(''),
  firstName: text('first_name').default(''),
  lastName: text('last_name').default(''),
  contactPhone: text('contact_phone').default(''),
  contactAddress: text('contact_address').default(''),
  permanentDistrict: text('permanent_district').default(''),
  permanentLat: doublePrecision('permanent_lat'),
  permanentLng: doublePrecision('permanent_lng'),
  passwordHash: text('password_hash').default(''),
  authProvider: text('auth_provider').notNull().default('google'), // 'neethi' | 'google'
  loginCount: integer('login_count').notNull().default(1),
  lastLoginAt: timestamp('last_login_at').defaultNow(),
  role: text('role').notNull().default('citizen'), // 'citizen' | 'lawyer'
  subscriptionTier: text('subscription_tier').notNull().default('public'), // 'public' | 'premium'
  premiumPlan: text('premium_plan').default(''), // 'monthly' | 'half_year' | 'annual' | ''
  activePrimaryDesksJson: jsonb('active_primary_desks_json').$type<string[]>().notNull().default([]),
  activeAddonsJson: jsonb('active_addons_json').$type<string[]>().notNull().default([]),
  subscriptionStartedAt: timestamp('subscription_started_at'),
  subscriptionExpiresAt: timestamp('subscription_expires_at'),
  expiryNoticeAckAt: timestamp('expiry_notice_ack_at'),
  preferredLang: text('preferred_lang').notNull().default('en'), // 'en' | 'si' | 'ta'
  dailyTokensUsed: integer('daily_tokens_used').notNull().default(0),
  lastTokenReset: text('last_token_reset').notNull().default(''),
  pdpaConsentAt: timestamp('pdpa_consent_at'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const consentLogs = pgTable('consent_logs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  consentType: text('consent_type').notNull(),
  language: text('language').notNull().default('en'),
  granted: boolean('granted').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const primaryLegislation = pgTable('primary_legislation', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  category: text('category').notNull(), // 'constitution' | 'act' | 'ordinance' | 'amendment'
  titleEn: text('title_en').notNull(),
  titleSi: text('title_si').notNull(),
  titleTa: text('title_ta').notNull(),
  actNumber: text('act_number').notNull(),
  commencementDate: text('commencement_date').notNull(),
  authorityTier: integer('authority_tier').notNull().default(2),
  status: text('status').notNull().default('in_force'),
  summaryEn: text('summary_en').notNull(),
  summarySi: text('summary_si').notNull(),
  summaryTa: text('summary_ta').notNull(),
  sourceUrl: text('source_url').notNull(),
  dateChecked: text('date_checked').notNull(),
  verificationState: text('verification_state').notNull().default('verified'),
});

export const legislationProvisions = pgTable('legislation_provisions', {
  id: serial('id').primaryKey(),
  legislationId: integer('legislation_id')
    .references(() => primaryLegislation.id, { onDelete: 'cascade' })
    .notNull(),
  parentId: integer('parent_id'),
  provisionNumber: text('provision_number').notNull(),
  levelType: text('level_type').notNull(), // 'article' | 'section' | 'rule' | 'schedule'
  titleEn: text('title_en').notNull(),
  titleSi: text('title_si').notNull(),
  titleTa: text('title_ta').notNull(),
  textEn: text('text_en').notNull(),
  textSi: text('text_si').notNull(),
  textTa: text('text_ta').notNull(),
  effectiveFrom: text('effective_from').notNull().default('1978-09-07'),
  effectiveTo: text('effective_to'),
});

export const gazetteNotifications = pgTable('gazette_notifications', {
  id: serial('id').primaryKey(),
  gazetteNumber: text('gazette_number').notNull().unique(),
  type: text('type').notNull(), // 'ordinary' | 'extraordinary' | 'rule'
  publishedDate: text('published_date').notNull(),
  titleEn: text('title_en').notNull(),
  titleSi: text('title_si').notNull(),
  titleTa: text('title_ta').notNull(),
  summaryEn: text('summary_en').notNull(),
  summarySi: text('summary_si').notNull(),
  summaryTa: text('summary_ta').notNull(),
  relatedLegislationId: integer('related_legislation_id').references(
    () => primaryLegislation.id,
    { onDelete: 'set null' }
  ),
  monetaryThresholdLkr: bigint('monetary_threshold_lkr', { mode: 'number' }),
  sourceUrl: text('source_url').notNull(),
  dateChecked: text('date_checked').notNull(),
});

export const caseReports = pgTable('case_reports', {
  id: serial('id').primaryKey(),
  citation: text('citation').notNull().unique(),
  series: text('series').notNull(), // 'NLR' | 'SLR' | 'OTHER'
  caseName: text('case_name').notNull(),
  court: text('court').notNull(),
  judges: text('judges').notNull(),
  decisionDate: text('decision_date').notNull(),
  legalArea: text('legal_area').notNull(),
  heldEn: text('held_en').notNull(),
  heldSi: text('held_si').notNull(),
  heldTa: text('held_ta').notNull(),
  ratioEn: text('ratio_en').notNull(),
  ratioSi: text('ratio_si').notNull(),
  ratioTa: text('ratio_ta').notNull(),
  factsEn: text('facts_en').notNull(),
  factsSi: text('facts_si').notNull(),
  factsTa: text('facts_ta').notNull(),
  reasoningEn: text('reasoning_en').notNull(),
  reasoningSi: text('reasoning_si').notNull(),
  reasoningTa: text('reasoning_ta').notNull(),
  finalOrderEn: text('final_order_en').notNull(),
  finalOrderSi: text('final_order_si').notNull(),
  finalOrderTa: text('final_order_ta').notNull(),
  statutoryRefs: jsonb('statutory_refs').$type<string[]>().notNull().default([]),
  sourceUrl: text('source_url').notNull(),
  dateChecked: text('date_checked').notNull(),
});

export const rightsMaps = pgTable('rights_maps', {
  id: serial('id').primaryKey(),
  areaSlug: text('area_slug').notNull().unique(),
  sortOrder: integer('sort_order').notNull(),
  nameEn: text('name_en').notNull(),
  nameSi: text('name_si').notNull(),
  nameTa: text('name_ta').notNull(),
  summaryEn: text('summary_en').notNull(),
  summarySi: text('summary_si').notNull(),
  summaryTa: text('summary_ta').notNull(),
  authorityNameEn: text('authority_name_en').notNull(),
  authorityNameSi: text('authority_name_si').notNull(),
  authorityNameTa: text('authority_name_ta').notNull(),
  authorityContact: text('authority_contact').notNull(),
  supportsOnlinePortal: boolean('supports_online_portal').notNull().default(true),
  onlineChannel: text('online_channel').notNull().default('none'), // 'portal' | 'email' | 'whatsapp' | 'none'
  authorityEmail: text('authority_email').notNull().default(''),
  authorityPortalUrl: text('authority_portal_url').notNull().default(''),
  authorityWhatsapp: text('authority_whatsapp').notNull().default(''),
  courtOnly: boolean('court_only').notNull().default(false),
  supportsMonetaryClaim: boolean('supports_monetary_claim').notNull().default(true),
  deadlineRuleEn: text('deadline_rule_en').notNull(),
  deadlineRuleSi: text('deadline_rule_si').notNull(),
  deadlineRuleTa: text('deadline_rule_ta').notNull(),
  primaryStatutes: jsonb('primary_statutes').$type<string[]>().notNull().default([]),
  faqs: jsonb('faqs')
    .$type<Array<{ qEn: string; qSi: string; qTa: string; aEn: string; aSi: string; aTa: string }>>()
    .notNull()
    .default([]),
  docTemplates: jsonb('doc_templates')
    .$type<Array<{ id: string; nameEn: string; nameSi: string; nameTa: string; templateType: string }>>()
    .notNull()
    .default([]),
  districtOfficesJson: jsonb('district_offices_json').$type<DistrictOfficeEntry[]>().notNull().default([]),
  precedentsJson: jsonb('precedents_json').$type<PrecedentClaimEntry[]>().notNull().default([]),
  offlineGuidesJson: jsonb('offline_guides_json')
    .$type<OfflineGuidesPayload>()
    .notNull()
    .default({
      counterOfficerEn: 'Duty Intake Officer',
      counterOfficerSi: 'රාජකාරි පැමිණිලි භාර නිලධාරි',
      counterOfficerTa: 'கடமை முறைப்பாட்டு அதிகாரி',
      physicalCounterEn: [],
      physicalCounterSi: [],
      physicalCounterTa: [],
      registeredPostEn: [],
      registeredPostSi: [],
      registeredPostTa: [],
      requiredAnnexuresEn: [],
      requiredAnnexuresSi: [],
      requiredAnnexuresTa: [],
    }),
  allowedOfflineModesJson: jsonb('allowed_offline_modes_json')
    .$type<Array<'physical_counter' | 'registered_post' | 'route_to_court'>>()
    .notNull()
    .default(['physical_counter', 'registered_post', 'route_to_court']),
  dateChecked: text('date_checked').notNull(),
});

export const userFrequentQuestions = pgTable('user_frequent_questions', {
  id: serial('id').primaryKey(),
  areaSlug: text('area_slug').notNull(),
  district: text('district').notNull(),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
  questionEn: text('question_en').notNull(),
  questionSi: text('question_si').notNull(),
  questionTa: text('question_ta').notNull(),
  askCount: integer('ask_count').notNull().default(1),
  lastAskedAt: timestamp('last_asked_at').defaultNow(),
});

export const verifiedLegalDirectory = pgTable('verified_legal_directory', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  kind: text('kind').notNull().default('attorney'), // 'lac_centre' | 'basl_chamber' | 'attorney'
  nameEn: text('name_en').notNull(),
  nameSi: text('name_si').notNull(),
  nameTa: text('name_ta').notNull(),
  district: text('district').notNull(),
  addressEn: text('address_en').notNull(),
  addressSi: text('address_si').notNull(),
  addressTa: text('address_ta').notNull(),
  phone: text('phone').notNull(),
  email: text('email').notNull().default(''),
  website: text('website').notNull().default(''),
  specialtiesEn: jsonb('specialties_en').$type<string[]>().notNull().default([]),
  specialtiesSi: jsonb('specialties_si').$type<string[]>().notNull().default([]),
  specialtiesTa: jsonb('specialties_ta').$type<string[]>().notNull().default([]),
  areaSlugs: jsonb('area_slugs').$type<string[]>().notNull().default([]),
  lat: doublePrecision('lat').notNull(),
  lng: doublePrecision('lng').notNull(),
});

export const legalDictionary = pgTable('legal_dictionary', {
  id: serial('id').primaryKey(),
  termEn: text('term_en').notNull().unique(),
  termSi: text('term_si').notNull(),
  termTa: text('term_ta').notNull(),
  latinRoot: text('latin_root').default(''),
  category: text('category').notNull(),
  definitionEn: text('definition_en').notNull(),
  definitionSi: text('definition_si').notNull(),
  definitionTa: text('definition_ta').notNull(),
  exampleEn: text('example_en').notNull(),
  exampleSi: text('example_si').notNull(),
  exampleTa: text('example_ta').notNull(),
  statutoryRef: text('statutory_ref').notNull(),
});

export const legalNews = pgTable('legal_news', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  kind: text('kind').notNull(), // 'news' | 'trending'
  publishedDate: text('published_date').notNull(),
  titleEn: text('title_en').notNull(),
  titleSi: text('title_si').notNull(),
  titleTa: text('title_ta').notNull(),
  summaryEn: text('summary_en').notNull(),
  summarySi: text('summary_si').notNull(),
  summaryTa: text('summary_ta').notNull(),
  impactEn: text('impact_en').notNull(),
  impactSi: text('impact_si').notNull(),
  impactTa: text('impact_ta').notNull(),
  linkedCitation: text('linked_citation').notNull(),
  sourceUrl: text('source_url').notNull(),
});

export const matters = pgTable('matters', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  trackingRef: text('tracking_ref').notNull().unique(),
  areaSlug: text('area_slug').notNull(),
  language: text('language').notNull().default('en'),
  title: text('title').notNull(),
  enquiryText: text('enquiry_text').notNull(),
  aiResponseJson: jsonb('ai_response_json').$type<Record<string, unknown>>(),
  activeWindow: integer('active_window').notNull().default(1),
  selectedRoute: text('selected_route').notNull().default('authority'),
  selectedAuthority: text('selected_authority').notNull().default(''),
  courtOnly: boolean('court_only').notNull().default(false),
  userFactsJson: jsonb('user_facts_json').$type<Record<string, string>>().notNull().default({}),
  chronologyJson: jsonb('chronology_json')
    .$type<Array<{ date: string; event: string }>>()
    .notNull()
    .default([]),
  documentDraftText: text('document_draft_text').default(''),
  docPackJson: jsonb('doc_pack_json')
    .$type<
      Array<{
        id: string;
        title: string;
        templateType: string;
        content: string;
        generatedAt: string;
        verified?: boolean;
      }>
    >()
    .notNull()
    .default([]),
  documentUnlocked: boolean('document_unlocked').notNull().default(false),
  pathwayMode: text('pathway_mode').notNull().default('online'), // 'online' | 'offline'
  authorityAccountJson: jsonb('authority_account_json')
    .$type<{
      portalUrl?: string;
      portalUsername?: string;
      portalRef?: string;
      authorityEmail?: string;
      authorityWhatsapp?: string;
      courierMethod?: string;
      offlineMethod?: 'physical_counter' | 'registered_post' | 'route_to_court';
    }>()
    .notNull()
    .default({}),
  milestonesJson: jsonb('milestones_json')
    .$type<Array<{ id: string; stage: string; label: string; note: string; timestamp: string; source: string }>>()
    .notNull()
    .default([]),
  gmailMessageId: text('gmail_message_id').default(''),
  gmailThreadId: text('gmail_thread_id').default(''),
  sentConfirmed: boolean('sent_confirmed').notNull().default(false),
  sentChannel: text('sent_channel').default(''),
  status: text('status').notNull().default('draft'),
  deadlineDate: text('deadline_date').default(''),
  outcomeNotes: text('outcome_notes').default(''),
  appRating: integer('app_rating'),
  appRatingFeedback: text('app_rating_feedback').default(''),
  completedAt: timestamp('completed_at'),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  matterId: integer('matter_id').references(() => matters.id, { onDelete: 'cascade' }),
  title: text('title').notNull(),
  body: text('body').notNull(),
  kind: text('kind').notNull().default('pathway_update'),
  actionTarget: text('action_target').default(''),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const paymentTransactions = pgTable('payment_transactions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  matterId: integer('matter_id').references(() => matters.id, { onDelete: 'set null' }),
  purpose: text('purpose').notNull(), // 'public_doc_attempt' | 'premium_subscription'
  attemptNumber: integer('attempt_number').notNull().default(1),
  amountLkr: integer('amount_lkr').notNull().default(299),
  gatewayRef: text('gateway_ref').notNull().unique(),
  paymentMethod: text('payment_method').notNull().default('card'), // 'card' | 'lankaqr' | 'wallet'
  status: text('status').notNull().default('paid'), // 'pending' | 'paid' | 'refunded' | 'failed'
  failureReason: text('failure_reason').default(''),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow(),
});

export const wrongAnswerFlags = pgTable('wrong_answer_flags', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid').references(() => users.uid, { onDelete: 'set null' }),
  areaSlug: text('area_slug').notNull(),
  queryText: text('query_text').notNull(),
  aiResponseExcerpt: text('ai_response_excerpt').notNull(),
  reason: text('reason').notNull(),
  status: text('status').notNull().default('queued'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const userUploads = pgTable('user_uploads', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  chamberCaseId: integer('chamber_case_id'),
  matterId: integer('matter_id'),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull().default('text/plain'),
  language: text('language').notNull().default('en'),
  extractedText: text('extracted_text').notNull(),
  summaryJson: jsonb('summary_json').$type<Record<string, unknown>>(),
  chunkCount: integer('chunk_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const ragDocumentChunks = pgTable('rag_document_chunks', {
  id: serial('id').primaryKey(),
  uploadId: integer('upload_id')
    .references(() => userUploads.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  chunkIndex: integer('chunk_index').notNull(),
  content: text('content').notNull(),
  keywords: text('keywords').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const translationJobs = pgTable('translation_jobs', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  jobType: text('job_type').notNull(), // 'document' | 'phrase'
  sourceLang: text('source_lang').notNull(),
  targetLang: text('target_lang').notNull(),
  sourceText: text('source_text').notNull(),
  formalTranslation: text('formal_translation').notNull(),
  plainExplanation: text('plain_explanation').default(''),
  lockedTerms: jsonb('locked_terms')
    .$type<Array<{ source: string; target: string; statute: string }>>()
    .notNull()
    .default([]),
  createdAt: timestamp('created_at').defaultNow(),
});

export const chamberCases = pgTable('chamber_cases', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  caseCode: text('case_code').notNull().unique(),
  clientName: text('client_name').notNull(),
  opponentName: text('opponent_name').notNull(),
  caseTitle: text('case_title').notNull(),
  legalCategory: text('legal_category').notNull(), // 'civil' | 'criminal' | 'labour' | 'appellate' | 'family' | 'commercial_ip' | 'writ' | 'fr'
  currentPhase: integer('current_phase').notNull().default(1),
  currentStep: integer('current_step').notNull().default(1),
  forumCode: text('forum_code').notNull().default('DC'),
  proceduralTrack: text('procedural_track').notNull().default('regular_plaint'),
  claimValueLkr: bigint('claim_value_lkr', { mode: 'number' }).notNull().default(0),
  accrualDate: text('accrual_date').default(''),
  prescriptionExpiryDate: text('prescription_expiry_date').default(''),
  adrStatus: text('adr_status').notNull().default('pending_screening'),
  sec461NoticeDate: text('sec461_notice_date').default(''),
  sec461EarliestFilingDate: text('sec461_earliest_filing_date').default(''),
  status: text('status').notNull().default('active'),
  dataJson: jsonb('data_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const caseEvidence = pgTable('case_evidence', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  markCode: text('mark_code').notNull(),
  title: text('title').notNull(),
  eventDate: text('event_date').notNull().default(''),
  custodyStatus: text('custody_status').notNull().default('vault_original'),
  eEvidenceActReady: boolean('e_evidence_act_ready').notNull().default(false),
  translationStatus: text('translation_status').notNull().default('not_needed'),
  notes: text('notes').default(''),
  createdAt: timestamp('created_at').defaultNow(),
});

export const caseWitnesses = pgTable('case_witnesses', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  fullName: text('full_name').notNull(),
  nic: text('nic').default(''),
  address: text('address').default(''),
  phone: text('phone').default(''),
  factToProve: text('fact_to_prove').notNull(),
  cpc121Listed: boolean('cpc_121_listed').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow(),
});

export const statutoryClocks = pgTable('statutory_clocks', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  clockType: text('clock_type').notNull(),
  title: text('title').notNull(),
  statuteRef: text('statute_ref').notNull(),
  triggerDate: text('trigger_date').notNull(),
  expiryDate: text('expiry_date').notNull(),
  hrcslPausedDays: integer('hrcsl_paused_days').notNull().default(0),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const pleadingDrafts = pgTable('pleading_drafts', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  sectionCode: text('section_code').notNull(),
  forumName: text('forum_name').notNull(),
  language: text('language').notNull().default('en'),
  title: text('title').notNull(),
  content: text('content').notNull(),
  checklistState: jsonb('checklist_state').$type<Record<string, boolean>>().notNull().default({}),
  stampDutyLkr: integer('stamp_duty_lkr').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const proDeskSessions = pgTable('pro_desk_sessions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  deskType: text('desk_type').notNull(), // 'practice_sim' | 'corporate' | 'banking' | 'adr' | 'student_ai'
  subSector: text('sub_sector').default(''),
  language: text('language').notNull().default('en'),
  title: text('title').notNull(),
  promptText: text('prompt_text').notNull(),
  responseText: text('response_text').notNull(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const assistantMessages = pgTable('assistant_messages', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  tier: text('tier').notNull().default('public'), // 'public' | 'premium'
  language: text('language').notNull().default('en'),
  role: text('role').notNull(), // 'user' | 'assistant'
  messageText: text('message_text').notNull(),
  isOffScope: boolean('is_off_scope').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow(),
});

export const caseStepData = pgTable('case_step_data', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  phaseNumber: integer('phase_number').notNull(),
  stepNumber: integer('step_number').notNull(),
  stepKey: text('step_key').notNull(),
  status: text('status').notNull().default('not_started'), // 'not_started' | 'in_progress' | 'verified'
  formDataJson: jsonb('form_data_json').$type<Record<string, unknown>>().notNull().default({}),
  validationFlagsJson: jsonb('validation_flags_json')
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  otpVerifiedJson: jsonb('otp_verified_json')
    .$type<Record<string, boolean>>()
    .notNull()
    .default({}),
  verifiedAt: timestamp('verified_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const caseDocuments = pgTable('case_documents', {
  id: serial('id').primaryKey(),
  chamberCaseId: integer('chamber_case_id')
    .references(() => chamberCases.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  phaseNumber: integer('phase_number').notNull(),
  stepNumber: integer('step_number').notNull(),
  docType: text('doc_type').notNull(),
  language: text('language').notNull().default('en'),
  title: text('title').notNull(),
  contentText: text('content_text').notNull(),
  reviewStatus: text('review_status').notNull().default('draft_for_aal_review'),
  metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const adrMatters = pgTable('adr_matters', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  matterCode: text('matter_code').notNull().unique(),
  moduleType: text('module_type').notNull(), // 'community_mediation' | 'commercial_mediation' | 'arbitration' | 'award_enforcement'
  linkedCaseId: integer('linked_case_id').references(() => chamberCases.id, {
    onDelete: 'set null',
  }),
  title: text('title').notNull(),
  claimValueLkr: bigint('claim_value_lkr', { mode: 'number' }).notNull().default(0),
  district: text('district').notNull().default('Colombo'),
  status: text('status').notNull().default('active'), // 'active' | 'settled' | 'non_settled' | 'award_rendered'
  currentStep: integer('current_step').notNull().default(1),
  dataJson: jsonb('data_json').$type<Record<string, unknown>>().notNull().default({}),
  createdAt: timestamp('created_at').defaultNow(),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const adrStepData = pgTable('adr_step_data', {
  id: serial('id').primaryKey(),
  adrMatterId: integer('adr_matter_id')
    .references(() => adrMatters.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  moduleNumber: integer('module_number').notNull(),
  stepNumber: integer('step_number').notNull(),
  status: text('status').notNull().default('not_started'),
  formDataJson: jsonb('form_data_json').$type<Record<string, unknown>>().notNull().default({}),
  outputText: text('output_text').default(''),
  verifiedAt: timestamp('verified_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
  createdAt: timestamp('created_at').defaultNow(),
});

export const courtLanguageRules = pgTable('court_language_rules', {
  id: serial('id').primaryKey(),
  district: text('district').notNull().unique(),
  province: text('province').notNull(),
  courtLanguage: text('court_language').notNull(), // 'si' | 'ta'
  englishPermittedUnderArt24_4: boolean('english_permitted_under_art24_4').notNull().default(false),
  gazetteNoteEn: text('gazette_note_en').notNull().default(''),
  legalNote: text('legal_note')
    .notNull()
    .default('Constitution Article 24 - to be verified by an Attorney-at-Law'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const simSessions = pgTable('sim_sessions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  chamberCaseId: integer('chamber_case_id').references(() => chamberCases.id, {
    onDelete: 'set null',
  }),
  courtType: text('court_type').notNull(), // 'dc' | 'mc' | 'hc' | 'ca' | 'sc'
  district: text('district').notNull().default('Colombo'),
  courtLanguage: text('court_language').notNull().default('en'),
  userSide: text('user_side').notNull(), // 'plaintiff_prosecution' | 'defendant_accused' | 'petitioner' | 'respondent' | 'appellant'
  difficulty: text('difficulty').notNull().default('standard'), // 'learner' | 'standard' | 'hard'
  showHints: boolean('show_hints').notNull().default(true),
  timerEnabled: boolean('timer_enabled').notNull().default(true),
  currentStepIndex: integer('current_step_index').notNull().default(0),
  totalXp: integer('total_xp').notNull().default(0),
  status: text('status').notNull().default('active'), // 'active' | 'completed'
  caseBibleJson: jsonb('case_bible_json').$type<Record<string, unknown>>().notNull().default({}),
  exhibitsJson: jsonb('exhibits_json')
    .$type<Array<{ mark: string; title: string; status: string; notes: string }>>()
    .notNull()
    .default([]),
  startedAt: timestamp('started_at').defaultNow(),
  completedAt: timestamp('completed_at'),
  updatedAt: timestamp('updated_at').defaultNow(),
});

export const simTurns = pgTable('sim_turns', {
  id: serial('id').primaryKey(),
  simSessionId: integer('sim_session_id')
    .references(() => simSessions.id, { onDelete: 'cascade' })
    .notNull(),
  turnNumber: integer('turn_number').notNull(),
  stepIndex: integer('step_index').notNull(),
  speakerRole: text('speaker_role').notNull(), // 'judge' | 'user_counsel' | 'opposing_counsel' | 'witness' | 'registrar' | 'interpreter' | 'jury'
  speakerName: text('speaker_name').notNull(),
  language: text('language').notNull().default('en'),
  messageText: text('message_text').notNull(),
  classificationJson: jsonb('classification_json')
    .$type<Record<string, unknown>>()
    .notNull()
    .default({}),
  ruleEvalJson: jsonb('rule_eval_json').$type<Record<string, unknown>>().notNull().default({}),
  xpDelta: integer('xp_delta').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow(),
});

export const simScores = pgTable('sim_scores', {
  id: serial('id').primaryKey(),
  simSessionId: integer('sim_session_id')
    .references(() => simSessions.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  pleadingAlignmentScore: integer('pleading_alignment_score').notNull().default(0),
  evidenceRulesScore: integer('evidence_rules_score').notNull().default(0),
  examinationTechniqueScore: integer('examination_technique_score').notNull().default(0),
  courtEtiquetteScore: integer('court_etiquette_score').notNull().default(0),
  objectionHandlingScore: integer('objection_handling_score').notNull().default(0),
  totalXp: integer('total_xp').notNull().default(0),
  missedRulesJson: jsonb('missed_rules_json').$type<string[]>().notNull().default([]),
  debriefSummary: text('debrief_summary').notNull().default(''),
  savedToPhase5DocId: integer('saved_to_phase5_doc_id'),
  createdAt: timestamp('created_at').defaultNow(),
});

export const usersRelations = relations(users, ({ many }) => ({
  matters: many(matters),
  chamberCases: many(chamberCases),
  uploads: many(userUploads),
  proDeskSessions: many(proDeskSessions),
  assistantMessages: many(assistantMessages),
  adrMatters: many(adrMatters),
  simSessions: many(simSessions),
}));

export const primaryLegislationRelations = relations(primaryLegislation, ({ many }) => ({
  provisions: many(legislationProvisions),
  gazettes: many(gazetteNotifications),
}));

export const chamberCasesRelations = relations(chamberCases, ({ many }) => ({
  evidence: many(caseEvidence),
  witnesses: many(caseWitnesses),
  clocks: many(statutoryClocks),
  pleadings: many(pleadingDrafts),
  stepData: many(caseStepData),
  documents: many(caseDocuments),
  simSessions: many(simSessions),
}));

export const adrMattersRelations = relations(adrMatters, ({ many }) => ({
  steps: many(adrStepData),
}));

export const simSessionsRelations = relations(simSessions, ({ many }) => ({
  turns: many(simTurns),
  scores: many(simScores),
}));

