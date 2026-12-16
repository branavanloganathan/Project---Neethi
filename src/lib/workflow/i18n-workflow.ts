import type { WorkflowLang } from './types';

export const WORKFLOW_UI_LABELS: Record<
  WorkflowLang,
  {
    guidedTab: string;
    simTab: string;
    rehearsalTab: string;
    chamberTab: string;
    myCases: string;
    newCase: string;
    notStarted: string;
    inProgress: string;
    verified: string;
    backBtn: string;
    saveDraftBtn: string;
    proceedBtn: string;
    lockedPhaseNotice: string;
    rulesAndNotesTitle: string;
    validationTitle: string;
    documentProducedTitle: string;
    previewDocBtn: string;
    downloadPdfBtn: string;
    aiPolishBtn: string;
    saveDocToFileBtn: string;
    addMoreBtn: string;
    removeBtn: string;
    sendOtpBtn: string;
    verifyOtpBtn: string;
    otpVerifiedBadge: string;
    reviewByLawyerBadge: string;
    draftFooterNote: string;
    simFooterNote: string;
    openAdrBtn: string;
    openPracticePhase2Btn: string;
    openPracticePhase6Btn: string;
    enterSimBtn: string;
    adrWorkArea: string;
    adrOutputPanel: string;
    adrNoLawyerNotice: string;
  }
