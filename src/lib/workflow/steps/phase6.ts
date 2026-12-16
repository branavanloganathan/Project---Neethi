import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_6_DEF: PhaseDefinition = {
  phaseNumber: 6,
  title: {
    en: 'Phase 6 - Judgment, Decree, Taxation of Costs & Execution (CPC s. 224)',
    si: 'අදියර 6 - තීන්දුව, තීන්දු ප්‍රකාශය, නඩු ගාස්තු හා ක්‍රියාත්මක කිරීම (CPC 224) [Phase 6]',
    ta: 'கட்டம் 6 - தீர்ப்பு, தீர்ப்பாணை, செலவு வரிவிதிப்பு & நிறைவேற்றல் (CPC 224) [Phase 6]',
  },
  shortTitle: { en: '6. Judgment & Execution', si: '6. තීන්දුව හා ක්‍රියාත්මක කිරීම', ta: '6. தீர்ப்பு & நிறைவேற்றல்' },
  description: {
    en: 'Log judgment pronouncement & trigger 14d/60d appeal clocks, draft formal Decree (CPC s. 188), prepare Bill of Costs for Taxation, and apply for Execution under CPC s. 224 & s. 219 debtor examination.',
    si: 'තීන්දුව, අභියාචනා කාල සීමා, තීන්දු ප්‍රකාශය (s. 188), නඩු ගාස්තු බිල්පත සහ ක්‍රියාත්මක කිරීමේ අයදුම්පත (s. 224).',
    ta: 'தீர்ப்பு, மேன்முறையீட்டு கடிகாரம், தீர்ப்பாணை (s. 188), செலவுப் பட்டியல் & நிறைவேற்றல் (s. 224).',
  },
  steps: [
    {
      phaseNumber: 6,
      stepNumber: 1,
      stepKey: 'p6_s1_judgment_clock',
      title: { en: 'Step 6.1 - Judgment Pronouncement & Statutory Appeal Clock Trigger', si: 'පියවර 6.1 - තීන්දුව ප්‍රකාශ කිරීම හා අභියාචනා කාල සීමාව', ta: 'படி 6.1 - தீர்ப்பு & மேன்முறையீட்டுக் கால எல்லை' },
      shortTitle: { en: 'Judgment & Clock', si: 'තීන්දුව හා කාලය', ta: 'தீர்ப்பு & கடிகாரம்' },
      purpose: { en: 'Record judgment date, verdict outcome, principal/interest/costs awarded, and trigger Phase 7 appeal clock.', si: 'තීන්දු දිනය, ප්‍රතිඵලය සහ අභියාචනා කාල සීමාව සටහන් කරන්න.', ta: 'தீர்ப்புத் திகதி, முடிவு & மேன்முறையீட்டுக் கடிகாரத்தைப் பதிவு செய்க.' },
      rulesNotes: [
        {
          title: { en: 'Immediate 14-Day Notice Clock', si: 'දින 14 අභියාචනා නොතීසි කාලය', ta: '14 நாள் மேன்முறையீட்டு அறிவிப்பு' },
          body: {
            en: 'Judgment pronouncement immediately starts the 14-day Notice of Appeal window under CPC s. 754(4) (excluding Sundays & public holidays) or CCPA s. 331 (criminal).',
            si: 'තීන්දුව ප්‍රකාශ කළ දින සිට දින 14ක අභියාචනා නොතීසි කාලය ආරම්භ වේ.',
            ta: 'தீர்ப்பு வழங்கப்பட்ட நாளிலிருந்து 14 நாள் மேன்முறையீட்டு அறிவிப்பு காலம் தொடங்கும்.',
          },
          statuteRef: 'CPC ss. 184, 754(4) / CCPA s. 331',
        },
      ],
      fields: [
        { key: 'judgmentDate', type: 'date', required: true, label: { en: 'Date Judgment Pronounced', si: 'තීන්දුව ප්‍රකාශ කළ දිනය', ta: 'தீர்ப்பு வழங்கப்பட்ட திகதி' } },
        {
          key: 'judgmentOutcome',
          type: 'select',
          required: true,
          label: { en: 'Judgment Result', si: 'තීන්දුවේ ප්‍රතිඵලය', ta: 'தீர்ப்பு முடிவு' },
          options: [
            { value: 'judgment_for_client', label: { en: 'Judgment / Relief Entered in Favour of Client', si: 'සේවාදායකයාට වාසිදායක තීන්දුව', ta: 'கட்சிக்காரருக்குச் சாதகமான தீர்ப்பு' } },
            { value: 'judgment_against_client', label: { en: 'Dismissed / Judgment Against Client (Consider Appeal)', si: 'ප්‍රතික්ෂේප විය / එරෙහි තීන්දුව (අභියාචනා සලකන්න)', ta: 'தள்ளுபடி / எதிரான தீர்ப்பு' } },
            { value: 'partial_settlement_decree', label: { en: 'Partial Relief / Consent Decree', si: 'අර්ධ සහනය / එකඟතා තීන්දුව', ta: 'பகுதி நிவாரணம் / சம்மதத் தீர்ப்பாணை' } },
          ],
        },
        { key: 'decreedSumLkr', type: 'currencyLkr', required: true, defaultValue: 0, label: { en: 'Principal / Compensation Decreed (LKR)', si: 'තීන්දු කළ මුදල (රු.)', ta: 'தீர்ப்பளிக்கப்பட்ட தொகை (LKR)' } },
      ],
      validationChecklist: [
        { id: 'judgment_logged', label: { en: 'Judgment date and outcome verified against court journal entry.', si: 'තීන්දු දිනය නඩු වාර්තාව අනුව තහවුරුයි.', ta: 'தீர்ப்புத் திகதி பதிவேட்டுடன் சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 6,
      stepNumber: 2,
      stepKey: 'p6_s2_decree_drafting',
      title: { en: 'Step 6.2 - Formal Decree Drafting & Registrar Settlement (CPC s. 188)', si: 'පියවර 6.2 - විධිමත් තීන්දු ප්‍රකාශය (Decree) කෙටුම්පත් කිරීම', ta: 'படி 6.2 - தீர்ப்பாணை வரைவு (CPC s. 188)' },
      shortTitle: { en: 'Decree Drafting', si: 'තීන්දු ප්‍රකාශය', ta: 'தீர்ப்பாணை வரைவு' },
      purpose: { en: 'Draft formal Decree strictly conforming to the operative Judgment under CPC s. 188 (including legal interest & Schedule of Property if land).', si: 'තීන්දුවට අනුකූලව CPC 188 තීන්දු ප්‍රකාශය සකස් කරන්න.', ta: 'தீர்ப்புக்கு இணங்க CPC 188 தீர்ப்பாணையை வரைவு செய்க.' },
      rulesNotes: [
        {
          title: { en: 'Decree Must Match Judgment (CPC s. 188)', si: 'තීන්දු ප්‍රකාශය තීන්දුවට අනුකූල විය යුතුය', ta: 'தீர்ப்பாணை தீர்ப்புடன் ஒத்திருக்க வேண்டும்' },
          body: {
            en: 'Execution cannot issue on a Judgment alone; a formal Decree must be drawn up, settled by the Registrar, and signed by the Judge.',
            si: 'තීන්දුව ක්‍රියාත්මක කිරීමට පෙර විනිසුරු අත්සන් කළ තීන්දු ප්‍රකාශය (Decree) අනිවාර්ය වේ.',
            ta: 'நிறைவேற்றலுக்கு நீதிபதி கையொப்பமிட்ட தீர்ப்பாணை கட்டாயம்.',
          },
          statuteRef: 'Civil Procedure Code ss. 188-192',
        },
      ],
      fields: [
        { key: 'decreeEnteredDate', type: 'date', required: false, label: { en: 'Date Decree Signed by Judge', si: 'විනිසුරු තීන්දු ප්‍රකාශයට අත්සන් කළ දිනය', ta: 'தீர்ப்பாணை கையொப்பமிடப்பட்ட திகதி' } },
        { key: 'operativeOrdersText', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Operative Decree Clauses (Principal, Legal Interest, Schedule)', si: 'තීන්දු ප්‍රකාශයේ ක්‍රියාත්මක වගන්ති', ta: 'தீர்ப்பாணையின் செயல்பாட்டு வாசகங்கள்' } },
      ],
      validationChecklist: [
        { id: 'decree_checked', label: { en: 'Draft Decree verified against Judgment operative paragraphs.', si: 'තීන්දු ප්‍රකාශය තීන්දුව සමග ගැලපේ.', ta: 'தீர்ப்பாணை தீர்ப்புடன் சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 6,
      stepNumber: 3,
      stepKey: 'p6_s3_taxation_costs',
      title: { en: 'Step 6.3 - Bill of Costs & Taxation (CPC s. 214)', si: 'පියවර 6.3 - නඩු ගාස්තු බිල්පත සහ තක්සේරු කිරීම (CPC 214)', ta: 'படி 6.3 - செலவுப் பட்டியல் & வரிவிதிப்பு (CPC 214)' },
      shortTitle: { en: 'Taxation of Costs', si: 'නඩු ගාස්තු', ta: 'செலவு வரிவிதிப்பு' },
      purpose: { en: 'Itemize recoverable disbursements, stamp duties, and scale appearance fees in the Bill of Costs for Registrar taxation.', si: 'අයකර ගත හැකි මුද්දර ගාස්තු, ලිපි ගාස්තු හා නීතිඥ ගාස්තු බිල්පත සකස් කරන්න.', ta: 'வசூலிக்கக்கூடிய நீதிமன்றச் செலவுப் பட்டியலைத் தயாரிக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Registrar Taxation Notice', si: 'ගාස්තු තක්සේරු නොතීසිය', ta: 'செலவு வரிவிதிப்பு அறிவிப்பு' },
          body: {
            en: 'Serve copy of itemized Bill of Costs on opposing Attorney-at-Law prior to Registrar taxation appointment.',
            si: 'ගාස්තු බිල්පතේ පිටපතක් ප්‍රතිවාදී නීතිඥවරයාට භාර දිය යුතුය.',
            ta: 'செலவுப் பட்டியலின் பிரதியை எதிர்த்தரப்பு சட்டத்தரணிக்கு வழங்க வேண்டும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 209-216',
        },
      ],
      fields: [
        { key: 'taxedCostsLkr', type: 'currencyLkr', required: true, defaultValue: 0, label: { en: 'Bill of Costs Claimed / Taxed Total (LKR)', si: 'මුළු නඩු ගාස්තු බිල්පත (රු.)', ta: 'மொத்த செலவுப் பட்டியல் (LKR)' } },
      ],
      validationChecklist: [
        { id: 'costs_billed', label: { en: 'Disbursement vouchers attached to Bill of Costs.', si: 'වියදම් කුවිතාන්සි බිල්පතට අමුණා ඇත.', ta: 'செலவு ரசீதுகள் இணைக்கப்பட்டுள்ளன.' } },
      ],
    },
    {
      phaseNumber: 6,
      stepNumber: 4,
      stepKey: 'p6_s4_execution_224',
      title: { en: 'Step 6.4 - Application for Execution of Decree (CPC s. 224)', si: 'පියවර 6.4 - තීන්දු ප්‍රකාශය ක්‍රියාත්මක කිරීමේ අයදුම්පත (CPC 224)', ta: 'படி 6.4 - தீர்ப்பாணை நிறைவேற்றல் விண்ணப்பம் (CPC 224)' },
      shortTitle: { en: 'Execution App s.224', si: 'ක්‍රියාත්මක අයදුම s.224', ta: 'நிறைவேற்றல் s.224' },
      purpose: { en: 'Generate tabular Application for Execution under CPC s. 224 specifying judgment debtor, credit for part payments, interest, taxed costs, and mode of execution.', si: 'CPC 224 වගුව අනුව තීන්දු ක්‍රියාත්මක කිරීමේ අයදුම්පත කෙටුම්පත් කරන්න.', ta: 'CPC 224 நிறைவேற்றல் விண்ணப்பத்தை உருவாக்குங்கள்.' },
      rulesNotes: [
        {
          title: { en: 'Notice Where > 1 Year Elapsed (CPC s. 347)', si: 'වසරකට පසු නොතීසිය (CPC 347)', ta: '1 ஆண்டிற்குப் பின் அறிவிப்பு (CPC 347)' },
          body: {
            en: 'If more than 1 year has elapsed since the Decree date (or execution is against legal representatives), show-cause notice must issue under CPC s. 347 before writ.',
            si: 'තීන්දු ප්‍රකාශයෙන් වසර 1කට පසු ක්‍රියාත්මක කරන්නේ නම් CPC 347 නොතීසිය නිකුත් කළ යුතුය.',
            ta: 'தீர்ப்பாணை திகதியிலிருந்து 1 ஆண்டிற்குப் பின் CPC 347 அறிவிப்பு அவசியம்.',
          },
          statuteRef: 'Civil Procedure Code ss. 224, 347',
        },
      ],
      fields: [
        {
          key: 'partPaymentsReceivedLkr',
          type: 'currencyLkr',
          required: true,
          defaultValue: 0,
          label: { en: 'Less: Part Payments / Credits Received (LKR)', si: 'අඩු කරන්න: ලැබුණු ගෙවීම් (රු.)', ta: 'கழிக்க: பெறப்பட்ட பகுதித் தொகை (LKR)' },
        },
        {
          key: 'executionMode',
          type: 'select',
          required: true,
          label: { en: 'Mode of Execution Sought Under s. 224(g)', si: 'ඉල්ලා සිටින ක්‍රියාත්මක කිරීමේ ක්‍රමය', ta: 'கோரப்படும் நிறைவேற்றல் முறை' },
          options: [
            { value: 'writ_movable_immovable', label: { en: 'Seizure & Sale of Movable / Immovable Property (Writ)', si: 'චංචල / නිශ්චල දේපළ තහනම හා විකිණීම', ta: 'அசையும்/அசையாச் சொத்து பறிமுதல் & விற்பனை' } },
            { value: 'delivery_possession', label: { en: 'Writ of Delivery / Ejectment from Land (CPC s. 324)', si: 'ඉඩමේ සන්තකය භාර දීමේ ආඥාව', ta: 'காணி உடைமை ஒப்படைப்பு ஆணை' } },
            { value: 'debtor_exam_219', label: { en: 'Examination of Judgment Debtor Means (CPC s. 219)', si: 'ණයගැති වත්කම් විමසීම (CPC 219)', ta: 'கடனாளி சொத்து விசாரணை (CPC 219)' } },
            { value: 'prohibitory_notice_bank', label: { en: 'Prohibitory Notice / Garnishee on Debt or Salary (s. 229)', si: 'බැංකු ගිණුම් / වැටුප් තහනම් නොතීසිය', ta: 'வங்கி / சம்பளத் தடை அறிவிப்பு' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 's224_verified', label: { en: 's. 224 execution computation and s. 347 1-year check verified.', si: 's. 224 ගණනය සහ s. 347 පරීක්ෂාව සම්පූර්ණයි.', ta: 's. 224 கணக்கீடு & s. 347 சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 6,
      stepNumber: 5,
      stepKey: 'p6_s5_execution_modes',
      title: { en: 'Step 6.5 - Writ Execution, Fiscal Return & s. 219 Debtor Inquiry', si: 'පියවර 6.5 - රිට් ආඥාව ක්‍රියාත්මක කිරීම, පිස්කල් වාර්තාව සහ s. 219 විභාගය', ta: 'படி 6.5 - நிறைவேற்றல் ஆணை, பிஸ்கல் அறிக்கை & s. 219 விசாரணை' },
      shortTitle: { en: 'Writ & s.219 Inquiry', si: 'ආඥාව හා s.219', ta: 'ஆணை & s.219' },
      purpose: { en: 'Track Fiscal execution, movable/immovable auction, or s. 219 debtor asset examination and generate s. 224 Execution Application PDF.', si: 'පිස්කල් ක්‍රියාත්මක කිරීම හා s. 219 විභාගය වාර්තා කර s. 224 අයදුම්පත නිකුත් කරන්න.', ta: 'பிஸ்கல் நடவடிக்கை & s. 219 விசாரணையைப் பதிவு செய்து PDF உருவாக்குக.' },
      rulesNotes: [
        {
          title: { en: 'CPC s. 219 Asset Disclosure Order', si: 'CPC 219 වත්කම් හෙළිදරව් නියෝගය', ta: 'CPC 219 சொத்து வெளிப்படுத்தல்' },
          body: {
            en: 'Where a money writ returns nulla bona (no seizable movables), move under CPC s. 219 to summon the judgment debtor to disclose bank accounts, lands, and receivables on oath.',
            si: 'දේපළ සොයා ගත නොහැකි වූ විට CPC 219 යටතේ ණයගැතියා අධිකරණයට කැඳවා වත්කම් විමසිය හැක.',
            ta: 'சொத்து கிடைக்காதபோது CPC 219 கீழ் கடனாளியை அழைத்து சொத்து விவரம் விசாரிக்கலாம்.',
          },
          statuteRef: 'Civil Procedure Code ss. 219, 224-354',
        },
      ],
      fields: [
        { key: 'fiscalReturnNotes', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Fiscal Execution Return / Scheduled Assets & Encumbrances', si: 'පිස්කල් වාර්තාව / තහනම් කළ දේපළ විස්තර', ta: 'பிஸ்கல் அறிக்கை / பறிமுதல் சொத்து விவரம்' } },
      ],
      validationChecklist: [
        { id: 'exec_complete', label: { en: 'Execution tracking and s. 224 writ application complete.', si: 'ක්‍රියාත්මක කිරීමේ අයදුම්පත සම්පූර්ණයි.', ta: 'நிறைவேற்றல் விண்ணப்பம் முழுமையடைந்தது.' } },
      ],
      documents: [
        {
          id: 'execution_app_s224_doc',
          docType: 'execution_application_224',
          title: { en: 'CPC s. 224 Tabular Execution Application', si: 'CPC 224 තීන්දු ක්‍රියාත්මක කිරීමේ අයදුම්පත', ta: 'CPC 224 நிறைவேற்றல் விண்ணப்பம்' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const caseNo = String(getCaseValue(ctx.allStepData, '4.1.courtCaseNumber') || '[TO BE CONFIRMED]');
            const decreed = Number(getCaseValue(ctx.allStepData, '6.1.decreedSumLkr') || 0);
            const costs = Number(getCaseValue(ctx.allStepData, '6.3.taxedCostsLkr') || 0);
            const paid = Number(getCaseValue(ctx.allStepData, '6.4.partPaymentsReceivedLkr') || 0);
            const netDue = Math.max(0, decreed + costs - paid);
            return {
              title: `APPLICATION FOR EXECUTION UNDER CPC s. 224 - ${caseNo}`,
              subtitle: `Matter: ${ctx.caseTitle} (${ctx.caseCode})`,
              content: [
                `TABULAR APPLICATION FOR EXECUTION OF DECREE (CPC s. 224)`,
                `(a) Case Number: ${caseNo}`,
                `(b) Decree Date: ${String(getCaseValue(ctx.allStepData, '6.2.decreeEnteredDate') || getCaseValue(ctx.allStepData, '6.1.judgmentDate') || '[TO BE CONFIRMED]')}`,
                `(c) Principal Decreed: LKR ${decreed.toLocaleString()}\n(d) Taxed Costs: LKR ${costs.toLocaleString()}\n(e) Less Credits: LKR ${paid.toLocaleString()}\n(f) Net Recoverable Sum (excluding ongoing interest): LKR ${netDue.toLocaleString()}`,
                `(g) Mode of Execution Sought: ${String(getCaseValue(ctx.allStepData, '6.4.executionMode') || 'writ_movable_immovable')}`,
                `Asset Schedule / Fiscal Notes:\n${String(ctx.formData.fiscalReturnNotes || '[TO BE CONFIRMED]')}`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
