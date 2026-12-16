import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  FileText,
  Lock,
  MapPin,
  Mic,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  SRI_LANKA_DISTRICTS,
  requestLiveDeviceGps,
} from '../../lib/pricing-and-districts';
import { validateMeaningfulInput } from '../../lib/legal-rules';
import {
  downloadOfficialDocumentPdf,
  renderOfficialDocumentPdfPreviewImages,
} from '../../lib/pdf';
import { WORKFLOW_UI_LABELS } from '../../lib/workflow/i18n-workflow';
import {
  FieldDefinition,
  PopupSpec,
  StepDefinition,
  StepStatus,
  WorkflowLang,
  getCaseValue,
  isConditionMet,
  tText,
} from '../../lib/workflow/types';

export interface StepSavePayload {
  phaseNumber: number;
  stepNumber: number;
  stepKey: string;
  status: StepStatus;
  formDataJson: Record<string, unknown>;
  validationFlagsJson: Record<string, boolean>;
  otpVerifiedJson: Record<string, boolean>;
}

interface StepRunnerProps {
  language: WorkflowLang;
  caseId: number;
  caseCode: string;
  caseTitle: string;
  legalCategory: string;
  district: string;
  steps: StepDefinition[];
  activeStepNumber: number;
  onSelectStep: (stepNumber: number) => void;
  stepStates: Record<string, StepSavePayload>; // keyed by `${phaseNumber}.${stepNumber}`
  allStepData: Record<string, Record<string, unknown>>; // keyed by `${phaseNumber}.${stepNumber}`
  onSaveStep: (payload: StepSavePayload) => Promise<void>;
  onSaveDocument?: (doc: {
    phaseNumber: number;
    stepNumber: number;
    docType: string;
    language: WorkflowLang;
    title: string;
    contentText: string;
  }) => Promise<void>;
  onStepVerifiedAdvance?: (nextStepNumber: number | null) => void;
  onTriggerExternalAction?: (actionId: string) => void;
  tokenHeader?: () => Record<string, string>;
  aiAssistEndpoint?: string;
  otpEndpoint?: string;
}

