import { AdrModuleDefinition, getCaseValue } from '../types';

export const ADR_MODULES: AdrModuleDefinition[] = [
  {
    moduleNumber: 1,
    moduleType: 'community_mediation',
    title: {
      en: 'Module 1 - Community Mediation (Mediation Boards Act No. 72 of 1988)',
      si: 'මොඩියුලය 1 - ප්‍රජා සමථ මණ්ඩල ක්‍රියාවලිය (1988 අංක 72 පනත)',
      ta: 'தொகுதி 1 - சமூக சமரச சபை (1988 இன் 72 ஆம் இலக்க சட்டம்)',
    },
    shortTitle: { en: '1. Community Mediation', si: '1. ප්‍රජා සමථ මණ්ඩලය', ta: '1. சமூக சமரசம்' },
    statuteBadge: 'Mediation Boards Act No. 72 of 1988',
    description: {
      en: 'Mandatory pre-action screening for claims <= LKR 1,000,000 & Second Schedule minor offences, confidentiality rules, no-lawyer attendance bar, and Certificate of Non-Settlement tracking.',
      si: 'රු. 1,000,000ට අඩු ඉල්ලීම් සහ දෙවන උපලේඛන සුළු වැරදි සඳහා සමථ මණ්ඩල ක්‍රියාවලිය සහ නොවිසඳුණු සහතිකය.',
      ta: 'ரூ. 1,000,000 க்கு உட்பட்ட கோரிக்கைகள் மற்றும் தீர்வற்ற சான்றிதழ் பதிவு.',
    },
    steps: [
      {
        phaseNumber: 1,
        stepNumber: 1,
        stepKey: 'adr1_s1_eligibility',
        title: { en: 'Step 1.1 - Threshold, Confidentiality & No-Lawyer Prohibition', si: 'පියවර 1.1 - සීමාව, රහස්‍යභාවය සහ නීතිඥ පෙනී සිටීමේ තහනම', ta: 'படி 1.1 - எல்லை, இரகசியத்தன்மை & சட்டத்தரணி தடை' },
        shortTitle: { en: 'Screening & Application', si: 'පරීක්ෂාව සහ අයදුම', ta: 'சரிபார்ப்பு & விண்ணப்பம்' },
        purpose: { en: 'Confirm dispute falls within LKR 1,000,000 civil ceiling or Second Schedule offences, acknowledge strict confidentiality, and prepare Board Application.', si: 'රු. 1,000,000 සීමාව හා දෙවන උපලේඛනය පරීක්ෂා කර සමථ අයදුම්පත සකස් කරන්න.', ta: 'ரூ. 1,000,000 எல்லையை உறுதிப்படுத்தி விண்ணப்பத்தைத் தயாரிக்கவும்.' },
        popups: [
          {
            id: 'adr_no_lawyer',
            variant: 'confidentiality',
            title: {
              en: 'Mandatory Confidentiality & No-Lawyer Representation Notice',
              si: 'රහස්‍යභාවය සහ නීතිඥවරුන් පෙනී සිටීම තහනම් කිරීමේ නිවේදනය',
              ta: 'இரகசியத்தன்மை & சட்டத்தரணி ஆஜராகத் தடை அறிவிப்பு',
            },
            body: {
              en: 'Under the Mediation Boards Act No. 72 of 1988, NO Attorney-at-Law may appear for or represent any party at a Community Mediation Board sitting (s. 15). All statements made during mediation are strictly privileged and inadmissible in subsequent court proceedings.',
              si: '1988 අංක 72 පනත යටතේ සමථ මණ්ඩල රැස්වීම්වලදී කිසිදු නීතිඥවරයෙකුට පෙනී සිටිය නොහැක. සමථ සාකච්ඡා රහස්‍ය වේ.',
              ta: '1988 இன் 72 ஆம் இலக்க சட்டத்தின் கீழ் சமரச சபையின் முன் சட்டத்தரணிகள் ஆஜராக முடியாது. பேச்சுவார்த்தைகள் இரகசியமானவை.',
            },
            statuteRef: 'Mediation Boards Act No. 72 of 1988',
          },
        ],
        rulesNotes: [
          {
            title: { en: '60-Day / 30-Day Completion Window', si: 'දින 60 / දින 30 කාල සීමාව', ta: '60 நாள் / 30 நாள் எல்லை' },
            body: {
              en: 'Community Mediation Board must endeavour to conclude civil mediation within 60 days (30 days for Second Schedule criminal referrals) before issuing a Certificate of Non-Settlement.',
              si: 'සිවිල් ආරවුල් දින 60ක් ඇතුළත සහ අපරාධ ආරවුල් දින 30ක් ඇතුළත අවසන් කළ යුතුය.',
              ta: 'குடியியல் பிணக்கு 60 நாட்களுக்குள்ளும், குற்றவியல் 30 நாட்களுக்குள்ளும் முடிக்கப்பட வேண்டும்.',
            },
            statuteRef: 'Mediation Boards Act No. 72 of 1988',
          },
        ],
        fields: [
          {
            key: 'disputeCategory',
            type: 'select',
            required: true,
            label: { en: 'Mediation Referral Basis', si: 'සමථ යොමු කිරීමේ පදනම', ta: 'சமரச அடிப்படை' },
            options: [
              { value: 'civil_under_1m', label: { en: 'Civil Debt / Property / Contract <= LKR 1,000,000', si: 'සිවිල් ඉල්ලීම <= රු. 1,000,000', ta: 'குடியியல் கோரிக்கை <= ரூ. 1,000,000' } },
              { value: 'second_schedule_offence', label: { en: 'Second Schedule Compoundable Minor Offence', si: 'දෙවන උපලේඛන සුළු වරද', ta: '2ஆம் அட்டவணை சிறு குற்றம்' } },
            ],
          },
          { key: 'applicantDetails', type: 'personBlock', required: true, label: { en: 'Applicant Party Particulars', si: 'අයදුම්කරුගේ තොරතුරු', ta: 'விண்ணப்பதாரர் விவரங்கள்' } },
          { key: 'respondentDetails', type: 'personBlock', required: true, label: { en: 'Opposing Party Particulars', si: 'වගඋත්තරකරුගේ තොරතුරු', ta: 'எதிர்த்தரப்பினர் விவரங்கள்' } },
          { key: 'disputeSummary', type: 'longText', required: true, minLength: 12, minWords: 3, label: { en: 'Concise Factual Summary for Mediation Board Application', si: 'සමථ මණ්ඩලයට ඉදිරිපත් කරන කෙටි විස්තරය', ta: 'சமரச சபை விண்ணப்பச் சுருக்கம்' } },
        ],
        validationChecklist: [
          { id: 'conf_ack', label: { en: 'No-lawyer attendance bar and privilege explained to party.', si: 'නීතිඥ තහනම හා රහස්‍යභාවය පැහැදිලි කරන ලදී.', ta: 'சட்டத்தரணி தடை மற்றும் இரகசியத்தன்மை விளக்கப்பட்டது.' } },
        ],
        documents: [
          {
            id: 'community_mediation_app',
            docType: 'mediation_board_application',
            title: { en: 'Community Mediation Board Application (Form)', si: 'ප්‍රජා සමථ මණ්ඩල අයදුම්පත', ta: 'சமூக சமரச சபை விண்ணப்பம்' },
            footerReviewNote: 'Draft for review by an Attorney-at-Law',
            templateBuilder: (ctx) => {
              const app = ctx.formData.applicantDetails as Record<string, string> | undefined;
              const resp = ctx.formData.respondentDetails as Record<string, string> | undefined;
              return {
                title: `APPLICATION TO COMMUNITY MEDIATION BOARD - ${ctx.district.toUpperCase()}`,
                subtitle: `Mediation Boards Act No. 72 of 1988 | Ref: ${ctx.caseCode}`,
                content: [
                  `TO: The Chairman, Community Mediation Board Panel (${ctx.district})`,
                  `APPLICANT: ${app?.fullName || '[Applicant]'}, ${app?.address || '[Address]'} (Tel: ${app?.phone || '[Phone]'})`,
                  `OPPOSING PARTY: ${resp?.fullName || '[Respondent]'}, ${resp?.address || '[Address]'}`,
                  `BASIS: ${String(ctx.formData.disputeCategory || 'civil_under_1m')}`,
                  `SUMMARY OF DISPUTE:\n${String(ctx.formData.disputeSummary || '[TO BE CONFIRMED]')}`,
                  `NOTE: Party attends strictly in person without Attorney-at-Law representation pursuant to Act No. 72 of 1988.`,
                ].join('\n\n'),
              };
            },
          },
        ],
      },
      {
        phaseNumber: 1,
        stepNumber: 2,
        stepKey: 'adr1_s2_outcome',
        title: { en: 'Step 1.2 - Board Outcome: Settlement Deed vs Certificate of Non-Settlement', si: 'පියවර 1.2 - සමථ ප්‍රතිඵලය: සමථ ගිවිසුම හෝ නොවිසඳුණු සහතිකය', ta: 'படி 1.2 - முடிவு: சமரச ஒப்பந்தம் அல்லது தீர்வற்ற சான்றிதழ்' },
        shortTitle: { en: 'Settlement / Non-Settlement', si: 'ප්‍රතිඵලය හා සහතිකය', ta: 'முடிவு & சான்றிதழ்' },
        purpose: { en: 'Record Mediation Board Outcome: generate Settlement Record or log Certificate of Non-Settlement to unlock court filing in Practice Your Case Phase 2.', si: 'සමථ ගිවිසුම හෝ නොවිසඳුණු සහතිකය සටහන් කර අධිකරණ නඩු පැවරීමට යොමු කරන්න.', ta: 'சமரச ஒப்பந்தம் அல்லது தீர்வற்ற சான்றிதழைப் பதிவு செய்க.' },
        rulesNotes: [
          {
            title: { en: 'Non-Settlement Unlocks Court Plaint', si: 'නොවිසඳුණු සහතිකයෙන් නඩු පැවරීම විවෘත වේ', ta: 'தீர்வற்ற சான்றிதழ் வழக்குத் தாக்கலைத் திறக்கும்' },
            body: {
              en: 'Once a Certificate of Non-Settlement is issued, annex the original certificate to your Plaint in Practice Your Case (Phase 2/3) to satisfy Act No. 72 of 1988.',
              si: 'නොවිසඳුණු සහතිකය ලැබුණු පසු Practice Your Case අදියර 2/3 වෙත පිවිසිය හැක.',
              ta: 'தீர்வற்ற சான்றிதழ் பெற்ற பின் Practice Your Case கட்டம் 2/3 இல் தொடரலாம்.',
            },
          },
        ],
        fields: [
          {
            key: 'mediationOutcome',
            type: 'radio',
            required: true,
            label: { en: 'Community Mediation Board Outcome', si: 'සමථ මණ්ඩල ප්‍රතිඵලය', ta: 'சமரச சபை முடிவு' },
            options: [
              { value: 'settled', label: { en: 'Amicably Settled (Issue Settlement Record)', si: 'සමථයකට පත් විය', ta: 'சமரசம் ஏற்பட்டது' } },
              { value: 'non_settled', label: { en: 'Certificate of Non-Settlement Issued (Unlock Court Track)', si: 'නොවිසඳුණු සහතිකය නිකුත් කරන ලදී', ta: 'தீர்வற்ற சான்றிதழ் வழங்கப்பட்டது' } },
            ],
          },
          { key: 'outcomeDate', type: 'date', required: true, label: { en: 'Date of Settlement / Non-Settlement Certificate', si: 'සහතිකයේ දිනය', ta: 'சான்றிதழ் திகதி' } },
          { key: 'settlementTermsOrCertNo', type: 'longText', required: true, minLength: 8, minWords: 2, label: { en: 'Settlement Repayment Terms OR Certificate of Non-Settlement Number', si: 'සමථ කොන්දේසි හෝ නොවිසඳුණු සහතික අංකය', ta: 'சமரச நிபந்தனைகள் அல்லது சான்றிதழ் எண்' } },
        ],
        validationChecklist: [
          { id: 'adr1_outcome_done', label: { en: 'Mediation outcome and certificate/settlement particulars logged.', si: 'සමථ ප්‍රතිඵලය වාර්තා කරන ලදී.', ta: 'சமரச முடிவு பதிவு செய்யப்பட்டது.' } },
        ],
        documents: [
          {
            id: 'community_outcome_doc',
            docType: 'community_mediation_outcome',
            title: { en: 'Community Mediation Outcome / Non-Settlement Record', si: 'සමථ ප්‍රතිඵල වාර්තාව', ta: 'சமரச முடிவுப் பதிவு' },
            footerReviewNote: 'Draft for review by an Attorney-at-Law',
            templateBuilder: (ctx) => ({
              title: `COMMUNITY MEDIATION RECORD (${String(ctx.formData.mediationOutcome || 'outcome').toUpperCase()})`,
              subtitle: `Matter Ref: ${ctx.caseCode} | District: ${ctx.district}`,
              content: [
                `Act Reference: Mediation Boards Act No. 72 of 1988`,
                `Outcome: ${String(ctx.formData.mediationOutcome || '[TO BE CONFIRMED]')}`,
                `Outcome / Certificate Date: ${String(ctx.formData.outcomeDate || '[TO BE CONFIRMED]')}`,
                `Terms / Certificate Reference:\n${String(ctx.formData.settlementTermsOrCertNo || '[TO BE CONFIRMED]')}`,
              ].join('\n\n'),
            }),
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 2,
    moduleType: 'commercial_mediation',
    title: {
      en: 'Module 2 - Commercial Mediation (Act No. 13 of 2026 & Act No. 5 of 2024)',
      si: 'මොඩියුලය 2 - වාණිජ සමථකරණය (2026 අංක 13 හා 2024 අංක 5 පනත්)',
      ta: 'தொகுதி 2 - வர்த்தக சமரசம் (சட்டம் 13/2026 & சட்டம் 5/2024)',
    },
    shortTitle: { en: '2. Commercial Mediation', si: '2. වාණිජ සමථකරණය', ta: '2. வர்த்தக சமரசம்' },
    statuteBadge: 'Act No. 13 of 2026 | Act No. 5 of 2024',
    description: {
      en: 'Strictly distinguishes Domestic Commercial Mediation (Act No. 13 of 2026, cost sanctions for unreasonable refusal) from Cross-Border Singapore Convention Agreements (Act No. 5 of 2024), with multi-party Settlement Builder.',
      si: 'දේශීය වාණිජ සමථ පනත (2026/13) සහ සිංගප්පූරු සම්මුති පනත (2024/5) වෙන් කර හඳුනාගැනීම හා බහු-පාර්ශ්ව සමථ ගිවිසුම් සැකසීම.',
      ta: 'உள்நாட்டு வர்த்தக சமரசம் (13/2026) மற்றும் சிங்கப்பூர் மாநாட்டுச் சட்டம் (5/2024) பிரித்து கையாளும் தொகுதி.',
    },
    steps: [
      {
        phaseNumber: 2,
        stepNumber: 1,
        stepKey: 'adr2_s1_statute_split',
        title: { en: 'Step 2.1 - Statutory Track Split (Act 13 of 2026 vs Act 5 of 2024)', si: 'පියවර 2.1 - පනත් දෙක වෙන් කිරීම (2026/13 vs 2024/5)', ta: 'படி 2.1 - சட்டப் பிரிப்பு (13/2026 vs 5/2024)' },
        shortTitle: { en: 'Act 13/2026 vs 5/2024', si: 'පනත් තේරීම', ta: 'சட்டப் பிரிப்பு' },
        purpose: { en: 'Select strictly between Domestic Commercial Mediation (Act No. 13 of 2026) and International Settlement Enforcement (Singapore Convention Act No. 5 of 2024), and log Invitation to Mediate.', si: 'දේශීය වාණිජ සමථකරණය හෝ ජාත්‍යන්තර සිංගප්පූරු සම්මුතිය තෝරන්න.', ta: 'உள்நாட்டு அல்லது சர்வதேச சிங்கப்பூர் மாநாட்டுப் பாதையைத் தேர்ந்தெடுக்கவும்.' },
        rulesNotes: [
          {
            title: { en: 'Separate Statutory Regimes', si: 'වෙනස් ව්‍යවස්ථාපිත ක්‍රම දෙකකි', ta: 'இரு வேறு சட்ட விதிகள்' },
            body: {
              en: 'Act No. 13 of 2026 governs Sri Lankan domestic civil/commercial mediation & empowers courts to impose adverse costs for unreasonable refusal to mediate. Act No. 5 of 2024 (Singapore Convention) applies exclusively to international commercial mediated settlement agreements across borders.',
              si: '2026 අංක 13 දේශීය වාණිජ සමථ සඳහා වන අතර 2024 අංක 5 ජාත්‍යන්තර සමථ ගිවිසුම් බලාත්මක කිරීමට පමණක් අදාළ වේ.',
              ta: 'சட்டம் 13/2026 உள்நாட்டு வர்த்தக சமரசம்; சட்டம் 5/2024 எல்லை தாண்டிய சிங்கப்பூர் மாநாட்டு சமரச ஒப்பந்தங்களுக்கு மட்டுமே.',
            },
            statuteRef: 'Mediation (Civil & Commercial Disputes) Act No. 13 of 2026; Singapore Convention Act No. 5 of 2024',
          },
        ],
        fields: [
          {
            key: 'commercialMediationAct',
            type: 'radio',
            required: true,
            label: { en: 'Select Governing Statute (Never Mix)', si: 'අදාළ පනත තෝරන්න', ta: 'பொருந்தும் சட்டத்தைத் தேர்ந்தெடுக்கவும்' },
            options: [
              { value: 'act_13_2026_domestic', label: { en: 'Act No. 13 of 2026 - Domestic Civil / Commercial Mediation (Pre-Litigation / Cost Sanctions)', si: '2026 අංක 13 - දේශීය වාණිජ සමථ පනත', ta: 'சட்டம் 13/2026 - உள்நாட்டு வர்த்தக சமரசம்' } },
              { value: 'act_5_2024_singapore', label: { en: 'Act No. 5 of 2024 - Cross-Border Singapore Convention International Settlement Agreement', si: '2024 අංක 5 - ජාත්‍යන්තර සිංගප්පූරු සම්මුති පනත', ta: 'சட்டம் 5/2024 - சிங்கப்பூர் மாநாட்டுச் சட்டம்' } },
            ],
          },
          { key: 'mediatorInstitution', type: 'text', required: true, defaultValue: 'Commercial Mediation Centre of Sri Lanka / Private Panel', label: { en: 'Mediation Centre / Accredited Mediator', si: 'සමථ මධ්‍යස්ථානය / මැදිහත්කරු', ta: 'சமரச மையம் / மத்தியஸ்தர்' } },
          { key: 'unreasonableRefusalServed', type: 'checkbox', visibleWhen: { field: 'commercialMediationAct', equals: 'act_13_2026_domestic' }, label: { en: 'Written Invitation to Mediate Served (Triggering Act 13/2026 Refusal Cost Record)', si: 'ලිඛිත සමථ ආරාධනය භාර දී ඇත', ta: 'சமரச அழைப்பு எழுத்துப்பூர்வமாக வழங்கப்பட்டது' } },
        ],
        validationChecklist: [
          { id: 'act_split_ok', label: { en: 'Correct Act (13/2026 domestic vs 5/2024 international) confirmed.', si: 'නිවැරදි පනත තෝරාගැනීම තහවුරුයි.', ta: 'சரியான சட்டம் உறுதி செய்யப்பட்டது.' } },
        ],
      },
      {
        phaseNumber: 2,
        stepNumber: 2,
        stepKey: 'adr2_s2_settlement_builder',
        title: { en: 'Step 2.2 - Multi-Party Commercial Settlement Agreement Builder & E-Signatures', si: 'පියවර 2.2 - බහු-පාර්ශ්ව වාණිජ සමථ ගිවිසුම සහ විද්‍යුත් අත්සන්', ta: 'படி 2.2 - பல்தரப்பு வர்த்தக சமரச ஒப்பந்தம் & மின் கையொப்பம்' },
        shortTitle: { en: 'Settlement Builder & Sign', si: 'සමථ ගිවිසුම හා අත්සන්', ta: 'சமரச ஒப்பந்தம்' },
        purpose: { en: 'Build structured payment/performance milestone table, default acceleration clause, and party/mediator e-signatures.', si: 'ගෙවීම් කාලසටහන, කඩකිරීමේ වගන්ති සහ පාර්ශ්ව අත්සන් සහිත සමථ ගිවිසුම සකස් කරන්න.', ta: 'கட்டண அட்டவணை, நிபந்தனைகள் மற்றும் மின் கையொப்பத்துடன் ஒப்பந்தம் உருவாக்குங்கள்.' },
        rulesNotes: [
          {
            title: { en: 'Mediator Attestation Requirement (Act 5 of 2024 / Act 13 of 2026)', si: 'මැදිහත්කරුගේ සහතික කිරීම', ta: 'மத்தியஸ்தர் சான்றொப்பம்' },
            body: {
              en: 'Under the Singapore Convention (Act 5 of 2024), enforcement requires proof that the settlement resulted from mediation (mediator signature or institution attestation).',
              si: 'ගිවිසුම සමථකරණයක ප්‍රතිඵලයක් බවට මැදිහත්කරුගේ අත්සන හෝ ආයතනික සහතිකය අවශ්‍ය වේ.',
              ta: 'சிங்கப்பூர் மாநாட்டின் கீழ் மத்தியஸ்தர் கையொப்பம் அல்லது மைய சான்று அவசியம்.',
            },
          },
        ],
        fields: [
          {
            key: 'settlementMilestones',
            type: 'settlementTable',
            required: true,
            label: { en: 'Multi-Party Settlement Payment / Performance Schedule', si: 'සමථ ගෙවීම් හා කාර්ය සාධන වගුව', ta: 'சமரச கட்டண & நிறைவேற்றல் அட்டவணை' },
            subFields: [
              { key: 'partyResponsible', type: 'text', label: { en: 'Paying / Performing Party', si: 'ගෙවන පාර්ශ්වය', ta: 'செலுத்தும் தரப்பு' } },
              { key: 'dueDate', type: 'date', label: { en: 'Due Date', si: 'අවසන් දිනය', ta: 'கெடு திகதி' } },
              { key: 'amountOrObligation', type: 'text', label: { en: 'LKR Amount / Specific Act', si: 'මුදල / කාර්යය', ta: 'தொகை / கடமை' } },
            ],
          },
          { key: 'partyASignature', type: 'eSignature', required: true, label: { en: 'First Party Authorised Signatory', si: 'පළමු පාර්ශ්වයේ අත්සන', ta: 'முதல் தரப்பு கையொப்பம்' } },
        ],
        validationChecklist: [
          { id: 'settlement_signed', label: { en: 'Settlement milestones and mediator attestation clauses verified.', si: 'සමථ වගන්ති සහ අත්සන් තහවුරු කරන ලදී.', ta: 'சமரச விதிகள் மற்றும் கையொப்பம் சரிபார்க்கப்பட்டன.' } },
        ],
        documents: [
          {
            id: 'commercial_settlement_deed',
            docType: 'commercial_mediation_settlement',
            title: { en: 'Commercial Mediation Settlement Agreement', si: 'වාණිජ සමථ ගිවිසුම', ta: 'வர்த்தக சமரச ஒப்பந்தம்' },
            footerReviewNote: 'Draft for review by an Attorney-at-Law',
            templateBuilder: (ctx) => {
              const act = String(getCaseValue(ctx.allStepData, '2.1.commercialMediationAct') || 'act_13_2026_domestic');
              const sched = Array.isArray(ctx.formData.settlementMilestones)
                ? ctx.formData.settlementMilestones.map((r: Record<string, unknown>, i: number) => `${i + 1}. ${r.partyResponsible || 'Party'} - Due ${r.dueDate || 'TBD'}: ${r.amountOrObligation || ''}`).join('\n')
                : '[TO BE CONFIRMED]';
              return {
                title: act === 'act_5_2024_singapore' ? `INTERNATIONAL MEDIATED SETTLEMENT AGREEMENT (ACT NO. 5 OF 2024)` : `COMMERCIAL MEDIATED SETTLEMENT AGREEMENT (ACT NO. 13 OF 2026)`,
                subtitle: `Matter Ref: ${ctx.caseCode} | Mediator: ${String(getCaseValue(ctx.allStepData, '2.1.mediatorInstitution') || '[Mediator]')}`,
                content: [
                  `GOVERNING STATUTE: ${act === 'act_5_2024_singapore' ? 'Recognition & Enforcement of International Settlement Agreements Resulting from Mediation Act No. 5 of 2024' : 'Mediation (Civil and Commercial Disputes) Act No. 13 of 2026'}`,
                  `SETTLEMENT MILESTONES & OBLIGATIONS:\n${sched}`,
                  `MEDIATOR ATTESTATION & DEFAULT CLAUSE:\nThis agreement was concluded through formal mediation. Upon default of any instalment, the entire balance becomes immediately enforceable without further notice.`,
                  `Authorised Signatory: ${String((ctx.formData.partyASignature as Record<string, string>)?.signedBy || '[Pending Signature]')}`,
                ].join('\n\n'),
              };
            },
          },
        ],
      },
    ],
  },
  {
    moduleNumber: 3,
    moduleType: 'arbitration',
    title: {
      en: 'Module 3 - Arbitration (Arbitration Act No. 11 of 1995)',
      si: 'මොඩියුලය 3 - බේරුම්කරණය (1995 අංක 11 දරන බේරුම්කරණ පනත)',
      ta: 'தொகுதி 3 - நடுவர் தீர்ப்பு (1995 இன் 11 ஆம் இலக்க சட்டம்)',
    },
    shortTitle: { en: '3. Arbitration (Act 11/95)', si: '3. බේරුම්කරණය', ta: '3. நடுவர் தீர்ப்பு' },
    statuteBadge: 'Arbitration Act No. 11 of 1995',
    description: {
      en: 'Section 5 stay-of-court-action alert, Arbitration Clause & Seat audit, Notice of Arbitration, Tribunal composition, Interim Measures (s. 13), and Final Award tracking.',
      si: 's. 5 අධිකරණ නඩු අත්හිටුවීමේ අවවාදය, බේරුම්කරණ දැන්වීම, විනිශ්චය සභාව, අතුරු පියවර හා තීරණය.',
      ta: 'பிரிவு 5 வழக்குத் தடை எச்சரிக்கை, நடுவர் அறிவிப்பு, தீர்ப்பாயம் & இடைக்கால நடவடிக்கை.',
    },
    steps: [
      {
        phaseNumber: 3,
        stepNumber: 1,
        stepKey: 'adr3_s1_clause_notice',
        title: { en: 'Step 3.1 - Section 5 Stay Alert, Clause Audit & Notice of Arbitration', si: 'පියවර 3.1 - s. 5 අත්හිටුවීමේ අවවාදය සහ බේරුම්කරණ දැන්වීම', ta: 'படி 3.1 - பிரிவு 5 தடை எச்சரிக்கை & நடுவர் அறிவிப்பு' },
        shortTitle: { en: 'Clause Audit & Notice', si: 'ගිවිසුම් වගන්තිය හා දැන්වීම', ta: 'விதி & அறிவிப்பு' },
        purpose: { en: 'Audit written arbitration clause (s. 3), check court stay risk under s. 5, and issue formal Notice of Arbitration.', si: 'ලිඛිත බේරුම්කරණ වගන්තිය පරීක්ෂා කර බේරුම්කරණ දැන්වීම නිකුත් කරන්න.', ta: 'எழுத்து நடுவர் விதியைச் சரிபார்த்து நடுவர் அறிவிப்பை வெளியிடவும்.' },
        popups: [
          {
            id: 'arb_sec5_stay',
            variant: 'warning',
            title: { en: 'Section 5 Stay of Court Proceedings Alert', si: '5 වගන්තිය - අධිකරණ නඩු අත්හිටුවීමේ අවවාදය', ta: 'பிரிவு 5 நீதிமன்ற வழக்குத் தடை எச்சரிக்கை' },
            body: {
              en: 'Under Section 5 of Arbitration Act No. 11 of 1995, if a party institutes court proceedings despite a valid written arbitration agreement, the High Court / District Court MUST object/stay proceedings if the opposing party objects before taking a step in the action.',
              si: 'වලංගු බේරුම්කරණ වගන්තියක් තිබියදී අධිකරණයේ නඩු පැවරුවහොත් 5 වගන්තිය යටතේ අධිකරණයට එම නඩුව අත්හිටුවිය හැක.',
              ta: 'செல்லுபடியாகும் நடுவர் ஒப்பந்தம் இருக்கும்போது நீதிமன்றத்தில் வழக்குத் தொடர்ந்தால் பிரிவு 5 கீழ் வழக்கு நிறுத்தப்படும்.',
            },
            statuteRef: 'Arbitration Act No. 11 of 1995, s. 5',
          },
        ],
        rulesNotes: [
          {
            title: { en: 'Separability & Kompetenz-Kompetenz (ss. 11-12)', si: 'විනිශ්චය සභාවේ ස්වාධීන බලය (11-12)', ta: 'பிரிவுகள் 11-12' },
            body: {
              en: 'An arbitration clause is independent of the main contract; the Tribunal rules on its own jurisdiction under s. 11.',
              si: 'බේරුම්කරණ වගන්තිය මූලික ගිවිසුමෙන් ස්වාධීන වන අතර විනිශ්චය සභාව තම බලය තීරණය කරයි.',
              ta: 'நடுவர் விதி முதன்மை ஒப்பந்தத்திலிருந்து சுயாதீனமானது.',
            },
          },
        ],
        fields: [
          { key: 'arbitrationClauseText', type: 'longText', required: true, minLength: 15, minWords: 4, label: { en: 'Exact Arbitration Clause & Seat (Colombo / Foreign Seat)', si: 'බේරුම්කරණ වගන්තිය හා ස්ථානය', ta: 'நடுவர் விதி & இடம்' } },
          { key: 'institutionOrAdHoc', type: 'select', required: true, label: { en: 'Rules / Institution', si: 'ආයතනය හෝ රීති', ta: 'நிறுவனம் / விதிகள்' }, options: [{ value: 'slnac', label: { en: 'SLNAC / ICLP Arbitration Centre', si: 'SLNAC / ICLP මධ්‍යස්ථානය', ta: 'SLNAC / ICLP மையம்' } }, { value: 'ad_hoc_act11', label: { en: 'Ad Hoc under Arbitration Act No. 11 of 1995', si: '1995 අංක 11 පනත යටතේ ස්වාධීන', ta: 'சட்டம் 11/1995 Ad Hoc' } }] },
        ],
        validationChecklist: [
          { id: 'arb_notice_ok', label: { en: 'Written arbitration clause and s. 5 implications reviewed.', si: 'බේරුම්කරණ වගන්තිය සහ 5 වගන්තිය පරීක්ෂා කරන ලදී.', ta: 'நடுவர் விதி & பிரிவு 5 சரிபார்க்கப்பட்டது.' } },
        ],
        documents: [
          {
            id: 'notice_of_arbitration',
            docType: 'notice_of_arbitration',
            title: { en: 'Formal Notice of Arbitration (Act No. 11 of 1995)', si: 'විධිමත් බේරුම්කරණ දැන්වීම', ta: 'அதிகாரப்பூர்வ நடுவர் அறிவிப்பு' },
            footerReviewNote: 'Draft for review by an Attorney-at-Law',
            templateBuilder: (ctx) => ({
              title: `NOTICE OF ARBITRATION - ${ctx.caseCode}`,
              subtitle: `Arbitration Act No. 11 of 1995`,
              content: [
                `NOTICE OF REFERRAL TO ARBITRATION`,
                `Governing Rules: ${String(ctx.formData.institutionOrAdHoc || 'ad_hoc_act11')}`,
                `Arbitration Clause Invoked:\n${String(ctx.formData.arbitrationClauseText || '[TO BE CONFIRMED]')}`,
                `Pursuant to the above written arbitration agreement and Act No. 11 of 1995, the Claimant hereby refers the dispute to arbitration and nominates its arbitrator / invites appointment within 30 days.`,
              ].join('\n\n'),
            }),
          },
        ],
      },
      {
        phaseNumber: 3,
        stepNumber: 2,
        stepKey: 'adr3_s2_tribunal_interim_award',
        title: { en: 'Step 3.2 - Tribunal, Interim Measures (s. 13) & Award Record', si: 'පියවර 3.2 - විනිශ්චය සභාව, අතුරු නියෝග (s. 13) හා අවසන් තීරණය', ta: 'படி 3.2 - தீர்ப்பாயம், இடைக்கால நடவடிக்கை & தீர்ப்புப் பதிவு' },
        shortTitle: { en: 'Tribunal & Final Award', si: 'සභාව හා තීරණය', ta: 'தீர்ப்பாயம் & தீர்ப்பு' },
        purpose: { en: 'Track Tribunal composition (1 or 3 arbitrators), s. 13 interim measures, and Final Award date (triggering 14-day/60-day/1-year clocks in Module 4).', si: 'බේරුම්කරණ සභාව, අතුරු නියෝග සහ අවසන් තීරණ දිනය වාර්තා කරන්න.', ta: 'நடுவர் குழு, இடைக்கால நடவடிக்கை மற்றும் இறுதித் தீர்ப்பைப் பதிவு செய்க.' },
        rulesNotes: [
          {
            title: { en: 'Section 13 / High Court Interim Measures', si: '13 වගන්තිය - අතුරු නියෝග', ta: 'பிரிவு 13 இடைக்கால நடவடிக்கை' },
            body: {
              en: 'Either Tribunal (s. 13) or High Court (under s. 13(3) / CHC jurisdiction) may order interim asset preservation pending award.',
              si: 'තීරණය ලැබෙන තුරු දේපළ සුරැකීමේ අතුරු නියෝග විනිශ්චය සභාවෙන් හෝ මහාධිකරණයෙන් ඉල්ලිය හැක.',
              ta: 'தீர்ப்பாயம் அல்லது மேல் நீதிமன்றம் இடைக்கால பாதுகாப்பு உத்தரவு வழங்கலாம்.',
            },
          },
        ],
        fields: [
          { key: 'arbitratorsNames', type: 'text', required: true, minLength: 4, minWords: 1, label: { en: 'Appointed Arbitrator(s) & Presiding Arbitrator', si: 'පත් කළ බේරුම්කරු(වන්)', ta: 'நியமிக்கப்பட்ட நடுவர்(கள்)' } },
          { key: 'awardDate', type: 'date', required: false, label: { en: 'Date Final Arbitral Award Received by Parties (Starts 60d s. 32 Clock)', si: 'අවසන් බේරුම්කරණ තීරණය ලැබුණු දිනය', ta: 'இறுதித் தீர்ப்பு பெறப்பட்ட திகதி' } },
          { key: 'awardAmountLkr', type: 'currencyLkr', required: true, defaultValue: 0, label: { en: 'Sum / Relief Awarded in Final Award (LKR)', si: 'තීරණය කළ මුදල (රු.)', ta: 'தீர்ப்புத் தொகை (LKR)' } },
        ],
        validationChecklist: [
          { id: 'arb_award_logged', label: { en: 'Tribunal and award particulars recorded.', si: 'විනිශ්චය සභාව සහ තීරණ විස්තර සටහන් කරන ලදී.', ta: 'தீர்ப்பாயம் & தீர்ப்பு விவரங்கள் பதிவு செய்யப்பட்டன.' } },
        ],
      },
    ],
  },
  {
    moduleNumber: 4,
    moduleType: 'award_enforcement',
    title: {
      en: 'Module 4 - Arbitral Award Enforcement & Setting Aside (ss. 31-32)',
      si: 'මොඩියුලය 4 - බේරුම්කරණ තීරණ බලාත්මක කිරීම හා අවලංගු කිරීම (ss. 31-32)',
      ta: 'தொகுதி 4 - நடுவர் தீர்ப்பு நிறைவேற்றல் & ரத்து செய்தல் (பிரிவுகள் 31-32)',
    },
    shortTitle: { en: '4. Award Enforcement', si: '4. තීරණ බලාත්මක කිරීම', ta: '4. தீர்ப்பு நிறைவேற்றல்' },
    statuteBadge: 'Arbitration Act ss. 31-32',
    description: {
      en: 'High Court / Western Province CHC enforcement petition within 1 year (s. 31), narrow s. 32 setting-aside / New York Convention refusal grounds checker (60 days - no appeal on merits), and handover to Practice Execution Phase 6.',
      si: 's. 31 මහාධිකරණ බලාත්මක කිරීමේ පෙත්සම, දින 60 අවලංගු කිරීමේ හේතු පරීක්ෂාව සහ 6 වන අදියරට යොමු කිරීම.',
      ta: 'பிரிவு 31 நிறைவேற்றல் மனு, 60 நாள் பிரிவு 32 ரத்து காரணிகள் & கட்டம் 6 இணைப்பு.',
    },
    steps: [
      {
        phaseNumber: 4,
        stepNumber: 1,
        stepKey: 'adr4_s1_enforce_or_setaside',
        title: { en: 'Step 4.1 - Section 31 Enforcement vs Section 32 Narrow Refusal / Setting-Aside Audit', si: 'පියවර 4.1 - s. 31 බලාත්මක කිරීම හා s. 32 අවලංගු කිරීමේ පරීක්ෂාව', ta: 'படி 4.1 - பிரிவு 31 நிறைவேற்றல் vs பிரிவு 32 ரத்து சரிபார்ப்பு' },
        shortTitle: { en: 'ss.31-32 Petition & Check', si: 'ss.31-32 පෙත්සම', ta: 'ss.31-32 மனு' },
        purpose: { en: 'Verify 14-day waiting / 1-year limit for s. 31 Enforcement and 60-day narrow statutory grounds under s. 32 / New York Convention, then draft High Court / CHC Petition.', si: 's. 31 බලාත්මක කිරීමේ කාල සීමාව සහ s. 32 අවලංගු කිරීමේ සීමිත හේතු පරීක්ෂා කර පෙත්සම කෙටුම්පත් කරන්න.', ta: 'பிரிவு 31 மற்றும் 60 நாள் பிரிவு 32 காரணிகளைச் சரிபார்த்து மனுவை வரைவு செய்க.' },
        rulesNotes: [
          {
            title: { en: 'No Appeal on Merits Under Act No. 11 of 1995', si: 'තීරණයේ ගුණාගුණ මත අභියාචනා නැත', ta: 'தகுதி அடிப்படையில் மேன்முறையீடு இல்லை' },
            body: {
              en: 'Under s. 32(1), the High Court / CHC CANNOT re-try facts or merits; an award may ONLY be set aside within 60 days on narrow grounds (incapacity, invalid agreement, lack of notice/natural justice, ultra vires scope, irregular tribunal, non-arbitrable subject, or conflict with public policy).',
              si: '1995 අංක 11 පනත යටතේ බේරුම්කරණ තීරණයක කරුණු නැවත විභාග කළ නොහැක; 32 වගන්තියේ සීමිත හේතු මත පමණක් දින 60කින් අභියෝග කළ හැක.',
              ta: 'பிரிவு 32 கீழ் உண்மைகளை மீண்டும் விசாரிக்க முடியாது; 60 நாளில் குறிப்பிட்ட காரணிகளுக்கு மட்டுமே ரத்து கோரலாம்.',
            },
            statuteRef: 'Arbitration Act No. 11 of 1995 ss. 31-34',
          },
        ],
        fields: [
          {
            key: 'hcOrChcVenue',
            type: 'select',
            required: true,
            label: { en: 'Competent High Court Venue', si: 'බලයලත් මහාධිකරණය', ta: 'தகுதியுள்ள மேல் நீதிமன்றம்' },
            options: [
              { value: 'chc_colombo', label: { en: 'Commercial High Court of Western Province (Colombo)', si: 'බස්නාහිර පළාත් වාණිජ මහාධිකරණය (කොළඹ)', ta: 'மேல் மாகாண வர்த்தக மேல் நீதிமன்றம்' } },
              { value: 'provincial_hc', label: { en: 'High Court of the Province (Outside Western Commercial)', si: 'පළාත් මහාධිකරණය', ta: 'மாகாண மேல் நீதிமன்றம்' } },
            ],
          },
          {
            key: 'applicationMode',
            type: 'radio',
            required: true,
            defaultValue: 'enforce_s31',
            label: { en: 'Application Relief Sought', si: 'ඉල්ලන සහනය', ta: 'கோரும் நிவாரணம்' },
            options: [
              { value: 'enforce_s31', label: { en: 'Section 31 Application to Enforce Arbitral Award (Within 1 Year)', si: 's. 31 තීරණය බලාත්මක කිරීමේ පෙත්සම (වසර 1)', ta: 'பிரிவு 31 நிறைவேற்றல் மனு (1 வருடம்)' } },
              { value: 'set_aside_s32', label: { en: 'Section 32 Application to Set Aside Award (Strict 60 Days)', si: 's. 32 තීරණය අවලංගු කිරීමේ පෙත්සම (දින 60)', ta: 'பிரிவு 32 ரத்து மனு (60 நாட்கள்)' } },
            ],
          },
          {
            key: 's32GroundsChecked',
            type: 'multiSelect',
            required: false,
            label: { en: 'Section 32 Narrow Statutory Grounds (Select Only Applicable)', si: '32 වගන්තියේ සීමිත නීතිමය හේතු', ta: 'பிரிவு 32 சட்டக் காரணிகள்' },
            options: [
              { value: 'incapacity_or_invalid', label: { en: 'Party incapacity or invalid arbitration agreement', si: 'පාර්ශ්ව අශක්නුතාව / වලංගු නොවන ගිවිසුම', ta: 'தகுதியின்மை / செல்லாத ஒப்பந்தம்' } },
              { value: 'natural_justice', label: { en: 'No proper notice / unable to present case (Natural Justice)', si: 'නිසි දැන්වීමක් නොලැබීම / ස්වාභාවික යුක්තිය කඩවීම', ta: 'முறையான அறிவிப்பு இன்மை / இயற்கை நீதி மீறல்' } },
              { value: 'beyond_scope', label: { en: 'Award deals with dispute outside submission scope', si: 'බේරුම්කරණ විෂය සීමාව ඉක්මවීම', ta: 'வரம்புக்கு அப்பாற்பட்ட தீர்ப்பு' } },
              { value: 'public_policy', label: { en: 'Award conflicts with Public Policy of Sri Lanka', si: 'ශ්‍රී ලංකා රාජ්‍ය ප්‍රතිපත්තියට පටහැනි වීම', ta: 'பொதுக் கொள்கைக்கு முரணானது' } },
            ],
          },
          { key: 'petitionNarrative', type: 'longText', required: true, minLength: 12, minWords: 3, label: { en: 'Verified Affidavit & Petition Grounds Summary', si: 'පෙත්සමේ සහ දිවුරුම් ප්‍රකාශයේ කරුණු', ta: 'மனு & சத்தியக்கடதாசி விவரம்' } },
        ],
        validationChecklist: [
          { id: 'ss31_32_checked', label: { en: 'Original/certified Award & Arbitration Agreement annexed and 1y/60d window verified.', si: 'සහතික කළ තීරණය, ගිවිසුම සහ කාල සීමාව තහවුරුයි.', ta: 'சான்றளிக்கப்பட்ட தீர்ப்பு & கால எல்லை சரிபார்க்கப்பட்டது.' } },
        ],
        documents: [
          {
            id: 'hc_arbitral_petition_doc',
            docType: 'arbitral_hc_petition',
            title: { en: 'High Court / CHC Arbitral Award Petition (ss. 31-32)', si: 'මහාධිකරණ / වාණිජ මහාධිකරණ බේරුම්කරණ පෙත්සම', ta: 'மேல் நீதிமன்ற நடுவர் தீர்ப்பு மனு (ss. 31-32)' },
            footerReviewNote: 'Draft for review by an Attorney-at-Law',
            templateBuilder: (ctx) => {
              const mode = String(ctx.formData.applicationMode || 'enforce_s31');
              const venue = String(ctx.formData.hcOrChcVenue || 'chc_colombo');
              return {
                title: `${venue === 'chc_colombo' ? 'IN THE COMMERCIAL HIGH COURT OF WESTERN PROVINCE' : 'IN THE HIGH COURT'} - ${mode === 'set_aside_s32' ? 's. 32 PETITION' : 's. 31 ENFORCEMENT PETITION'}`,
                subtitle: `Arbitration Act No. 11 of 1995 | Ref: ${ctx.caseCode}`,
                content: [
                  `APPLICATION BY WAY OF PETITION & AFFIDAVIT UNDER ${mode === 'set_aside_s32' ? 'SECTION 32' : 'SECTION 31'} OF ARBITRATION ACT NO. 11 OF 1995`,
                  `Selected Grounds / Statutory Basis:\n${Array.isArray(ctx.formData.s32GroundsChecked) && ctx.formData.s32GroundsChecked.length ? ctx.formData.s32GroundsChecked.join(', ') : 'Execution & Recognition under s. 31'}`,
                  `AFFIDAVIT FACTS:\n${String(ctx.formData.petitionNarrative || '[TO BE CONFIRMED]')}`,
                  `PRAYER:\nWherefore Petitioner prays that the Award be ${mode === 'set_aside_s32' ? 'set aside under s. 32' : 'filed and enforced as a Decree of this Court under s. 31'}.`,
                ].join('\n\n'),
              };
            },
          },
        ],
      },
    ],
  },
];
