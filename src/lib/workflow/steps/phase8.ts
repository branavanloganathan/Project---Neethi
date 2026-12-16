import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_8_DEF: PhaseDefinition = {
  phaseNumber: 8,
  title: {
    en: 'Phase 8 - Foreign Judgments, Arbitral Awards & Prerogative Writ Enforcement',
    si: 'අදියර 8 - විදේශීය තීන්දු, බේරුම්කරණ තීරණ හා රිට් ආඥා ක්‍රියාත්මක කිරීම [Phase 8]',
    ta: 'கட்டம் 8 - வெளிநாட்டுத் தீர்ப்புகள், நடுவர் தீர்ப்புகள் & நீதிப்பேராணை நிறைவேற்றல் [Phase 8]',
  },
  shortTitle: { en: '8. Special Enforcement', si: '8. විශේෂ බලාත්මක කිරීම්', ta: '8. சிறப்பு நிறைவேற்றல்' },
  description: {
    en: 'Enforce Reciprocal vs Common-Law Foreign Judgments, High Court / CHC Arbitral Award applications (linked with ADR Desk Module 4), and Prerogative Writ compliance (Arts. 140 / 154P).',
    si: 'විදේශීය තීන්දු ලියාපදිංචිය, බේරුම්කරණ තීරණ (ADR 4 හා සම්බන්ධ) හා රිට් ආඥා බලාත්මක කිරීම.',
    ta: 'வெளிநாட்டுத் தீர்ப்புகள், நடுவர் தீர்ப்புகள் (ADR 4) & நீதிப்பேராணை நிறைவேற்றல்.',
  },
  steps: [
    {
      phaseNumber: 8,
      stepNumber: 1,
      stepKey: 'p8_s1_foreign_judgments',
      title: { en: 'Step 8.1 - Foreign Judgments Enforcement (Reciprocal Ordinance vs Common Law)', si: 'පියවර 8.1 - විදේශීය අධිකරණ තීන්දු බලාත්මක කිරීම', ta: 'படி 8.1 - வெளிநாட்டு நீதிமன்றத் தீர்ப்புகள் நிறைவேற்றல்' },
      shortTitle: { en: 'Foreign Judgments', si: 'විදේශීය තීන්දු', ta: 'வெளிநாட்டுத் தீர்ப்புகள்' },
      purpose: { en: 'Determine whether originating country falls under Reciprocal Enforcement of Judgments Ordinance No. 41 of 1921 (12 months registration) or requires a fresh common-law action in Sri Lanka.', si: '1921 අංක 41 ආඥාපනත යටතේ ලියාපදිංචිය හෝ නව සිවිල් නඩු පැවරීම තෝරන්න.', ta: 'பரஸ்பர நிறைவேற்றல் கட்டளைச் சட்டம் 41/1921 அல்லது புதிய வழக்கா எனத் தீர்மானிக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Reciprocal vs Non-Reciprocal Track', si: 'අන්‍යෝන්‍ය රටවල් සහ පොදු නීති ක්‍රමය', ta: 'பரஸ்பர நாடுகள் vs பொதுச் சட்டம்' },
          body: {
            en: 'Superior Court money judgments from reciprocating Commonwealth jurisdictions may register in Colombo District Court / High Court within 12 months under Ordinance No. 41 of 1921; non-reciprocating judgments require fresh action on the foreign judgment.',
            si: 'අන්‍යෝන්‍ය රටවල මුදල් තීන්දු මාස 12කින් ලියාපදිංචි කළ හැක; අනෙකුත් රටවල් සඳහා නව නඩුවක් පැවරිය යුතුය.',
            ta: 'பரஸ்பர நாடுகளின் பணத் தீர்ப்புகளை 12 மாதத்தில் பதிவு செய்யலாம்; பிற நாடுகளுக்குப் புதிய வழக்குத் தொடர வேண்டும்.',
          },
          statuteRef: 'Reciprocal Enforcement of Judgments Ordinance No. 41 of 1921',
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'foreignEnforceTrack',
          type: 'select',
          required: true,
          defaultValue: 'not_applicable',
          label: { en: 'Foreign Judgment Enforcement Path', si: 'විදේශීය තීන්දු ක්‍රියාත්මක කිරීමේ මාර්ගය', ta: 'வெளிநாட்டுத் தீர்ப்பு நிறைவேற்றல் பாதை' },
          options: [
            { value: 'not_applicable', label: { en: 'Not Applicable - Domestic Sri Lankan Matter', si: 'අදාළ නොවේ (දේශීය නඩුවකි)', ta: 'பொருந்தாது (உள்நாட்டு வழக்கு)' } },
            { value: 'reciprocal_1921', label: { en: 'Reciprocating Jurisdiction (12-Month Petition - Ord. 41/1921)', si: 'අන්‍යෝන්‍ය රට (මාස 12 පෙත්සම)', ta: 'பரஸ்பர நாடு (12 மாத மனு)' } },
            { value: 'common_law_action', label: { en: 'Non-Reciprocating Jurisdiction (Fresh Civil Action on Judgment)', si: 'අන්‍යෝන්‍ය නොවන රට (නව සිවිල් නඩුව)', ta: 'பரஸ்பரமற்ற நாடு (புதிய குடியியல் வழக்கு)' } },
          ],
        },
        { key: 'foreignCourtAndDate', type: 'text', required: false, visibleWhen: { field: 'foreignEnforceTrack', notEquals: 'not_applicable' }, label: { en: 'Originating Foreign Court, Country & Judgment Date', si: 'විදේශීය අධිකරණය, රට සහ දිනය', ta: 'வெளிநாட்டு நீதிமன்றம், நாடு & திகதி' } },
      ],
      validationChecklist: [
        { id: 'foreign_checked', label: { en: 'Foreign judgment path (or domestic N/A) verified.', si: 'විදේශීය තීන්දු මාර්ගය පරීක්ෂා කළා.', ta: 'வெளிநாட்டுத் தீர்ப்புப் பாதை சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 8,
      stepNumber: 2,
      stepKey: 'p8_s2_arbitral_awards',
      title: { en: 'Step 8.2 - Arbitral Award Enforcement & Setting Aside (Arbitration Act ss. 31-32)', si: 'පියවර 8.2 - බේරුම්කරණ තීරණ බලාත්මක කිරීම (සහ ADR 4 සම්බන්ධය)', ta: 'படி 8.2 - நடுவர் தீர்ப்பு நிறைவேற்றல் & ரத்து (பிரிவுகள் 31-32)' },
      shortTitle: { en: 'Arbitral Awards ss.31-32', si: 'බේරුම්කරණ තීරණ', ta: 'நடுவர் தீர்ப்புகள்' },
      purpose: { en: 'Track High Court / CHC enforcement application under Arbitration Act No. 11 of 1995 s. 31 (within 1 year) or 60-day setting aside opposition under s. 32 (synced with ADR Desk Module 4).', si: '1995 අංක 11 දරන බේරුම්කරණ පනතේ 31/32 වගන්ති යටතේ බලාත්මක කිරීම හෝ අවලංගු කිරීම වාර්තා කරන්න.', ta: '1995 நடுவர் சட்டம் பிரிவுகள் 31-32 நிறைவேற்றல் அல்லது ரத்து.' },
      rulesNotes: [
        {
          title: { en: 'Strict Arbitration Act Timelines (ss. 31-32)', si: 'බේරුම්කරණ පනතේ දැඩි කාල සීමා', ta: 'நடுவர் சட்டக் கால எல்லைகள்' },
          body: {
            en: 'Enforcement application under s. 31 lies within 1 year after 14 days from receipt of award; setting aside under s. 32 must be applied for within 60 days on narrow statutory grounds (no appeal on merits).',
            si: 's. 31 යටතේ වසර 1කින් බලාත්මක කළ යුතුය; s. 32 යටතේ අවලංගු කිරීමට දින 60ක සීමාවක් ඇත.',
            ta: 'பிரிவு 31 கீழ் 1 வருடம்; பிரிவு 32 ரத்துக்கு 60 நாட்கள்.',
          },
          statuteRef: 'Arbitration Act No. 11 of 1995 ss. 31-34',
        },
      ],
      fields: [
        { key: 'arbitralAwardLinkedNote', type: 'longText', required: true, minLength: 8, minWords: 2, label: { en: 'Arbitral Award Enforcement / ADR Desk Module 4 Reference & Status', si: 'බේරුම්කරණ තීරණ තත්ත්වය (ADR මොඩියුලය 4)', ta: 'நடுவர் தீர்ப்பு நிலை (ADR தொகுதி 4)' } },
      ],
      validationChecklist: [
        { id: 'arb_checked', label: { en: 'Arbitration Act ss. 31-32 timeline & CHC/High Court venue confirmed.', si: 'බේරුම්කරණ පනතේ 31-32 කාල සීමා තහවුරුයි.', ta: 'நடுவர் சட்டம் 31-32 உறுதி செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 8,
      stepNumber: 3,
      stepKey: 'p8_s3_writ_compliance',
      title: { en: 'Step 8.3 - Prerogative Writ Compliance, Contempt & Final Closing Bundle', si: 'පියවර 8.3 - රිට් ආඥා ක්‍රියාත්මක කිරීම හා අවසන් ගොනු වාර්තාව', ta: 'படி 8.3 - நீதிப்பேராணை இணக்கம் & இறுதித் தொகுப்பு' },
      shortTitle: { en: 'Writ & Final Bundle', si: 'රිට් සහ අවසන් වාර්තාව', ta: 'நீதிப்பேராணை & முடிவு' },
      purpose: { en: 'Monitor public authority compliance with Certiorari/Mandamus/FR orders, trigger contempt steps if breached, and export complete Phase 8 Closing Report.', si: 'රිට් ආඥා ක්‍රියාත්මක වීම සහ අවසන් නඩු වාර්තාව නිකුත් කරන්න.', ta: 'நீதிப்பேராணை இணக்கத்தைக் கண்காணித்து இறுதி அறிக்கையைப் பதிவிறக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Contempt of Court Enforcement (Art. 105(3))', si: 'අධිකරණයට අපහාස කිරීමේ ක්‍රියාමාර්ග', ta: 'நீதிமன்ற அவமதிப்பு நடவடிக்கை' },
          body: {
            en: 'Serve certified Copy of Writ / FR Order personally on the named public officer before moving Court on Contempt for wilful non-compliance.',
            si: 'අධිකරණ නියෝගය පිළිපැදීම පැහැර හරින නිලධාරීන්ට සහතික කළ පිටපත භාර දී අපහාස නඩු පැවරිය හැක.',
            ta: 'சான்றளிக்கப்பட்ட உத்தரவை நேரில் வழங்கிய பின் நீதிமன்ற அவமதிப்பு மனு தாக்கல் செய்யலாம்.',
          },
          statuteRef: '1978 Constitution Arts. 105(3), 140, 154P',
        },
      ],
      fields: [
        { key: 'finalClosureSummary', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Special Enforcement / Writ Compliance & Case Closure Record', si: 'අවසන් ක්‍රියාත්මක කිරීම් හා නඩු අවසන් කිරීමේ වාර්තාව', ta: 'இறுதி நிறைவேற்றல் & வழக்கு முடிவுப் பதிவு' } },
      ],
      validationChecklist: [
        { id: 'phase8_complete', label: { en: 'Phase 8 Special Enforcement & Case Closure audit verified.', si: '8 වන අදියරේ විශේෂ බලාත්මක කිරීම් සම්පූර්ණයි.', ta: 'கட்டம் 8 சிறப்பு நிறைவேற்றல் முடிந்தது.' } },
      ],
      documents: [
        {
          id: 'phase8_closing_report',
          docType: 'phase8_closing_report',
          title: { en: 'Phase 8 Special Enforcement & Final Case Closing Report', si: 'අදියර 8 අවසන් ක්‍රියාත්මක කිරීමේ වාර්තාව', ta: 'கட்டம் 8 சிறப்பு நிறைவேற்றல் & இறுதி அறிக்கை' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => ({
            title: `FINAL ENFORCEMENT & CLOSURE REPORT - ${ctx.caseTitle}`,
            subtitle: `Case Ref: ${ctx.caseCode} | Court Case No.: ${String(getCaseValue(ctx.allStepData, '4.1.courtCaseNumber') || '[TO BE CONFIRMED]')}`,
            content: [
              `PHASE 8 SPECIAL ENFORCEMENT & CASE CLOSURE RECORD`,
              `Foreign Judgment Track: ${String(getCaseValue(ctx.allStepData, '8.1.foreignEnforceTrack') || 'not_applicable')}`,
              `Arbitral Award Status: ${String(getCaseValue(ctx.allStepData, '8.2.arbitralAwardLinkedNote') || 'N/A')}`,
              `Final Compliance & Closure Summary:\n${String(ctx.formData.finalClosureSummary || '[TO BE CONFIRMED]')}`,
            ].join('\n\n'),
          }),
        },
      ],
    },
  ],
};
