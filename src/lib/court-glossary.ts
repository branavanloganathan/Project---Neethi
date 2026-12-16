// Sri Lankan Trilingual Courtroom Glossary & Forms of Address
// NOTE: All court titles, etiquette formulas, and regional Sinhala/Tamil judicial phrases
// carry an Attorney-at-Law review notice ("To be reviewed by a practising Attorney-at-Law").

export type GlossaryLang = 'en' | 'si' | 'ta';

export interface GlossaryPhrase {
  id: string;
  en: string;
  si: string;
  ta: string;
  reviewNotice: string;
}

export const GLOSSARY_REVIEW_NOTICE =
  'To be reviewed by a practising Attorney-at-Law before formal court presentation.';

export const COURT_ADDRESS_FORMS: Record<
  'dc' | 'mc' | 'hc' | 'ca' | 'sc',
  {
    judgeTitle: GlossaryPhrase;
    openingPhrase: GlossaryPhrase;
    objectionPhrase: GlossaryPhrase;
    exhibitTenderPhrase: GlossaryPhrase;
  }
> = {
  dc: {
    judgeTitle: {
      id: 'dc_judge',
      en: 'Your Honour (Learned District Judge)',
      si: 'ගරු දිසා විනිසුරුතුමනි (Your Honour)',
      ta: 'கனம் மாவட்ட நீதிபதி அவர்களே (Your Honour)',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    openingPhrase: {
      id: 'dc_open',
      en: 'May it please Your Honour, I appear for the Plaintiff / Defendant.',
      si: 'ගරු අධිකරණයෙන් අවසරයි, මම පැමිණිලිකරු / විත්තිකරු වෙනුවෙන් පෙනී සිටිමි.',
      ta: 'கனம் நீதிமன்றத்தின் அனுமதியுடன், நான் வாதி / பிரதிவாதிக்காக ஆஜராகிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    objectionPhrase: {
      id: 'dc_obj',
      en: 'Your Honour, I respectfully object to that question on grounds of law.',
      si: 'ගරු විනිසුරුතුමනි, නීතිමය පදනම මත එම ප්‍රශ්නයට මම ගෞරවයෙන් විරුද්ධ වෙමි.',
      ta: 'கனம் நீதிபதி அவர்களே, சட்ட அடிப்படையில் அந்தக் கேள்விக்கு நான் மரியாதையுடன் ஆட்சேபிக்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    exhibitTenderPhrase: {
      id: 'dc_exh',
      en: 'With Your Honour’s leave, I tender and mark this document as P1 / D1.',
      si: 'ගරු අධිකරණයේ අවසරය ඇතිව මෙම ලේඛනය P1 / D1 ලෙස සලකුණු කර ඉදිරිපත් කරමි.',
      ta: 'கனம் நீதிமன்றத்தின் அனுமதியுடன் இந்த ஆவணத்தை P1 / D1 ஆகக் குறியிட்டுத் தாக்கல் செய்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
  },
  mc: {
    judgeTitle: {
      id: 'mc_judge',
      en: 'Your Honour (Learned Magistrate)',
      si: 'ගරු මහේස්ත්‍රාත්තුමනි (Your Honour)',
      ta: 'கனம் நீதவான் அவர்களே (Your Honour)',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    openingPhrase: {
      id: 'mc_open',
      en: 'May it please Your Honour, I appear for the Accused / Complainant.',
      si: 'ගරු අධිකරණයෙන් අවසරයි, මම චූදිත / පැමිණිලිකරු වෙනුවෙන් පෙනී සිටිමි.',
      ta: 'கனம் நீதிமன்றத்தின் அனுமதியுடன், நான் குற்றம் சாட்டப்பட்டவர் / முறைப்பாட்டாளருக்காக ஆஜராகிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    objectionPhrase: {
      id: 'mc_obj',
      en: 'Your Honour, I object - confession/hearsay bar applies under the Evidence Ordinance.',
      si: 'ගරු මහේස්ත්‍රාත්තුමනි, සාක්ෂි ආඥාපනත යටතේ මම විරුද්ධ වෙමි.',
      ta: 'கனம் நீதவான் அவர்களே, சான்றுக் கட்டளைச் சட்டத்தின் கீழ் ஆட்சேபிக்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    exhibitTenderPhrase: {
      id: 'mc_exh',
      en: 'With leave of Court, I mark the B-Report / Medical Report / Production as P1.',
      si: 'අධිකරණයේ අවසරයෙන් B-වාර්තාව / වෛද්‍ය වාර්තාව P1 ලෙස සලකුණු කරමි.',
      ta: 'நீதிமன்ற அனுமதியுடன் B-அறிக்கை / மருத்துவ அறிக்கையை P1 ஆகக் குறியிடுகிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
  },
  hc: {
    judgeTitle: {
      id: 'hc_judge',
      en: 'Your Lordship / My Lord (Learned High Court Judge)',
      si: 'ගරු මහාධිකරණ විනිසුරුතුමනි (My Lord)',
      ta: 'கனம் மேல் நீதிமன்ற நீதிபதி அவர்களே (My Lord)',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    openingPhrase: {
      id: 'hc_open',
      en: 'May it please Your Lordship, I appear for the Accused / Petitioner / Prosecution.',
      si: 'ගරු මහාධිකරණ විනිසුරුතුමනි, අවසරයි.',
      ta: 'கனம் மேல் நீதிமன்ற நீதிபதி அவர்களே, அனுமதியுடன் ஆஜராகிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    objectionPhrase: {
      id: 'hc_obj',
      en: 'My Lord, I object on admissibility under the Evidence Ordinance.',
      si: 'ගරු විනිසුරුතුමනි, සාක්ෂි පිළිගත හැකි බවට මම විරුද්ධ වෙමි.',
      ta: 'கனம் நீதிபதி அவர்களே, சான்று ஏற்புத்தன்மை குறித்து ஆட்சேபிக்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    exhibitTenderPhrase: {
      id: 'hc_exh',
      en: 'With Your Lordship’s permission, I tender the marked production.',
      si: 'ගරු විනිසුරුතුමන්ගේ අවසරයෙන් ලේඛනය / භාණ්ඩය ඉදිරිපත් කරමි.',
      ta: 'கனம் நீதிபதி அவர்களின் அனுமதியுடன் ஆவணத்தைத் தாக்கல் செய்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
  },
  ca: {
    judgeTitle: {
      id: 'ca_judge',
      en: 'Your Lordships (Court of Appeal Bench)',
      si: 'ගරු අභියාචනාධිකරණ විනිසුරුතුමන්ලා (Your Lordships)',
      ta: 'கனம் மேன்முறையீட்டு நீதிமன்ற நீதிபதிகள் (Your Lordships)',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    openingPhrase: {
      id: 'ca_open',
      en: 'May it please Your Lordships, this is an application under Article 140 / Civil Appeal.',
      si: 'ගරු විනිසුරුතුමන්ලාගෙන් අවසරයි.',
      ta: 'கனம் நீதிபதிகளின் அனுமதியுடன் சமர்ப்பிக்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    objectionPhrase: {
      id: 'ca_obj',
      en: 'My Lords, the Respondent raises a preliminary objection on delay / Rule 3.',
      si: 'ගරු විනිසුරුතුමනි, මූලික විරෝධතාවයක් මතු කරමි.',
      ta: 'கனம் நீதிபதிகளே, முதற்கட்ட ஆட்சேபனை எழுப்புகிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    exhibitTenderPhrase: {
      id: 'ca_exh',
      en: 'I invite Your Lordships to page X of the Certified Record / Petition.',
      si: 'සහතික කළ නඩු වාර්තාවේ අදාළ පිටුව වෙත අවධානය යොමු කරමි.',
      ta: 'சான்றளிக்கப்பட்ட வழக்குப் பதிவேட்டின் பக்கத்திற்கு கவனத்தை ஈர்க்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
  },
  sc: {
    judgeTitle: {
      id: 'sc_judge',
      en: 'Your Lordships / My Lord the Chief Justice (Supreme Court)',
      si: 'ගරු ශ්‍රේෂ්ඨාධිකරණ විනිසුරුතුමන්ලා (Your Lordships)',
      ta: 'கனம் உயர் நீதிமன்ற நீதிபதிகள் (Your Lordships)',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    openingPhrase: {
      id: 'sc_open',
      en: 'May it please Your Lordships, I move for Leave to Proceed under Article 126.',
      si: 'ගරු ශ්‍රේෂ්ඨාධිකරණ විනිසුරුතුමන්ලාගෙන් අවසරයි.',
      ta: 'கனம் உயர் நீதிமன்ற நீதிபதிகளின் அனுமதியுடன் சமர்ப்பிக்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    objectionPhrase: {
      id: 'sc_obj',
      en: 'My Lords, the petition is out of the mandatory one-month limit under Article 126(2).',
      si: 'ගරු විනිසුරුතුමනි, ආණ්ඩුක්‍රම ව්‍යවස්ථාවේ 126(2) වගන්තියේ මාස 1 කාල සීමාව ඉක්මවා ඇත.',
      ta: 'கனம் நீதிபதிகளே, பிரிவு 126(2) ஒரு மாத கால எல்லை கடந்துவிட்டது.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
    exhibitTenderPhrase: {
      id: 'sc_exh',
      en: 'I invite Your Lordships to annexure P1 attached to the verified affidavit.',
      si: 'දිවුරුම් ප්‍රකාශයට අමුණා ඇති P1 ලේඛනය වෙත අවධානය යොමු කරමි.',
      ta: 'சத்தியக்கடதாசியுடன் இணைக்கப்பட்டுள்ள P1 இணைப்பிற்கு கவனத்தை ஈர்க்கிறேன்.',
      reviewNotice: GLOSSARY_REVIEW_NOTICE,
    },
  },
};

export const COURT_OFFICER_PHRASES: Record<string, GlossaryPhrase> = {
  registrar_call: {
    id: 'registrar_call',
    en: 'Court is now in session. Calling case from the roll - Counsel please announce appearances.',
    si: 'අධිකරණ කටයුතු ආරම්භ වේ. නඩුව කැඳවනු ලැබේ - නීතිඥ මහතුන් පෙනී සිටීම ප්‍රකාශ කරන්න.',
    ta: 'நீதிமன்ற அமர்வு தொடங்குகிறது. வழக்கு அழைக்கப்படுகிறது - வழக்கறிஞர்கள் ஆஜரைத் தெரிவிக்கவும்.',
    reviewNotice: GLOSSARY_REVIEW_NOTICE,
  },
  witness_oath: {
    id: 'witness_oath',
    en: 'Witness sworn / affirmed to speak the truth, the whole truth, and nothing but the truth.',
    si: 'සාක්ෂිකරු සත්‍යයම පමණක් පවසන බවට දිවුරුම් / ප්‍රතිඥා දෙන ලදී.',
    ta: 'சாட்சி உண்மையை மட்டுமே கூறுவதாக சத்தியம் / உறுதிமொழி எடுத்தார்.',
    reviewNotice: GLOSSARY_REVIEW_NOTICE,
  },
  interpreter_note: {
    id: 'interpreter_note',
    en: 'Sworn Court Interpreter translating witness testimony accurately into the language of record.',
    si: 'දිවුරුම් දුන් අධිකරණ භාෂා පරිවර්තක සාක්ෂිය අධිකරණ භාෂාවට පරිවර්තනය කරයි.',
    ta: 'நீதிமன்ற மொழிபெயர்ப்பாளர் சாட்சியத்தை நீதிமன்ற மொழியில் மொழிபெயர்க்கிறார்.',
    reviewNotice: GLOSSARY_REVIEW_NOTICE,
  },
};
