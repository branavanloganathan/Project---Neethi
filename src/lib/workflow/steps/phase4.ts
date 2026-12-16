import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_4_DEF: PhaseDefinition = {
  phaseNumber: 4,
  title: {
    en: 'Phase 4 - Filing, Service, Pleadings Close & Pre-Trial (CPC Ch. XA)',
    si: 'අදියර 4 - සිතාසි භාර දීම, උත්තර හා පූර්ව-නඩු විභාග සම්මන්ත්‍රණය (Ch. XA) [Phase 4]',
    ta: 'கட்டம் 4 - சம்மன், பதில் & முன்-விசாரணை மாநாடு (Ch. XA) [Phase 4]',
  },
  shortTitle: { en: '4. Service & Pre-Trial', si: '4. සිතාසි හා පූර්ව විභාග', ta: '4. சம்மன் & முன்-விசாரணை' },
  description: {
    en: 'Record Registry Case Number & filing date, track summons/substituted service, Answer & Claim in Reconvention, s. 86 ex-parte default & purge, replication, and Pre-Trial Admissions & Issues.',
    si: 'නඩු අංකය, සිතාසි භාර දීම, උත්තරය, ඒකපාර්ශ්වික තීන්දු (s. 86), ප්‍රතිඋත්තරය සහ පූර්ව විභාග විවාදාංශ වාර්තා කරන්න.',
    ta: 'வழக்கு எண், சம்மன், பதில், பிரிவு 86 தவறுகை & முன்-விசாரணை சிக்கல்கள் பதிவு.',
  },
  steps: [
    {
      phaseNumber: 4,
      stepNumber: 1,
      stepKey: 'p4_s1_summons_service',
      title: { en: 'Step 4.1 - Case Number Registration, Summons & Service Log', si: 'පියවර 4.1 - නඩු අංකය, සිතාසි නිකුත් කිරීම හා භාර දීම', ta: 'படி 4.1 - வழக்கு எண், சம்மன் வெளியீடு & சேவை' },
      shortTitle: { en: 'Summons & Service', si: 'සිතාසි භාර දීම', ta: 'சம்மன் சேவை' },
      purpose: {
        en: 'Enter official Registry Case Number and date filed, select Plaintiff or Defendant role, and log personal or substituted service (registered post / affixing).',
        si: 'නිල නඩු අංකය, ගොනු කළ දිනය සහ සිතාසි භාර දීමේ ක්‍රමය සටහන් කරන්න.',
        ta: 'அதிகாரப்பூர்வ வழக்கு எண், திகதி & சம்மன் சேவை முறையைப் பதிவு செய்க.',
      },
      rulesNotes: [
        {
          title: { en: 'Substituted Service Gate (CPC ss. 60-61)', si: 'ආදේශක සිතාසි භාර දීම (CPC 60-61)', ta: 'மாற்றுச் சம்மன் (CPC 60-61)' },
          body: {
            en: 'Fiscal must report unsuccessful personal service attempts before moving Court for substituted service (Registered Post + affixing at last known residence).',
            si: 'පුද්ගලිකව සිතාසි භාර දීමට නොහැකි වූ බව පිස්කල් වාර්තා කළ පසු ආදේශක සිතාසි ඉල්ලිය හැක.',
            ta: 'நேரடி சம்மன் தோல்வியடைந்த பின் மாற்றுச் சம்மன் கோர வேண்டும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 59-71',
        },
      ],
      fields: [
        { key: 'courtCaseNumber', type: 'text', required: true, minLength: 3, minWords: 1, label: { en: 'Official Court Case Number (e.g. DMR/0142/2026)', si: 'නිල අධිකරණ නඩු අංකය', ta: 'அதிகாரப்பூர்வ வழக்கு எண்' } },
        { key: 'dateFiled', type: 'date', required: true, label: { en: 'Date Plaint / Petition Filed', si: 'පැමිණිල්ල ගොනු කළ දිනය', ta: 'வழக்குத் தாக்கல் திகதி' } },
        {
          key: 'clientRoleSide',
          type: 'radio',
          required: true,
          defaultValue: 'plaintiff',
          label: { en: 'Role in Proceedings', si: 'නඩුවේ පාර්ශ්වය', ta: 'வழக்குத் தரப்பு' },
          options: [
            { value: 'plaintiff', label: { en: 'Plaintiff / Petitioner / Prosecution', si: 'පැමිණිලිකරු / පෙත්සම්කරු', ta: 'வாதி / மனுதாரர்' } },
            { value: 'defendant', label: { en: 'Defendant / Respondent / Accused', si: 'විත්තිකරු / වගඋත්තරකරු', ta: 'பிரதிவாதி / எதிர்மனுதாரர்' } },
          ],
        },
        {
          key: 'serviceMethod',
          type: 'select',
          required: true,
          label: { en: 'Summons Service Status', si: 'සිතාසි භාර දීමේ තත්ත්වය', ta: 'சம்மன் சேவை நிலை' },
          options: [
            { value: 'personal_fiscal', label: { en: 'Personal Service via Fiscal Completed', si: 'පිස්කල් මගින් පුද්ගලිකව භාර දී ඇත', ta: 'நேரடி சேவை முடிந்தது' } },
            { value: 'registered_post_ad', label: { en: 'Registered Post (AD) Service Completed', si: 'ලියාපදිංචි තැපැල් (AD) මගින් භාර දී ඇත', ta: 'பதிவுத் தபால் (AD) சேவை' } },
            { value: 'substituted_service', label: { en: 'Substituted Service Ordered (CPC s. 60)', si: 'ආදේශක සිතාසි (CPC 60)', ta: 'மாற்றுச் சம்மன் (CPC 60)' } },
            { value: 'appearance_entered', label: { en: 'Defendant Entered Appearance via Proxy', si: 'විත්තිකරු පෙරකලාසියක් ගොනු කර ඇත', ta: 'பிரதிவாதி பதிலாள் பத்திரம் தாக்கல்' } },
          ],
        },
        { key: 'summonsReturnableDate', type: 'date', required: true, label: { en: 'Summons Returnable / Calling Date', si: 'සිතාසි කැඳවන දිනය', ta: 'சம்மன் அழைப்புத் திகதி' } },
      ],
      validationChecklist: [
        { id: 'case_no_logged', label: { en: 'Case Number and Summons returnable date verified.', si: 'නඩු අංකය සහ සිතාසි දිනය තහවුරුයි.', ta: 'வழக்கு எண் மற்றும் திகதி சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 4,
      stepNumber: 2,
      stepKey: 'p4_s2_answer_reconvention',
      title: { en: 'Step 4.2 - Answer, Defences & Claim in Reconvention (CPC ss. 72-78)', si: 'පියවර 4.2 - විත්ති උත්තරය සහ හරස් ඉල්ලීම (CPC 72-78)', ta: 'படி 4.2 - பதில் & எதிர் கோரிக்கை (CPC 72-78)' },
      shortTitle: { en: 'Answer & Reconvention', si: 'උත්තරය / හරස් ඉල්ලීම', ta: 'பதில் & எதிர் கோரிக்கை' },
      purpose: { en: 'Record date Answer was filed, specific denials / preliminary objections (jurisdiction, prescription, res judicata), and any Claim in Reconvention.', si: 'විත්ති උත්තරය, මූලික විරෝධතා සහ හරස් ඉල්ලීම් වාර්තා කරන්න.', ta: 'பதில், முதற்கட்ட ஆட்சேபனைகள் & எதிர் கோரிக்கையைப் பதிவு செய்க.' },
      rulesNotes: [
        {
          title: { en: 'Specific Denial Rule (CPC s. 75)', si: 'නිශ්චිත ප්‍රතික්ෂේප කිරීමේ රීතිය', ta: 'குறிப்பிட்ட மறுப்பு விதி' },
          body: {
            en: 'General evasive denials are treated as admissions under CPC s. 75; plead prescription, estoppel, and lack of jurisdiction expressly.',
            si: 'පැමිණිල්ලේ කරුණු නිශ්චිතව ප්‍රතික්ෂේප නොකළහොත් පිළිගැනීම් ලෙස සැලකේ.',
            ta: 'குறிப்பாக மறுக்காத உண்மைகள் ஒப்புக்கொள்ளப்பட்டதாகக் கருதப்படும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 72-78',
        },
      ],
      fields: [
        { key: 'answerFiledDate', type: 'date', required: false, label: { en: 'Date Answer / Objections Filed', si: 'උත්තරය ගොනු කළ දිනය', ta: 'பதில் தாக்கல் திகதி' } },
        { key: 'preliminaryObjections', type: 'longText', required: true, minLength: 8, minWords: 2, label: { en: 'Summary of Answer Defences / Preliminary Objections', si: 'විත්තියේ හෝ මූලික විරෝධතා සාරාංශය', ta: 'எதிர்வாத & முதற்கட்ட ஆட்சேபனை சுருக்கம்' } },
        { key: 'hasReconvention', type: 'checkbox', label: { en: 'Defendant Pleads Claim in Reconvention (Counterclaim)', si: 'හරස් ඉල්ලීමක් (Reconvention) ඉදිරිපත් කර ඇත', ta: 'எதிர் கோரிக்கை (Reconvention) உள்ளது' } },
        { key: 'reconventionAmountLkr', type: 'currencyLkr', visibleWhen: { field: 'hasReconvention', truthy: true }, label: { en: 'Reconvention Claim Value (LKR)', si: 'හරස් ඉල්ලුම් මුදල (රු.)', ta: 'எதிர் கோரிக்கை மதிப்பு (LKR)' } },
      ],
      validationChecklist: [
        { id: 'answer_logged', label: { en: 'Answer / Objection pleadings logged.', si: 'විත්ති උත්තර තොරතුරු වාර්තා කරන ලදී.', ta: 'பதில் விவரங்கள் பதிவு செய்யப்பட்டன.' } },
      ],
    },
    {
      phaseNumber: 4,
      stepNumber: 3,
      stepKey: 'p4_s3_default_vacate',
      title: { en: 'Step 4.3 - Ex-Parte Default & s. 86 Purge Application Check', si: 'පියවර 4.3 - ඒකපාර්ශ්වික නඩු තීන්දු හා s. 86 අවලංගු කිරීම', ta: 'படி 4.3 - ஒருதலைப்பட்ச தவறுகை & பிரிவு 86 ரத்து' },
      shortTitle: { en: 'Default & s.86 Purge', si: 'ඒකපාර්ශ්වික / s.86', ta: 'தவறுகை & s.86' },
      purpose: { en: 'Track default of appearance / Answer, Ex-Parte trial fixing (CPC s. 85), or 14-day s. 86 application to purge default.', si: 'ඒකපාර්ශ්වික නඩු විභාග හෝ දින 14ක s. 86 පෙත්සම් පරීක්ෂා කරන්න.', ta: 'ஒருதலைப்பட்ச விசாரணை அல்லது 14 நாள் பிரிவு 86 மனு சரிபார்ப்பு.' },
      rulesNotes: [
        {
          title: { en: 'Strict 14-Day s. 86 Window', si: 'දින 14 සීමාව (CPC 86)', ta: '14 நாள் எல்லை (CPC 86)' },
          body: {
            en: 'Defendant must apply under CPC s. 86(2) within 14 days of service of the ex-parte decree showing reasonable grounds for default.',
            si: 'ඒකපාර්ශ්වික තීන්දුව භාර දී දින 14ක් ඇතුළත සාධාරණ හේතු දක්වා අයදුම් කළ යුතුය.',
            ta: 'ஒருதலைப்பட்ச தீர்ப்பாணை கிடைத்த 14 நாட்களுக்குள் விண்ணப்பிக்க வேண்டும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 84-86',
        },
      ],
      fields: [
        {
          key: 'defaultStatus',
          type: 'select',
          required: true,
          defaultValue: 'contested_inter_partes',
          label: { en: 'Default / Ex-Parte Status', si: 'ඒකපාර්ශ්වික තත්ත්වය', ta: 'தவறுகை நிலை' },
          options: [
            { value: 'contested_inter_partes', label: { en: 'Inter Partes (Both Parties Active - No Default)', si: 'දෙපාර්ශ්වයම පෙනී සිටී', ta: 'இரு தரப்பும் ஆஜர்' } },
            { value: 'ex_parte_plaintiff', label: { en: 'Defendant in Default - Ex-Parte Inquiry Fixed (s. 85)', si: 'විත්තිකරු නොපැමිණි බැවින් ඒකපාර්ශ්වික විභාගය', ta: 'பிரதிவாதி ஆஜராகவில்லை - ஒருதலைப்பட்சம்' } },
            { value: 'sec86_purge_filed', label: { en: 's. 86 Application Filed to Purge Ex-Parte Decree (14d Check)', si: 's. 86 අවලංගු කිරීමේ පෙත්සම ගොනු කර ඇත', ta: 'பிரிவு 86 ரத்து மனு தாக்கல்' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'default_checked', label: { en: 'Default / s. 86 status recorded.', si: 'ඒකපාර්ශ්වික තත්ත්වය සටහන් කරන ලදී.', ta: 'தவறுகை நிலை பதிவு செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 4,
      stepNumber: 4,
      stepKey: 'p4_s4_replication_close',
      title: { en: 'Step 4.4 - Replication, Amendments (s. 93) & Close of Pleadings', si: 'පියවර 4.4 - ප්‍රතිඋත්තරය, සංශෝධන (s. 93) හා උත්තර බැඳීම අවසන් කිරීම', ta: 'படி 4.4 - மறுமொழி, திருத்தங்கள் (s. 93) & வாதப் பத்திர முடிவு' },
      shortTitle: { en: 'Replication & Close', si: 'ප්‍රතිඋත්තර හා අවසානය', ta: 'மறுமொழி & முடிவு' },
      purpose: { en: 'File Replication to any Claim in Reconvention (CPC s. 79), check pre-trial amendments (s. 93), and confirm s. 121 witness/document lists.', si: 'හරස් ඉල්ලීමට ප්‍රතිඋත්තරය සහ CPC 121 ලැයිස්තු තහවුරු කරන්න.', ta: 'எதிர் கோரிக்கைக்கு மறுமொழி & CPC 121 பட்டியல் உறுதிப்படுத்தல்.' },
      rulesNotes: [
        {
          title: { en: 'CPC s. 121 Pre-Trial Lists', si: 'CPC 121 ලැයිස්තු ගොනු කිරීම', ta: 'CPC 121 பட்டியல் தாக்கல்' },
          body: {
            en: 'Witness lists and Document lists under CPC s. 121 must be filed at least 15 days before trial date (subject to Ch. XA pre-trial timetable) or leave of Court under s. 175 is required.',
            si: 'CPC 121 යටතේ සාක්ෂි සහ ලේඛන ලැයිස්තු නියමිත කාලයට පෙර ගොනු කළ යුතුය.',
            ta: 'CPC 121 சாட்சி & ஆவணப் பட்டியல்கள் விசாரணைக்கு முன் தாக்கல் செய்யப்பட வேண்டும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 79, 93, 121, 175',
        },
      ],
      fields: [
        { key: 'replicationFiled', type: 'checkbox', label: { en: 'Replication to Reconvention / Close of Pleadings Recorded', si: 'ප්‍රතිඋත්තර ගොනු කර / උත්තර බැඳීම අවසන් කර ඇත', ta: 'மறுமொழி / வாதப் பத்திரம் முடிவடைந்தது' } },
        { key: 'sec121ListsFiledDate', type: 'date', required: true, label: { en: 'Date CPC s. 121 Witness & Document Lists Filed', si: 'CPC 121 ලැයිස්තු ගොනු කළ දිනය', ta: 'CPC 121 பட்டியல் தாக்கல் திகதி' } },
      ],
      validationChecklist: [
        { id: 'pleadings_closed', label: { en: 'Pleadings closed and s. 121 lists filed.', si: 'උත්තර බැඳීම අවසන් කර ඇත.', ta: 'வாதப் பத்திரங்கள் முடிவடைந்தன.' } },
      ],
    },
    {
      phaseNumber: 4,
      stepNumber: 5,
      stepKey: 'p4_s5_pretrial_issues',
      title: { en: 'Step 4.5 - Pre-Trial Conference (CPC Ch. XA) & Settled Admissions/Issues', si: 'පියවර 4.5 - පූර්ව-නඩු විභාග සම්මන්ත්‍රණය (Ch. XA) හා විවාදාංශ', ta: 'படி 4.5 - முன்-விசாரணை மாநாடு (Ch. XA) & தீர்மானிக்கப்பட்ட சிக்கல்கள்' },
      shortTitle: { en: 'Pre-Trial Issues Sheet', si: 'පූර්ව-විභාග විවාදාංශ', ta: 'முன்-விசாரணை சிக்கல்கள்' },
      purpose: { en: 'Draft Pre-Trial Admissions and numbered Issues (CPC s. 146 & Ch. XA) and verify Readiness for Trial & Simulation.', si: 'පිළිගැනීම් සහ අංකිත විවාදාංශ (CPC 146) සකස් කරන්න.', ta: 'ஒப்புதல்கள் மற்றும் எண்ணிடப்பட்ட சிக்கல்களை (CPC 146) தயாரிக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Issues Frame the Trial (CPC s. 146)', si: 'විවාදාංශ නඩු විභාගය සීමා කරයි', ta: 'சிக்கல்களே விசாரணையைத் தீர்மானிக்கும்' },
          body: {
            en: 'Once Issues are settled at Pre-Trial / Trial commencement, evidence outside settled Issues is inadmissible without formal amendment.',
            si: 'විවාදාංශ ස්ථිර කළ පසු ඉන් බැහැර සාක්ෂි ඉදිරිපත් කළ නොහැක.',
            ta: 'சிக்கல்கள் நிர்ணயிக்கப்பட்ட பின் அதற்கு அப்பாற்பட்ட சான்றுகள் ஏற்கப்படாது.',
          },
          statuteRef: 'Civil Procedure Code Ch. XA & s. 146',
        },
      ],
      fields: [
        {
          key: 'admissionsList',
          type: 'repeatable',
          required: true,
          label: { en: 'Recorded Pre-Trial Admissions', si: 'පූර්ව-විභාග පිළිගැනීම්', ta: 'முன்-விசாரணை ஒப்புதல்கள்' },
          subFields: [
            { key: 'admissionNo', type: 'text', label: { en: 'Admission No.', si: 'අංකය', ta: 'எண்' } },
            { key: 'fact', type: 'text', label: { en: 'Admitted Fact / Document', si: 'පිළිගත් කරුණ', ta: 'ஒப்புக்கொள்ளப்பட்ட உண்மை' } },
          ],
        },
        {
          key: 'settledIssues',
          type: 'repeatable',
          required: true,
          label: { en: 'Proposed / Settled Trial Issues (Plaintiff & Defendant)', si: 'අංකිත නඩු විවාදාංශ (Issues)', ta: 'வழக்குச் சிக்கல்கள் (Issues)' },
          subFields: [
            { key: 'issueNo', type: 'text', label: { en: 'Issue #', si: 'විවාදාංශ අංකය', ta: 'சிக்கல் #' } },
            { key: 'question', type: 'text', label: { en: 'Framed Issue Question', si: 'විවාදාංශ ප්‍රශ්නය', ta: 'சிக்கல் கேள்வி' } },
            {
              key: 'burdenOn',
              type: 'select',
              label: { en: 'Burden of Proof', si: 'ඔප්පු කිරීමේ භාරය', ta: 'நிரூபணப் பொறுப்பு' },
              options: [
                { value: 'plaintiff', label: { en: 'Plaintiff / Petitioner', si: 'පැමිණිලිකරු', ta: 'வாதி' } },
                { value: 'defendant', label: { en: 'Defendant / Respondent', si: 'විත්තිකරු', ta: 'பிரதிவாதி' } },
              ],
            },
          ],
        },
      ],
      validationChecklist: [
        { id: 'issues_settled', label: { en: 'Pre-trial admissions and numbered issues settled.', si: 'පූර්ව-විභාග පිළිගැනීම් සහ විවාදාංශ ස්ථිර කරන ලදී.', ta: 'ஒப்புதல்கள் மற்றும் சிக்கல்கள் இறுதி செய்யப்பட்டன.' } },
      ],
      documents: [
        {
          id: 'pretrial_issues_sheet',
          docType: 'pretrial_issues_sheet',
          title: { en: 'Phase 4 Pre-Trial Admissions & Settled Issues Sheet', si: 'පූර්ව-විභාග පිළිගැනීම් හා විවාදාංශ පත්‍රිකාව', ta: 'முன்-விசாரணை ஒப்புதல் & சிக்கல் தாள்' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const caseNo = String(getCaseValue(ctx.allStepData, '4.1.courtCaseNumber') || '[TO BE CONFIRMED]');
            const adm = Array.isArray(ctx.formData.admissionsList)
              ? ctx.formData.admissionsList.map((a: Record<string, unknown>, i: number) => `${a.admissionNo || i + 1}. ${a.fact || ''}`).join('\n')
              : '[None Recorded]';
            const iss = Array.isArray(ctx.formData.settledIssues)
              ? ctx.formData.settledIssues.map((s: Record<string, unknown>, i: number) => `${s.issueNo || i + 1}. ${s.question || ''} [Burden: ${s.burdenOn || 'Plaintiff'}]`).join('\n')
              : '[TO BE CONFIRMED]';
            return {
              title: `PRE-TRIAL ADMISSIONS & ISSUES - ${caseNo}`,
              subtitle: `Matter: ${ctx.caseTitle} (${ctx.caseCode})`,
              content: [`CASE NO.: ${caseNo}`, `ADMISSIONS RECORDED:\n${adm}`, `SETTLED ISSUES (CPC Ch. XA / s. 146):\n${iss}`].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