export const StepRunner: React.FC<StepRunnerProps> = ({
  language,
  caseCode,
  caseTitle,
  legalCategory,
  district,
  steps,
  activeStepNumber,
  onSelectStep,
  stepStates,
  allStepData,
  onSaveStep,
  onSaveDocument,
  onStepVerifiedAdvance,
  onTriggerExternalAction,
  tokenHeader,
  aiAssistEndpoint = '/api/pro/workflow/ai-assist',
  otpEndpoint = '/api/pro/workflow/otp',
}) => {
  const ui = WORKFLOW_UI_LABELS[language];
  const currentStep = useMemo(
    () => steps.find((s) => s.stepNumber === activeStepNumber) || steps[0],
    [steps, activeStepNumber]
  );

  const stepBucketKey = `${currentStep.phaseNumber}.${currentStep.stepNumber}`;
  const savedRecord = stepStates[stepBucketKey];

  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [validationFlags, setValidationFlags] = useState<Record<string, boolean>>({});
  const [otpVerified, setOtpVerified] = useState<Record<string, boolean>>({});
  const [notesExpanded, setNotesExpanded] = useState<boolean>(false);

  // Popup state
  const [acknowledgedPopups, setAcknowledgedPopups] = useState<Record<string, boolean>>({});
  const [activePopup, setActivePopup] = useState<PopupSpec | null>(null);
  const [conflictBlocked, setConflictBlocked] = useState<boolean>(false);
  const [previousAalReason, setPreviousAalReason] = useState<string>('');
  const [needsPreviousAalReason, setNeedsPreviousAalReason] = useState<boolean>(false);

  // OTP state
  const [generatedOtpDemo, setGeneratedOtpDemo] = useState<Record<string, { code: string; target: string }>>({});
  const [otpInputs, setOtpInputs] = useState<Record<string, string>>({});
  const [otpMsg, setOtpMsg] = useState<string>('');

  // Saving & Document modal state
  const [isSaving, setIsSaving] = useState(false);
  const [saveBanner, setSaveBanner] = useState<string>('');
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [docEdits, setDocEdits] = useState<Record<string, string>>({});
  const [aiPolishingId, setAiPolishingId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<{
    id: string;
    title: string;
    subtitle: string;
    content: string;
    footerNote: string;
    images: string[];
  } | null>(null);

  const sigCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawingSig, setIsDrawingSig] = useState(false);

  // Initialize local state whenever step changes or saved data loads
  useEffect(() => {
    const initial: Record<string, unknown> = { ...(savedRecord?.formDataJson || {}) };

    // Auto-carry-forward empty fields from earlier phases/steps
    for (const f of currentStep.fields) {
      if (initial[f.key] === undefined || initial[f.key] === '') {
        if (f.carryForwardFrom) {
          const carried = getCaseValue(allStepData, f.carryForwardFrom);
          if (carried !== undefined && carried !== '') {
            initial[f.key] = carried;
          }
        }
        if ((initial[f.key] === undefined || initial[f.key] === '') && f.defaultValue !== undefined) {
          initial[f.key] = f.defaultValue;
        }
      }
    }

    setFormData(initial);
    setValidationFlags({ ...(savedRecord?.validationFlagsJson || {}) });
    setOtpVerified({ ...(savedRecord?.otpVerifiedJson || {}) });
    setConflictBlocked(false);
    setNeedsPreviousAalReason(false);
    setErrorBanner('');
    setSaveBanner('');

    // Trigger first unacknowledged visible popup for this step
    const firstPopup = (currentStep.popups || []).find((p) => {
      const ackKey = `${stepBucketKey}:${p.id}`;
      const alreadyAck = Boolean(acknowledgedPopups[ackKey] || savedRecord?.status === 'verified');
      return !alreadyAck && isConditionMet(p.showWhen, initial, allStepData);
    });
    setActivePopup(firstPopup || null);
  }, [stepBucketKey, currentStep.fields, currentStep.popups, savedRecord?.status]);

  // Check conditional popups dynamically when fields change (e.g., KYC/AML cash > LKR 1M)
  useEffect(() => {
    if (activePopup) return;
    const triggered = (currentStep.popups || []).find((p) => {
      if (!p.showWhen) return false;
      const ackKey = `${stepBucketKey}:${p.id}`;
      if (acknowledgedPopups[ackKey]) return false;
      return isConditionMet(p.showWhen, formData, allStepData);
    });
    if (triggered) {
      setActivePopup(triggered);
    }
  }, [formData, activePopup, currentStep.popups, stepBucketKey, acknowledgedPopups, allStepData]);

  const updateField = (key: string, val: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: val }));
    setErrorBanner('');
  };

  const missingRequirements = useMemo(() => {
    const missing: string[] = [];
    for (const f of currentStep.fields) {
      if (!isConditionMet(f.visibleWhen, formData, allStepData)) continue;
      const val = formData[f.key];
      if (f.required) {
        if (val === undefined || val === null || val === '') {
          missing.push(tText(f.label, language));
          continue;
        }
        if (Array.isArray(val) && val.length === 0) {
          missing.push(tText(f.label, language));
          continue;
        }
        if (f.type === 'checkbox' && val !== true) {
          missing.push(tText(f.label, language));
          continue;
        }
        if ((f.type === 'text' || f.type === 'longText') && (f.minLength || f.minWords)) {
          const chk = validateMeaningfulInput(String(val), {
            minLength: f.minLength || 4,
            minWords: f.minWords || 1,
            fieldLabel: tText(f.label, language),
          });
          if (!chk.valid) {
            missing.push(chk.reason || tText(f.label, language));
          }
        }
      }
      if (f.type === 'otpVerify') {
        const otpRequired = f.otpRequiredWhen
          ? isConditionMet(f.otpRequiredWhen, formData, allStepData)
          : Boolean(f.required);
        if (otpRequired && !otpVerified[f.key]) {
          missing.push(`${tText(f.label, language)} (${ui.verifyOtpBtn})`);
        }
      }
    }

    for (const v of currentStep.validationChecklist) {
      if (v.required !== false && !validationFlags[v.id]) {
        missing.push(tText(v.label, language));
      }
    }
    return missing;
  }, [
    currentStep.fields,
    currentStep.validationChecklist,
    formData,
    allStepData,
    language,
    otpVerified,
    validationFlags,
    ui.verifyOtpBtn,
  ]);

  const canProceed = !conflictBlocked && missingRequirements.length === 0;

  const handleSave = async (status: StepStatus) => {
    setIsSaving(true);
    setErrorBanner('');
    setSaveBanner('');
    try {
      await onSaveStep({
        phaseNumber: currentStep.phaseNumber,
        stepNumber: currentStep.stepNumber,
        stepKey: currentStep.stepKey,
        status,
        formDataJson: formData,
        validationFlagsJson: validationFlags,
        otpVerifiedJson: otpVerified,
      });
      setSaveBanner(
        status === 'verified'
          ? language === 'en'
            ? 'Step verified and saved.'
            : `${ui.verified}.`
          : language === 'en'
          ? 'Draft saved.'
          : 'සුරකින ලදී / சேமிக்கப்பட்டது.'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save step.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleProceed = async () => {
    if (!canProceed) {
      setErrorBanner(
        `${
          language === 'en'
            ? 'Complete mandatory requirements before proceeding:'
            : 'ඉදිරියට යාමට අවශ්‍ය කොටස් සම්පූර්ණ කරන්න:'
        } ${missingRequirements.slice(0, 3).join('; ')}`
      );
      return;
    }
    await handleSave('verified');
    const idx = steps.findIndex((s) => s.stepNumber === currentStep.stepNumber);
    const nextStep = idx >= 0 && idx + 1 < steps.length ? steps[idx + 1].stepNumber : null;
    if (onStepVerifiedAdvance) {
      onStepVerifiedAdvance(nextStep);
    } else if (nextStep !== null) {
      onSelectStep(nextStep);
    }
  };

  const handleSendOtp = async (field: FieldDefinition) => {
    const target = String(
      (field.otpTargetField ? formData[field.otpTargetField] : '') ||
        (formData.clientDetails as Record<string, unknown> | undefined)?.phone ||
        (formData.clientDetails as Record<string, unknown> | undefined)?.email ||
        'Client Contact'
    ).trim();

    if (!target || target.length < 5) {
      setOtpMsg('Enter a valid mobile number or email address before generating an OTP.');
      return;
    }

    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(tokenHeader ? tokenHeader() : {}),
      };
      const res = await fetch(otpEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({ action: 'generate', channelKey: field.key, target }),
      });
      const data = (await res.json()) as { code?: string; error?: string };
      if (!res.ok || !data.code) {
        throw new Error(data.error || 'Could not generate verification code.');
      }
      setGeneratedOtpDemo((prev) => ({
        ...prev,
        [field.key]: { code: data.code!, target },
      }));
      setOtpMsg(`In-app verification code for ${target}: ${data.code}`);
    } catch (err) {
      setOtpMsg(err instanceof Error ? err.message : 'OTP generation failed.');
    }
  };

  const handleVerifyOtp = async (field: FieldDefinition) => {
    const code = (otpInputs[field.key] || '').trim();
    if (code.length < 4) {
      setOtpMsg('Enter the 6-digit verification code shown above.');
      return;
    }
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(tokenHeader ? tokenHeader() : {}),
      };
      const res = await fetch(otpEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'verify',
          channelKey: field.key,
          code,
          expectedCode: generatedOtpDemo[field.key]?.code,
        }),
      });
      const data = (await res.json()) as { verified?: boolean; error?: string };
      if (!res.ok || !data.verified) {
        throw new Error(data.error || 'Verification code does not match.');
      }
      setOtpVerified((prev) => ({ ...prev, [field.key]: true }));
      updateField(field.key, { verified: true, verifiedAt: new Date().toISOString() });
      setOtpMsg('Contact OTP verified and recorded.');
    } catch (err) {
      setOtpMsg(err instanceof Error ? err.message : 'OTP verification failed.');
    }
  };

  const handleFilePick = async (field: FieldDefinition, file: File | null) => {
    if (!file) return;
    // Store metadata + small preview hash (avoid oversized blobs in JSONB)
    const entry = {
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      sizeBytes: file.size,
      uploadedAt: new Date().toISOString(),
    };
    updateField(field.key, entry);
  };

  const handlePopupAction = (actionId: string, effect: string) => {
    if (!activePopup) return;
    const ackKey = `${stepBucketKey}:${activePopup.id}`;
    if (effect === 'close_conflict') {
      setConflictBlocked(true);
      setActivePopup(null);
      return;
    }
    if (effect === 'record_reason') {
      if (!needsPreviousAalReason) {
        setNeedsPreviousAalReason(true);
        return;
      }
      if (!previousAalReason.trim()) return;
      updateField('_previousAalClearanceReason', previousAalReason.trim());
    }
    updateField(`_popupAck_${activePopup.id}`, { actionId, at: new Date().toISOString() });
    setAcknowledgedPopups((prev) => ({ ...prev, [ackKey]: true }));
    setNeedsPreviousAalReason(false);

    // Check if another popup remains in queue
    const nextPopup = (currentStep.popups || []).find((p) => {
      if (p.id === activePopup.id) return false;
      const k = `${stepBucketKey}:${p.id}`;
      return !acknowledgedPopups[k] && isConditionMet(p.showWhen, formData, allStepData);
    });
    setActivePopup(nextPopup || null);
  };

  const handleOpenPreview = async (docId: string, title: string, subtitle: string, content: string, footerNote: string) => {
    const rendered = await renderOfficialDocumentPdfPreviewImages({
      fileName: `${caseCode}-${docId}.pdf`,
      heading: title,
      subHeading: subtitle,
      content,
      footerNote,
      preserveAppOrRef: true,
    });
    setPreviewDoc({
      id: docId,
      title,
      subtitle,
      content,
      footerNote,
      images: rendered.pageImages,
    });
  };

  const handleAiPolishDoc = async (docId: string, title: string, baseContent: string) => {
    const check = validateMeaningfulInput(JSON.stringify(formData), {
      minLength: 10,
      minWords: 2,
      fieldLabel: 'Step form details',
    });
    if (!check.valid) {
      setErrorBanner('Enter genuine matter details before calling AI document refinement.');
      return;
    }
    setAiPolishingId(docId);
    setErrorBanner('');
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(tokenHeader ? tokenHeader() : {}),
      };
      const res = await fetch(aiAssistEndpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          language,
          stepTitle: tText(currentStep.title, language),
          docTitle: title,
          baseTemplateText: baseContent,
          savedDataJson: { caseCode, caseTitle, district, legalCategory, formData },
        }),
      });
      const data = (await res.json()) as { text?: string; error?: string };
      if (!res.ok || !data.text) {
        throw new Error(data.error || 'AI refinement failed.');
      }
      setDocEdits((prev) => ({ ...prev, [docId]: data.text! }));
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'AI refinement failed.');
    } finally {
      setAiPolishingId(null);
    }
  };

  const renderField = (field: FieldDefinition) => {
    if (!isConditionMet(field.visibleWhen, formData, allStepData)) return null;
    const label = tText(field.label, language);
    const help = field.helpText ? tText(field.helpText, language) : '';
    const val = formData[field.key];

    const labelBar = (
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <label className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
          {label} {field.required ? <span className="text-red-600">*</span> : null}
        </label>
        {field.verifyByLawyerFlag && (
          <span className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
            {ui.reviewByLawyerBadge}
          </span>
        )}
      </div>
    );

    if (field.type === 'text' || field.type === 'date' || field.type === 'time' || field.type === 'number' || field.type === 'currencyLkr') {
      const inputType =
        field.type === 'date'
          ? 'date'
          : field.type === 'time'
          ? 'time'
          : field.type === 'number' || field.type === 'currencyLkr'
          ? 'number'
          : 'text';
      return (
        <div key={field.key} className="space-y-1">
          {labelBar}
          <div className="relative">
            {field.type === 'currencyLkr' && (
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-mono text-zinc-500">
                LKR
              </span>
            )}
            <input
              type={inputType}
              value={val === undefined || val === null ? '' : String(val)}
              onChange={(e) =>
                updateField(
                  field.key,
                  inputType === 'number'
                    ? e.target.value === ''
                      ? ''
                      : Number(e.target.value)
                    : e.target.value
                )
              }
              placeholder={field.placeholder ? tText(field.placeholder, language) : ''}
              className={`w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600 ${
                field.type === 'currencyLkr' ? 'pl-12 tabular-nums font-mono' : ''
              }`}
            />
          </div>
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'longText') {
      return (
        <div key={field.key} className="space-y-1">
          {labelBar}
          <textarea
            rows={4}
            value={typeof val === 'string' ? val : ''}
            onChange={(e) => updateField(field.key, e.target.value)}
            placeholder={field.placeholder ? tText(field.placeholder, language) : ''}
            className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
          />
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'select' || field.type === 'radio') {
      return (
        <div key={field.key} className="space-y-1">
          {labelBar}
          {field.type === 'select' ? (
            <select
              value={typeof val === 'string' ? val : ''}
              onChange={(e) => updateField(field.key, e.target.value)}
              className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-amber-600"
            >
              <option value="">-- Select --</option>
              {(field.options || []).map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {tText(opt.label, language)}
                </option>
              ))}
            </select>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {(field.options || []).map((opt) => {
                const selected = val === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => updateField(field.key, opt.value)}
                    className={`min-h-[44px] text-left px-3 py-2 rounded-md border text-sm transition ${
                      selected
                        ? 'border-amber-700 bg-amber-50 dark:bg-amber-950/30 text-zinc-900 dark:text-zinc-100 font-semibold'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {tText(opt.label, language)}
                  </button>
                );
              })}
            </div>
          )}
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'multiSelect') {
      const selectedArr = Array.isArray(val) ? (val as string[]) : [];
      return (
        <div key={field.key} className="space-y-1.5">
          {labelBar}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(field.options || []).map((opt) => {
              const checked = selectedArr.includes(opt.value);
              return (
                <label
                  key={opt.value}
                  className="flex items-start gap-2.5 min-h-[44px] p-2.5 rounded-md border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) => {
                      const next = e.target.checked
                        ? Array.from(new Set([...selectedArr, opt.value]))
                        : selectedArr.filter((x) => x !== opt.value);
                      updateField(field.key, next);
                    }}
                    className="mt-0.5 h-4 w-4 accent-amber-700"
                  />
                  <span className="text-sm text-zinc-800 dark:text-zinc-200">
                    {tText(opt.label, language)}
                  </span>
                </label>
              );
            })}
          </div>
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'checkbox') {
      return (
        <div key={field.key} className="space-y-1">
          <label className="flex items-start gap-2.5 min-h-[44px] p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 cursor-pointer">
            <input
              type="checkbox"
              checked={val === true}
              onChange={(e) => updateField(field.key, e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-amber-700"
            />
            <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              {label} {field.required ? <span className="text-red-600">*</span> : null}
            </span>
          </label>
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'personBlock') {
      const person = (typeof val === 'object' && val !== null ? val : {}) as Record<string, string>;
      const patchPerson = (k: string, v: string) =>
        updateField(field.key, { ...person, [k]: v });
      return (
        <div
          key={field.key}
          className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/50 dark:bg-zinc-900/40"
        >
          {labelBar}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <input
              type="text"
              placeholder="Full Name / Organization"
              value={person.fullName || ''}
              onChange={(e) => patchPerson('fullName', e.target.value)}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="NIC / Passport / Reg No."
              value={person.nic || ''}
              onChange={(e) => patchPerson('nic', e.target.value)}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            />
            <input
              type="text"
              placeholder="Mobile Number (+94...)"
              value={person.phone || ''}
              onChange={(e) => patchPerson('phone', e.target.value)}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            />
            <input
              type="email"
              placeholder="Email Address"
              value={person.email || ''}
              onChange={(e) => patchPerson('email', e.target.value)}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <input
            type="text"
            placeholder="Registered Address / Service Address"
            value={person.address || ''}
            onChange={(e) => patchPerson('address', e.target.value)}
            className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
          />
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'otpVerify') {
      const verified = Boolean(otpVerified[field.key]);
      const demo = generatedOtpDemo[field.key];
      return (
        <div
          key={field.key}
          className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5 bg-zinc-50 dark:bg-zinc-900/50"
        >
          {labelBar}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleSendOtp(field)}
              className="min-h-[44px] px-3 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
            >
              {ui.sendOtpBtn}
            </button>
            <input
              type="text"
              maxLength={6}
              placeholder="6-digit code"
              value={otpInputs[field.key] || ''}
              onChange={(e) => setOtpInputs((prev) => ({ ...prev, [field.key]: e.target.value }))}
              className="w-36 min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm font-mono tracking-widest"
            />
            <button
              type="button"
              onClick={() => handleVerifyOtp(field)}
              className="min-h-[44px] px-4 py-2 rounded-md bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
            >
              {ui.verifyOtpBtn}
            </button>
            {verified && (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4" /> {ui.otpVerifiedBadge}
              </span>
            )}
          </div>
          {demo && !verified && (
            <p className="text-xs font-mono text-amber-800 dark:text-amber-300">
              In-app OTP generated for {demo.target}: <strong>{demo.code}</strong>
            </p>
          )}
          {otpMsg && <p className="text-xs text-zinc-600 dark:text-zinc-400">{otpMsg}</p>}
        </div>
      );
    }

    if (field.type === 'fileUpload') {
      const uploaded = val as
        | { fileName?: string; mimeType?: string; sizeBytes?: number; uploadedAt?: string }
        | undefined;
      return (
        <div
          key={field.key}
          className="rounded-lg border border-dashed border-zinc-300 dark:border-zinc-700 p-4 space-y-2"
        >
          {labelBar}
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800">
              {field.accept?.includes('audio') ? (
                <Mic className="w-4 h-4" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>Select Local File</span>
              <input
                type="file"
                accept={field.accept || '*/*'}
                className="hidden"
                onChange={(e) => handleFilePick(field, e.target.files?.[0] || null)}
              />
            </label>
            {uploaded?.fileName && (
              <span className="text-xs text-zinc-700 dark:text-zinc-300 font-mono">
                {uploaded.fileName} ({Math.max(1, Math.round((uploaded.sizeBytes || 0) / 1024))} KB)
              </span>
            )}
          </div>
          {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
        </div>
      );
    }

    if (field.type === 'mapLocation') {
      const loc = (typeof val === 'object' && val !== null ? val : {}) as {
        district?: string;
        placeName?: string;
        lat?: number;
        lng?: number;
      };
      return (
        <div
          key={field.key}
          className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5"
        >
          {labelBar}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <select
              value={loc.district || district || 'Colombo'}
              onChange={(e) => updateField(field.key, { ...loc, district: e.target.value })}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            >
              {SRI_LANKA_DISTRICTS.map((d) => (
                <option key={d.nameEn} value={d.nameEn}>
                  {d.nameEn} ({d.province})
                </option>
              ))}
            </select>
            <input
              type="text"
              placeholder="Location / GN Division / Road"
              value={loc.placeName || ''}
              onChange={(e) => updateField(field.key, { ...loc, placeName: e.target.value })}
              className="min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={async () => {
                const gps = await requestLiveDeviceGps(loc.district || district);
                updateField(field.key, {
                  ...loc,
                  district: gps.district,
                  lat: gps.lat,
                  lng: gps.lng,
                });
              }}
              className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 px-3 py-2 text-xs font-semibold"
            >
              <MapPin className="w-4 h-4" /> Pin GPS / District
            </button>
          </div>
          {loc.lat && loc.lng && (
            <p className="text-xs font-mono text-zinc-500">
              Coordinates pinned: {loc.lat}, {loc.lng} ({loc.district})
            </p>
          )}
        </div>
      );
    }

    if (field.type === 'eSignature') {
      const sig = (typeof val === 'object' && val !== null ? val : {}) as {
        signedBy?: string;
        signedAt?: string;
        strokeDataUrl?: string;
      };
      return (
        <div
          key={field.key}
          className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5"
        >
          {labelBar}
          <input
            type="text"
            placeholder="Full Legal Name for Electronic Signature"
            value={sig.signedBy || ''}
            onChange={(e) =>
              updateField(field.key, {
                ...sig,
                signedBy: e.target.value,
                signedAt: new Date().toISOString(),
              })
            }
            className="w-full min-h-[44px] rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 py-2 text-sm"
          />
          <div className="border border-zinc-300 dark:border-zinc-700 rounded bg-white p-2">
            <canvas
              ref={sigCanvasRef}
              width={480}
              height={100}
              className="w-full h-24 touch-none cursor-crosshair"
              onPointerDown={(e) => {
                const canvas = sigCanvasRef.current;
                if (!canvas) return;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                const rect = canvas.getBoundingClientRect();
                ctx.strokeStyle = '#09090B';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(
                  ((e.clientX - rect.left) / rect.width) * canvas.width,
                  ((e.clientY - rect.top) / rect.height) * canvas.height
                );
                setIsDrawingSig(true);
              }}
              onPointerMove={(e) => {
                if (!isDrawingSig || !sigCanvasRef.current) return;
                const canvas = sigCanvasRef.current;
                const ctx = canvas.getContext('2d');
                if (!ctx) return;
                const rect = canvas.getBoundingClientRect();
                ctx.lineTo(
                  ((e.clientX - rect.left) / rect.width) * canvas.width,
                  ((e.clientY - rect.top) / rect.height) * canvas.height
                );
                ctx.stroke();
              }}
              onPointerUp={() => {
                setIsDrawingSig(false);
                if (sigCanvasRef.current) {
                  updateField(field.key, {
                    ...sig,
                    signedAt: new Date().toISOString(),
                    strokeDataUrl: sigCanvasRef.current.toDataURL('image/png'),
                  });
                }
              }}
            />
            <div className="flex justify-between items-center pt-1 text-[11px] text-zinc-500">
              <span>Sign inside the box above</span>
              <button
                type="button"
                onClick={() => {
                  const canvas = sigCanvasRef.current;
                  if (canvas) {
                    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
                  }
                  updateField(field.key, { signedBy: sig.signedBy || '' });
                }}
                className="underline"
              >
                Clear Signature
              </button>
            </div>
          </div>
          {sig.signedAt && (
            <p className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
              Signed electronically at {sig.signedAt.slice(0, 19).replace('T', ' ')}
            </p>
          )}
        </div>
      );
    }

    // Structured repeatable / chronology / disputedPoints / evidenceMatrix / witnessExamPlanner / settlementTable
    const rows = Array.isArray(val) ? (val as Array<Record<string, unknown>>) : [];
    const subFields = field.subFields || [
      {
        key: 'itemTitle',
        type: 'text' as const,
        label: { en: 'Entry / Point / Fact', si: 'විස්තරය', ta: 'விபரம்' },
      },
      {
        key: 'itemDetail',
        type: 'text' as const,
        label: { en: 'Details / Basis / Exhibit', si: 'තොරතුරු / සාක්ෂි', ta: 'விவரம் / சான்று' },
      },
    ];

    return (
      <div
        key={field.key}
        className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3"
      >
        <div className="flex items-center justify-between gap-2">
          <div>{labelBar}</div>
          <button
            type="button"
            onClick={() => updateField(field.key, [...rows, {}])}
            className="min-h-[38px] inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
          >
            <Plus className="w-3.5 h-3.5" /> {ui.addMoreBtn}
          </button>
        </div>
        {rows.length === 0 ? (
          <p className="text-xs text-zinc-500">No entries added yet. Click "+ Add More" to record items.</p>
        ) : (
          <div className="space-y-2.5">
            {rows.map((row, idx) => (
              <div
                key={idx}
                className="p-3 rounded-md border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/60 space-y-2"
              >
                <div className="flex items-center justify-between text-xs font-semibold text-zinc-500">
                  <span>Item #{idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        field.key,
                        rows.filter((_, rIdx) => rIdx !== idx)
                      )
                    }
                    className="inline-flex items-center gap-1 text-red-600 hover:underline"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> {ui.removeBtn}
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  {subFields.map((sf) => (
                    <div key={sf.key}>
                      <label className="block text-[11px] font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                        {tText(sf.label, language)}
                      </label>
                      {sf.type === 'select' ? (
                        <select
                          value={String(row[sf.key] || '')}
                          onChange={(e) => {
                            const next = [...rows];
                            next[idx] = { ...row, [sf.key]: e.target.value };
                            updateField(field.key, next);
                          }}
                          className="w-full min-h-[40px] rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                        >
                          <option value="">-- Select --</option>
                          {(sf.options || []).map((o) => (
                            <option key={o.value} value={o.value}>
                              {tText(o.label, language)}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type={sf.type === 'date' ? 'date' : sf.type === 'number' || sf.type === 'currencyLkr' ? 'number' : 'text'}
                          value={String(row[sf.key] || '')}
                          onChange={(e) => {
                            const next = [...rows];
                            next[idx] = { ...row, [sf.key]: e.target.value };
                            updateField(field.key, next);
                          }}
                          className="w-full min-h-[40px] rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs"
                        />
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
        {help && <p className="text-xs text-zinc-500 dark:text-zinc-400">{help}</p>}
      </div>
    );
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Step List Sidebar */}
      <aside className="lg:col-span-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-1.5">
        <div className="px-2 py-1.5 border-b border-zinc-200 dark:border-zinc-800 mb-2">
          <div className="text-xs font-mono text-zinc-500">{caseCode}</div>
          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
            {caseTitle}
          </div>
        </div>
        {steps.map((s) => {
          const st = stepStates[`${s.phaseNumber}.${s.stepNumber}`]?.status || 'not_started';
          const isActive = s.stepNumber === currentStep.stepNumber;
          return (
            <button
              key={s.stepKey}
              type="button"
              onClick={() => onSelectStep(s.stepNumber)}
              className={`w-full min-h-[44px] flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left text-xs transition border ${
                isActive
                  ? 'border-zinc-900 dark:border-amber-600 bg-zinc-900 dark:bg-amber-600 text-white font-semibold'
                  : 'border-transparent hover:bg-zinc-100 dark:hover:bg-zinc-900 text-zinc-700 dark:text-zinc-300'
              }`}
            >
              <span className="flex items-center gap-2 min-w-0">
                <span className="font-mono w-5 shrink-0">{s.stepNumber}.</span>
                <span className="truncate">{tText(s.shortTitle, language)}</span>
              </span>
              <span className="shrink-0 flex items-center gap-1">
                {st === 'verified' ? (
                  <CheckCircle2 className={`w-4 h-4 ${isActive ? 'text-white' : 'text-emerald-600'}`} />
                ) : st === 'in_progress' ? (
                  <span className={`text-[10px] font-mono ${isActive ? 'text-amber-200' : 'text-amber-600'}`}>
                    {ui.inProgress}
                  </span>
                ) : (
                  <span className={`text-[10px] font-mono ${isActive ? 'text-zinc-300' : 'text-zinc-400'}`}>
                    {ui.notStarted}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </aside>

      {/* Main Active Step Runner */}
      <div className="lg:col-span-8 space-y-4">
        <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-5">
          {/* Header */}
          <div className="border-b border-zinc-200 dark:border-zinc-800 pb-4">
            <div className="text-xs font-mono text-amber-700 dark:text-amber-400">
              Phase {currentStep.phaseNumber} - Step {currentStep.stepNumber}
            </div>
            <h3 className="text-lg font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {tText(currentStep.title, language)}
            </h3>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              {tText(currentStep.purpose, language)}
            </p>
          </div>

          {conflictBlocked && (
            <div className="rounded-lg border border-red-300 bg-red-50 dark:bg-red-950/30 dark:border-red-900 p-4 flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="text-sm text-red-800 dark:text-red-300">
                <strong>Ethical Conflict Block Active:</strong> Counsel declined representation due to
                conflict of interest under Supreme Court Professional Conduct Rules. Open a different
                matter or reset screening if entered in error.
              </div>
            </div>
          )}

          {/* Collapsible Rules & Notes Panel */}
          {currentStep.rulesNotes.length > 0 && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900/40">
              <button
                type="button"
                onClick={() => setNotesExpanded((v) => !v)}
                className="w-full min-h-[44px] px-4 py-2.5 flex items-center justify-between text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200"
              >
                <span className="inline-flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                  {ui.rulesAndNotesTitle} ({currentStep.rulesNotes.length})
                </span>
                {notesExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {notesExpanded && (
                <div className="px-4 pb-3 space-y-2.5 border-t border-zinc-200 dark:border-zinc-800 pt-3">
                  {currentStep.rulesNotes.map((note, idx) => (
                    <div key={idx} className="text-xs space-y-0.5">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 flex flex-wrap items-center gap-2">
                        <span>{tText(note.title, language)}</span>
                        {note.statuteRef && (
                          <span className="font-mono text-zinc-500">[{note.statuteRef}]</span>
                        )}
                        {note.verifyByLawyer && (
                          <span className="text-amber-700 dark:text-amber-400 font-medium">
                            - {ui.reviewByLawyerBadge}
                          </span>
                        )}
                      </div>
                      <p className="text-zinc-600 dark:text-zinc-400 leading-relaxed">
                        {tText(note.body, language)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Dynamic Form Fields */}
          <div className="space-y-4">{currentStep.fields.map(renderField)}</div>

          {/* Step-specific deep navigation triggers (e.g. Phase 1 Step 6 -> Open ADR Desk, Phase 5 -> Sim) */}
          {currentStep.phaseNumber === 1 && currentStep.stepNumber === 6 && onTriggerExternalAction && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onTriggerExternalAction('open_adr')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-amber-700 text-amber-800 dark:text-amber-300 text-xs font-semibold hover:bg-amber-50 dark:hover:bg-amber-950/30"
              >
                {ui.openAdrBtn} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
          {currentStep.phaseNumber === 5 && onTriggerExternalAction && (
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onTriggerExternalAction('enter_sim')}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
              >
                {ui.enterSimBtn} <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Validation Checklist */}
          {currentStep.validationChecklist.length > 0 && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300">
                {ui.validationTitle}
              </div>
              {currentStep.validationChecklist.map((v) => (
                <label
                  key={v.id}
                  className="flex items-start gap-2.5 min-h-[36px] cursor-pointer text-sm text-zinc-800 dark:text-zinc-200"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(validationFlags[v.id])}
                    onChange={(e) =>
                      setValidationFlags((prev) => ({ ...prev, [v.id]: e.target.checked }))
                    }
                    className="mt-1 h-4 w-4 accent-emerald-700"
                  />
                  <span>
                    {tText(v.label, language)}
                    {v.verifyByLawyerFlag && (
                      <span className="ml-2 text-xs text-amber-700 dark:text-amber-400">
                        ({ui.reviewByLawyerBadge})
                      </span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          )}

          {/* Documents Produced */}
          {currentStep.documents && currentStep.documents.length > 0 && (
            <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-4 space-y-3 bg-zinc-50/70 dark:bg-zinc-900/40">
              <div className="text-xs font-semibold uppercase tracking-wide text-zinc-700 dark:text-zinc-300 flex items-center gap-2">
                <FileText className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                {ui.documentProducedTitle}
              </div>
              {currentStep.documents.map((docSpec) => {
                const built = docSpec.templateBuilder({
                  caseTitle,
                  caseCode,
                  legalCategory,
                  district,
                  language,
                  formData,
                  allStepData,
                });
                const currentText = docEdits[docSpec.id] ?? built.content;
                const footerNote = docSpec.footerReviewNote || ui.draftFooterNote;
                return (
                  <div
                    key={docSpec.id}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3 space-y-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                          {tText(docSpec.title, language)}
                        </div>
                        <div className="text-[11px] text-zinc-500">{footerNote}</div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {docSpec.allowAiPolish !== false && (
                          <button
                            type="button"
                            disabled={aiPolishingId === docSpec.id}
                            onClick={() => handleAiPolishDoc(docSpec.id, built.title, currentText)}
                            className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                            {aiPolishingId === docSpec.id ? 'Drafting...' : ui.aiPolishBtn}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenPreview(
                              docSpec.id,
                              built.title,
                              built.subtitle,
                              currentText,
                              footerNote
                            )
                          }
                          className="min-h-[38px] px-3 py-1.5 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
                        >
                          {ui.previewDocBtn}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            downloadOfficialDocumentPdf({
                              fileName: `${caseCode}-${docSpec.docType}.pdf`,
                              heading: built.title,
                              subHeading: built.subtitle,
                              content: currentText,
                              footerNote,
                              preserveAppOrRef: true,
                            })
                          }
                          className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
                        >
                          <Download className="w-3.5 h-3.5" /> {ui.downloadPdfBtn}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Feedback & Action Footer */}
          {errorBanner && (
            <div className="rounded-md border border-red-300 bg-red-50 dark:bg-red-950/30 p-3 text-xs text-red-700 dark:text-red-300">
              {errorBanner}
            </div>
          )}
          {saveBanner && (
            <div className="rounded-md border border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 p-3 text-xs text-emerald-800 dark:text-emerald-300">
              {saveBanner}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-zinc-200 dark:border-zinc-800">
            <button
              type="button"
              disabled={currentStep.stepNumber <= 1}
              onClick={() => onSelectStep(Math.max(1, currentStep.stepNumber - 1))}
              className="min-h-[44px] inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> {ui.backBtn}
            </button>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isSaving}
                onClick={() => handleSave(savedRecord?.status === 'verified' ? 'verified' : 'in_progress')}
                className="min-h-[44px] px-4 py-2 rounded-lg border border-zinc-300 dark:border-zinc-700 text-xs font-semibold hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                {ui.saveDraftBtn}
              </button>
              <button
                type="button"
                disabled={isSaving || !canProceed}
                onClick={handleProceed}
                className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-40"
              >
                {!canProceed ? <Lock className="w-3.5 h-3.5" /> : <Check className="w-4 h-4" />}
                {ui.proceedBtn}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Warning / Clearance Popup Modal */}
      {activePopup && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="max-w-lg w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-5 space-y-4 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h4 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {tText(activePopup.title, language)}
                </h4>
                {activePopup.statuteRef && (
                  <div className="text-[11px] font-mono text-zinc-500">{activePopup.statuteRef}</div>
                )}
              </div>
            </div>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed">
              {tText(activePopup.body, language)}
            </p>
            {needsPreviousAalReason && (
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  State verified reason / fee clearance status with prior Attorney-at-Law:
                </label>
                <textarea
                  rows={2}
                  value={previousAalReason}
                  onChange={(e) => setPreviousAalReason(e.target.value)}
                  className="w-full rounded border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-2 text-sm"
                  placeholder="Example: Prior AAL formally revoked proxy and settled fees."
                />
              </div>
            )}
            <div className="flex flex-wrap justify-end gap-2 pt-2">
              {(activePopup.actions || [
                {
                  id: 'ack',
                  label: { en: 'Acknowledge & Continue', si: 'පිළිගෙන ඉදිරියට යන්න', ta: 'ஏற்றுத் தொடரவும்' },
                  effect: 'continue' as const,
                },
              ]).map((act) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handlePopupAction(act.id, act.effect)}
                  className={`min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold ${
                    act.effect === 'close_conflict'
                      ? 'border border-red-400 text-red-700 hover:bg-red-50'
                      : 'bg-zinc-900 dark:bg-amber-600 text-white'
                  }`}
                >
                  {tText(act.label, language)}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Document Preview & Editor Modal */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="max-w-5xl w-full max-h-[90vh] flex flex-col rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 border-b border-zinc-200 dark:border-zinc-800">
              <div>
                <h4 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  {previewDoc.title}
                </h4>
                <p className="text-xs text-zinc-500">{previewDoc.footerNote}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-3 py-1.5 rounded border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
              <div className="space-y-2">
                <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  Editable Draft Text
                </div>
                <textarea
                  rows={18}
                  value={previewDoc.content}
                  onChange={(e) => {
                    const nextText = e.target.value;
                    setPreviewDoc((p) => (p ? { ...p, content: nextText } : null));
                    setDocEdits((prev) => ({ ...prev, [previewDoc.id]: nextText }));
                  }}
                  className="w-full rounded-md border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-3 text-xs font-mono leading-relaxed"
                />
                <div className="flex flex-wrap gap-2">
                  {onSaveDocument && (
                    <button
                      type="button"
                      onClick={async () => {
                        await onSaveDocument({
                          phaseNumber: currentStep.phaseNumber,
                          stepNumber: currentStep.stepNumber,
                          docType: previewDoc.id,
                          language,
                          title: previewDoc.title,
                          contentText: previewDoc.content,
                        });
                        setSaveBanner('Document saved to Case File.');
                      }}
                      className="min-h-[40px] px-4 py-2 rounded-md border border-zinc-300 dark:border-zinc-700 text-xs font-semibold"
                    >
                      {ui.saveDocToFileBtn}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      downloadOfficialDocumentPdf({
                        fileName: `${caseCode}-${previewDoc.id}.pdf`,
                        heading: previewDoc.title,
                        subHeading: previewDoc.subtitle,
                        content: previewDoc.content,
                        footerNote: previewDoc.footerNote,
                        preserveAppOrRef: true,
                      })
                    }
                    className="min-h-[40px] inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-zinc-900 dark:bg-amber-600 text-white text-xs font-semibold"
                  >
                    <Download className="w-3.5 h-3.5" /> {ui.downloadPdfBtn}
                  </button>
                </div>
              </div>
              <div className="space-y-3 bg-zinc-100 dark:bg-zinc-900 p-3 rounded-lg max-h-[68vh] overflow-y-auto">
                <div className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                  A4 PDF Visual Preview ({previewDoc.images.length} page(s))
                </div>
                {previewDoc.images.map((src, i) => (
                  <img
                    key={i}
                    src={src}
                    alt={`Page ${i + 1}`}
                    className="w-full rounded border border-zinc-300 bg-white shadow-sm"
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
