import { calculatePrescriptionDeadline, calculateCpc461EarliestFilingDate, PRESCRIPTION_RULES } from '../../legal-rules';
import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_1_DEF: PhaseDefinition = {
  phaseNumber: 1,
  title: {
    en: 'Phase 1 - Intake, Ethical Screening, Evidence & Pre-Action',
    si: 'අදියර 1 - ආචාරධර්ම පරීක්ෂාව, සාක්ෂි සහ පූර්ව ක්‍රියාමාර්ග [Phase 1]',
    ta: 'கட்டம் 1 - நெறிமுறை சரிபார்ப்பு, சான்றுகள் & முன்-நடவடிக்கை [Phase 1]',
  },
  shortTitle: { en: '1. Intake & Pre-Action', si: '1. ආරම්භය හා පරීක්ෂාව', ta: '1. ஆரம்பம் & சரிபார்ப்பு' },
  description: {
    en: 'Mandatory ethical conflict screening, client OTP intake, interview chronology, retainer, evidence vault, fixed prescription check, mediation screening, and CPC s.461 / Demand notices.',
    si: 'ගැටුම් පරීක්ෂාව, සේවාදායක OTP ලියාපදිංචිය, සාක්ෂි, කාලාවරෝධ පරීක්ෂාව, සමථ මණ්ඩල පරීක්ෂාව සහ එන්තරවාසි / CPC 461 නොතීසි.',
    ta: 'நெறிமுறை முரண்பாடு சரிபார்ப்பு, OTP பதிவு, சான்றுகள், காலவரையறை, சமரச சபை மற்றும் CPC 461 அறிவிப்பு.',
  },
  steps: [
    {
      phaseNumber: 1,
      stepNumber: 1,
      stepKey: 'p1_s1_intake_screening',
      title: {
        en: 'Step 1.1 - Ethical Screening, Conflict, Previous AAL & Client Intake',
        si: 'පියවර 1.1 - ආචාරධර්ම, ගැටුම්, පෙර නීතිඥ සහ සේවාදායක ලියාපදිංචිය',
        ta: 'படி 1.1 - நெறிமுறை, முரண்பாடு, முந்தைய சட்டத்தரணி & கட்சிக்காரர் பதிவு',
      },
      shortTitle: { en: 'Conflict, AAL & Client OTP', si: 'ගැටුම් සහ සේවාදායක OTP', ta: 'முரண்பாடு & OTP' },
      purpose: {
        en: 'Verify no conflict of interest, check prior Attorney-at-Law clearance, run conditional AML/KYC screening, and verify client identity & contact OTP.',
        si: 'හිතවත්කම් ගැටුමක් නොමැති බව, පෙර නීතිඥ නිෂ්කාශනය, AML/KYC සහ සේවාදායක OTP තහවුරු කරන්න.',
        ta: 'நலன் முரண்பாடு இன்மை, முந்தைய சட்டத்தரணி அனுமதி, AML/KYC மற்றும் OTP சரிபார்ப்பு.',
      },
      popups: [
        {
          id: 'conflict_check',
          variant: 'conflict_check',
          title: {
            en: 'Ethical Conflict of Interest Screening',
            si: 'ආචාරධර්ම හිතවත්කම් ගැටුම් පරීක්ෂාව',
            ta: 'நெறிமுறை நலன் முரண்பாடு சரிபார்ப்பு',
          },
          body: {
            en: 'Have you or your chambers ever advised or represented the Opposing Party or a connected party on this subject matter? Supreme Court (Conduct of & Etiquette for Attorneys-at-Law) Rules prohibit acting where a conflict exists.',
            si: 'ඔබ හෝ ඔබේ කුටිය මෙම විෂය කරුණ සම්බන්ධයෙන් ප්‍රතිවාදී පාර්ශ්වය වෙනුවෙන් පෙනී සිට ඇත්ද? ගැටුමක් ඇත්නම් නඩුව භාර ගැනීම තහනම්ය.',
            ta: 'எதிர்த்தரப்பினருக்காக நீங்கள் அல்லது உங்கள் சேம்பர் ஆஜராகியுள்ளீர்களா? முரண்பாடு இருந்தால் வழக்கை ஏற்க முடியாது.',
          },
          statuteRef: 'Supreme Court (Conduct & Etiquette for Attorneys-at-Law) Rules 1988',
          actions: [
            {
              id: 'no_conflict',
              label: { en: 'Confirm No Conflict - Continue', si: 'ගැටුමක් නැත - ඉදිරියට', ta: 'முரண்பாடு இல்லை - தொடரவும்' },
              effect: 'continue',
            },
            {
              id: 'conflict_exists',
              label: { en: 'Conflict Exists - Decline Matter', si: 'ගැටුමක් ඇත - ප්‍රතික්ෂේප කරන්න', ta: 'முரண்பாடு உள்ளது - நிராகரிக்கவும்' },
              effect: 'close_conflict',
            },
          ],
        },
        {
          id: 'previous_aal',
          variant: 'previous_aal',
          title: {
            en: 'Previous Attorney-at-Law Clearance Check',
            si: 'පෙර නීතිඥවරයාගේ නිෂ්කාශන පරීක්ෂාව',
            ta: 'முந்தைய சட்டத்தரணி அனுமதி சரிபார்ப்பு',
          },
          body: {
            en: 'Was another Attorney-at-Law previously retained or holding a Proxy in this matter? Select the applicable clearance status.',
            si: 'මෙම නඩුව සඳහා පෙර වෙනත් නීතිඥවරයෙකු පෙනී සිට ඇත්ද?',
            ta: 'இந்த வழக்கில் இதற்கு முன் வேறொரு சட்டத்தரணி ஆஜராகியிருந்தாரா?',
          },
          statuteRef: 'SC Conduct & Etiquette Rules / CPC s. 27',
          actions: [
            {
              id: 'no_prev_aal',
              label: { en: '1. No Previous Attorney', si: '1. පෙර නීතිඥවරයෙකු නැත', ta: '1. முந்தைய சட்டத்தரணி இல்லை' },
              effect: 'continue',
            },
            {
              id: 'clear_prev_aal',
              label: { en: '2. Clearance & Fees Settled', si: '2. ගාස්තු ගෙවා නිෂ්කාශනය ලැබී ඇත', ta: '2. கட்டணம் & அனுமதி தீர்க்கப்பட்டது' },
              effect: 'continue',
            },
            {
              id: 'explain_prev_aal',
              label: { en: '3. Pending Revocation (Record Reason)', si: '3. හේතුව සටහන් කරන්න', ta: '3. காரணத்தைப் பதிவு செய்க' },
              effect: 'record_reason',
            },
          ],
        },
        {
          id: 'kyc_aml',
          variant: 'kyc_aml',
          title: {
            en: 'Conditional KYC / AML High-Value Verification Alert',
            si: 'කොන්දේසි සහිත KYC / AML අධි-වටිනාකම් පරීක්ෂාව',
            ta: 'நிபந்தனைக்குட்பட்ட KYC / AML உயர் மதிப்பு எச்சரிக்கை',
          },
          body: {
            en: 'Because the declared claim or transaction exceeds LKR 1,000,000 or involves cash/corporate transfers, record Beneficial Ownership and Source of Funds verification under Financial Transactions Reporting Act No. 6 of 2006 (to be verified by Attorney-at-Law).',
            si: 'රු. 1,000,000 ඉක්මවන ගනුදෙනු සඳහා 2006 අංක 6 දරන මූල්‍ය ගනුදෙනු වාර්තා කිරීමේ පනත යටතේ KYC/AML සත්‍යාපනය වාර්තා කරන්න.',
            ta: 'ரூ. 1,000,000 க்கு மேற்பட்ட மதிப்புக்கு 2006 ஆம் ஆண்டின் 6 ஆம் இலக்க சட்டத்தின் கீழ் KYC/AML சரிபார்ப்பை பதிவு செய்யவும்.',
          },
          statuteRef: 'Financial Transactions Reporting Act No. 6 of 2006 [VERIFY]',
          showWhen: { field: 'highValueOrCashFlag', equals: 'yes' },
        },
      ],
      rulesNotes: [
        {
          title: { en: 'Proxy & Electronic Contact Details', si: 'පෙරකලාසිය සහ විද්‍යුත් තොරතුරු', ta: 'பதிலாள் பத்திரம் & மின்னஞ்சல்' },
          body: {
            en: 'CPC s. 27 requires accurate party address and contact details on the Proxy for valid service of notices and court processes.',
            si: 'CPC 27 වගන්තිය යටතේ පෙරකලාසියේ නිවැරදි ලිපිනය සහ සම්බන්ධතා තොරතුරු ඇතුළත් විය යුතුය.',
            ta: 'CPC பிரிவு 27 இன் கீழ் பதிலாள் பத்திரத்தில் சரியான முகவரி மற்றும் தொடர்பு விவரங்கள் அவசியம்.',
          },
          statuteRef: 'Civil Procedure Code s. 27',
        },
      ],
      fields: [
        {
          key: 'matterTrack',
          type: 'select',
          required: true,
          defaultValue: 'civil',
          label: { en: 'Matter Track', si: 'නඩු වර්ගය', ta: 'வழக்கு வகை' },
          options: [
            { value: 'civil', label: { en: 'Civil / Commercial / Land / Family', si: 'සිවිල් / වාණිජ / ඉඩම් / පවුල්', ta: 'குடியியல் / வர்த்தகம் / காணி / குடும்பம்' } },
            { value: 'criminal', label: { en: 'Criminal / Bail / Police Matter', si: 'අපරාධ / ඇප / පොලිස්', ta: 'குற்றவியல் / பிணை' } },
            { value: 'labour', label: { en: 'Labour Tribunal / Industrial Dispute', si: 'කම්කරු විනිශ්චය සභාව', ta: 'தொழில் நியாயசபை' } },
            { value: 'constitutional', label: { en: 'Fundamental Rights (Art. 126) / Writ (Art. 140)', si: 'මූලික අයිතිවාසිකම් / රිට්', ta: 'அடிப்படை உரிமை / நீதிப்பேராணை' } },
          ],
        },
        {
          key: 'highValueOrCashFlag',
          type: 'radio',
          required: true,
          defaultValue: 'no',
          label: {
            en: 'Does transaction/claim involve > LKR 1,000,000 cash or corporate escrow (FTRA AML trigger)?',
            si: 'රු. 1,000,000 ඉක්මවන මුදල් හෝ ආයතනික ගනුදෙනුවක් අදාළද?',
            ta: 'ரூ. 1,000,000 க்கு மேற்பட்ட பணம் அல்லது நிறுவன பரிவர்த்தனை உள்ளதா?',
          },
          options: [
            { value: 'no', label: { en: 'No', si: 'නැත', ta: 'இல்லை' } },
            { value: 'yes', label: { en: 'Yes (Triggers KYC/AML Audit)', si: 'ඔව් (KYC/AML අවශ්‍යයි)', ta: 'ஆம் (KYC/AML தேவை)' } },
          ],
        },
        {
          key: 'amlBeneficialOwnerNote',
          type: 'text',
          required: true,
          minLength: 6,
          minWords: 2,
          visibleWhen: { field: 'highValueOrCashFlag', equals: 'yes' },
          label: { en: 'AML Source of Funds & Beneficial Owner Note', si: 'AML අරමුදල් මූලාශ්‍ර සටහන', ta: 'AML நிதி ஆதாரக் குறிப்பு' },
        },
        {
          key: 'clientDetails',
          type: 'personBlock',
          required: true,
          label: { en: 'Client Identity & Service Particulars', si: 'සේවාදායක අනන්‍යතාව සහ ලිපිනය', ta: 'கட்சிக்காரர் அடையாளம் & முகவரி' },
        },
        {
          key: 'clientContactOtp',
          type: 'otpVerify',
          required: true,
          otpTargetField: 'clientDetails',
          otpRequiredWhen: { field: 'matterTrack', equals: 'civil' },
          label: {
            en: 'Client Mobile / Email OTP Verification (Required for Civil Track)',
            si: 'සේවාදායක ජංගම / විද්‍යුත් තැපැල් OTP තහවුරු කිරීම',
            ta: 'கட்சிக்காரர் கைபேசி / மின்னஞ்சல் OTP சரிபார்ப்பு',
          },
        },
      ],
      validationChecklist: [
        {
          id: 'conflict_cleared',
          label: { en: 'Ethical conflict & previous AAL clearance verified.', si: 'ගැටුම් සහ පෙර නීතිඥ නිෂ්කාශනය තහවුරුයි.', ta: 'முரண்பாடு மற்றும் முந்தைய சட்டத்தரணி அனுமதி சரிபார்க்கப்பட்டது.' },
        },
        {
          id: 'nic_verified',
          label: { en: 'Client NIC / Passport / Company BR sighted and recorded.', si: 'සේවාදායක NIC / ව්‍යාපාර ලියාපදිංචිය පරීක්ෂා කරන ලදී.', ta: 'NIC / வணிகப் பதிவு சரிபார்க்கப்பட்டது.' },
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 2,
      stepKey: 'p1_s2_interview_chronology',
      title: {
        en: 'Step 1.2 - Interview, Chronology, Map Pin, DP-01..08, Reality Testing & Attendance Note',
        si: 'පියවර 1.2 - සම්මුඛ සාකච්ඡාව, කාලානුක්‍රමය, ස්ථාන සිතියම සහ පැමිණීමේ සටහන',
        ta: 'படி 1.2 - நேர்காணல், காலவரிசை, இடம், DP-01..08 & வருகைக் குறிப்பு',
      },
      shortTitle: { en: 'Interview, DP & Attendance Note', si: 'සාකච්ඡාව සහ පැමිණීමේ සටහන', ta: 'நேர்காணல் & குறிப்பு' },
      purpose: {
        en: 'Capture dated event chronology, GPS/district locus, parties, disputed points (DP-01..DP-08), preliminary advice reality testing & credibility checks, and Attendance Note Pt 1 & Pt 2.',
        si: 'දින වකවානු, ස්ථානය, පාර්ශ්ව, මතභේදාත්මක කරුණු (DP-01..08), මූලික උපදෙස් සහ පැමිණීමේ සටහන 1 සහ 2 වාර්තා කරන්න.',
        ta: 'காலவரிசை, இடம், தரப்பினர், சர்ச்சை புள்ளிகள் (DP-01..08), ஆரம்ப ஆலோசனை & வருகைக் குறிப்பு.',
      },
      rulesNotes: [
        {
          title: { en: 'Contemporaneous Attendance Note & Consent', si: 'පැමිණීමේ සටහන සහ ශ්‍රව්‍ය කැමැත්ත', ta: 'வருகையாளர் குறிப்பு & ஒப்புதல்' },
          body: {
            en: 'Always obtain express client consent before recording voice interviews. Attendance Note Part 2 tracks credibility gaps and preliminary reality testing.',
            si: 'හඬ පටිගත කිරීමට පෙර සේවාදායකයාගේ පැහැදිලි කැමැත්ත ලබා ගන්න.',
            ta: 'குரல் பதிவு செய்வதற்கு முன் கட்சிக்காரரின் வெளிப்படையான ஒப்புதலைப் பெறவும்.',
          },
        },
      ],
      fields: [
        {
          key: 'locusLocation',
          type: 'mapLocation',
          required: true,
          label: { en: 'Incident / Cause-of-Action District & Pin', si: 'සිදුවීම සිදු වූ දිස්ත්‍රික්කය හා ස්ථානය', ta: 'சம்பவம் நடந்த மாவட்டம் & இடம்' },
        },
        {
          key: 'opponentDetails',
          type: 'personBlock',
          required: true,
          label: { en: 'Opposing Party / Entity Particulars', si: 'ප්‍රතිවාදී පාර්ශ්වයේ තොරතුරු', ta: 'எதிர்த்தரப்பினர் விவரங்கள்' },
        },
        {
          key: 'chronologyRows',
          type: 'chronology',
          required: true,
          label: { en: 'Dated Chronology of Events', si: 'සිදුවීම්වල කාලානුක්‍රමික ලැයිස්තුව', ta: 'நிகழ்வுகளின் காலவரிசை' },
          subFields: [
            { key: 'eventDate', type: 'date', label: { en: 'Date', si: 'දිනය', ta: 'திகதி' } },
            { key: 'eventSummary', type: 'text', label: { en: 'Material Event', si: 'සිදුවීම', ta: 'நிகழ்வு' } },
          ],
        },
        {
          key: 'disputedPoints',
          type: 'disputedPoints',
          required: true,
          label: { en: 'Disputed Points Register (DP-01..DP-08)', si: 'මතභේදාත්මක කරුණු (DP-01..08)', ta: 'சர்ச்சைக்குரிய புள்ளிகள் (DP-01..08)' },
          subFields: [
            { key: 'dpCode', type: 'text', label: { en: 'DP Code (e.g. DP-01)', si: 'DP කේතය', ta: 'DP குறியீடு' } },
            { key: 'point', type: 'text', label: { en: 'Disputed Legal / Factual Point', si: 'මතභේදාත්මක කරුණ', ta: 'சர்ச்சைக் கருத்து' } },
          ],
        },
        {
          key: 'credibilityRealityTest',
          type: 'longText',
          required: true,
          minLength: 15,
          minWords: 4,
          label: {
            en: 'Preliminary Advice, Reality Testing & Witness Credibility Notes (Attendance Note Pt 2)',
            si: 'මූලික උපදෙස්, යථාර්ථ පරීක්ෂාව සහ විශ්වසනීයත්ව සටහන (2 කොටස)',
            ta: 'ஆரம்ப ஆலோசனை & நம்பகத்தன்மை சரிபார்ப்பு குறிப்பு (பகுதி 2)',
          },
        },
        {
          key: 'audioConsent',
          type: 'checkbox',
          required: false,
          label: { en: 'Client consented to interview audio / voice-note logging (PDPA)', si: 'හඬ සටහන් තැබීමට කැමැත්ත දී ඇත', ta: 'குரல் பதிவு ஒப்புதல் பெறப்பட்டது' },
        },
        {
          key: 'interviewAudioUpload',
          type: 'fileUpload',
          accept: 'audio/*,.mp3,.wav,.m4a',
          visibleWhen: { field: 'audioConsent', truthy: true },
          label: { en: 'Optional Interview Audio Metadata Upload', si: 'සම්මුඛ සාකච්ඡා හඬ ගොනුව', ta: 'நேர்காணல் ஒலிப் பதிவு' },
        },
      ],
      validationChecklist: [
        {
          id: 'attendance_verified',
          label: { en: 'Attendance Note Pt 1 & Pt 2 accurately reflect client instructions.', si: 'පැමිණීමේ සටහන 1 සහ 2 නිවැරදියි.', ta: 'வருகைக் குறிப்பு பகுதி 1 & 2 சரியானது.' },
        },
      ],
      documents: [
        {
          id: 'attendance_note_doc',
          docType: 'attendance_note',
          title: { en: 'Attendance Note (Part 1 & Part 2)', si: 'පැමිණීමේ සටහන (1 සහ 2 කොටස)', ta: 'வருகைக் குறிப்பு (பகுதி 1 & 2)' },
          templateBuilder: (ctx) => ({
            title: `Attendance Note (Parts 1 & 2) - ${ctx.caseTitle}`,
            subtitle: `Case Ref: ${ctx.caseCode} | District: ${ctx.district}`,
            content: [
              `ATTENDANCE NOTE (PART 1 & PART 2)`,
              `Matter: ${ctx.caseTitle} (${ctx.caseCode})`,
              `District: ${String((ctx.formData.locusLocation as Record<string, unknown>)?.district || ctx.district)}`,
              `Opposing Party: ${String((ctx.formData.opponentDetails as Record<string, unknown>)?.fullName || '[TO BE CONFIRMED]')}`,
              `\nCHRONOLOGY SUMMARY:\n${
                Array.isArray(ctx.formData.chronologyRows)
                  ? ctx.formData.chronologyRows
                      .map((r: Record<string, unknown>, i: number) => `${i + 1}. [${String(r.eventDate || 'Date')}] ${String(r.eventSummary || '')}`)
                      .join('\n')
                  : '[TO BE CONFIRMED]'
              }`,
              `\nDISPUTED POINTS (DP REGISTER):\n${
                Array.isArray(ctx.formData.disputedPoints)
                  ? ctx.formData.disputedPoints
                      .map((r: Record<string, unknown>, i: number) => `${String(r.dpCode || `DP-0${i + 1}`)}: ${String(r.point || '')}`)
                      .join('\n')
                  : '[TO BE CONFIRMED]'
              }`,
              `\nREALITY TESTING & CREDIBILITY ASSESSMENT (PART 2):\n${String(ctx.formData.credibilityRealityTest || '[TO BE CONFIRMED]')}`,
            ].join('\n\n'),
          }),
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 3,
      stepKey: 'p1_s3_retainer_engagement',
      title: { en: 'Step 1.3 - Retainer, Fee Basis & Client Engagement Letter', si: 'පියවර 1.3 - ගාස්තු ගිවිසුම සහ සේවාදායක බැඳීම', ta: 'படி 1.3 - கட்டண ஒப்பந்தம் & சேவைக் கடிதம்' },
      shortTitle: { en: 'Retainer & Engagement', si: 'ගාස්තු සහ බැඳීම', ta: 'கட்டணம் & ஒப்பந்தம்' },
      purpose: {
        en: 'Confirm scope of instructions, fee/disbursement basis, PDPA data handling consent, and client electronic signature.',
        si: 'උපදෙස් සීමාව, ගාස්තු පදනම, PDPA කැමැත්ත සහ සේවාදායක අත්සන තහවුරු කරන්න.',
        ta: 'அறிவுறுத்தல் எல்லை, கட்டண அடிப்படை, PDPA ஒப்புதல் & மின் கையொப்பம்.',
      },
      rulesNotes: [
        {
          title: { en: 'Contingency Fee Prohibition', si: 'ප්‍රතිඵල මත ගාස්තු තහනම', ta: 'பங்குக் கட்டணத் தடை' },
          body: {
            en: 'SC Conduct Rules forbid champerty / contingency percentage sharing of court awards.',
            si: 'නඩු තීන්දු මුදලින් ප්‍රතිශතයක් ලෙස නීතිඥ ගාස්තු අය කිරීම තහනම්ය.',
            ta: 'நீதிமன்றத் தொகையில் சதவீதக் கட்டணம் பெறுவது தடை செய்யப்பட்டுள்ளது.',
          },
          statuteRef: 'SC Conduct & Etiquette Rules',
        },
      ],
      fields: [
        {
          key: 'feeStructure',
          type: 'select',
          required: true,
          label: { en: 'Fee Basis', si: 'ගාස්තු වර්ගය', ta: 'கட்டண முறை' },
          options: [
            { value: 'fixed_stage', label: { en: 'Fixed Stage Fee + Appearances', si: 'අදියර ගාස්තු + පෙනී සිටීමේ ගාස්තු', ta: 'நிலை கட்டணம் + ஆஜர் கட்டணம்' } },
            { value: 'hourly_counsel', label: { en: 'Hourly Counsel Consultation + Brief Fee', si: 'පැය ගණන අනුව ගාස්තු', ta: 'மணி நேர கட்டணம்' } },
            { value: 'legal_aid_pro_bono', label: { en: 'Pro Bono / Legal Aid Commission Referral', si: 'නොමිලේ නීති ආධාර', ta: 'சட்ட உதவி' } },
          ],
        },
        {
          key: 'retainerAmountLkr',
          type: 'currencyLkr',
          required: true,
          label: { en: 'Initial Retainer / Brief Fee (LKR)', si: 'ආරම්භක ගාස්තුව (රු.)', ta: 'ஆரம்பக் கட்டணம் (LKR)' },
        },
        {
          key: 'scopeOfInstructions',
          type: 'longText',
          required: true,
          minLength: 12,
          minWords: 3,
          label: { en: 'Agreed Scope of Representation', si: 'එකඟ වූ නියෝජන සීමාව', ta: 'பிரதிநிதித்துவ எல்லை' },
        },
        {
          key: 'clientEngagementSignature',
          type: 'eSignature',
          required: true,
          label: { en: 'Client Electronic Confirmation Signature', si: 'සේවාදායක විද්‍යුත් අත්සන', ta: 'கட்சிக்காரர் மின் கையொப்பம்' },
        },
      ],
      validationChecklist: [
        {
          id: 'retainer_signed',
          label: { en: 'Engagement terms and disbursement budget explained and signed.', si: 'ගාස්තු සහ වියදම් පැහැදිලි කර අත්සන් කර ඇත.', ta: 'கட்டண விவரங்கள் விளக்கப்பட்டு கையொப்பமிடப்பட்டன.' },
        },
      ],
      documents: [
        {
          id: 'engagement_letter_doc',
          docType: 'engagement_letter',
          title: { en: 'Client Letter of Engagement & Retainer', si: 'නීතිඥ සේවා ගිවිසුම් ලිපිය', ta: 'சேவை ஒப்பந்தக் கடிதம்' },
          templateBuilder: (ctx) => {
            const client = getCaseValue(ctx.allStepData, '1.1.clientDetails') as Record<string, string> | undefined;
            return {
              title: `Letter of Engagement & Fee Retainer - ${client?.fullName || ctx.caseTitle}`,
              subtitle: `Matter Ref: ${ctx.caseCode}`,
              content: [
                `LETTER OF ENGAGEMENT & RETAINER TERMS`,
                `Client: ${client?.fullName || '[TO BE CONFIRMED]'} (NIC: ${client?.nic || '[TO BE CONFIRMED]'})`,
                `Matter: ${ctx.caseTitle}`,
                `Fee Basis: ${String(ctx.formData.feeStructure || 'fixed_stage')} | Agreed Retainer: LKR ${Number(ctx.formData.retainerAmountLkr || 0).toLocaleString()}`,
                `Scope of Instructions:\n${String(ctx.formData.scopeOfInstructions || '[TO BE CONFIRMED]')}`,
                `Signed Electronically By: ${String((ctx.formData.clientEngagementSignature as Record<string, string>)?.signedBy || '[Pending Signature]')}`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 4,
      stepKey: 'p1_s4_evidence_master',
      title: { en: 'Step 1.4 - Evidence Vault, e-Evidence Readiness & Witness Register', si: 'පියවර 1.4 - සාක්ෂි සුරක්ෂිතාගාරය සහ සාක්ෂිකරුවන්', ta: 'படி 1.4 - சான்றுப் பெட்டகம் & சாட்சிகள் பட்டியல்' },
      shortTitle: { en: 'Evidence & Chronology Brief', si: 'සාක්ෂි හා කාලානුක්‍රමය', ta: 'சான்று & சாட்சிப் பட்டியல்' },
      purpose: {
        en: 'Inventory primary documents (P1/D1), check originals vs copies, verify Evidence (Special Provisions) Act No. 14 of 1995 readiness for digital evidence, and list witnesses.',
        si: 'මුල් ලේඛන, ඩිජිටල් සාක්ෂි (1995 අංක 14 පනත) සහ CPC 121 සාක්ෂිකරුවන් ලැයිස්තුගත කරන්න.',
        ta: 'மூல ஆவணங்கள், இலத்திரனியல் சான்று சட்டம் 14/1995 & CPC 121 சாட்சிகள் பட்டியல்.',
      },
      rulesNotes: [
        {
          title: { en: 'Electronic Evidence Certification', si: 'ඩිජිටල් සාක්ෂි සහතික කිරීම', ta: 'இலத்திரனியல் சான்று' },
          body: {
            en: 'WhatsApp messages, CCTV, emails, and bank logs require compliance with Evidence (Special Provisions) Act No. 14 of 1995 & Electronic Transactions Act No. 19 of 2006.',
            si: 'WhatsApp/විද්‍යුත් තැපැල් සාක්ෂි සඳහා 1995 අංක 14 පනතේ සහතික අවශ්‍ය වේ.',
            ta: 'டிஜிட்டல் சான்றுகளுக்கு 1995 ஆம் இலக்க 14 சட்ட சான்றிதழ் தேவை.',
          },
          statuteRef: 'Evidence (Special Provisions) Act No. 14 of 1995',
        },
      ],
      fields: [
        {
          key: 'evidenceMatrix',
          type: 'evidenceMatrix',
          required: true,
          label: { en: 'Documentary & Digital Evidence Register', si: 'ලේඛන හා ඩිජිටල් සාක්ෂි ලැයිස්තුව', ta: 'ஆவண & டிஜிட்டல் சான்று பட்டியல்' },
          subFields: [
            { key: 'mark', type: 'text', label: { en: 'Mark (P1 / P2)', si: 'සලකුණ (P1/P2)', ta: 'குறியீடு (P1/P2)' } },
            { key: 'title', type: 'text', label: { en: 'Document Title & Date', si: 'ලේඛනයේ නම සහ දිනය', ta: 'ஆவணத் தலைப்பு & திகதி' } },
            {
              key: 'custody',
              type: 'select',
              label: { en: 'Custody Status', si: 'භාරකාරත්වය', ta: 'பாதுகாப்பு நிலை' },
              options: [
                { value: 'original', label: { en: 'Original in Vault', si: 'මුල් පිටපත සුරක්ෂිතයි', ta: 'மூலப் பிரதி உள்ளது' } },
                { value: 'certified_copy', label: { en: 'Certified Copy', si: 'සහතික කළ පිටපත', ta: 'சான்றளிக்கப்பட்ட பிரதி' } },
                { value: 'digital_s5_affidavit', label: { en: 'Digital (Needs Act 14/1995 Affidavit)', si: 'ඩිජිටල් (1995/14 දිවුරුම අවශ්‍යයි)', ta: 'டிஜிட்டல் (சட்டம் 14/1995)' } },
              ],
            },
            { key: 'proves', type: 'text', label: { en: 'Fact Proved', si: 'ඔප්පු කරන කරුණ', ta: 'நிரூபிக்கும் உண்மை' } },
          ],
        },
        {
          key: 'witnessRegister',
          type: 'repeatable',
          required: true,
          label: { en: 'Proposed Witness List (CPC s. 121 / CCPA)', si: 'සාක්ෂිකරුවන්ගේ ලැයිස්තුව', ta: 'சாட்சிகள் பட்டியல்' },
          subFields: [
            { key: 'fullName', type: 'text', label: { en: 'Witness Full Name', si: 'සම්පූර්ණ නම', ta: 'முழுப் பெயர்' } },
            { key: 'factToProve', type: 'text', label: { en: 'Material Fact to Prove', si: 'ඔප්පු කරන කරුණ', ta: 'நிரூபிக்க வேண்டிய உண்மை' } },
          ],
        },
      ],
      validationChecklist: [
        {
          id: 'originals_checked',
          label: { en: 'Stamp duty and translations (Sworn Translator) reviewed for all listed documents.', si: 'මුද්දර ගාස්තු සහ පරිවර්තන පරීක්ෂා කරන ලදී.', ta: 'முத்திரைக் கட்டணம் & மொழிபெயர்ப்பு சரிபார்க்கப்பட்டது.' },
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 5,
      stepKey: 'p1_s5_prescription_evaluation',
      title: { en: 'Step 1.5 - Legal Evaluation & Deterministic Prescription Audit', si: 'පියවර 1.5 - නීතිමය ඇගයීම සහ කාලාවරෝධ විගණනය', ta: 'படி 1.5 - சட்ட மதிப்பீடு & காலவரையறை தணிக்கை' },
      shortTitle: { en: 'Evaluation & Prescription', si: 'නීතිමය ඇගයීම / කාලාවරෝධය', ta: 'மதிப்பீடு & காலவரையறை' },
      purpose: {
        en: 'Apply fixed Sri Lankan limitation periods (Cap. 68 / IDA / Art. 126 / Appeals) deterministically - never rely on AI guessing for deadlines.',
        si: 'ස්ථිර ශ්‍රී ලංකා කාලාවරෝධ සීමා නීතිමය ගණනය මගින් පරීක්ෂා කරන්න.',
        ta: 'நிலையான இலங்கை காலவரையறைச் சட்டங்களைக் கணக்கிடுங்கள்.',
      },
      rulesNotes: [
        {
          title: { en: 'Mandatory Statutory Limitation Check', si: 'අනිවාර්ය කාලාවරෝධ සීමා', ta: 'கட்டாய காலவரையறை' },
          body: {
            en: 'Land/Mortgage = 10y; Written contract = 6y; Unwritten contract/debt = 3y; Delict = 2y; Labour Tribunal = 6m; FR = 1m (HRCSL tolling); Appeals = 14d Notice / 60d Petition.',
            si: 'ඉඩම් 10y; ලිඛිත ගිවිසුම් 6y; අලිඛිත 3y; සිවිල් වරද 2y; කම්කරු මාස 6; FR මාස 1.',
            ta: 'காணி 10y; எழுத்து ஒப்பந்தம் 6y; வாய்மொழி 3y; சிவில் தீங்கு 2y; தொழில் 6m; FR 1m.',
          },
          statuteRef: 'Prescription Ordinance (Cap. 68) / Art. 126(2) / IDA s. 31B',
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'prescriptionRuleId',
          type: 'select',
          required: true,
          label: { en: 'Applicable Limitation Statute', si: 'අදාළ කාලාවරෝධ නීතිය', ta: 'பொருந்தும் காலவரையறைச் சட்டம்' },
          options: Object.values(PRESCRIPTION_RULES).map((r) => ({
            value: r.id,
            label: { en: `${r.labelEn} (${r.statuteRef} ${r.sectionRef})`, si: r.labelSi, ta: r.labelTa },
          })),
        },
        {
          key: 'accrualDate',
          type: 'date',
          required: true,
          label: { en: 'Cause of Action / Accrual Date', si: 'නඩු නිමිත්ත හටගත් දිනය', ta: 'வழக்கு மூலம் ஏற்பட்ட திகதி' },
        },
        {
          key: 'hrcslTolledDays',
          type: 'number',
          required: false,
          defaultValue: 0,
          label: { en: 'HRCSL Pending Tolling Days (s. 13(1) if applicable)', si: 'HRCSL විමර්ශන කාල දින ගණන (අදාළ නම්)', ta: 'HRCSL நிலுவை நாட்கள்' },
        },
        {
          key: 'causeOfActionElements',
          type: 'longText',
          required: true,
          minLength: 15,
          minWords: 4,
          label: { en: 'Elements of Cause of Action & Legal Theory', si: 'නඩු නිමිත්තේ මූලිකාංග හා නීතිමය පදනම', ta: 'வழக்கு மூலத்தின் கூறுகள் & சட்டக் கோட்பாடு' },
        },
      ],
      validationChecklist: [
        {
          id: 'prescription_verified',
          verifyByLawyerFlag: true,
          label: { en: 'Statutory prescription expiry date verified against Cap. 68 / special Act.', si: 'කාලාවරෝධ අවසන් දිනය පරීක්ෂා කර තහවුරු කරන ලදී.', ta: 'காலவரையறை இறுதித் திகதி சரிபார்க்கப்பட்டது.' },
        },
      ],
      documents: [
        {
          id: 'prescription_eval_memo',
          docType: 'legal_evaluation_memo',
          title: { en: 'Phase 1 Legal Evaluation & Limitation Memo', si: 'නීතිමය ඇගයීම සහ කාලාවරෝධ වාර්තාව', ta: 'சட்ட மதிப்பீடு & காலவரையறை அறிக்கை' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const calc = calculatePrescriptionDeadline({
              ruleId: String(ctx.formData.prescriptionRuleId || 'written_contract'),
              accrualDate: String(ctx.formData.accrualDate || ''),
              tolledDays: Number(ctx.formData.hrcslTolledDays || 0),
            });
            return {
              title: `Legal Evaluation & Limitation Audit - ${ctx.caseTitle}`,
              subtitle: `Matter Ref: ${ctx.caseCode}`,
              content: [
                `PHASE 1 LEGAL EVALUATION & LIMITATION AUDIT`,
                `Cause of Action Rule: ${calc ? `${calc.statuteRef} (${calc.sectionRef})` : String(ctx.formData.prescriptionRuleId || '[TO BE CONFIRMED]')}`,
                `Accrual Date: ${String(ctx.formData.accrualDate || '[TO BE CONFIRMED]')}`,
                `Calculated Expiry Date: ${calc ? `${calc.expiryDate} (${calc.isExpired ? 'TIME-BARRED / EXPIRED' : `${calc.daysRemaining} days remaining`})` : '[Enter Accrual Date]'}`,
                `Legal Analysis:\n${String(ctx.formData.causeOfActionElements || '[TO BE CONFIRMED]')}`,
                `Notice: ${calc?.advisoryEn || 'Verify any disability or acknowledgement interruptions under Cap. 68.'}`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 6,
      stepKey: 'p1_s6_mediation_screening',
      title: { en: 'Step 1.6 - Mandatory Mediation Screening & Non-Settlement Certificate', si: 'පියවර 1.6 - අනිවාර්ය සමථ මණ්ඩල පරීක්ෂාව', ta: 'படி 1.6 - கட்டாய சமரச சபை சரிபார்ப்பு' },
      shortTitle: { en: 'Mediation Screening', si: 'සමථ මණ්ඩල පරීක්ෂාව', ta: 'சமரச சபை சரிபார்ப்பு' },
      purpose: {
        en: 'Screen monetary claims <= LKR 1,000,000 under Mediation Boards Act No. 72 of 1988, record exemptions, or launch ADR Desk Community Mediation.',
        si: 'රු. 1,000,000ට අඩු ඉල්ලීම් සඳහා සමථ මණ්ඩල අවශ්‍යතාව හෝ ව්‍යතිරේක පරීක්ෂා කරන්න.',
        ta: 'ரூ. 1,000,000 க்கு உட்பட்ட கோரிக்கைகளுக்கான சமரச சபை சரிபார்ப்பு.',
      },
      rulesNotes: [
        {
          title: { en: 'LKR 1,000,000 Mandatory Threshold', si: 'රු. 1,000,000 අනිවාර්ය සීමාව', ta: 'ரூ. 1,000,000 கட்டாய எல்லை' },
          body: {
            en: 'A District Court or Small Claims Court action <= LKR 1,000,000 is barred without a Certificate of Non-Settlement unless exempt (Urgent Injunction, Third Schedule, Matrimonial, State defendant).',
            si: 'නොවිසඳුණු සහතිකයක් නොමැතිව රු. 1,000,000ට අඩු සිවිල් නඩු ගොනු කළ නොහැක (ව්‍යතිරේක හැර).',
            ta: 'விதிவிலக்கு இன்றி தீர்வற்ற சான்றிதழ் இல்லாமல் ரூ. 1,000,000 வழக்கு தாக்கல் செய்ய முடியாது.',
          },
          statuteRef: 'Mediation Boards Act No. 72 of 1988 (2024 Amendment)',
        },
      ],
      fields: [
        {
          key: 'claimValueLkr',
          type: 'currencyLkr',
          required: true,
          label: { en: 'Total Monetary Claim Value (LKR)', si: 'මුළු ඉල්ලුම් වටිනාකම (රු.)', ta: 'மொத்த கோரிக்கை மதிப்பு (LKR)' },
        },
        {
          key: 'mediationStatus',
          type: 'select',
          required: true,
          label: { en: 'Mediation Screening Result', si: 'සමථ මණ්ඩල තත්ත්වය', ta: 'சமரச சபை நிலை' },
          options: [
            { value: 'exempt_above_1m', label: { en: 'Exempt - Claim Exceeds LKR 1,000,000', si: 'නිදහස් - රු. 1,000,000 ඉක්මවයි', ta: 'விலக்கு - ரூ. 1,000,000 க்கு மேல்' } },
            { value: 'exempt_statute', label: { en: 'Exempt - Urgent Injunction / State / Third Schedule', si: 'නිදහස් - හදිසි වාරණ / රජය / 3වන උපලේඛනය', ta: 'விலக்கு - தடையாணை / அரசு / 3ம் அட்டவணை' } },
            { value: 'cert_obtained', label: { en: 'Certificate of Non-Settlement Obtained', si: 'නොවිසඳුණු සහතිකය ලබා ඇත', ta: 'தீர்வற்ற சான்றிதழ் பெறப்பட்டது' } },
            { value: 'refer_to_adr', label: { en: 'Pending - Refer to ADR Desk Module 1', si: 'ADR මැදිරියට යොමු කරන්න', ta: 'ADR பிரிவுக்கு அனுப்பவும்' } },
          ],
        },
        {
          key: 'nonSettlementCertificateFile',
          type: 'fileUpload',
          accept: '.pdf,image/*',
          visibleWhen: { field: 'mediationStatus', equals: 'cert_obtained' },
          label: { en: 'Upload Certificate of Non-Settlement Metadata', si: 'නොවිසඳුණු සහතික ගොනුව', ta: 'தீர்வற்ற சான்றிதழ் பதிவேற்றம்' },
        },
      ],
      validationChecklist: [
        {
          id: 'mediation_screened',
          label: { en: 'Mandatory mediation requirement or statutory exemption verified.', si: 'සමථ මණ්ඩල අවශ්‍යතාව හෝ නිදහස් වීම තහවුරුයි.', ta: 'சமரச தேவை அல்லது விலக்கு சரிபார்க்கப்பட்டது.' },
        },
      ],
    },
    {
      phaseNumber: 1,
      stepNumber: 7,
      stepKey: 'p1_s7_demand_sec461',
      title: { en: 'Step 1.7 - Letter of Demand & CPC s. 461 State Notice Gate', si: 'පියවර 1.7 - එන්තරවාසිය සහ CPC 461 රාජ්‍ය නොතීසිය', ta: 'படி 1.7 - கோரிக்கை கடிதம் & CPC 461 அரசு அறிவிப்பு' },
      shortTitle: { en: 'Demand & CPC s.461 Notice', si: 'එන්තරවාසි / CPC 461', ta: 'கோரிக்கை & CPC 461' },
      purpose: {
        en: 'Draft formal Letter of Demand (Registered Post AD) and calculate mandatory 1 calendar month + 1 day waiting period under CPC s. 461 when suing the Attorney-General or a public officer.',
        si: 'ලියාපදිංචි තැපැල් එන්තරවාසිය සකස් කර, රජයට/නිලධාරීන්ට එරෙහි නඩු සඳහා CPC 461 මාස 1 + දින 1 ගණනය කරන්න.',
        ta: 'பதிவுத் தபால் கோரிக்கை கடிதம் & அரசுக்கு எதிரான CPC 461 1 மாதம் + 1 நாள் கணக்கீடு.',
      },
      rulesNotes: [
        {
          title: { en: 'Strict CPC s. 461 One-Month Rule', si: 'CPC 461 දැඩි මාස 1 රීතිය', ta: 'CPC 461 கடுமையான 1 மாத விதி' },
          body: {
            en: 'Filing a plaint against the Attorney-General or a public officer before expiration of one full calendar month from written notice delivery causes fatal dismissal.',
            si: 'ලිඛිත නොතීසිය භාර දී සම්පූර්ණ මාසයක් ගතවීමට පෙර රජයට එරෙහිව නඩු පැවරීම නඩුව ප්‍රතික්ෂේප වීමට හේතු වේ.',
            ta: 'அறிவிப்பு வழங்கி 1 முழு மாதம் முடியும் முன் அரசுக்கு எதிராக வழக்குத் தொடர்ந்தால் தள்ளுபடியாகும்.',
          },
          statuteRef: 'Civil Procedure Code (Cap. 101) s. 461',
        },
      ],
      fields: [
        {
          key: 'involvesStateOrPublicOfficer',
          type: 'radio',
          required: true,
          defaultValue: 'no',
          label: { en: 'Is the Attorney-General or any Public Officer a Defendant?', si: 'නීතිපති හෝ රාජ්‍ය නිලධාරියෙකු විත්තිකරුද?', ta: 'சட்டமா அதிபர் அல்லது பொது அலுவலர் பிரதிவாதியா?' },
          options: [
            { value: 'no', label: { en: 'No - Private Party Demand', si: 'නැත - පෞද්ගලික පාර්ශ්වයකි', ta: 'இல்லை - தனிநபர்/நிறுவனம்' } },
            { value: 'yes', label: { en: 'Yes - CPC s. 461 Mandatory 1-Month Notice Required', si: 'ඔව් - CPC 461 නොතීසිය අනිවාර්යයි', ta: 'ஆம் - CPC 461 கட்டாய 1 மாத அறிவிப்பு' } },
          ],
        },
        {
          key: 'sec461NoticeDate',
          type: 'date',
          required: true,
          visibleWhen: { field: 'involvesStateOrPublicOfficer', equals: 'yes' },
          label: { en: 'Date s. 461 Notice Delivered to AG / Public Officer', si: '461 නොතීසිය භාර දුන් දිනය', ta: 'பிரிவு 461 அறிவிப்பு வழங்கிய திகதி' },
        },
        {
          key: 'demandCureDays',
          type: 'number',
          required: true,
          defaultValue: 14,
          label: { en: 'Letter of Demand Cure Window (Days)', si: 'එන්තරවාසි සහන කාලය (දින)', ta: 'கோரிக்கை அவகாசம் (நாட்கள்)' },
        },
        {
          key: 'reliefDemanded',
          type: 'longText',
          required: true,
          minLength: 10,
          minWords: 3,
          label: { en: 'Specific Sum / Action Demanded', si: 'ඉල්ලා සිටින මුදල / සහනය', ta: 'கோரப்படும் தொகை / நிவாரணம்' },
        },
      ],
      validationChecklist: [
        {
          id: 'demand_ready',
          label: { en: 'Demand / CPC s. 461 notice particulars verified for Registered Post (AD) dispatch.', si: 'ලියාපදිංචි තැපැල් (AD) සඳහා නොතීසිය පරීක්ෂා කරන ලදී.', ta: 'பதிவுத் தபால் அறிவிப்பு சரிபார்க்கப்பட்டது.' },
        },
      ],
      documents: [
        {
          id: 'demand_or_461_doc',
          docType: 'demand_notice',
          title: { en: 'Letter of Demand / CPC s. 461 Statutory Notice', si: 'එන්තරවාසිය / CPC 461 ව්‍යවස්ථාපිත නොතීසිය', ta: 'கோரிக்கை கடிதம் / CPC 461 அறிவிப்பு' },
          templateBuilder: (ctx) => {
            const client = getCaseValue(ctx.allStepData, '1.1.clientDetails') as Record<string, string> | undefined;
            const opp = getCaseValue(ctx.allStepData, '1.2.opponentDetails') as Record<string, string> | undefined;
            const s461 =
              ctx.formData.involvesStateOrPublicOfficer === 'yes'
                ? calculateCpc461EarliestFilingDate(String(ctx.formData.sec461NoticeDate || ''))
                : null;
            return {
              title:
                ctx.formData.involvesStateOrPublicOfficer === 'yes'
                  ? `Notice Under Section 461 of the Civil Procedure Code - ${ctx.caseTitle}`
                  : `Registered Letter of Demand - ${ctx.caseTitle}`,
              subtitle: `Ref: ${ctx.caseCode} | Registered Post (AD)`,
              content: [
                `BY REGISTERED POST (ADVICE OF DELIVERY)`,
                `TO: ${opp?.fullName || '[Respondent / Attorney-General]'}, ${opp?.address || '[Address]'}`,
                `FROM (Instructed by): ${client?.fullName || '[Client]'}, ${client?.address || '[Address]'}`,
                s461
                  ? `STATUTORY CPC s. 461 CALENDAR:\nNotice Delivery Date: ${s461.noticeServedDate}\nOne Month Expiry: ${s461.monthExpiryDate}\nEarliest Lawful Court Filing Date: ${s461.earliestFilingDate}`
                  : `CURE DEADLINE: ${String(ctx.formData.demandCureDays || 14)} days from receipt of this Letter of Demand.`,
                `STATEMENT OF CAUSE & DEMAND:\n${String(ctx.formData.reliefDemanded || '[TO BE CONFIRMED]')}`,
                `Take notice that failing compliance within the statutory/cure period, our client has instructed us to institute legal proceedings holding you liable for principal, legal interest, and taxed costs.`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
