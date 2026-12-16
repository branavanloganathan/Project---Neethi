import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_3_DEF: PhaseDefinition = {
  phaseNumber: 3,
  title: {
    en: 'Phase 3 - Forum-Gated Pleading & Application Drafting (Sections A-H)',
    si: 'අදියර 3 - අධිකරණයට අදාළ පැමිණිලි හා පෙත්සම් කෙටුම්පත් කිරීම (A-H කොටස්) [Phase 3]',
    ta: 'கட்டம் 3 - மன்றம் சார்ந்த வழக்குரை & மனு வரைவு (பிரிவுகள் A-H) [Phase 3]',
  },
  shortTitle: { en: '3. Pleadings (Sec. A-H)', si: '3. පැමිණිලි (A-H)', ta: '3. வழக்குரை (A-H)' },
  description: {
    en: 'Strict forum-gated drafting wizards for Sections A (Civil), B (Criminal/Bail), C (Labour 6m Gate), D (Appeals 14d/60d), E (Family/PDVA), F (Commercial & IP), G (Writs), and H (FR 1m Gate).',
    si: 'තෝරාගත් අධිකරණයට අනුව A සිට H දක්වා නීතිමය ලේඛන කෙටුම්පත් කිරීම සහ ගොනු කිරීමේ පිරික්සුම් ලැයිස්තුව.',
    ta: 'தேர்ந்தெடுக்கப்பட்ட மன்றத்திற்கேற்ப A முதல் H வரையிலான வரைவுகள் & தாக்கல் சரிபார்ப்புப் பட்டியல்.',
  },
  steps: [
    {
      phaseNumber: 3,
      stepNumber: 1,
      stepKey: 'p3_s1_section_gate',
      title: { en: 'Step 3.1 - Select Forum Section (A-H) & Statutory Filing Gate', si: 'පියවර 3.1 - කොටස තේරීම (A-H) සහ කාල සීමා දොරටුව', ta: 'படி 3.1 - பிரிவு தேர்வு (A-H) & கால எல்லை சரிபார்ப்பு' },
      shortTitle: { en: 'Section A-H Gate', si: 'A-H තේරීම', ta: 'பிரிவு A-H' },
      purpose: {
        en: 'Lock the drafting wizard strictly to the verified forum section (A-H) and enforce statutory waiting/limitation gates (Labour 6m, Appeals 14d/60d, FR 1m).',
        si: 'අදාළ A-H කොටස තෝරා කම්කරු මාස 6, අභියාචනා දින 14/60 සහ FR මාස 1 දොරටු පරීක්ෂා කරන්න.',
        ta: 'பிரிவு A-H ஐத் தேர்ந்தெடுத்து 6m / 14d / 1m கால எல்லைகளைச் சரிபார்க்கவும்.',
      },
      rulesNotes: [
        {
          title: { en: 'Mandatory Statutory Gates Before Drafting', si: 'කෙටුම්පත් කිරීමට පෙර අනිවාර්ය සීමා', ta: 'வரைவுக்கு முன் கட்டாய எல்லைகள்' },
          body: {
            en: 'C (Labour): strict 6 months from termination (IDA s. 31B). D (Appeals): 14d Notice (CPC s. 754) / 60d Petition (s. 755). H (FR): strict 1 calendar month (Art. 126(2)) + AG party (Art. 134(1)).',
            si: 'C: මාස 6; D: දින 14 / දින 60; H: මාස 1 + නීතිපති වගඋත්තරකරු කිරීම.',
            ta: 'C: 6 மாதம்; D: 14 நாள் / 60 நாள்; H: 1 மாதம் + சட்டமா அதிபர்.',
          },
          statuteRef: 'CPC ss. 40, 754; IDA s. 31B; Constitution Arts. 126, 134(1), 140',
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'pleadingSectionCode',
          type: 'select',
          required: true,
          defaultValue: 'A',
          label: { en: 'Drafting Section (A to H)', si: 'කෙටුම්පත් අංශය (A සිට H)', ta: 'வரைவுப் பிரிவு (A முதல் H)' },
          options: [
            { value: 'A', label: { en: 'Section A - Civil (DC Regular Plaint / Ch. LIII / Small Claims / Answer)', si: 'A කොටස - සිවිල් පැමිණිල්ල / සුළු හිමිකම් / උත්තරය', ta: 'பிரிவு A - குடியியல் வழக்குரை / பதில்' } },
            { value: 'B', label: { en: 'Section B - Criminal & Bail (Bail Motion / Private Plaint / Revision)', si: 'B කොටස - අපරාධ සහ ඇප පෙත්සම', ta: 'பிரிவு B - குற்றவியல் & பிணை மனு' } },
            { value: 'C', label: { en: 'Section C - Labour Tribunal Application (6-Month Gate)', si: 'C කොටස - කම්කරු විනිශ්චය සභා අයදුම්පත (මාස 6)', ta: 'பிரிவு C - தொழில் நியாயசபை (6 மாத எல்லை)' } },
            { value: 'D', label: { en: 'Section D - Appeals (14-Day Notice / 60-Day Petition)', si: 'D කොටස - අභියාචනා (දින 14 / දින 60)', ta: 'பிரிவு D - மேன்முறையீடு (14d / 60d)' } },
            { value: 'E', label: { en: 'Section E - Family (Divorce Fault Plaint / Maintenance / PDVA)', si: 'E කොටස - පවුල් නීති / දික්කසාද / නඩත්තු / PDVA', ta: 'பிரிவு E - குடும்பம் / விவாகரத்து / PDVA' } },
            { value: 'F', label: { en: 'Section F - Commercial High Court & IP Petitions', si: 'F කොටස - වාණිජ මහාධිකරණ හා IP පෙත්සම්', ta: 'பிரிவு F - வர்த்தக மேல் நீதிமன்றம் & IP' } },
            { value: 'G', label: { en: 'Section G - Prerogative Writs (Art. 140 CA / Art. 154P PHC)', si: 'G කොටස - රිට් ආඥා (140 / 154P)', ta: 'பிரிவு G - நீதிப்பேராணை (140 / 154P)' } },
            { value: 'H', label: { en: 'Section H - Fundamental Rights (Supreme Court Art. 126 - 1m Gate)', si: 'H කොටස - මූලික අයිතිවාසිකම් (ශ්‍රේෂ්ඨාධිකරණ 126)', ta: 'பிரிவு H - அடிப்படை உரிமை (SC 126)' } },
          ],
        },
        {
          key: 'criminalBailExceptionNote',
          type: 'longText',
          required: true,
          minLength: 10,
          minWords: 3,
          visibleWhen: { field: 'pleadingSectionCode', equals: 'B' },
          label: { en: 'Bail Act s. 14 Grounds / Special Act Exceptional Circumstances', si: 'ඇප පනත 14 වගන්තිය / සුවිශේෂී හේතු', ta: 'பிணைச் சட்டம் பிரிவு 14 / விதிவிலக்கான காரணங்கள்' },
        },
        {
          key: 'terminationDate',
          type: 'date',
          required: true,
          visibleWhen: { field: 'pleadingSectionCode', equals: 'C' },
          label: { en: 'Date of Termination of Employment (6-Month IDA s. 31B Check)', si: 'සේවය අවසන් කළ දිනය (මාස 6 පරීක්ෂාව)', ta: 'பணிநீக்கத் திகதி (6 மாத சோதனை)' },
        },
        {
          key: 'impugnedOrderDate',
          type: 'date',
          required: true,
          visibleWhen: { field: 'pleadingSectionCode', equals: 'D' },
          label: { en: 'Date Impugned Judgment / Order Pronounced (14d / 60d Check)', si: 'තීන්දුව ප්‍රකාශ කළ දිනය', ta: 'தீர்ப்பு வழங்கப்பட்ட திகதி' },
        },
        {
          key: 'frInfringementDate',
          type: 'date',
          required: true,
          visibleWhen: { field: 'pleadingSectionCode', equals: 'H' },
          label: { en: 'Date of Executive / Administrative Infringement (Art. 126(2) 1-Month Check)', si: 'මූලික අයිතිවාසිකම් කඩ වූ දිනය (මාස 1 පරීක්ෂාව)', ta: 'உரிமை மீறல் திகதி (1 மாத சோதனை)' },
        },
      ],
      validationChecklist: [
        { id: 'sec_gate_cleared', verifyByLawyerFlag: true, label: { en: 'Forum section & statutory filing gate checked.', si: 'අදාළ A-H කොටස සහ කාල සීමා දොරටුව පරීක්ෂා කර ඇත.', ta: 'பிரிவு & கால எல்லை சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 3,
      stepNumber: 2,
      stepKey: 'p3_s2_pleading_drafting',
      title: { en: 'Step 3.2 - Structured Pleading Caption, Material Facts, Prayers & Filing Checklist', si: 'පියවර 3.2 - පැමිණිල්ල / පෙත්සම කෙටුම්පත් කිරීම හා ලැයිස්තුව', ta: 'படி 3.2 - வழக்குரை தலைப்பு, உண்மைகள், கோரிக்கைகள் & தாக்கல் பட்டியல்' },
      shortTitle: { en: 'Drafting & Checklist', si: 'කෙටුම්පත හා පිරික්සුම', ta: 'வரைவு & பட்டியல்' },
      purpose: {
        en: 'Draft caption, jurisdiction, numbered material facts (never evidence), statutory cause of action, prayers, and Annexures Schedule. Unfilled entries mark [TO BE CONFIRMED].',
        si: 'අධිකරණ ශීර්ෂය, අංකිත කරුණු, ප්‍රාර්ථනා සහ ලේඛන උපලේඛනය කෙටුම්පත් කරන්න.',
        ta: 'தலைப்பு, எண்ணிட்ட உண்மைகள், நிவாரணப் பிரார்த்தனை & இணைப்புப் பட்டியலை வரைவு செய்க.',
      },
      rulesNotes: [
        {
          title: { en: 'Plead Material Facts, Not Evidence (CPC s. 40)', si: 'සාක්ෂි නොව කරුණු පමණක් ගොනු කරන්න', ta: 'சான்று அல்ல, உண்மைகளை மட்டும் குறிப்பிடவும்' },
          body: {
            en: 'Under CPC s. 40, a Plaint must state the facts constituting the cause of action concisely; attach required Schedules (land metes & bounds under s. 41, Proxy under s. 27, s. 121 witness/doc lists).',
            si: 'CPC 40 වගන්තිය යටතේ නඩු නිමිත්තට අදාළ කරුණු පමණක් පැහැදිලිව දක්වන්න.',
            ta: 'CPC பிரிவு 40 கீழ் வழக்கு மூலத்திற்குத் தேவையான உண்மைகளை மட்டும் தெளிவாகக் குறிப்பிடவும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 40, 41, 50-52, 121',
        },
      ],
      fields: [
        {
          key: 'pleadingDocumentRole',
          type: 'select',
          required: true,
          defaultValue: 'plaint_or_petition',
          label: { en: 'Pleading / Application Instrument', si: 'ලේඛන වර්ගය', ta: 'ஆவண வகை' },
          options: [
            { value: 'plaint_or_petition', label: { en: 'Plaint / Originating Petition & Affidavit', si: 'පැමිණිල්ල / පෙත්සම සහ දිවුරුම් ප්‍රකාශය', ta: 'வழக்குரை / மனு & சத்தியக்கடதாசி' } },
            { value: 'answer_or_objections', label: { en: 'Answer & Claim in Reconvention / Statement of Objections', si: 'උත්තරය / විරෝධතා ප්‍රකාශය', ta: 'பதில் / ஆட்சேபனை அறிக்கை' } },
            { value: 'bail_or_injunction_motion', label: { en: 'Bail Motion / Urgent Enjoining Order Motion', si: 'ඇප මෝසම / අතුරු වාරණ මෝසම', ta: 'பிணை / தடையாணை மனு' } },
          ],
        },
        {
          key: 'jurisdictionParagraph',
          type: 'longText',
          required: true,
          minLength: 10,
          minWords: 3,
          label: { en: 'Jurisdiction & Prescription Plea Paragraph', si: 'අධිකරණ බලය සහ කාලාවරෝධ ඡේදය', ta: 'நியாயாதிக்கம் & காலவரையறைப் பத்தி' },
        },
        {
          key: 'materialFactsParagraphs',
          type: 'longText',
          required: true,
          minLength: 20,
          minWords: 5,
          label: { en: 'Numbered Material Facts (Chronological)', si: 'අංකිත මූලික කරුණු', ta: 'எண்ணிடப்பட்ட முக்கிய உண்மைகள்' },
        },
        {
          key: 'prayersList',
          type: 'longText',
          required: true,
          minLength: 10,
          minWords: 3,
          label: { en: 'Prayers / Relief Requested (Principal, Interest, Costs)', si: 'අධිකරණයෙන් අයදින සහන (ප්‍රාර්ථනා)', ta: 'கோரப்படும் நிவாரணங்கள்' },
        },
        {
          key: 'filingPackChecklist',
          type: 'multiSelect',
          required: true,
          label: { en: 'Mandatory Filing & Registry Checklist', si: 'ලේඛනාගාර ගොනු කිරීමේ පිරික්සුම් ලැයිස්තුව', ta: 'பதிவக தாக்கல் சரிபார்ப்புப் பட்டியல்' },
          options: [
            { value: 'proxy_signed', label: { en: 'Signed Proxy (CPC s. 27) & Counsel Certificate', si: 'අත්සන් කළ පෙරකලාසිය (CPC 27)', ta: 'கையொப்பமிட்ட பதிலாள் பத்திரம் (CPC 27)' } },
            { value: 'annexures_marked', label: { en: 'Document Schedule (ss. 50-52) & Annexures P1/P2...', si: 'ලේඛන උපලේඛනය (50-52)', ta: 'ஆவணப் பட்டியல் (50-52)' } },
            { value: 'stamp_duty_paid', label: { en: 'Registry Stamp Duty & Registered Address Verified', si: 'මුද්දර ගාස්තු පරීක්ෂාව', ta: 'முத்திரைக் கட்டணம் சரிபார்ப்பு' } },
            { value: 'ag_rule3_checked', label: { en: 'AG Notice (Art. 134(1) / s. 461) & Rule 3 Copies (if Writ/FR/Appeal)', si: 'නීතිපති නොතීසිය / රීති 3 පිටපත්', ta: 'சட்டமா அதிபர் அறிவிப்பு / விதி 3 பிரதிகள்' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'pleading_reviewed', verifyByLawyerFlag: true, label: { en: 'Pleading draft and Registry checklist verified by instructing Attorney-at-Law.', si: 'පැමිණිල්ල සහ ලැයිස්තුව නීතිඥවරයා විසින් පරීක්ෂා කර ඇත.', ta: 'வழக்குரை சட்டத்தரணியால் சரிபார்க்கப்பட்டது.' } },
      ],
      documents: [
        {
          id: 'phase3_pleading_doc',
          docType: 'phase3_pleading_draft',
          title: { en: 'Phase 3 Court Pleading / Application Draft', si: 'අදියර 3 අධිකරණ පැමිණිලි කෙටුම්පත', ta: 'கட்டம் 3 நீதிமன்ற வழக்குரை வரைவு' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const sec = String(getCaseValue(ctx.allStepData, '3.1.pleadingSectionCode') || 'A');
            const div = String(getCaseValue(ctx.allStepData, '2.3.courtDivisionName') || ctx.district || 'Colombo');
            const client = getCaseValue(ctx.allStepData, '1.1.clientDetails') as Record<string, string> | undefined;
            const opp = getCaseValue(ctx.allStepData, '1.2.opponentDetails') as Record<string, string> | undefined;
            const evList = getCaseValue(ctx.allStepData, '1.4.evidenceMatrix') as Array<Record<string, string>> | undefined;
            return {
              title: `IN THE COMPETENT COURT AT ${div.toUpperCase()} - SECTION ${sec} DRAFT`,
              subtitle: `Matter Ref: ${ctx.caseCode} | [COURT CASE NO.: TO BE CONFIRMED]`,
              content: [
                `IN THE COMPETENT COURT / TRIBUNAL AT ${div.toUpperCase()}`,
                `Case Ref: ${ctx.caseCode} | Case No.: [TO BE CONFIRMED]`,
                `BETWEEN:\n${client?.fullName || '[Plaintiff / Petitioner]'}, of ${client?.address || '[TO BE CONFIRMED]'}\n- PLAINTIFF / PETITIONER`,
                `AND:\n${opp?.fullName || '[Defendant / Respondent]'}, of ${opp?.address || '[TO BE CONFIRMED]'}\n- DEFENDANT / RESPONDENT`,
                `1. JURISDICTION & LIMITATION\n${String(ctx.formData.jurisdictionParagraph || '[TO BE CONFIRMED]')}`,
                `2. MATERIAL FACTS\n${String(ctx.formData.materialFactsParagraphs || '[TO BE CONFIRMED]')}`,
                `3. PRAYERS / RELIEF SOUGHT\nWherefore, the Plaintiff / Petitioner respectfully prays for judgment/orders as follows:\n${String(ctx.formData.prayersList || '[TO BE CONFIRMED]')}`,
                `SCHEDULE OF LISTED DOCUMENTS:\n${
                  Array.isArray(evList) && evList.length > 0
                    ? evList.map((e, i) => `${e.mark || `P${i + 1}`}: ${e.title || '[TO BE CONFIRMED]'}`).join('\n')
                    : '[TO BE CONFIRMED]'
                }`,
                `Settled by: [Attorney-at-Law Name - TO BE CONFIRMED]`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
