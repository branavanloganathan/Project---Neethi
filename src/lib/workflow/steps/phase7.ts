import { calculatePrescriptionDeadline } from '../../legal-rules';
import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_7_DEF: PhaseDefinition = {
  phaseNumber: 7,
  title: {
    en: 'Phase 7 - Appeals (14d / 60d), Stay Pending Appeal (s. 763) & Revision',
    si: 'අදියර 7 - අභියාචනා (දින 14 / දින 60), තීන්දු අත්හිටුවීම (s. 763) හා ප්‍රතිශෝධන [Phase 7]',
    ta: 'கட்டம் 7 - மேன்முறையீடு (14d / 60d), தடையாணை (s. 763) & மீளாய்வு [Phase 7]',
  },
  shortTitle: { en: '7. Appeals & Revision', si: '7. අභියාචනා', ta: '7. மேன்முறையீடு' },
  description: {
    en: 'Deterministic 14-day Notice of Appeal audit (blocking out-of-time regular appeal notices), 60-day Petition perfection, Stay of Execution (CPC s. 763), Revision (s. 753 / Art. 138), and disposal.',
    si: 'දින 14 අභියාචනා නොතීසිය, දින 60 පෙත්සම, s. 763 අත්හිටුවීම සහ ප්‍රතිශෝධන අයදුම්පත්.',
    ta: '14 நாள் அறிவிப்பு, 60 நாள் மனு, பிரிவு 763 தடை & மீளாய்வு.',
  },
  steps: [
    {
      phaseNumber: 7,
      stepNumber: 1,
      stepKey: 'p7_s1_notice_14d',
      title: { en: 'Step 7.1 - 14-Day Notice of Appeal Audit & Statutory Block', si: 'පියවර 7.1 - දින 14 අභියාචනා නොතීසි විගණනය', ta: 'படி 7.1 - 14 நாள் மேன்முறையீட்டு அறிவிப்பு தணிக்கை' },
      shortTitle: { en: '14-Day Notice Audit', si: 'දින 14 නොතීසිය', ta: '14 நாள் அறிவிப்பு' },
      purpose: { en: 'Audit Notice of Appeal timing deterministically (CPC s. 754(4) civil vs CCPA s. 331 criminal); flag out-of-time expiry requiring Revision/Relief.', si: 'දින 14 අභියාචනා නොතීසි කාලය ගණනය කර කල් ඉකුත් වී ඇත්නම් අනතුරු අඟවන්න.', ta: '14 நாள் அறிவிப்பு காலத்தைக் கணக்கிட்டு எச்சரிக்கவும்.' },
      rulesNotes: [
        {
          title: { en: 'Notice of Appeal vs Leave to Appeal', si: 'සෘජු අභියාචනය එදිරිව අභියාචනා අවසරය', ta: 'நேரடி மேன்முறையீடு vs அனுமதி' },
          body: {
            en: 'Final decrees take Notice of Appeal within 14 days (CPC s. 754(1)). Interlocutory orders require Leave to Appeal first within 14 days (CPC s. 754(2)) to the Civil Appellate High Court. Criminal appeals: CCPA s. 331 (14 days - separate rule).',
            si: 'අවසන් තීන්දු සඳහා දින 14කින් අභියාචනා නොතීසිය; අතුරු නියෝග සඳහා Leave to Appeal අවශ්‍ය වේ.',
            ta: 'இறுதித் தீர்ப்புக்கு 14 நாளில் அறிவிப்பு; இடைக்கால கட்டளைக்கு Leave to Appeal தேவை.',
          },
          statuteRef: 'CPC s. 754 / CCPA s. 331',
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'appealNature',
          type: 'select',
          required: true,
          defaultValue: 'civil_appeal_notice',
          label: { en: 'Appeal Statutory Regime', si: 'අභියාචනා නීති ක්‍රමය', ta: 'மேன்முறையீட்டு விதி' },
          options: [
            { value: 'civil_appeal_notice', label: { en: 'Civil Final Judgment/Decree (CPC s. 754(4) - 14d Notice)', si: 'සිවිල් අවසන් තීන්දුව (CPC 754 - දින 14)', ta: 'குடியியல் இறுதித் தீர்ப்பு (14 நாள்)' } },
            { value: 'criminal_appeal', label: { en: 'Criminal Conviction / Order (CCPA s. 331 - 14d Separate Rule)', si: 'අපරාධ අභියාචනය (CCPA 331 - දින 14)', ta: 'குற்றவியல் மேன்முறையீடு (14 நாள்)' } },
          ],
        },
        { key: 'impugnedPronouncedDate', type: 'date', required: true, carryForwardFrom: '6.1.judgmentDate', label: { en: 'Judgment / Order Pronouncement Date', si: 'තීන්දුව ප්‍රකාශ කළ දිනය', ta: 'தீர்ப்பு வழங்கப்பட்ட திகதி' } },
        { key: 'noticeFiledDate', type: 'date', required: false, label: { en: 'Date Notice of Appeal / Leave Petition Presented (if filed)', si: 'නොතීසිය ඉදිරිපත් කළ දිනය', ta: 'அறிவிப்பு தாக்கல் திகதி' } },
        { key: 'publicHolidaysCount', type: 'number', defaultValue: 4, verifyByLawyerFlag: true, label: { en: 'Intervening Sundays & Gazetted Public Holidays Count (Civil Only)', si: 'අතරමැදි ඉරිදා සහ රජයේ නිවාඩු දින ගණන', ta: 'ஞாயிறு & பொது விடுமுறை நாட்கள்' } },
      ],
      validationChecklist: [
        { id: 'appeal_14d_checked', verifyByLawyerFlag: true, label: { en: '14-day statutory appeal notice deadline & intervening holidays verified.', si: 'දින 14 සීමාව සහ නිවාඩු දින පරීක්ෂා කර තහවුරුයි.', ta: '14 நாள் எல்லை & விடுமுறைகள் சரிபார்க்கப்பட்டன.' } },
      ],
    },
    {
      phaseNumber: 7,
      stepNumber: 2,
      stepKey: 'p7_s2_petition_60d',
      title: { en: 'Step 7.2 - 60-Day Petition of Appeal Perfection (CPC s. 755)', si: 'පියවර 7.2 - දින 60 අභියාචනා පෙත්සම (CPC 755)', ta: 'படி 7.2 - 60 நாள் மேன்முறையீட்டு மனு (CPC 755)' },
      shortTitle: { en: '60-Day Petition', si: 'දින 60 පෙත්සම', ta: '60 நாள் மனு' },
      purpose: { en: 'Draft Grounds of Appeal attacking legal/factual errors cleanly and confirm Security for Costs (CPC s. 757) within 60 days.', si: 'දින 60 ඇතුළත අභියාචනා පෙත්සම සහ ගාස්තු සුරැකුම ගොනු කරන්න.', ta: '60 நாட்களுக்குள் மேன்முறையீட்டு மனு & பாதுகாப்புத் தொகையைத் தாக்கல் செய்க.' },
      rulesNotes: [
        {
          title: { en: 'Automatic Abatement Warning', si: 'අභියාචනය අවලංගු වීමේ අවදානම', ta: 'மேன்முறையீடு தள்ளுபடி எச்சரிக்கை' },
          body: {
            en: 'Failure to file the Petition of Appeal within 60 days or deposit security for costs under CPC s. 757 causes statutory abatement.',
            si: 'දින 60 ඇතුළත පෙත්සම හෝ ඇප තැන්පතුව නොදැමීමෙන් අභියාචනය ඉවත දැමේ.',
            ta: '60 நாட்களுக்குள் மனு அல்லது பாதுகாப்புத் தொகை செலுத்தத் தவறினால் மனு தள்ளுபடியாகும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 755, 757',
        },
      ],
      fields: [
        { key: 'groundsOfAppeal', type: 'longText', required: true, minLength: 15, minWords: 4, label: { en: 'Numbered Grounds of Appeal (Errors of Law & Fact)', si: 'අභියාචනා හේතු (නීතිමය හා කරුණුමය දෝෂ)', ta: 'மேன்முறையீட்டுக் காரணங்கள்' } },
        { key: 'securityDeposited', type: 'checkbox', label: { en: 'Security for Respondent Costs Deposited (CPC s. 757)', si: 'වගඋත්තරකරුගේ ගාස්තු ඇප තැන්පත් කර ඇත', ta: 'எதிர்மனுதாரர் செலவுப் பாதுகாப்பு செலுத்தப்பட்டது' } },
      ],
      validationChecklist: [
        { id: 's755_checked', label: { en: '60-day Petition & s. 757 Security verified.', si: 'දින 60 පෙත්සම හා ඇප තැන්පතුව තහවුරුයි.', ta: '60 நாள் மனு & பாதுகாப்பு சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 7,
      stepNumber: 3,
      stepKey: 'p7_s3_stay_763',
      title: { en: 'Step 7.3 - Stay of Execution Pending Appeal (CPC s. 763)', si: 'පියවර 7.3 - අභියාචනය විභාග වන තුරු තීන්දුව අත්හිටුවීම (CPC 763)', ta: 'படி 7.3 - நிறைவேற்றல் தடை மனு (CPC 763)' },
      shortTitle: { en: 'Stay Pending Appeal', si: 'අත්හිටුවීම (s. 763)', ta: 'தடை (s. 763)' },
      purpose: { en: 'Seek Stay of Execution or resist Execution pending Appeal under CPC s. 763 substantial loss & security standards.', si: 'CPC 763 යටතේ බරපතල අලාභය පෙන්වා තීන්දුව ක්‍රියාත්මක කිරීම අත්හිටුවීම ඉල්ලන්න.', ta: 'CPC 763 கீழ் நிறைவேற்றல் தடையாணை கோருதல்.' },
      rulesNotes: [
        {
          title: { en: 'Substantial Loss & Security Threshold', si: 'බරපතල අලාභය හා ඇපකරය', ta: 'கணிசமான நஷ்டம் & பாதுகாப்பு' },
          body: {
            en: 'A mere appeal does NOT automatically stay execution; judgment debtor must prove substantial loss unless stayed and furnish adequate security under CPC s. 763(2).',
            si: 'අභියාචනයක් ගොනු කළ පමණින් තීන්දුව ක්‍රියාත්මක වීම නතර නොවේ; CPC 763 යටතේ ඉල්ලීමක් කළ යුතුය.',
            ta: 'மேன்முறையீடு செய்தால் மட்டும் நிறைவேற்றல் நிற்காது; CPC 763 கீழ் விண்ணப்பிக்க வேண்டும்.',
          },
          statuteRef: 'Civil Procedure Code ss. 761-764',
        },
      ],
      fields: [
        { key: 'stayGrounds', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Substantial Loss & Security Offered (CPC s. 763)', si: 'බරපතල අලාභය හා ඉදිරිපත් කරන ඇපකරය', ta: 'கணிசமான நஷ்டம் & பாதுகாப்பு விவரம்' } },
      ],
      validationChecklist: [
        { id: 'stay_evaluated', label: { en: 'Stay of Execution under s. 763 assessed.', si: 's. 763 අත්හිටුවීම ඇගයීම සම්පූර්ණයි.', ta: 'பிரிவு 763 தடை மதிப்பிடப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 7,
      stepNumber: 4,
      stepKey: 'p7_s4_revision',
      title: { en: 'Step 7.4 - Revision Jurisdiction (CPC s. 753 / Constitution Art. 138)', si: 'පියවර 7.4 - ප්‍රතිශෝධන අධිකරණ බලය (CPC 753 / Art. 138)', ta: 'படி 7.4 - மீளாய்வு அதிகாரம் (CPC 753 / Art. 138)' },
      shortTitle: { en: 'Revision (s.753 / Art.138)', si: 'ප්‍රතිශෝධන (753/138)', ta: 'மீளாய்வு (753/138)' },
      purpose: { en: 'Evaluate discretionary Revision where exceptional circumstances / patent illegality justify bypassing regular delay or interlocutory bars.', si: 'සුවිශේෂී අවස්ථා සහ නීතිමය දෝෂ මත ප්‍රතිශෝධන අයදුම්පත ඇගයීම.', ta: 'விதிவிலக்கான சூழ்நிலையில் மீளாய்வு மனுவை மதிப்பிடுங்கள்.' },
      rulesNotes: [
        {
          title: { en: 'Uberrima Fides & Delay Bar in Revision', si: 'ප්‍රතිශෝධනයේදී ප්‍රමාදය හා සත්‍යවාදීභාවය', ta: 'மீளாய்வில் தாமதம் & நேர்மை' },
          body: {
            en: 'Revision requires prompt filing without laches, full disclosure of material record, and exceptional circumstances shocking the judicial conscience.',
            si: 'ප්‍රමාදයකින් තොරව සහ සම්පූර්ණ කරුණු හෙළි කරමින් සුවිශේෂී හේතු පෙන්විය යුතුය.',
            ta: 'தாமதமின்றி முழு உண்மைகளையும் விதிவிலக்கான சூழ்நிலையையும் நிரூபிக்க வேண்டும்.',
          },
          statuteRef: 'Constitution Art. 138 / CPC s. 753 / PHC Act No. 19 of 1990',
        },
      ],
      fields: [
        { key: 'revisionGrounds', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Exceptional Circumstances & Patent Illegality Note', si: 'සුවිශේෂී හේතු හා නීති විරෝධී බව', ta: 'விதிவிலக்கான சூழ்நிலை & சட்ட மீறல்' } },
      ],
      validationChecklist: [
        { id: 'revision_checked', label: { en: 'Revision maintainability & Rule 3 record compliance verified.', si: 'ප්‍රතිශෝධන සුදුසුකම පරීක්ෂා කළා.', ta: 'மீளாய்வு தகுதி சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 7,
      stepNumber: 5,
      stepKey: 'p7_s5_appellate_disposal',
      title: { en: 'Step 7.5 - Appellate Disposal & Supreme Court Leave Check (Art. 128)', si: 'පියවර 7.5 - අභියාචනා අවසන් තීරණය සහ ශ්‍රේෂ්ඨාධිකරණ අවසරය (Art. 128)', ta: 'படி 7.5 - மேன்முறையீட்டுத் தீர்ப்பு & உச்ச நீதிமன்ற அனுமதி (Art. 128)' },
      shortTitle: { en: 'Appellate Disposal', si: 'අභියාචනා තීරණය', ta: 'மேன்முறையீட்டுத் தீர்ப்பு' },
      purpose: { en: 'Record Civil Appellate High Court / Court of Appeal / Supreme Court disposal and generate Phase 7 Appeal Notice & Grounds Document.', si: 'අභියාචනා තීරණය වාර්තා කර අභියාචනා නොතීසිය හා පෙත්සම් කෙටුම්පත නිකුත් කරන්න.', ta: 'மேன்முறையீட்டுத் தீர்ப்பைப் பதிவு செய்து அறிவிப்பு & மனு வரைவை உருவாக்குக.' },
      rulesNotes: [
        {
          title: { en: 'Further Appeal to Supreme Court (42 Days)', si: 'ශ්‍රේෂ්ඨාධිකරණ අභියාචනා අවසරය', ta: 'உச்ச நீதிமன்ற சிறப்பு அனுமதி' },
          body: {
            en: 'Leave to Appeal / Special Leave to the Supreme Court under Art. 128 follows strict Supreme Court Rules 1990 (verify 42-day window with Counsel).',
            si: '1990 ශ්‍රේෂ්ඨාධිකරණ රීති යටතේ දින 42ක කාල සීමාව නීතිඥවරයා ලවා තහවුරු කර ගන්න.',
            ta: '1990 உச்ச நீதிமன்ற விதிகளின்படி 42 நாள் எல்லையை சட்டத்தரணியுடன் உறுதிப்படுத்தவும்.',
          },
          statuteRef: 'Constitution Art. 128 / SC Rules 1990',
          verifyByLawyer: true,
        },
      ],
      fields: [
        { key: 'appellateResultNote', type: 'longText', required: true, minLength: 10, minWords: 3, label: { en: 'Appellate Order / Leave-to-Supreme-Court Note', si: 'අභියාචනා අධිකරණ නියෝගය', ta: 'மேன்முறையீட்டு நீதிமன்ற உத்தரவு' } },
      ],
      validationChecklist: [
        { id: 'phase7_done', label: { en: 'Appellate phase audit completed.', si: 'අභියාචනා අදියර සම්පූර්ණයි.', ta: 'மேன்முறையீட்டுக் கட்டம் முடிந்தது.' } },
      ],
      documents: [
        {
          id: 'phase7_appeal_notice_doc',
          docType: 'notice_and_petition_of_appeal',
          title: { en: 'Phase 7 Notice of Appeal & Grounds Summary', si: 'අභියාචනා නොතීසිය හා හේතු වාර්තාව', ta: 'மேன்முறையீட்டு அறிவிப்பு & காரணங்கள்' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const caseNo = String(getCaseValue(ctx.allStepData, '4.1.courtCaseNumber') || '[TO BE CONFIRMED]');
            const regime = String(getCaseValue(ctx.allStepData, '7.1.appealNature') || 'civil_appeal_notice');
            const dt = String(getCaseValue(ctx.allStepData, '7.1.impugnedPronouncedDate') || '');
            const hol = Number(getCaseValue(ctx.allStepData, '7.1.publicHolidaysCount') || 0);
            const calc = calculatePrescriptionDeadline({ ruleId: regime, accrualDate: dt, tolledDays: hol });
            return {
              title: `NOTICE & GROUNDS OF APPEAL - ${caseNo}`,
              subtitle: `Matter: ${ctx.caseTitle} (${ctx.caseCode})`,
              content: [
                `STATUTORY NOTICE OF APPEAL AUDIT`,
                `Case No.: ${caseNo}`,
                `Impugned Judgment Date: ${dt || '[TO BE CONFIRMED]'}`,
                `Statutory Deadline (${calc?.sectionRef || 'CPC s. 754 / CCPA s. 331'}): ${calc ? `${calc.expiryDate} (${calc.isExpired ? 'TIME-BARRED FOR REGULAR NOTICE - CONSIDER REVISION' : `${calc.daysRemaining} days left`})` : '[TO BE CONFIRMED]'}`,
                `GROUNDS OF APPEAL (s. 755):\n${String(getCaseValue(ctx.allStepData, '7.2.groundsOfAppeal') || '[TO BE CONFIRMED]')}`,
                `STAY OF EXECUTION (s. 763):\n${String(getCaseValue(ctx.allStepData, '7.3.stayGrounds') || '[Not Requested]')}`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
