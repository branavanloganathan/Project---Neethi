export interface Phase3SectionSpec {
  code: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H';
  titleEn: string;
  titleSi: string;
  titleTa: string;
  forum: string;
  governingStatutes: string;
  checklist: string[];
  defaultInstructions: string;
}

export const PHASE_3_SECTIONS: Phase3SectionSpec[] = [
  {
    code: 'A',
    titleEn: 'Section A: Civil Matters (District Court & Commercial High Court)',
    titleSi: 'A කොටස: සිවිල් නඩු (දිසා අධිකරණය සහ වාණිජ මහාධිකරණය)',
    titleTa: 'பிரிவு A: குடியியல் வழக்குகள் (மாவட்ட & வர்த்தக மேல் நீதிமன்றம்)',
    forum: 'District Court / Commercial High Court',
    governingStatutes: 'Civil Procedure Code (Cap. 101) ss. 9, 27, 40, 50–52, 60, 121, 461, 662',
    checklist: [
      'Proxy signed with client NIC/Passport, mobile & email for electronic service (CPC s.27)',
      'CPC s.461 1-Month State Notice proof attached if suing State / Public Officer',
      'Plaint pleads Territorial Nexus (s.9), Material Facts (s.40), & Prescription Compliance',
      'Schedule of Documents (P-1..Pn) & Schedule of Witnesses (s.121) annexed',
      'Ad valorem Stamp Duty paid & adhesive stamps cancelled across face (10-doc cap)',
      'Precept & Summons (Forms 16 & 17) + Fiscal Batta prepared',
    ],
    defaultInstructions: 'Draft a formal Plaint under CPC s.40 with Jurisdiction, Cause of Action, Prescription averment, Prayers, Schedule of Documents, and Schedule of Witnesses.',
  },
  {
    code: 'B',
    titleEn: 'Section B: Criminal Matters (Magistrate Court, High Court & Bail)',
    titleSi: 'B කොටස: අපරාධ නඩු (මහේස්ත්‍රාත්, මහාධිකරණ සහ ඇප)',
    titleTa: 'பிரிவு B: குற்றவியல் வழக்குகள் (நீதவான், மேல் நீதிமன்றம் & பிணை)',
    forum: "Magistrate's Court / High Court",
    governingStatutes: 'CCPA No. 15 of 1979 (ss. 109, 115, 136, 160, 167) & Bail Act No. 30 of 1996 (ss. 14, 21)',
    checklist: [
      'B-Report audit for 24-hour arrest rule & factual defects (CCPA ss.109/115)',
      'Verify Magistrate vs. HC Exclusive Bail jurisdiction (PO&DDO, Firearms, Public Property > Rs.25,000)',
      'Frame cumulative Exceptional Circumstances (medical, 12–18m delay, B-Report contradictions) for HC Bail',
      'Verify Charge Sheet Fair Notice (CCPA s.167) or HC Indictment back-list (s.160)',
      'Sworn Affidavit with GN Grama Niladhari abode & surety bond particulars',
    ],
    defaultInstructions: 'Draft a Bail Petition / Motion with supporting Affidavit detailing fixed Sri Lankan abode, absence of flight risk, and Exceptional Circumstances if filed in the High Court.',
  },
  {
    code: 'C',
    titleEn: 'Section C: Industrial & Labour Disputes (Labour Tribunal & Arbitration)',
    titleSi: 'C කොටස: කම්කරු ආරවුල් (කම්කරු විනිශ්චය සභාව සහ බේරුම්කරණය)',
    titleTa: 'பிரிவு C: தொழில் பிணக்குகள் (தொழில் நியாயசபை & நடுவர்)',
    forum: 'Labour Tribunal / Industrial Court',
    governingStatutes: 'Industrial Disputes Act (Cap. 131) ss. 3, 4, 10, 31B, 48 & Gratuity Act No. 12 of 1983',
    checklist: [
      'Verify STRICT 6-Month filing deadline from termination date (IDA s.31B(7))',
      'Confirm s.48 Workman status & exact corporate employer name (PV/PB)',
      'Letter of Authority used (NO stamped Proxy & ZERO Stamp Duty required)',
      'Pray for Reinstatement + Back Wages OR Compensation + 5-Year Gratuity & EPF/ETF reconciliation',
      'For Arbitration/IC: Verify Ministerial Gazette Terms of Reference for ultra vires issues',
    ],
    defaultInstructions: 'Draft a Labour Tribunal Form A & detailed Statement of Claim under IDA s.31B seeking reinstatement with back wages or compensation in lieu plus statutory gratuity.',
  },
  {
    code: 'D',
    titleEn: 'Section D: Appellate & Revisionary Matters (CAHC, Court of Appeal & Supreme Court)',
    titleSi: 'D කොටස: අභියාචනා සහ ප්‍රතිශෝධන (CAHC, අභියාචනාධිකරණය සහ ශ්‍රේෂ්ඨාධිකරණය)',
    titleTa: 'பிரிவு D: மேன்முறையீடு & மீளாய்வு (CAHC, மேன்முறையீட்டு & உயர் நீதிமன்றம்)',
    forum: 'High Court of Civil Appeals / Court of Appeal / Supreme Court',
    governingStatutes: 'CPC ss. 754–755 (14d/60d) · CCPA s. 331 (14d) · Supreme Court Rules 1990 (42d Leave)',
    checklist: [
      'Civil Notice of Appeal lodged in Trial Registry within 14 days (excl. Sundays/Holidays)',
      'Security for Appeal Costs deposited + Stamped + Notice of Appeal served on Respondents',
      'Petition of Appeal filed within 60 days citing Errors of Law & Misdirection on Facts',
      'FRESH Appellate Proxy signed (trial Proxy ends at trial judgment)',
      'Revision: Certified Lower Court Record (pleadings, journal entries, order) + Exceptional Circumstances Affidavit',
    ],
    defaultInstructions: 'Draft a Petition of Appeal / Leave to Appeal framing crisp Substantial Questions of Law and Grounds of Misdirection on Facts.',
  },
  {
    code: 'E',
    titleEn: 'Section E: Family & Matrimonial Disputes (District/Family Court & Quazi Gate)',
    titleSi: 'E කොටස: පවුල් සහ විවාහ නඩු (දිසා/පවුල් අධිකරණය සහ ක්වාසි)',
    titleTa: 'பிரிவு E: குடும்ப & திருமண வழக்குகள் (மாவட்ட/குடும்ப நீதிமன்றம் & காழி)',
    forum: 'District Court / Family Court (MC for Maintenance & PDVA)',
    governingStatutes: 'CPC Ch. XLII (ss. 596–618) · Maintenance Act 1999 · PDVA No. 34 of 2005 · MMDA',
    checklist: [
      'Screen Muslim Marriage & Divorce Act (MMDA) -> Route strictly to Quazi Court if applicable',
      'Identify applicable Personal Law (General Law, Kandyan Law, or Thesawalamai Chidenam/Thediatheddam)',
      'Attach original/certified Marriage Certificate & Child Birth Certificates (<18 custody)',
      'Name Co-Defendant if claiming Adultery under CPC s.598',
      'File separate Summary Petition & Affidavit for Pendente Lite Maintenance (CPC s.614) or MC PDVA IPO',
    ],
    defaultInstructions: 'Draft a Matrimonial Plaint under CPC Ch. XLII together with a Pendente Lite Summary Petition & Affidavit under CPC s.614.',
  },
  {
    code: 'F',
    titleEn: 'Section F: Commercial & Intellectual Property Disputes (CHC Colombo)',
    titleSi: 'F කොටස: වාණිජ සහ බුද්ධිමය දේපළ නඩු (කොළඹ වාණිජ මහාධිකරණය)',
    titleTa: 'பிரிவு F: வர்த்தக & அறிவுசார் சொத்து வழக்குகள் (கொழும்பு CHC)',
    forum: 'Commercial High Court of the Western Province',
    governingStatutes: 'Act No. 10 of 1996 (> LKR 50M Gazette) · Companies Act No. 7 of 2007 · IP Act No. 36 of 2003 (ss. 126, 170)',
    checklist: [
      'General Commercial Suit: Verify > LKR 50,000,000 claim & Western Province nexus',
      'Company Law Petition (ss.224/225/233/270): Certified eROC Form 1, Form 20, Articles & Board Resolution annexed',
      'IP Infringement (No Monetary Floor): NIPO Registration Certificates or Prior Passing-Off Goodwill + Side-by-Side comparison',
      'Ex-Parte Enjoining Order (CPC s.662 + IP s.170): Uberrima Fides Disclosure + Sworn Undertaking as to Damages',
    ],
    defaultInstructions: 'Draft a Commercial High Court Plaint or Companies Act / IP Act Summary Petition with Urgent Ex-Parte Enjoining Order Petition, Affidavit, and Undertaking as to Damages.',
  },
  {
    code: 'G',
    titleEn: 'Section G: Public Law & Extraordinary Writs (CA Art. 140 & PHC Art. 154P)',
    titleSi: 'G කොටස: මහජන නීති සහ රිට් පෙත්සම් (140 සහ 154P වගන්ති)',
    titleTa: 'பிரிவு G: பொதுச் சட்டம் & நீதிப்பேராணைகள் (உறுப்புரை 140 & 154P)',
    forum: 'Court of Appeal / Provincial High Court',
    governingStatutes: '1978 Constitution Arts. 140, 154P & 134(1) · CA (Appellate Procedure) Rules 1990',
    checklist: [
      'Specify Writ: Certiorari (quash), Mandamus (compel), Prohibition, Quo Warranto, or Habeas Corpus',
      'Establish Ultra Vires, Breach of Natural Justice (Audi Alteram Partem), or Wednesbury Irrationality',
      'Clear Discretionary Bars: No Alternative Remedy, Uberrima Fides, & Zero Laches (delay)',
      'Name Attorney General as Mandatory Respondent (Art. 134(1))',
      'Assemble Paper-Only Bundle: Writ Petition + Verifying Affidavit + P1..Pn + Interim Stay Motion + Stamped Envelopes',
    ],
    defaultInstructions: 'Draft a Petition for Writs of Certiorari and Mandamus with Verifying Affidavit and Motion for Interim Stay Order, naming the Attorney General under Article 134(1).',
  },
  {
    code: 'H',
    titleEn: 'Section H: Constitutional & Fundamental Rights (Supreme Court Arts. 17 & 126)',
    titleSi: 'H කොටස: මූලික අයිතිවාසිකම් පෙත්සම් (ශ්‍රේෂ්ඨාධිකරණය 17 සහ 126 වගන්ති)',
    titleTa: 'பிரிவு H: அரசியலமைப்பு & அடிப்படை உரிமைகள் (உயர் நீதிமன்றம் 17 & 126)',
    forum: 'Supreme Court of Sri Lanka (Colombo)',
    governingStatutes: '1978 Constitution Arts. 11–14, 17, 126, 134(1) · Supreme Court Rules 1990 (Rule 44) · HRCSL Act s.13(1)',
    checklist: [
      'Verify STRICT 1 Calendar Month limit (or attach official HRCSL s.13(1) receipts & closure notice)',
      'Address Caption: "To: His Lordship the Chief Justice and the Other Honourable Judges of the Supreme Court..."',
      'Name responsible State/Police Officers + Attorney General (Mandatory Art. 134(1) & Rule 44(1)(b))',
      'Prove Executive / Administrative Action threshold & link facts to Chapter III Articles 11, 12, 13, or 14',
      'Rule 44(1)(a) Verifying Affidavit (JP/Commissioner) distinguishing Personal Knowledge vs. Information & Belief',
      'Bind Original + 3-Judge Bench Copies + Respondent Sets + Stamped Addressed Registered Envelopes',
    ],
    defaultInstructions: 'Draft a Supreme Court Fundamental Rights Petition under Articles 17 & 126 addressed to the Chief Justice & Judges, together with a Rule 44(1)(a) Verifying Affidavit.',
  },
];
