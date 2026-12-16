export type WorkflowLang = 'en' | 'si' | 'ta';

export interface TrilingualText {
  en: string;
  si: string;
  ta: string;
}

export type StepStatus = 'not_started' | 'in_progress' | 'verified';

export type FieldType =
  | 'text'
  | 'longText'
  | 'date'
  | 'time'
  | 'number'
  | 'currencyLkr'
  | 'select'
  | 'multiSelect'
  | 'checkbox'
  | 'radio'
  | 'fileUpload'
  | 'personBlock'
  | 'repeatable'
  | 'otpVerify'
  | 'mapLocation'
  | 'eSignature'
  | 'chronology'
  | 'disputedPoints'
  | 'evidenceMatrix'
  | 'witnessExamPlanner'
  | 'settlementTable';

export interface VisibilityCondition {
  field: string; // e.g. 'matterType' or '1.1.role'
  equals?: string | boolean | number;
  notEquals?: string | boolean | number;
  in?: Array<string | number>;
  truthy?: boolean;
}

export interface SelectOption {
  value: string;
  label: TrilingualText;
}

export interface FieldDefinition {
  key: string;
  type: FieldType;
  label: TrilingualText;
  placeholder?: TrilingualText;
  helpText?: TrilingualText;
  required?: boolean;
  minLength?: number;
  minWords?: number;
  options?: SelectOption[];
  visibleWhen?: VisibilityCondition | VisibilityCondition[];
  carryForwardFrom?: string; // dot path like '1.1.clientDetails.fullName' or '1.2.claimValueLkr'
  subFields?: FieldDefinition[]; // for repeatable / personBlock
  accept?: string; // for fileUpload e.g. 'image/*,.pdf,audio/*'
  otpTargetField?: string; // for otpVerify: key of mobile/email field
  otpRequiredWhen?: VisibilityCondition;
  defaultValue?: unknown;
  verifyByLawyerFlag?: boolean;
}

export interface PopupSpec {
  id: string;
  variant: 'warning' | 'conflict_check' | 'previous_aal' | 'kyc_aml' | 'confidentiality';
  title: TrilingualText;
  body: TrilingualText;
  statuteRef?: string;
  showWhen?: VisibilityCondition;
  actions?: Array<{
    id: string;
    label: TrilingualText;
    effect: 'continue' | 'close_conflict' | 'record_reason' | 'require_confirm';
  }>;
}

export interface ValidationItemSpec {
  id: string;
  label: TrilingualText;
  required?: boolean;
  verifyByLawyerFlag?: boolean;
}

export interface DocumentSpec {
  id: string;
  docType: string;
  title: TrilingualText;
  footerReviewNote?: string;
  allowAiPolish?: boolean;
  templateBuilder: (ctx: StepDocumentContext) => {
    title: string;
    subtitle: string;
    content: string;
  };
}

export interface StepDocumentContext {
  caseTitle: string;
  caseCode: string;
  legalCategory: string;
  district: string;
  language: WorkflowLang;
  formData: Record<string, unknown>;
  allStepData: Record<string, Record<string, unknown>>; // keyed by `${phase}.${step}`
}

export interface StepDefinition {
  phaseNumber: number;
  stepNumber: number;
  stepKey: string;
  title: TrilingualText;
  shortTitle: TrilingualText;
  purpose: TrilingualText;
  popups?: PopupSpec[];
  rulesNotes: Array<{
    title: TrilingualText;
    body: TrilingualText;
    statuteRef?: string;
    verifyByLawyer?: boolean;
  }>;
  fields: FieldDefinition[];
  validationChecklist: ValidationItemSpec[];
  documents?: DocumentSpec[];
  phaseGateNote?: TrilingualText;
}

export interface PhaseDefinition {
  phaseNumber: number;
  title: TrilingualText;
  shortTitle: TrilingualText;
  description: TrilingualText;
  steps: StepDefinition[];
}

export interface AdrModuleDefinition {
  moduleNumber: number;
  moduleType: 'community_mediation' | 'commercial_mediation' | 'arbitration' | 'award_enforcement';
  title: TrilingualText;
  shortTitle: TrilingualText;
  statuteBadge: string;
  description: TrilingualText;
  steps: StepDefinition[];
}

export interface CaseStepRecord {
  id?: number;
  chamberCaseId: number;
  phaseNumber: number;
  stepNumber: number;
  stepKey: string;
  status: StepStatus;
  formDataJson: Record<string, unknown>;
  validationFlagsJson: Record<string, boolean>;
  otpVerifiedJson: Record<string, boolean>;
  verifiedAt?: string | null;
  updatedAt?: string | null;
}

export function tText(item: TrilingualText | string | undefined, lang: WorkflowLang): string {
  if (!item) return '';
  if (typeof item === 'string') return item;
  return item[lang] || item.en || '';
}

/**
 * Resolves a path like '1.1.clientDetails.fullName' across all saved steps of a case
 * so later phases never re-ask already verified intake/chronology/forum fields.
 */
export function getCaseValue(
  allStepData: Record<string, Record<string, unknown>>,
  dotPath: string
): unknown {
  if (!dotPath) return undefined;
  const parts = dotPath.split('.');
  if (parts.length < 3) return undefined;
  const stepBucketKey = `${parts[0]}.${parts[1]}`;
  let cur: unknown = allStepData[stepBucketKey];
  for (let i = 2; i < parts.length; i++) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[parts[i]];
  }
  return cur;
}

export function isConditionMet(
  cond: VisibilityCondition | VisibilityCondition[] | undefined,
  currentFormData: Record<string, unknown>,
  allStepData: Record<string, Record<string, unknown>>
): boolean {
  if (!cond) return true;
  const list = Array.isArray(cond) ? cond : [cond];
  return list.every((c) => {
    let val: unknown;
    if (/^\d+\.\d+\./.test(c.field)) {
      val = getCaseValue(allStepData, c.field);
    } else {
      val = currentFormData[c.field];
    }
    if (c.truthy !== undefined) {
      return Boolean(val) === c.truthy;
    }
    if (c.equals !== undefined) {
      return val === c.equals;
    }
    if (c.notEquals !== undefined) {
      return val !== c.notEquals;
    }
    if (c.in !== undefined) {
      return c.in.includes(val as string | number);
    }
    return true;
  });
}