> = {
  en: {
    guidedTab: 'Guided Case Workspace (Phases 1-8)',
    simTab: 'Courtroom Simulation',
    rehearsalTab: 'Trial & Bench Rehearsal',
    chamberTab: 'Full Chamber, Advisor & Secretary Suite',
    myCases: 'Case Files',
    newCase: 'Open New Case File',
    notStarted: 'Not started',
    inProgress: 'In progress',
    verified: 'Verified',
    backBtn: 'Back',
    saveDraftBtn: 'Save Progress',
    proceedBtn: 'Verify & Proceed',
    lockedPhaseNotice:
      'Phase locked - complete and verify all mandatory steps in the preceding phase to unlock.',
    rulesAndNotesTitle: 'Statutory Rules, Notes & Procedural Pitfalls',
    validationTitle: 'Step Verification Checklist (Required to Proceed)',
    documentProducedTitle: 'Document Produced',
    previewDocBtn: 'Preview & Edit Document',
    downloadPdfBtn: 'Download Official PDF',
    aiPolishBtn: 'Draft / Refine in Active Language (AI)',
    saveDocToFileBtn: 'Save Document to Case File',
    addMoreBtn: '+ Add More',
    removeBtn: 'Remove',
    sendOtpBtn: 'Generate In-App OTP Code',
    verifyOtpBtn: 'Verify Code',
    otpVerifiedBadge: 'OTP Verified',
    reviewByLawyerBadge: 'To be confirmed by an Attorney-at-Law',
    draftFooterNote: 'Draft for review by an Attorney-at-Law',
    simFooterNote: 'Practice outcome, not a prediction',
    openAdrBtn: 'Open ADR Desk (Community Mediation)',
    openPracticePhase2Btn: 'Continue in Practice Your Case (Phase 2)',
    openPracticePhase6Btn: 'Continue to Execution (Phase 6)',
    enterSimBtn: 'Enter Courtroom Simulation',
    adrWorkArea: 'ADR Guided Workflow',
    adrOutputPanel: 'Desk Output & Saved Sessions',
    adrNoLawyerNotice:
      'Mediation Boards Act No. 72 of 1988: Attorneys-at-Law are not permitted to represent parties before the Community Mediation Board.',
  },
  si: {
    guidedTab: 'මඟපෙන්වන නඩු වැඩබිම (අදියර 1-8) [Guided Case Workspace]',
    simTab: 'අධිකරණ නඩු විභාග අනුකරණය [Courtroom Simulation]',
    rehearsalTab: 'විභාග හා විනිසුරු පෙරහුරුව [Trial & Bench Rehearsal]',
    chamberTab: 'සම්පූර්ණ කුටි, උපදේශක සහ ලේකම් කට්ටලය [Chamber Suite]',
    myCases: 'නඩු ගොනු',
    newCase: 'නව නඩු ගොනුවක් අරඹන්න',
    notStarted: 'ආරම්භ කර නැත',
    inProgress: 'සිදුවෙමින් පවතී',
    verified: 'සත්‍යාපිතයි',
    backBtn: 'ආපසු',
    saveDraftBtn: 'ප්‍රගතිය සුරකින්න',
    proceedBtn: 'සත්‍යාපනය කර ඉදිරියට යන්න',
    lockedPhaseNotice:
      'මෙම අදියර අගුළු දමා ඇත - පෙර අදියරේ සියලුම පියවර සත්‍යාපනය කරන්න.',
    rulesAndNotesTitle: 'නීතිමය රීති, සටහන් සහ ක්‍රියාපටිපාටි අවවාද',
    validationTitle: 'පියවර සත්‍යාපන පිරික්සුම් ලැයිස්තුව',
    documentProducedTitle: 'නිපදවන ලද ලේඛනය [Document Produced]',
    previewDocBtn: 'ලේඛනය පෙරදසුන් කර සංස්කරණය කරන්න',
    downloadPdfBtn: 'නිල PDF බාගන්න',
    aiPolishBtn: 'සක්‍රීය භාෂාවෙන් කෙටුම්පත් කරන්න (AI)',
    saveDocToFileBtn: 'නඩු ගොනුවට සුරකින්න',
    addMoreBtn: '+ තවත් එක් කරන්න',
    removeBtn: 'ඉවත් කරන්න',
    sendOtpBtn: 'OTP කේතය ජනනය කරන්න',
    verifyOtpBtn: 'කේතය තහවුරු කරන්න',
    otpVerifiedBadge: 'OTP සත්‍යාපිතයි',
    reviewByLawyerBadge: 'නීතිඥවරයෙකු විසින් තහවුරු කළ යුතුය [Attorney-at-Law Review]',
    draftFooterNote: 'Draft for review by an Attorney-at-Law',
    simFooterNote: 'Practice outcome, not a prediction',
    openAdrBtn: 'ADR මැදිරිය විවෘත කරන්න (සමථ මණ්ඩලය)',
    openPracticePhase2Btn: 'Practice Your Case හි ඉදිරියට යන්න (අදියර 2)',
    openPracticePhase6Btn: 'තීන්දු ක්‍රියාත්මක කිරීමට යන්න (අදියර 6)',
    enterSimBtn: 'අධිකරණ නඩු විභාග අනුකරණයට පිවිසෙන්න',
    adrWorkArea: 'ADR මඟපෙන්වන ක්‍රියාවලිය',
    adrOutputPanel: 'මැදිරි ප්‍රතිදානය සහ සුරැකි සැසි',
    adrNoLawyerNotice:
      '1988 අංක 72 දරන සමථ මණ්ඩල පනත: සමථ මණ්ඩලයක් ඉදිරියේ පාර්ශ්වයන් වෙනුවෙන් නීතිඥවරුන්ට පෙනී සිටීමට අවසර නැත.',
  },
  ta: {
    guidedTab: 'வழிகாட்டப்பட்ட வழக்குப் பணித்தளம் (கட்டங்கள் 1-8) [Guided Workspace]',
    simTab: 'நீதிமன்ற விசாரணை உருவகப்படுத்துதல் [Courtroom Simulation]',
    rehearsalTab: 'விசாரணை & நீதிபதி ஒத்திகை [Trial & Bench Rehearsal]',
    chamberTab: 'முழு சேம்பர், ஆலோசகர் & செயலாளர் தொகுப்பு [Chamber Suite]',
    myCases: 'வழக்குக் கோப்புகள்',
    newCase: 'புதிய வழக்குக் கோப்பைத் திறக்கவும்',
    notStarted: 'தொடங்கப்படவில்லை',
    inProgress: 'நடைபெற்றுக் கொண்டிருக்கிறது',
    verified: 'சரிபார்க்கப்பட்டது',
    backBtn: 'பின்னால்',
    saveDraftBtn: 'முன்னேற்றத்தைச் சேமிக்கவும்',
    proceedBtn: 'சரிபார்த்து தொடரவும்',
    lockedPhaseNotice:
      'இந்தக் கட்டம் பூட்டப்பட்டுள்ளது - முந்தைய கட்டத்தின் அனைத்துப் படிகளையும் சரிபார்க்கவும்.',
    rulesAndNotesTitle: 'சட்ட விதிகள், குறிப்புகள் மற்றும் நடைமுறை எச்சரிக்கைகள்',
    validationTitle: 'படி சரிபார்ப்புப் பட்டியல்',
    documentProducedTitle: 'உருவாக்கப்பட்ட ஆவணம் [Document Produced]',
    previewDocBtn: 'ஆவணத்தை முன்னோட்டமிட்டு திருத்தவும்',
    downloadPdfBtn: 'அதிகாரப்பூர்வ PDF பதிவிறக்கவும்',
    aiPolishBtn: 'செயலில் உள்ள மொழியில் வரைவு செய் (AI)',
    saveDocToFileBtn: 'வழக்குக் கோப்பில் சேமிக்கவும்',
    addMoreBtn: '+ மேலும் சேர்',
    removeBtn: 'அகற்று',
    sendOtpBtn: 'OTP குறியீட்டை உருவாக்கு',
    verifyOtpBtn: 'குறியீட்டைச் சரிபார்க்கவும்',
    otpVerifiedBadge: 'OTP சரிபார்க்கப்பட்டது',
    reviewByLawyerBadge: 'சட்டத்தரணி மூலம் உறுதிப்படுத்தப்பட வேண்டும் [Attorney-at-Law Review]',
    draftFooterNote: 'Draft for review by an Attorney-at-Law',
    simFooterNote: 'Practice outcome, not a prediction',
    openAdrBtn: 'ADR பிரிவைத் திறக்கவும் (சமரச சபை)',
    openPracticePhase2Btn: 'Practice Your Case இல் தொடரவும் (கட்டம் 2)',
    openPracticePhase6Btn: 'தீர்ப்பு நிறைவேற்றலுக்குச் செல்லவும் (கட்டம் 6)',
    enterSimBtn: 'நீதிமன்ற விசாரணை உருவகப்படுத்துதலில் நுழையவும்',
    adrWorkArea: 'ADR வழிகாட்டப்பட்ட செயல்முறை',
    adrOutputPanel: 'பிரிவு வெளியீடு & சேமித்த அமர்வுகள்',
    adrNoLawyerNotice:
      '1988 இன் 72 ஆம் இலக்க சமரச சபைகள் சட்டம்: சமரச சபையின் முன் தரப்பினருக்காக சட்டத்தரணிகள் ஆஜராக அனுமதியில்லை.',
  },
};
