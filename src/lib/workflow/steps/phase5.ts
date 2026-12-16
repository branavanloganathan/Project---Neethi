import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_5_DEF: PhaseDefinition = {
  phaseNumber: 5,
  title: {
    en: 'Phase 5 - Trial Conduct, Witness Examination & Written Submissions',
    si: 'අදියර 5 - නඩු විභාගය, සාක්ෂි විමසීම සහ ලිඛිත දේශන [Phase 5]',
    ta: 'கட்டம் 5 - விசாரணை, சாட்சி விசாரணை & எழுத்துப்பூர்வ சமர்ப்பணங்கள் [Phase 5]',
  },
  shortTitle: { en: '5. Trial & Advocacy', si: '5. නඩු විභාගය', ta: '5. விசாரணை' },
  description: {
    en: 'Prepare Opening Address, P1/D1 exhibit register, Examination-in-Chief / Cross-Examination / Re-Examination planner, No-Case submission check, Written Submissions brief, and launch 5-Court Interactive Simulation.',
    si: 'ආරම්භක දේශනය, P1/D1 ලේඛන, හරස් ප්‍රශ්න සැලැස්ම, ලිඛිත දේශන සහ අධිකරණ අනුකරණය.',
    ta: 'தொடக்க உரை, P1/D1 ஆவணங்கள், குறுக்கு விசாரணை திட்டம் & நீதிமன்ற உருவகப்படுத்துதல்.',
  },
  steps: [
    {
      phaseNumber: 5,
      stepNumber: 1,
      stepKey: 'p5_s1_opening_exhibits',
      title: { en: 'Step 5.1 - Opening Outline & Trial Exhibit Marking Register (P1.. / D1..)', si: 'පියවර 5.1 - ආරම්භක දේශනය සහ ලේඛන සලකුණු කිරීම (P1 / D1)', ta: 'படி 5.1 - தொடக்க உரை & ஆவணக் குறியீட்டுப் பதிவேடு (P1/D1)' },
      shortTitle: { en: 'Opening & Exhibits', si: 'ආරම්භය හා ලේඛන', ta: 'தொடக்கம் & ஆவணங்கள்' },
      purpose: { en: 'Outline Opening Statement and confirm Exhibit Marking plan (P1.. for Plaintiff/State, D1.. for Defence, noting Subject-to-Proof objections).', si: 'ආරම්භක දේශනය සහ සාක්ෂි සලකුණු කිරීමේ සැලැස්ම සකස් කරන්න.', ta: 'தொடக்க உரை & P1/D1 ஆவணக் குறியீட்டுத் திட்டத்தைத் தயாரிக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Proof at Trial vs Closing Marking', si: 'සාක්ෂි ඔප්පු කිරීම සහ විරෝධතා', ta: 'விசாரணையில் நிரூபித்தல்' },
          body: {
            en: 'Under Sri Lankan Supreme Court authority, documents objected to at marking must be formally proved through their maker/custodian before closing the case.',
            si: 'විරෝධතාව මත සලකුණු කළ ලේඛන නඩුව අවසන් කිරීමට පෙර විධිමත්ව ඔප්පු කළ යුතුය.',
            ta: 'ஆட்சேபனையுடன் குறியிடப்பட்ட ஆவணங்கள் வழக்கு முடிவதற்கு முன் நிரூபிக்கப்பட வேண்டும்.',
          },
          verifyByLawyer: true,
        },
      ],
      fields: [
        { key: 'openingSummary', type: 'longText', required: true, minLength: 15, minWords: 4, label: { en: 'Opening Address Key Points & Burden of Proof Roadmap', si: 'ආරම්භක දේශනයේ ප්‍රධාන කරුණු', ta: 'தொடக்க உரையின் முக்கிய கருத்துகள்' } },
        {
          key: 'trialExhibitPlan',
          type: 'repeatable',
          required: true,
          label: { en: 'Exhibit Tender Register (P1.. / D1..)', si: 'ලේඛන ඉදිරිපත් කිරීමේ සැලැස්ම', ta: 'ஆவண சமர்ப்பிப்பு பதிவேடு' },
          subFields: [
            { key: 'mark', type: 'text', label: { en: 'Mark (P1 / D1)', si: 'සලකුණ', ta: 'குறியீடு' } },
            { key: 'docName', type: 'text', label: { en: 'Document Description', si: 'ලේඛනය', ta: 'ஆவணம்' } },
            { key: 'provingWitness', type: 'text', label: { en: 'Witness Proving Document', si: 'ඔප්පු කරන සාක්ෂිකරු', ta: 'நிரூபிக்கும் சாட்சி' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'exhibits_mapped', label: { en: 'Opening outline and exhibit proving witness plan confirmed.', si: 'ආරම්භක දේශනය සහ ලේඛන සැලැස්ම තහවුරුයි.', ta: 'தொடக்க உரை மற்றும் ஆவணத் திட்டம் உறுதி செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 5,
      stepNumber: 2,
      stepKey: 'p5_s2_witness_planner',
      title: { en: 'Step 5.2 - Examination-in-Chief, Cross & Re-Examination Planner', si: 'පියවර 5.2 - ප්‍රධාන සාක්ෂි, හරස් ප්‍රශ්න සහ නැවත විමසීමේ සැලැස්ම', ta: 'படி 5.2 - முதன்மை, குறுக்கு & மறுவிசாரணைத் திட்டம்' },
      shortTitle: { en: 'Witness Exam Planner', si: 'සාක්ෂි විමසීමේ සැලැස්ම', ta: 'சாட்சி விசாரணைத் திட்டம்' },
      purpose: { en: 'Structure open non-leading Examination-in-Chief questions, Cross-Examination impeachment targets, and Re-Examination clarifications.', si: 'ප්‍රධාන සාක්ෂි (leading නොවන), හරස් ප්‍රශ්න සහ නැවත විමසීම් සැලසුම් කරන්න.', ta: 'முதன்மை, குறுக்கு மற்றும் மறுவிசாரணை கேள்விகளைத் திட்டமிடுங்கள்.' },
      rulesNotes: [
        {
          title: { en: 'Evidence Ordinance Examination Rules', si: 'සාක්ෂි විමසීමේ රීති', ta: 'சாட்சி விசாரணை விதிகள்' },
          body: {
            en: 'No leading questions in Chief or Re-Exam on disputed facts. You MUST put every contradictory allegation of your case to the opposing witness during Cross-Examination.',
            si: 'ප්‍රධාන සාක්ෂියේදී පිළිතුර අඟවන ප්‍රශ්න (Leading questions) තහනම්ය. හරස් ප්‍රශ්නයේදී ඔබේ පාර්ශ්වයේ ස්ථාවරය සාක්ෂිකරුට ඉදිරිපත් කළ යුතුය.',
            ta: 'முதன்மை விசாரணையில் வழிநடத்தும் கேள்விகள் கூடாது. குறுக்கு விசாரணையில் உங்கள் தரப்பு வாதத்தை முன்வைக்க வேண்டும்.',
          },
          statuteRef: 'Evidence Ordinance ss. 137-146 [VERIFY]',
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'witnessExamBlocks',
          type: 'witnessExamPlanner',
          required: true,
          label: { en: 'Witness Examination Sequences (Chief / Cross / Re-Exam)', si: 'සාක්ෂි විමසීමේ අනුපිළිවෙල', ta: 'சாட்சி விசாரணை வரிசைகள்' },
          subFields: [
            { key: 'witnessName', type: 'text', label: { en: 'Witness Name', si: 'සාක්ෂිකරු', ta: 'சாட்சி' } },
            {
              key: 'stage',
              type: 'select',
              label: { en: 'Exam Stage', si: 'අදියර', ta: 'கட்டம்' },
              options: [
                { value: 'chief', label: { en: 'Examination-in-Chief (Open Questions)', si: 'ප්‍රධාන සාක්ෂිය', ta: 'முதன்மை விசாரணை' } },
                { value: 'cross', label: { en: 'Cross-Examination (Contradiction / Put Case)', si: 'හරස් ප්‍රශ්න', ta: 'குறுக்கு விசாரணை' } },
                { value: 're_exam', label: { en: 'Re-Examination (Clarify Ambiguity)', si: 'නැවත විමසීම', ta: 'மறுவிசாரணை' } },
              ],
            },
            { key: 'questionsOutline', type: 'text', label: { en: 'Planned Questions / Points to Put', si: 'සැලසුම් කළ ප්‍රශ්න', ta: 'திட்டமிட்ட கேள்விகள்' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'exam_planned', verifyByLawyerFlag: true, label: { en: 'Examination questions checked against Evidence Ordinance ss. 137-146.', si: 'සාක්ෂි විමසීමේ රීති පරීක්ෂා කරන ලදී.', ta: 'சாட்சி விசாரணை விதிகள் சரிபார்க்கப்பட்டன.' } },
      ],
    },
    {
      phaseNumber: 5,
      stepNumber: 3,
      stepKey: 'p5_s3_close_plaintiff',
      title: { en: 'Step 5.3 - Close of Plaintiff / Prosecution Case & No-Case Submission', si: 'පියවර 5.3 - පැමිණිල්ල අවසන් කිරීම හා No-Case දේශනය', ta: 'படி 5.3 - வாதி / அரசுத் தரப்பு முடிவு & No-Case சமர்ப்பணம்' },
      shortTitle: { en: 'Close Plaintiff / No Case', si: 'පැමිණිල්ල අවසන් කිරීම', ta: 'வாதி வழக்கு முடிவு' },
      purpose: { en: 'Verify every document marked Subject-to-Proof has been read in evidence, and evaluate whether Defence moves a No-Case-to-Answer submission.', si: 'සියලුම සලකුණු කළ ලේඛන කියවා අවසන් දැයි පරීක්ෂා කර No-Case තත්ත්වය ඇගයීම.', ta: 'குறியிடப்பட்ட ஆவணங்கள் நிரூபிக்கப்பட்டனவா & No-Case மதிப்பீடு.' },
      rulesNotes: [
        {
          title: { en: 'Marking vs Proving & Reading in Evidence', si: 'ලේඛන සාක්ෂියට ඇතුළත් කිරීම', ta: 'ஆவணங்களைச் சாட்சியில் வாசித்தல்' },
          body: {
            en: 'Ensure all tendered P-exhibits are formally closed and admitted on the record when closing the Plaintiff case; in Magistrate trials consider CCPA s. 200 No-Case acquittal.',
            si: 'නඩුව අවසන් කරන විට ඉදිරිපත් කළ සියලුම P-ලේඛන නඩු වාර්තාවට ඇතුළත් කරන්න.',
            ta: 'வழக்கை முடிக்கும்போது அனைத்து P-ஆவணங்களும் பதிவேட்டில் ஏற்கப்பட்டதை உறுதி செய்யவும்.',
          },
        },
      ],
      fields: [
        {
          key: 'plaintiffCloseChecklist',
          type: 'multiSelect',
          required: true,
          label: { en: 'Close of Case / No-Case Audit', si: 'පැමිණිල්ල අවසන් කිරීමේ පරීක්ෂාව', ta: 'வழக்கு முடிவு சரிபார்ப்பு' },
          options: [
            { value: 'exhibits_read', label: { en: 'All P-exhibits formally proved & closed in evidence', si: 'සියලු P-ලේඛන ඔප්පු කර ඇත', ta: 'அனைத்து P-ஆவணங்களும் நிரூபிக்கப்பட்டன' } },
            { value: 'prima_facie_met', label: { en: 'Prima facie elements established on all Issues', si: 'සියලු විවාදාංශ මූලිකව ඔප්පු කර ඇත', ta: 'அனைத்து சிக்கல்களுக்கும் அடிப்படை சான்று' } },
            { value: 'no_case_argued', label: { en: 'No-Case-to-Answer evaluation completed', si: 'No-Case විභාගය පරීක්ෂා කළා', ta: 'No-Case மதிப்பீடு முடிந்தது' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'close_pl_ok', label: { en: 'Close of Plaintiff / Prosecution audit completed.', si: 'පැමිණිල්ල අවසන් කිරීමේ විගණනය සම්පූර්ණයි.', ta: 'வாதி வழக்கு முடிவுத் தணிக்கை முடிந்தது.' } },
      ],
    },
    {
      phaseNumber: 5,
      stepNumber: 4,
      stepKey: 'p5_s4_defence_case',
      title: { en: 'Step 5.4 - Defence Case, Dock Statement & D-Exhibits', si: 'පියවර 5.4 - විත්තියේ නඩුව, විත්ති කූඩු ප්‍රකාශය සහ D-ලේඛන', ta: 'படி 5.4 - பிரதிவாதி தரப்பு, கூண்டு அறிக்கை & D-ஆவணங்கள்' },
      shortTitle: { en: 'Defence Case', si: 'විත්තියේ නඩුව', ta: 'பிரதிவாதி தரப்பு' },
      purpose: { en: 'Record Defence witnesses, D-exhibits, or accused election between silence, unsworn dock statement, or sworn testimony.', si: 'විත්තියේ සාක්ෂිකරුවන්, D-ලේඛන හෝ විත්ති කූඩු ප්‍රකාශය සටහන් කරන්න.', ta: 'பிரதிவாதி சாட்சிகள், D-ஆவணங்கள் & கூண்டு அறிக்கை பதிவு.' },
      rulesNotes: [
        {
          title: { en: 'Accused Rights at Defence Election (Criminal)', si: 'විත්තියේ තේරීම් අයිතිය', ta: 'பிரதிவாதி தேர்வு உரிமை' },
          body: {
            en: 'In criminal trials, the accused may remain silent, make an unsworn statement from the dock (no cross-examination), or give sworn evidence from the witness box.',
            si: 'අපරාධ නඩුවකදී චූදිතයාට නිහඬව සිටීමට, විත්ති කූඩුවේ සිට ප්‍රකාශයක් කිරීමට හෝ දිවුරුම් පිට සාක්ෂි දීමට හැකිය.',
            ta: 'குற்றவியல் வழக்கில் அமைதியாக இருக்கலாம், கூண்டு அறிக்கை அளிக்கலாம் அல்லது சாட்சியமளிக்கலாம்.',
          },
        },
      ],
      fields: [
        { key: 'defenceCaseSummary', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Defence Testimony / Dock Statement & Rebuttal Summary', si: 'විත්තියේ සාක්ෂි හා ප්‍රතික්ෂේප සාරාංශය', ta: 'பிரதிவாதி சாட்சியம் & மறுப்புச் சுருக்கம்' } },
      ],
      validationChecklist: [
        { id: 'defence_logged', label: { en: 'Defence case and D-exhibits recorded.', si: 'විත්තියේ නඩුව වාර්තා කරන ලදී.', ta: 'பிரதிவாதி தரப்பு பதிவு செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 5,
      stepNumber: 5,
      stepKey: 'p5_s5_written_submissions',
      title: { en: 'Step 5.5 - Written Submissions Brief & Simulation Launch', si: 'පියවර 5.5 - ලිඛිත දේශන සකස් කිරීම හා අධිකරණ අනුකරණය', ta: 'படி 5.5 - எழுத்துப்பூர்வ சமர்ப்பணம் & நீதிமன்ற உருவகப்படுத்துதல்' },
      shortTitle: { en: 'Written Submissions', si: 'ලිඛිත දේශන', ta: 'எழுத்துப்பூர்வ சமர்ப்பணம்' },
      purpose: { en: 'Synthesize Issues, Notes of Evidence citations, statutory & case-law submissions, and export formal Written Submissions Brief.', si: 'විවාදාංශ, සාක්ෂි සටහන් සහ නීතිමය දේශන ඇතුළත් ලිඛිත දේශන කෙටුම්පත් කරන්න.', ta: 'சிக்கல்கள், சாட்சியக் குறிப்பு & சட்ட சமர்ப்பணங்களைத் தொகுக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Written Submissions Standard', si: 'ලිඛිත දේශන ප්‍රමිතිය', ta: 'எழுத்துப்பூர்வ சமர்ப்பணத் தரம்' },
          body: {
            en: 'Address each settled Issue in exact numeric order citing witness transcript dates, P/D exhibit marks, and verified Sri Lankan statutes/authorities.',
            si: 'සෑම විවාදාංශයක්ම අංක පිළිවෙළට සාක්ෂි සහ ලේඛන සඳහන් කරමින් විග්‍රහ කරන්න.',
            ta: 'ஒவ்வொரு சிக்கலையும் எண் வரிசையில் சாட்சியம் & ஆவணங்களுடன் விளக்குங்கள்.',
          },
        },
      ],
      fields: [
        { key: 'writtenSubmissionDate', type: 'date', required: true, label: { en: 'Court-Fixed Written Submissions Filing Date', si: 'ලිඛිත දේශන ගොනු කළ යුතු දිනය', ta: 'சமர்ப்பணம் தாக்கல் செய்ய வேண்டிய திகதி' } },
        { key: 'issueByIssueArguments', type: 'longText', required: true, minLength: 20, minWords: 5, label: { en: 'Issue-by-Issue Legal & Evidentiary Submissions', si: 'විවාදාංශ අනුව නීතිමය හා සාක්ෂිමය තර්ක', ta: 'சிக்கல் வாரியான சட்ட & சான்று வாதங்கள்' } },
        { key: 'authoritiesCited', type: 'text', required: false, label: { en: 'Verified Authorities & Case Citations (Mark [AUTHORITY TO BE ADDED] if unverified)', si: 'තහවුරු කළ නඩු තීන්දු හා පනත්', ta: 'சரிபார்க்கப்பட்ட சட்ட மேற்கோள்கள்' } },
      ],
      validationChecklist: [
        { id: 'submissions_ready', verifyByLawyerFlag: true, label: { en: 'Written Submissions Brief verified for Counsel settlement.', si: 'ලිඛිත දේශන පරීක්ෂා කරන ලදී.', ta: 'எழுத்துப்பூர்வ சமர்ப்பணம் சரிபார்க்கப்பட்டது.' } },
      ],
      documents: [
        {
          id: 'written_submissions_doc',
          docType: 'written_submissions',
          title: { en: 'Written Submissions Brief', si: 'ලිඛිත දේශන සංග්‍රහය', ta: 'எழுத்துப்பூர்வ சமர்ப்பணம்' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const caseNo = String(getCaseValue(ctx.allStepData, '4.1.courtCaseNumber') || '[TO BE CONFIRMED]');
            return {
              title: `WRITTEN SUBMISSIONS - ${caseNo}`,
              subtitle: `Matter: ${ctx.caseTitle} (${ctx.caseCode})`,
              content: [
                `WRITTEN SUBMISSIONS ON BEHALF OF CLIENT`,
                `Case No.: ${caseNo} | Filing Date: ${String(ctx.formData.writtenSubmissionDate || '[TO BE CONFIRMED]')}`,
                `1. ISSUE-BY-ISSUE SUBMISSIONS ON EVIDENCE & LAW:\n${String(ctx.formData.issueByIssueArguments || '[TO BE CONFIRMED]')}`,
                `2. CITED STATUTES & AUTHORITIES:\n${String(ctx.formData.authoritiesCited || '[AUTHORITY TO BE ADDED]')}`,
                `3. CONCLUSION & RELIEF PRAYED:\nRespectfully submitted that judgment be entered as prayed for with taxed costs.`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
