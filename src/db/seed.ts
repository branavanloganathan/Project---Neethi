import { count, eq, inArray, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  caseReports,
  courtLanguageRules,
  gazetteNotifications,
  legalDictionary,
  legalNews,
  legislationProvisions,
  primaryLegislation,
  rightsMaps,
  verifiedLegalDirectory,
} from './schema.ts';
import { AREA_CHANNEL_METADATA, VERIFIED_LEGAL_DIRECTORY_SEED } from './publicRegistrySeed.ts';
import { SRI_LANKA_DISTRICTS } from '../lib/pricing-and-districts.ts';

const CHECKED_DATE = '2026-12-08';

async function sanitizeExistingSeedEmDashes() {
  try {
    await db.execute(sql`UPDATE case_reports SET legal_area = REPLACE(legal_area, '—', '-') WHERE legal_area LIKE '%—%'`);
    await db.execute(sql`UPDATE legal_dictionary SET latin_root = REPLACE(latin_root, '—', '-') WHERE latin_root LIKE '%—%'`);
    await db.execute(sql`UPDATE legal_news SET summary_en = REPLACE(summary_en, '—', '-') WHERE summary_en LIKE '%—%'`);
  } catch {
    // ignore if tables are not populated yet
  }
}

async function syncPublicRegistryAndDirectory() {
  for (const [slug, meta] of Object.entries(AREA_CHANNEL_METADATA)) {
    await db
      .update(rightsMaps)
      .set({
        onlineChannel: meta.onlineChannel,
        ...(meta.authorityEmail !== undefined ? { authorityEmail: meta.authorityEmail } : {}),
        ...(meta.authorityPortalUrl !== undefined ? { authorityPortalUrl: meta.authorityPortalUrl } : {}),
        authorityWhatsapp: meta.authorityWhatsapp || '',
        courtOnly: meta.courtOnly,
        supportsMonetaryClaim: meta.supportsMonetaryClaim,
        districtOfficesJson: meta.districtOfficesJson,
        precedentsJson: meta.precedentsJson,
        offlineGuidesJson: meta.offlineGuidesJson,
      })
      .where(eq(rightsMaps.areaSlug, slug));
  }

  for (const entry of VERIFIED_LEGAL_DIRECTORY_SEED) {
    await db
      .insert(verifiedLegalDirectory)
      .values(entry)
      .onConflictDoUpdate({
        target: verifiedLegalDirectory.slug,
        set: {
          kind: entry.kind,
          nameEn: entry.nameEn,
          nameSi: entry.nameSi,
          nameTa: entry.nameTa,
          district: entry.district,
          addressEn: entry.addressEn,
          addressSi: entry.addressSi,
          addressTa: entry.addressTa,
          phone: entry.phone,
          email: entry.email,
          website: entry.website,
          specialtiesEn: entry.specialtiesEn,
          specialtiesSi: entry.specialtiesSi,
          specialtiesTa: entry.specialtiesTa,
          areaSlugs: entry.areaSlugs,
          lat: entry.lat,
          lng: entry.lng,
        },
      });
  }
}

async function syncCourtLanguageRules() {
  try {
    const [{ value: langCount }] = await db
      .select({ value: count() })
      .from(courtLanguageRules);
    if (langCount >= SRI_LANKA_DISTRICTS.length) return;

    const tamilProvinces = new Set(['Northern', 'Eastern']);
    const englishGazettedDistricts = new Set(['Colombo']);

    for (const d of SRI_LANKA_DISTRICTS) {
      const courtLanguage = tamilProvinces.has(d.province) ? 'ta' : 'si';
      const englishPermitted = englishGazettedDistricts.has(d.nameEn);
      await db
        .insert(courtLanguageRules)
        .values({
          district: d.nameEn,
          province: d.province,
          courtLanguage,
          englishPermittedUnderArt24_4: englishPermitted,
          gazetteNoteEn: englishPermitted
            ? 'Constitution Article 24(4) & Gazette Extraordinary permits English in Colombo CHC / designated courts - to be verified by a lawyer'
            : 'Constitution Article 24(1)-(2) language of record and administration - to be verified by a lawyer',
          legalNote:
            'Constitution Article 24 (Northern/Eastern Tamil; all other provinces Sinhala; Art. 24(4) English flag) - to be verified by an Attorney-at-Law',
        })
        .onConflictDoUpdate({
          target: courtLanguageRules.district,
          set: {
            province: d.province,
            courtLanguage,
            englishPermittedUnderArt24_4: englishPermitted,
          },
        });
    }
  } catch (err) {
    console.warn('syncCourtLanguageRules skipped:', err);
  }
}

export async function ensureSeeded() {
  try {
    await syncCourtLanguageRules();
    const [{ value: rightsCount }] = await db.select({ value: count() }).from(rightsMaps);
    const [{ value: dirCount }] = await db.select({ value: count() }).from(verifiedLegalDirectory);
    const [sampleRight] = await db
      .select({
        url: rightsMaps.authorityPortalUrl,
        channel: rightsMaps.onlineChannel,
      })
      .from(rightsMaps)
      .where(eq(rightsMaps.areaSlug, 'consumer-affairs'));
    const [staleGlobalNews] = await db
      .select({ id: legalNews.id })
      .from(legalNews)
      .where(eq(legalNews.slug, 'global-ai-evidence-standards-2026'));
    const [refactoredSlNews] = await db
      .select({ id: legalNews.id })
      .from(legalNews)
      .where(eq(legalNews.slug, 'online-financial-fraud-cid-investigations-2026'));

    if (rightsCount >= 12 && sampleRight?.url) {
      await sanitizeExistingSeedEmDashes();
      if (dirCount < VERIFIED_LEGAL_DIRECTORY_SEED.length || sampleRight.channel !== 'whatsapp') {
        await syncPublicRegistryAndDirectory();
      }
      if (!staleGlobalNews && refactoredSlNews) {
        return;
      }
      await syncRefactoredSriLankaNews();
      return;
    }

    // 1. Primary Legislation (Acts, Ordinances, Amendments, Constitution)
    const insertedLaws = await db
      .insert(primaryLegislation)
      .values([
        {
          code: 'constitution-1978',
          category: 'constitution',
          titleEn: 'Constitution of the Democratic Socialist Republic of Sri Lanka (1978)',
          titleSi: 'ශ්‍රී ලංකා ප්‍රජාතාන්ත්‍රික සමාජවාදී ජනරජයේ ආණ්ඩුක්‍රම ව්‍යවස්ථාව (1978)',
          titleTa: 'இலங்கை சனநாயக சோசலிசக் குடியரசு அரசியலமைப்பு (1978)',
          actNumber: '1978 Constitution',
          commencementDate: '1978-09-07',
          authorityTier: 1,
          status: 'in_force',
          summaryEn:
            'Supreme law of Sri Lanka guaranteeing Chapter III Fundamental Rights (Arts. 11–14), Supreme Court FR petitions (Arts. 17 & 126), Writs in the Court of Appeal (Art. 140) and Provincial High Courts (Art. 154P), and mandatory Attorney General notice (Art. 134(1)).',
          summarySi:
            'III වන පරිච්ඡේදයේ මූලික අයිතිවාසිකම් (11–14 වගන්ති), ශ්‍රේෂ්ඨාධිකරණ FR පෙත්සම් (17 සහ 126 වගන්ති), රිට් ආඥා (140 සහ 154P වගන්ති) සහ නීතිපතිවරයා වගඋත්තරකරු කිරීම (134(1) වගන්තිය) සහතික කරන උත්තරීතර නීතිය.',
          summaryTa:
            'அத்தியாயம் III அடிப்படை உரிமைகள் (உறுப்புரைகள் 11–14), உயர் நீதிமன்ற அடிப்படை உரிமை மனுக்கள் (17 & 126), நீதிப்பேராணைகள் (140 & 154P) மற்றும் சட்டமா அதிபருக்கு கட்டாய அறிவித்தல் (134(1)) ஆகியவற்றை உறுதிப்படுத்தும் உயர்ந்த சட்டம்.',
          sourceUrl: 'https://www.parliament.lk/constitution',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'cpc-cap-101',
          category: 'ordinance',
          titleEn: 'Civil Procedure Code (Cap. 101)',
          titleSi: 'සිවිල් නඩු විධාන සංග්‍රහය (101 වන පරිච්ඡේදය)',
          titleTa: 'குடியியல் நடவடிக்கை முறைச் சட்டக்கோவை (அத். 101)',
          actNumber: 'Ordinance No. 2 of 1889 (as amended)',
          commencementDate: '1890-08-01',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Governs territorial jurisdiction (s.9), Proxy & electronic service details (s.27), Plaints (s.40), Document Schedules (ss.50–52), Witness Lists (s.121), Mandatory 1-Month State Notice (s.461), Injunctions (ss.662–667), Ch. LIII Liquid Claims (s.703), Matrimonial Ch. XLII, and 14-day Appeal Notices (s.754).',
          summarySi:
            'දේශීය අධිකරණ බලය (9 වගන්තිය), පෙරකලාසිය (27), පැමිණිල්ල (40), ලේඛන ලැයිස්තු (50–52), සාක්ෂි ලැයිස්තු (121), රජයට එරෙහිව මාස 1ක නොතීසිය (461), වාරණ නියෝග (662) සහ දින 14 අභියාචනා නොතීසිය (754) පාලනය කරයි.',
          summaryTa:
            'ஆட்புல நியாயாதிக்கம் (பிரிவு 9), பதிலாள் பத்திரம் (27), வழக்குரை (40), ஆவணப் பட்டியல் (50–52), சாட்சிப் பட்டியல் (121), அரசுக்கு 1 மாத கட்டாய அறிவிப்பு (461), தடையாணை (662) மற்றும் 14 நாள் மேன்முறையீட்டு அறிவிப்பு (754) ஆகியவற்றை நிர்வகிக்கிறது.',
          sourceUrl: 'https://www.lawnet.gov.lk/civil-procedure-code/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'ccpa-15-1979',
          category: 'act',
          titleEn: 'Code of Criminal Procedure Act No. 15 of 1979',
          titleSi: '1979 අංක 15 දරන අපරාධ නඩු විධාන සංග්‍රහ පනත',
          titleTa: '1979 ஆம் ஆண்டின் 15 ஆம் இலக்க குற்றவியல் நடவடிக்கை முறைச் சட்டக்கோவைச் சட்டம்',
          actNumber: 'Act No. 15 of 1979',
          commencementDate: '1979-07-02',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Regulates criminal investigations and B-Reports (ss.109, 115), territorial criminal venue (s.128), Private Prosecution (s.136(1)(a)), HC Indictments (s.160), Fair Notice Charge Sheets (s.167), and 14-day Criminal Appeals (s.331).',
          summarySi:
            'පොලිස් B-වාර්තා (109, 115 වගන්ති), පෞද්ගලික පැමිණිලි (136(1)(a)), මහාධිකරණ අධිචෝදනා (160), චෝදනා පත්‍ර (167) සහ දින 14 අපරාධ අභියාචනා (331) නියාමනය කරයි.',
          summaryTa:
            'காவல்துறை B-அறிக்கைகள் (பிரிவுகள் 109, 115), தனிப்பட்ட வழக்கு (136(1)(a)), மேல் நீதிமன்ற குற்றப்பத்திரிகை (160), குற்றச்சாட்டுப் பத்திரம் (167) மற்றும் 14 நாள் மேன்முறையீடு (331) ஆகியவற்றை ஒழுங்குபடுத்துகிறது.',
          sourceUrl: 'https://www.lawnet.gov.lk/code-of-criminal-procedure-act/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'prescription-cap-68',
          category: 'ordinance',
          titleEn: 'Prescription Ordinance (Cap. 68)',
          titleSi: 'කාලාවරෝධ ආඥාපනත (68 වන පරිච්ඡේදය)',
          titleTa: 'காலவரையறைக் கட்டளைச் சட்டம் (அத். 68)',
          actNumber: 'Ordinance No. 22 of 1871',
          commencementDate: '1871-12-22',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Establishes statutory civil time-bars: 10 years for Land/Mortgage bonds (ss.3, 5), 6 years for Written Contracts (s.6), 3 years for Unwritten Contracts/Debts/Goods (s.7), and 2 years for Delict/Tort & Personal Injury (s.9).',
          summarySi:
            'සිවිල් කාලාවරෝධ සීමා නියම කරයි: ඉඩම් සහ උකස් බැඳුම්කර වසර 10 (3, 5 වගන්ති), ලිඛිත ගිවිසුම් වසර 6 (6), අලිඛිත ගිවිසුම් හා ණය වසර 3 (7), සහ සිවිල් වරද/අලාභහානි වසර 2 (9).',
          summaryTa:
            'குடியியல் காலவரையறைகளை விதிக்கிறது: காணி/அடமானம் 10 ஆண்டுகள் (பிரிவுகள் 3, 5), எழுத்து ஒப்பந்தம் 6 ஆண்டுகள் (6), வாய்மொழி ஒப்பந்தம்/கடன் 3 ஆண்டுகள் (7), மற்றும் சிவில் தீங்கு 2 ஆண்டுகள் (9).',
          sourceUrl: 'https://www.lawnet.gov.lk/prescription-ordinance/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'ida-cap-131',
          category: 'act',
          titleEn: 'Industrial Disputes Act (Cap. 131) & Gratuity Act No. 12 of 1983',
          titleSi: 'කාර්මික ආරවුල් පනත (131 පරි.) සහ පාරිතෝෂික ගෙවීම් පනත',
          titleTa: 'கைத்தொழில் பிணக்குகள் சட்டம் (அத். 131) மற்றும் பணிக்கொடைச் சட்டம்',
          actNumber: 'Act No. 43 of 1950 (as amended)',
          commencementDate: '1951-09-01',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Governs Labour Tribunal relief for unjust termination within a strict 6-month limit (s.31B), workman definition (s.48), Arbitration & Industrial Court references (ss.3, 4, 10), plus 5-year statutory Gratuity (Act 12/1983).',
          summarySi:
            'අසාධාරණ සේවය අවසන් කිරීම සඳහා මාස 6ක කාල සීමාව තුළ කම්කරු විනිශ්චය සභාවට අයදුම් කිරීම (31B වගන්තිය), බේරුම්කරණය සහ පාරිතෝෂික හිමිකම් පාලනය කරයි.',
          summaryTa:
            'நியாயமற்ற பணிநீக்கத்திற்கு 6 மாத கால எல்லைக்குள் தொழில் நியாயசபைக்கு விண்ணப்பித்தல் (பிரிவு 31B), நடுவர் தீர்ப்பு மற்றும் பணிக்கொடை உரிமைகளை நிர்வகிக்கிறது.',
          sourceUrl: 'https://www.labourdept.gov.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'mediation-boards-1988',
          category: 'amendment',
          titleEn: 'Mediation Boards Act No. 72 of 1988 (2024 Amendment) & Commercial Mediation Act No. 13 of 2026',
          titleSi: '1988 අංක 72 දරන සමථ මණ්ඩල පනත (2024 සංශෝධිත) සහ 2026 අංක 13 දරන වාණිජ සමථ පනත',
          titleTa: '1988 இன் 72 ஆம் இலக்க சமரச சபைகள் சட்டம் (2024 திருத்தம்) & 2026 வர்த்தக சமரசச் சட்டம்',
          actNumber: 'Act No. 72 of 1988 & Act No. 13 of 2026',
          commencementDate: '1990-09-18',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Mandates Community Mediation prior to court filing for civil claims <= LKR 1,000,000 and Second Schedule minor offences (requiring Non-Settlement Certificate within 60/30 days). Commercial Mediation Act 2026 adds cost sanctions for unreasonable refusal.',
          summarySi:
            'රු. 1,000,000ට අඩු සිවිල් ඉල්ලීම් සහ දෙවන උපලේඛන සුළු වැරදි සඳහා අධිකරණයට පෙර සමථ මණ්ඩලයට යොමු කිරීම අනිවාර්ය කරයි (නොවිසඳුණු සහතිකය). 2026 වාණිජ සමථ පනත අනවශ්‍ය ප්‍රතික්ෂේප කිරීම් සඳහා නඩු ගාස්තු දඬුවම් පනවයි.',
          summaryTa:
            'ரூ. 1,000,000 க்கு உட்பட்ட குடியியல் கோரிக்கைகள் மற்றும் 2ஆம் அட்டவணை சிறு குற்றங்களுக்கு வழக்குத் தொடர முன் சமரச சபை சான்றிதழ் கட்டாயம். 2026 வர்த்தக சமரசச் சட்டம் நியாயமற்ற மறுப்புக்கு செலவுத் தண்டனை விதிக்கிறது.',
          sourceUrl: 'https://www.moj.gov.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'small-claims-2022',
          category: 'act',
          titleEn: 'Small Claims Courts Procedure Act No. 33 of 2022 & Judicature Amendment Act No. 34 of 2022',
          titleSi: '2022 අංක 33 දරන සුළු හිමිකම් අධිකරණ කාර්ය පටිපාටි පනත',
          titleTa: '2022 ஆம் ஆண்டின் 33 ஆம் இலக்க சிறு கோரிக்கை நீதிமன்ற நடவடிக்கைச் சட்டம்',
          actNumber: 'Act No. 33 & 34 of 2022',
          commencementDate: '2023-01-01',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Establishes fast-track Small Claims Courts under Judicature Act s.29A & 7th Schedule for claims up to LKR 2,000,000 (excluding interest, excluding Ch. LIII liquid & bank recovery actions).',
          summarySi:
            'පොලිය හැර රු. 2,000,000 දක්වා වූ සුළු හිමිකම් කඩිනමින් විසඳීම සඳහා සුළු හිමිකම් අධිකරණ ස්ථාපිත කරයි.',
          summaryTa:
            'வட்டியைத் தவிர்த்து ரூ. 2,000,000 வரையிலான சிறு கோரிக்கைகளை விரைவாகத் தீர்க்க சிறு கோரிக்கை நீதிமன்றங்களை நிறுவுகிறது.',
          sourceUrl: 'https://www.parliament.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'chc-act-10-1996',
          category: 'act',
          titleEn: 'High Court of the Provinces (Special Provisions) Act No. 10 of 1996',
          titleSi: '1996 අංක 10 දරන පළාත් මහාධිකරණ (විශේෂ විධිවිධාන) පනත',
          titleTa: '1996 ஆம் ஆண்டின் 10 ஆம் இலக்க மாகாண மேல் நீதிமன்ற (விசேட ஏற்பாடுகள்) சட்டம்',
          actNumber: 'Act No. 10 of 1996',
          commencementDate: '1996-05-24',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Creates the Commercial High Court of the Western Province (Colombo) with exclusive jurisdiction over Western Province commercial causes above LKR 50 Million (as revised by Gazette), plus all Companies Act, IP Act, Arbitration, and Admiralty matters.',
          summarySi:
            'බස්නාහිර පළාත තුළ රු. මිලියන 50 ඉක්මවන වාණිජ ආරවුල්, සමාගම් පනත, බුද්ධිමය දේපළ සහ බේරුම්කරණ නඩු සඳහා කොළඹ වාණිජ මහාධිකරණයට අනන්‍ය බලය පවරයි.',
          summaryTa:
            'மேல் மாகாணத்தில் ரூ. 50 மில்லியனுக்கு மேற்பட்ட வர்த்தகப் பிணக்குகள், கம்பெனிகள் சட்டம், அறிவுசார் சொத்து மற்றும் நடுவர் வழக்குகளுக்கு கொழும்பு வர்த்தக மேல் நீதிமன்றத்திற்கு பிரத்தியேக அதிகாரம் வழங்குகிறது.',
          sourceUrl: 'https://www.parliament.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'bail-act-30-1996',
          category: 'act',
          titleEn: 'Bail Act No. 30 of 1996',
          titleSi: '1996 අංක 30 දරන ඇප පනත',
          titleTa: '1996 ஆம் ஆண்டின் 30 ஆம் இலக்க பிணைச் சட்டம்',
          actNumber: 'Act No. 30 of 1996',
          commencementDate: '1997-11-28',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Establishes bail as the statutory rule and refusal as exception (s.14), provides Anticipatory Bail before Magistrate (s.21), while special statutes (PO&DDO, Firearms, Public Property > Rs. 25,000) require High Court Bail showing Exceptional Circumstances.',
          summarySi:
            'ඇප ලබා දීම සාමාන්‍ය රීතිය ලෙස ස්ථාපිත කරයි (14 වගන්තිය), පූර්ව ඇප (21 වගන්තිය), සහ විශේෂ පනත් යටතේ මහාධිකරණයෙන් සුවිශේෂී හේතු මත ඇප ඉල්ලීම පාලනය කරයි.',
          summaryTa:
            'பிணை வழங்கலை பொது விதியாக நிறுவுகிறது (பிரிவு 14), முன்பிணை (பிரிவு 21), மற்றும் சிறப்புச் சட்டங்களின் கீழ் மேல் நீதிமன்றத்தில் விதிவிலக்கான சூழ்நிலையில் பிணை கோருவதை நிர்வகிக்கிறது.',
          sourceUrl: 'https://www.lawnet.gov.lk/bail-act/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'caa-act-9-2003',
          category: 'act',
          titleEn: 'Consumer Affairs Authority Act No. 9 of 2003',
          titleSi: '2003 අංක 9 දරන පාරිභෝගික කටයුතු පිළිබඳ අධිකාරිය පනත',
          titleTa: '2003 ஆம் ஆண்டின் 9 ஆம் இலக்க நுகர்வோர் விவகார அதிகாரசபைச் சட்டம்',
          actNumber: 'Act No. 9 of 2003',
          commencementDate: '2003-01-09',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Protects consumers against defective goods, unfulfilled services, misleading conduct, and overpricing; establishes written complaint inquiry and redress within 3 months of breach under Section 13.',
          summarySi:
            'දෝෂ සහිත භාණ්ඩ, අසාධාරණ මිල ගණන් සහ නොමඟ යවන වෙළඳ ක්‍රියාවලින් පාරිභෝගිකයින් ආරක්ෂා කරන අතර මාස 3ක් ඇතුළත පැමිණිලි විමර්ශනය කරයි.',
          summaryTa:
            'குறைபாடுள்ள பொருட்கள், அதிக விலை மற்றும் தவறான வர்த்தக நடைமுறைகளிலிருந்து நுகர்வோரைப் பாதுகாத்து 3 மாதங்களுக்குள் முறைப்பாடுகளை விசாரிக்கிறது.',
          sourceUrl: 'https://www.caa.gov.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'pdpa-9-2022',
          category: 'act',
          titleEn: 'Personal Data Protection Act No. 9 of 2022 & Electronic Transactions Act No. 19 of 2006',
          titleSi: '2022 අංක 9 දරන පුද්ගලික දත්ත ආරක්ෂණ පනත සහ 2006 අංක 19 දරන ඉලෙක්ට්‍රොනික ගනුදෙනු පනත',
          titleTa: '2022 ஆம் ஆண்டின் 9 ஆம் இலக்க தனிநபர் தரவுப் பாதுகாப்புச் சட்டம் & 2006 இலத்திரனியல் பரிவர்த்தனைச் சட்டம்',
          actNumber: 'Act No. 9 of 2022 & Act No. 19 of 2006',
          commencementDate: '2022-03-19',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Enforces lawful purpose, data minimization, consent withdrawal, right of erasure/access (PDPA 2022), and Section 23 ETA exclusions requiring paper/notarial execution for wills, powers of attorney, and immovable property deeds.',
          summarySi:
            'පුද්ගලික දත්ත අවම කිරීම, කැමැත්ත ඉවත් කර ගැනීම සහ දත්ත මකා දැමීමේ අයිතිය (PDPA) සහ අන්තිම කැමති පත්‍ර, ඇටර්නි බලපත්‍ර සහ ඉඩම් ඔප්පු සඳහා ETA 23 වගන්තියේ බැහැර කිරීම් නියම කරයි.',
          summaryTa:
            'தரவுக் குறைப்பு, ஒப்புதல் மீளப்பெறல், தரவு நீக்கல் உரிமை (PDPA) மற்றும் உயில், தத்துவப் பத்திரம், காணி உறுதிப்பத்திரங்களுக்கு ETA பிரிவு 23 விலக்குகளை விதிக்கிறது.',
          sourceUrl: 'https://www.dpa.gov.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
        {
          code: 'companies-ip-acts',
          category: 'act',
          titleEn: 'Companies Act No. 7 of 2007 & Intellectual Property Act No. 36 of 2003',
          titleSi: '2007 අංක 7 දරන සමාගම් පනත සහ 2003 අංක 36 දරන බුද්ධිමය දේපළ පනත',
          titleTa: '2007 ஆம் ஆண்டின் 7 ஆம் இலக்க கம்பெனிகள் சட்டம் & 2003 அறிவுசார் சொத்துச் சட்டம்',
          actNumber: 'Act No. 7 of 2007 & Act No. 36 of 2003',
          commencementDate: '2007-05-03',
          authorityTier: 2,
          status: 'in_force',
          summaryEn:
            'Governs shareholder oppression (s.224), mismanagement (s.225), derivative suits (s.233), and winding up (ss.270–271) with eROC Form 1/20 verification, plus trademark/copyright infringement (ss.126, 170) and primary law exclusion from copyright (s.8(b)).',
          summarySi:
            'කොටස්හිමි පීඩනය (224), අයථා කළමනාකරණය (225), සමාගම් ඈවර කිරීම (270) සහ NIPO වෙළඳ ලකුණු උල්ලංඝනය සඳහා හදිසි වාරණ නියෝග (170 වගන්තිය) පාලනය කරයි.',
          summaryTa:
            'பங்குதாரர் ஒடுக்குமுறை (224), தவறான நிர்வாகம் (225), கம்பெனி கலைப்பு (270) மற்றும் NIPO வர்த்தக முத்திரை மீறலுக்கு அவசர தடையாணை (பிரிவு 170) ஆகியவற்றை நிர்வகிக்கிறது.',
          sourceUrl: 'https://www.drc.gov.lk/',
          dateChecked: CHECKED_DATE,
          verificationState: 'verified',
        },
      ])
      .onConflictDoNothing()
      .returning();

    const allLaws = await db.select().from(primaryLegislation);
    const lawByCode = new Map<string, number>();
    for (const row of allLaws) lawByCode.set(row.code, row.id);

    // 2. Key Hierarchical Statutory Provisions
    const [{ value: provCount }] = await db.select({ value: count() }).from(legislationProvisions);
    if (provCount === 0 && lawByCode.has('constitution-1978') && lawByCode.has('cpc-cap-101') && lawByCode.has('ida-cap-131')) {
      await db.insert(legislationProvisions).values([
      {
        legislationId: lawByCode.get('constitution-1978')!,
        provisionNumber: 'Article 126(2)',
        levelType: 'article',
        titleEn: 'Strict One Calendar Month Fundamental Rights Limitation',
        titleSi: 'මූලික අයිතිවාසිකම් පෙත්සම් සඳහා දැඩි මාස 1ක කාල සීමාව',
        titleTa: 'அடிப்படை உரிமை மனுக்களுக்கான கட்டாய ஒரு மாத காலவரையறை',
        textEn:
          'Where any person alleges that any fundamental right relating to such person has been infringed by executive or administrative action, he may apply to the Supreme Court within one month thereof.',
        textSi:
          'විධායක හෝ පරිපාලන ක්‍රියාවකින් මූලික අයිතිවාසිකමක් කඩ වී ඇති විට එයින් මාසයක් ඇතුළත ශ්‍රේෂ්ඨාධිකරණයට පෙත්සමක් ඉදිරිපත් කළ යුතුය.',
        textTa:
          'நிறைவேற்று அல்லது நிருவாக நடவடிக்கையால் அடிப்படை உரிமை மீறப்பட்டால், அத்தகைய மீறல் நிகழ்ந்து ஒரு மாதத்திற்குள் உயர் நீதிமன்றத்திற்கு விண்ணப்பிக்க வேண்டும்.',
        effectiveFrom: '1978-09-07',
      },
      {
        legislationId: lawByCode.get('cpc-cap-101')!,
        provisionNumber: 'Section 461',
        levelType: 'section',
        titleEn: 'Mandatory One-Month Notice Prior to Action Against the State or Public Officer',
        titleSi: 'රජයට හෝ රාජ්‍ය නිලධාරියෙකුට එරෙහිව නඩු පැවරීමට පෙර මාස 1ක අනිවාර්ය නොතීසිය',
        titleTa: 'அரசுக்கு அல்லது பொது அலுவலருக்கு எதிரான வழக்கிற்கு முன் 1 மாத கட்டாய அறிவிப்பு',
        textEn:
          'No action shall be instituted against the Attorney-General or any public officer until the expiration of one month next after notice in writing has been delivered stating the cause of action, name/abode of plaintiff, and relief claimed.',
        textSi:
          'නඩු නිමිත්ත, පැමිණිලිකරුගේ නම/ලිපිනය සහ ඉල්ලා සිටින සහනය සඳහන් ලිඛිත නොතීසියක් භාර දී සම්පූර්ණ මාසයක් ගතවන තුරු නීතිපතිට හෝ රාජ්‍ය නිලධාරියෙකුට එරෙහිව නඩු පැවරිය නොහැක.',
        textTa:
          'வழக்கு மூலம், வாதி பெயர்/முகவரி மற்றும் கோரும் நிவாரணம் ஆகியவற்றைக் குறிப்பிடும் எழுத்துப்பூர்வ அறிவிப்பு வழங்கப்பட்டு ஒரு முழு மாதம் முடியும் வரை சட்டமா அதிபர் அல்லது பொது அலுவலருக்கு எதிராக வழக்குத் தொடர முடியாது.',
        effectiveFrom: '1890-08-01',
      },
      {
        legislationId: lawByCode.get('cpc-cap-101')!,
        provisionNumber: 'Section 754(4)',
        levelType: 'section',
        titleEn: 'Notice of Appeal within 14 Days (Excluding Weekends & Public Holidays)',
        titleSi: 'දින 14ක් ඇතුළත අභියාචනා නොතීසිය ගොනු කිරීම',
        titleTa: '14 நாட்களுக்குள் மேன்முறையீட்டு அறிவிப்பு தாக்கல் செய்தல்',
        textEn:
          'Notice of appeal shall be presented to the court of first instance within a period of fourteen days from the date when the decree or order appealed against was pronounced, exclusive of intervening Sundays and public holidays.',
        textSi:
          'තීන්දු ප්‍රකාශය හෝ නියෝගය ප්‍රකාශ කළ දින සිට ඉරිදා සහ රජයේ නිවාඩු දින හැර දින 14ක් ඇතුළත මුල් අධිකරණයට අභියාචනා නොතීසිය ඉදිරිපත් කළ යුතුය.',
        textTa:
          'தீர்ப்பு அல்லது கட்டளை வழங்கப்பட்ட நாளிலிருந்து ஞாயிறு மற்றும் பொது விடுமுறை நாட்கள் நீங்கலாக 14 நாட்களுக்குள் முதல் நீதிமன்றத்தில் மேன்முறையீட்டு அறிவிப்பு தாக்கல் செய்யப்பட வேண்டும்.',
        effectiveFrom: '1890-08-01',
      },
      {
        legislationId: lawByCode.get('ida-cap-131')!,
        provisionNumber: 'Section 31B(7)',
        levelType: 'section',
        titleEn: 'Six-Month Mandatory Time Bar for Labour Tribunal Applications',
        titleSi: 'කම්කරු විනිශ්චය සභා අයදුම්පත් සඳහා මාස 6ක කාල සීමාව',
        titleTa: 'தொழில் நியாயசபை விண்ணப்பங்களுக்கான 6 மாத கால எல்லை',
        textEn:
          'Every application by a workman to a Labour Tribunal regarding termination of services must be made within six months of the date of termination.',
        textSi:
          'සේවය අවසන් කළ දින සිට මාස හයක් ඇතුළත සේවකයා විසින් කම්කරු විනිශ්චය සභාවට අයදුම්පත ඉදිරිපත් කළ යුතුය.',
        textTa:
          'பணிநீக்கம் செய்யப்பட்ட நாளிலிருந்து ஆறு மாதங்களுக்குள் தொழிலாளி தொழில் நியாயசபைக்கு விண்ணப்பிக்க வேண்டும்.',
        effectiveFrom: '1957-12-30',
      },
    ]);
    }

    // 3. Ordinary & Extraordinary Gazettes
    await db
      .insert(gazetteNotifications)
      .values([
        {
          gazetteNumber: 'Extraordinary Gazette No. 2354/21',
          type: 'extraordinary',
          publishedDate: '2023-10-18',
          titleEn: 'Establishment & Monetary Ceiling of Small Claims Courts (LKR 2,000,000)',
          titleSi: 'සුළු හිමිකම් අධිකරණ පිහිටුවීම සහ රු. 2,000,000 මූල්‍ය සීමාව',
          titleTa: 'சிறு கோரிக்கை நீதிமன்றங்கள் நிறுவுதல் மற்றும் ரூ. 2,000,000 நிதி எல்லை',
          summaryEn:
            'Fixes Small Claims Court pecuniary jurisdiction up to LKR 2,000,000 excluding interest under Section 29A of the Judicature Act.',
          summarySi:
            'අධිකරණ සංවිධාන පනතේ 29A වගන්තිය යටතේ පොලිය හැර රු. 2,000,000 දක්වා සුළු හිමිකම් අධිකරණ බලය නියම කරයි.',
          summaryTa:
            'நீதி அமைப்புச் சட்டத்தின் பிரிவு 29A இன் கீழ் வட்டி தவிர்த்து ரூ. 2,000,000 வரை சிறு கோரிக்கை நீதிமன்ற அதிகாரத்தை நிர்ணயிக்கிறது.',
          relatedLegislationId: lawByCode.get('small-claims-2022')!,
          monetaryThresholdLkr: 2000000,
          sourceUrl: 'http://documents.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          gazetteNumber: 'Extraordinary Gazette (CHC Threshold Revision)',
          type: 'extraordinary',
          publishedDate: '2024-06-15',
          titleEn: 'Commercial High Court (Colombo) Pecuniary Jurisdiction Threshold Raised to LKR 50,000,000',
          titleSi: 'කොළඹ වාණිජ මහාධිකරණයේ මූල්‍ය සීමාව රු. මිලියන 50 දක්වා ඉහළ නැංවීම',
          titleTa: 'கொழும்பு வர்த்தக மேல் நீதிமன்ற நிதி எல்லை ரூ. 50 மில்லியனாக உயர்வு',
          summaryEn:
            'Raises the general commercial contract pecuniary threshold for exclusive filing in the Commercial High Court of the Western Province from LKR 20,000,000 to LKR 50,000,000. IP Act and Companies Act petitions retain zero monetary floor.',
          summarySi:
            'බස්නාහිර පළාත් වාණිජ මහාධිකරණයේ සාමාන්‍ය වාණිජ නඩු සඳහා අවම මූල්‍ය සීමාව රු. මිලියන 20 සිට රු. මිලියන 50 දක්වා ඉහළ නංවයි.',
          summaryTa:
            'மேல் மாகாண வர்த்தக மேல் நீதிமன்ற சாதாரண வர்த்தக வழக்குகளுக்கான குறைந்தபட்ச நிதி எல்லை ரூ. 20 மில்லியனிலிருந்து ரூ. 50 மில்லியனாக உயர்த்தப்பட்டுள்ளது.',
          relatedLegislationId: lawByCode.get('chc-act-10-1996')!,
          monetaryThresholdLkr: 50000000,
          sourceUrl: 'http://documents.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          gazetteNumber: 'Mediation Boards Monetary Order 2024',
          type: 'ordinary',
          publishedDate: '2024-02-01',
          titleEn: 'Mandatory Community Mediation Ceiling Raised to LKR 1,000,000',
          titleSi: 'අනිවාර්ය සමථ මණ්ඩල මූල්‍ය සීමාව රු. 1,000,000 දක්වා ඉහළ නැංවීම',
          titleTa: 'கட்டாய சமரச சபை நிதி எல்லை ரூ. 1,000,000 ஆக உயர்வு',
          summaryEn:
            'Requires a Certificate of Non-Settlement from the Community Mediation Board before filing civil claims up to LKR 1,000,000 (subject to Third Schedule exemptions).',
          summarySi:
            'රු. 1,000,000 හෝ ඊට අඩු සිවිල් ඉල්ලීම් අධිකරණයේ ගොනු කිරීමට පෙර සමථ මණ්ඩලයේ නොවිසඳුණු සහතිකය අනිවාර්ය කරයි.',
          summaryTa:
            'ரூ. 1,000,000 அல்லது அதற்கும் குறைவான குடியியல் கோரிக்கைகளைத் தாக்கல் செய்ய முன் சமரச சபையின் தீர்வற்ற சான்றிதழ் கட்டாயமாக்கப்பட்டுள்ளது.',
          relatedLegislationId: lawByCode.get('mediation-boards-1988')!,
          monetaryThresholdLkr: 1000000,
          sourceUrl: 'https://www.moj.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          gazetteNumber: 'DMC / Public Administration Circular No. 08/2025 (Hazard & Circular)',
          type: 'rule',
          publishedDate: '2025-11-04',
          titleEn: 'Statutory Disaster Hazard & Government Circular on Emergency Administrative Relief',
          titleSi: 'ආපදා අනතුරු නිවේදන සහ හදිසි පරිපාලන සහන පිළිබඳ රාජ්‍ය චක්‍රලේඛය 08/2025',
          titleTa: 'பேரிடர் அபாய அறிவித்தல் & அவசர நிருவாக நிவாரண அரச சுற்றறிக்கை 08/2025',
          summaryEn:
            'Sets district-level relief procedures, hazard zone directives, and statutory limitation suspension claims during declared national hazards.',
          summarySi:
            'ප්‍රකාශිත ආපදා තත්ත්වයන්හිදී දිස්ත්‍රික් සහන ක්‍රියාපටිපාටි, අනතුරු කලාප නියෝග සහ කාල සීමා සහන දක්වයි.',
          summaryTa:
            'அறிவிக்கப்பட்ட பேரிடர் காலங்களில் மாவட்ட நிவாரண நடைமுறைகள், அபாய வலய உத்தரவுகள் மற்றும் கால எல்லை சலுகைகளை வகுக்கிறது.',
          relatedLegislationId: lawByCode.get('constitution-1978')!,
          monetaryThresholdLkr: null,
          sourceUrl: 'https://www.pubad.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
      ])
      .onConflictDoNothing();

    // 4. Case Library (NLR, SLR, OTHER)
    await db
      .insert(caseReports)
      .values([
        {
          citation: '31 NLR 33',
          series: 'NLR',
          caseName: 'Jinadasa v. Weerasinghe',
          court: 'Supreme Court of Ceylon',
          judges: 'Dalton J., Maartensz J.',
          decisionDate: '1929-05-14',
          legalArea: 'Civil Litigation & Interim Injunctions',
          heldEn:
            'An interim injunction should only be granted where the plaintiff establishes a prima facie case, irreparable injury not compensable in damages, and that the balance of convenience favours preserving the status quo.',
          heldSi:
            'අතුරු වාරණ නියෝගයක් නිකුත් කළ යුත්තේ පැමිණිලිකරු බැලූ බැල්මට නඩුවක් (prima facie), මුදලින් පිරිමැසිය නොහැකි හානියක් සහ පහසුවේ තුලනය පෙන්වා දුන් විට පමණි.',
          heldTa:
            'மேற்போக்கான வழக்கு, பணத்தால் ஈடுசெய்ய முடியாத நஷ்டம் மற்றும் சௌகரிய சமநிலை ஆகியவற்றை வாதி நிரூபித்தால் மட்டுமே இடைக்காலத் தடையாணை வழங்கப்பட வேண்டும்.',
          ratioEn:
            'Three-pillar diagnostic test governing enjoining orders and interim injunctions under Judicature Act s.54 and CPC ss.662–667.',
          ratioSi:
            'අධිකරණ සංවිධාන පනතේ 54 වගන්තිය සහ සිවිල් නඩු විධාන සංග්‍රහයේ 662–667 වගන්ති යටතේ වාරණ නියෝග පාලනය කරන ත්‍රිත්ව පරීක්ෂණය.',
          ratioTa:
            'நீதி அமைப்புச் சட்டம் பிரிவு 54 மற்றும் CPC பிரிவுகள் 662–667 கீழ் தடையாணைகளை நிர்வகிக்கும் மும்முனைச் சோதனை.',
          factsEn:
            'Plaintiff sought an interim restraint over disputed land alienation pending determination of substantive title action.',
          factsSi:
            'මූලික අයිතිවාසිකම් නඩුව විභාග වෙමින් පවතින අතරතුර ඉඩමක් පැවරීම වැළැක්වීමට අතුරු වාරණයක් ඉල්ලා සිටියේය.',
          factsTa:
            'உரிமை வழக்கு நிலுவையில் உள்ளபோது காணியை மாற்றுவதைத் தடுக்க இடைக்காலத் தடையாணை கோரப்பட்டது.',
          reasoningEn:
            'Court balanced evidentiary weight at the interlocutory threshold without pre-judging the full trial on merits.',
          reasoningSi:
            'මූලික නඩු විභාගය පූර්ව විනිශ්චයකින් තොරව අතුරු අදියරේදී සාක්ෂි බර තුලනය කරන ලදී.',
          reasoningTa:
            'முழு விசாரணையை முன்கூட்டியே தீர்மானிக்காமல் இடைக்கால நிலையில் சான்றுகளின் எடை சமநிலைப்படுத்தப்பட்டது.',
          finalOrderEn: 'Principles governing grant and dissolution of interim injunctions laid down.',
          finalOrderSi: 'අතුරු වාරණ නියෝග නිකුත් කිරීමේ සහ අවලංගු කිරීමේ මූලධර්ම තහවුරු කරන ලදී.',
          finalOrderTa: 'இடைக்காலத் தடையாணை வழங்கல் மற்றும் நீக்குதல் கோட்பாடுகள் வகுக்கப்பட்டன.',
          statutoryRefs: ['CPC ss.662-667', 'Judicature Act s.54'],
          sourceUrl: 'https://www.lawnet.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          citation: '[2003] 2 SLR 63',
          series: 'SLR',
          caseName: 'Sriyani Silva v. Iddamalgoda',
          court: 'Supreme Court of Sri Lanka',
          judges: 'Mark Fernando J., Shirani Bandaranayake J., Ismail J.',
          decisionDate: '2003-08-08',
          legalArea: 'Constitutional & Fundamental Rights (Arts. 11, 13, 17, 126)',
          heldEn:
            'Where a detainee dies due to custodial torture in breach of Article 11, the right to seek redress under Articles 17 and 126 passes to the lawful heirs/dependants so the wrong does not remain unredressed.',
          heldSi:
            '11 වන වගන්තිය උල්ලංඝනය කරමින් අත්අඩංගුවේදී වධහිංසාවෙන් පුද්ගලයෙකු මිය ගිය විට, 17 සහ 126 වගන්ති යටතේ මූලික අයිතිවාසිකම් සහන පැතීමේ අයිතිය ඔහුගේ නීත්‍යානුකූල උරුමක්කරුවන්ට හිමිවේ.',
          heldTa:
            'உறுப்புரை 11 ஐ மீறி காவலில் சித்திரவதையால் ஒருவர் உயிரிழந்தால், உறுப்புரைகள் 17 மற்றும் 126 கீழ் நிவாரணம் கோரும் உரிமை அவரது சட்டபூர்வ வாரிசுகளுக்குச் சேரும்.',
          ratioEn:
            'Expansive constitutional interpretation ensuring custodial violence resulting in death remains actionable under Article 126.',
          ratioSi:
            'මරණයට පත් කරන අත්අඩංගු වධහිංසා 126 වගන්තිය යටතේ නඩු පැවරිය හැකි බවට වූ පුළුල් ව්‍යවස්ථාපිත අර්ථ නිරූපණය.',
          ratioTa:
            'காவல் மரணத்தை ஏற்படுத்தும் சித்திரவதைகள் உறுப்புரை 126 இன் கீழ் வழக்காடக்கூடியது என்ற பரந்த அரசியலமைப்பு விளக்கம்.',
          factsEn:
            'Petitioner widow filed an FR application alleging torture and death of her husband while in police custody.',
          factsSi:
            'පොලිස් අත්අඩංගුවේ සිටියදී සිය සැමියාට වධහිංසා පමුණුවා මරණය සිදු කළ බවට වැන්දඹු බිරිඳ FR පෙත්සමක් ගොනු කළාය.',
          factsTa:
            'காவல்துறை தடுப்பில் கணவர் சித்திரவதை செய்யப்பட்டு உயிரிழந்ததாக விதவை மனைவி அடிப்படை உரிமை மனு தாக்கல் செய்தார்.',
          reasoningEn:
            'Reading Articles 11, 13(4), 17, and 126 purposively prevents executive impunity when the victim cannot personally petition.',
          reasoningSi:
            'වින්දිතයාට පෞද්ගලිකව පෙත්සම් ඉදිරිපත් කළ නොහැකි විට විධායක දණ්ඩමුක්තිය වැළැක්වීම සඳහා 11, 17 සහ 126 වගන්ති අරමුණුගතව අර්ථකථනය කෙරිණි.',
          reasoningTa:
            'பாதிக்கப்பட்டவர் நேரில் மனு தாக்கல் செய்ய முடியாதபோது தண்டனையிலிருந்து தப்புவதைத் தடுக்க உறுப்புரைகள் 11, 17 மற்றும் 126 நோக்க அடிப்படையில் விளக்கப்பட்டன.',
          finalOrderEn: 'State and officer liability affirmed; compensation ordered for petitioner and child.',
          finalOrderSi: 'රජයේ සහ නිලධාරියාගේ වගකීම තහවුරු කර වන්දි නියම කරන ලදී.',
          finalOrderTa: 'அரசு மற்றும் அலுவலரின் பொறுப்பு உறுதி செய்யப்பட்டு நஷ்டஈடு உத்தரவிடப்பட்டது.',
          statutoryRefs: ['Constitution Art. 11', 'Constitution Art. 126'],
          sourceUrl: 'https://www.lawnet.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          citation: '[2009] SC (CHC) Appeal Digest',
          series: 'OTHER',
          caseName: 'Alahakone v. Tampoe & Commercial Security Benchmark',
          court: 'Supreme Court / Civil Appellate Practice',
          judges: 'Appellate Bench',
          decisionDate: '2009-03-11',
          legalArea: 'Civil Procedure - Security for Costs (CPC ss.416–418)',
          heldEn:
            'Security for costs ordered against a non-resident plaintiff under CPC ss.416–418 must be proportionate and capped strictly by reference to probable taxed costs under Section 214 rather than acting as a punitive barrier.',
          heldSi:
            'සිවිල් නඩු විධාන සංග්‍රහයේ 416–418 වගන්ති යටතේ නේවාසික නොවන පැමිණිලිකරුවෙකුගෙන් ඉල්ලා සිටින නඩු ගාස්තු ඇපය 214 වගන්තියේ තක්සේරු කළ ගාස්තුවලට සීමා විය යුතුය.',
          heldTa:
            'CPC பிரிவுகள் 416–418 கீழ் குடியுரிமையற்ற வாதியிடம் கோரப்படும் வழக்குச் செலவுப் பிணை பிரிவு 214 இன் மதிப்பிடப்பட்ட செலவுகளுக்கு ஏற்ப வரையறுக்கப்பட வேண்டும்.',
          ratioEn:
            'Courts safeguard access to justice by capping Section 416 security for costs at verifiable statutory taxed cost tariffs.',
          ratioSi:
            '416 වගන්තියේ ඇප මුදල නීතිමය තක්සේරු ගාස්තුවලට සීමා කිරීමෙන් අධිකරණ ප්‍රවේශය ආරක්ෂා කෙරේ.',
          ratioTa:
            'பிரிவு 416 செலவுப் பிணையை சட்டபூர்வ கட்டண அளவுகளுக்குள் கட்டுப்படுத்துவதன் மூலம் நீதி அணுகல் பாதுகாக்கப்படுகிறது.',
          factsEn:
            'Defendant sought excessive security for costs against a plaintiff residing abroad.',
          factsSi:
            'විදේශගතව සිටි පැමිණිලිකරුවෙකුට එරෙහිව අධික නඩු ගාස්තු ඇපයක් ඉල්ලා සිටින ලදී.',
          factsTa:
            'வெளிநாட்டில் வசிக்கும் வாதிக்கு எதிராக அதிகப்படியான வழக்குச் செலவுப் பிணை கோரப்பட்டது.',
          reasoningEn:
            'Security cannot be used to stifle a genuine cause of action simply due to non-residence.',
          reasoningSi:
            'විදේශගත වීම පමණක් මත සත්‍ය නඩු නිමිත්තක් අවහිර කිරීමට ඇපය භාවිත කළ නොහැක.',
          reasoningTa:
            'வெளிநாட்டு வசிப்பிடத்தைக் காரணம் காட்டி நியாயமான வழக்கை முடக்கப் பிணையைப் பயன்படுத்த முடியாது.',
          finalOrderEn: 'Quantum of security reduced to statutory Section 214 taxed cost scale.',
          finalOrderSi: 'ඇප මුදල 214 වගන්තියේ නීතිමය ගාස්තු පරිමාණයට අඩු කරන ලදී.',
          finalOrderTa: 'பிணைத் தொகை பிரிவு 214 சட்டபூர்வ கட்டண அளவிற்கு குறைக்கப்பட்டது.',
          statutoryRefs: ['CPC ss.214, 416, 417A, 418'],
          sourceUrl: 'https://www.lawnet.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
        {
          citation: '[1996] 1 SLR 157',
          series: 'SLR',
          caseName: 'Fernando v. Sri Lanka Broadcasting Corporation',
          court: 'Supreme Court of Sri Lanka',
          judges: 'Mark Fernando J., Wadugodapitiya J., Perera J.',
          decisionDate: '1996-03-22',
          legalArea: 'Public Law & Fundamental Rights (Natural Justice & Expression)',
          heldEn:
            'Public authorities exercising statutory powers must observe natural justice (audi alteram partem) and cannot arbitrarily terminate public participation programmes without lawful justification.',
          heldSi:
            'ව්‍යවස්ථාපිත බලතල ක්‍රියාත්මක කරන රාජ්‍ය ආයතන ස්වාභාවික යුක්තියේ මූලධර්ම (දෙපාර්ශ්වයටම සවන් දීම) පිළිපැදිය යුතුය.',
          heldTa:
            'சட்டபூர்வ அதிகாரங்களைச் செலுத்தும் பொது நிறுவனங்கள் இயற்கை நீதி கோட்பாடுகளை (இரு தரப்பினரையும் கேட்டல்) பின்பற்ற வேண்டும்.',
          ratioEn:
            'Public administrative action remains reviewable under both Article 126 FR and Article 140 Writ principles where procedural fairness is breached.',
          ratioSi:
            'කාර්ය පටිපාටික සාධාරණත්වය කඩ වූ විට පරිපාලන ක්‍රියා 126 සහ 140 වගන්ති යටතේ සමාලෝචනය කළ හැක.',
          ratioTa:
            'நடைமுறை நியாயம் மீறப்படும்போது நிருவாக நடவடிக்கைகள் உறுப்புரைகள் 126 மற்றும் 140 கீழ் மீளாய்வு செய்யப்படலாம்.',
          factsEn:
            'Sudden cancellation of educational radio broadcast programme challenged by participatory listener/contributor.',
          factsSi:
            'අධ්‍යාපනික ගුවන්විදුලි වැඩසටහනක් හදිසියේ අවලංගු කිරීම අභියෝගයට ලක් කරන ලදී.',
          factsTa:
            'கல்வி வானொலி நிகழ்ச்சி திடீரென ரத்து செய்யப்பட்டமை சவால் செய்யப்பட்டது.',
          reasoningEn:
            'Right to receive information and fair administrative hearing grounded in Articles 12(1) and 14(1)(a).',
          reasoningSi:
            'තොරතුරු ලබා ගැනීමේ අයිතිය සහ සාධාරණ විභාගයක් 12(1) සහ 14(1)(a) වගන්ති මත පදනම් විය.',
          reasoningTa:
            'தகவல் பெறும் உரிமை மற்றும் நியாயமான விசாரணை உறுப்புரைகள் 12(1) மற்றும் 14(1)(a) அடிப்படையில் அமைந்தது.',
          finalOrderEn: 'Violation declared; compensation awarded.',
          finalOrderSi: 'උල්ලංඝනය ප්‍රකාශ කර වන්දි නියම කරන ලදී.',
          finalOrderTa: 'உரிமை மீறல் அறிவிக்கப்பட்டு நஷ்டஈடு வழங்கப்பட்டது.',
          statutoryRefs: ['Constitution Art. 12(1)', 'Constitution Art. 14(1)(a)'],
          sourceUrl: 'https://www.lawnet.gov.lk/',
          dateChecked: CHECKED_DATE,
        },
      ])
      .onConflictDoNothing();

    // 5. All 12 Public Tier Rights Maps (KT Presentation + Project Document)
    const areas = [
      {
        areaSlug: 'consumer-affairs',
        sortOrder: 1,
        nameEn: 'Consumer Affairs',
        nameSi: 'පාරිභෝගික කටයුතු',
        nameTa: 'நுகர்வோர் விவகாரங்கள்',
        summaryEn: 'Defective goods, refused warranties, overcharging, misleading trade claims, and utility service failures.',
        summarySi: 'දෝෂ සහිත භාණ්ඩ, වගකීම් ප්‍රතික්ෂේප කිරීම, වැඩි මිල අය කිරීම සහ නොමඟ යවන වෙළඳ දැන්වීම්.',
        summaryTa: 'குறைபாடுள்ள பொருட்கள், உத்தரவாத மறுப்பு, அதிக விலை மற்றும் தவறான வர்த்தக நடைமுறைகள்.',
        authorityNameEn: 'Consumer Affairs Authority (CAA)',
        authorityNameSi: 'පාරිභෝගික කටයුතු පිළිබඳ අධිකාරිය',
        authorityNameTa: 'நுகர்வோர் விவகார அதிகாரசபை',
        authorityContact: 'Hotline 1977 · complaints@caa.gov.lk · CWE Secretariat, Colombo 02',
        supportsOnlinePortal: true,
        authorityEmail: 'complaints@caa.gov.lk',
        authorityPortalUrl: 'https://www.caa.gov.lk/',
        deadlineRuleEn: 'File written CAA complaint within 3 months of purchase/breach (Act No. 9 of 2003, s.13); Small Claims Court <= LKR 2M.',
        deadlineRuleSi: 'මිලදී ගෙන හෝ කඩ වී මාස 3ක් ඇතුළත ලිඛිත පැමිණිල්ල ඉදිරිපත් කරන්න; සුළු හිමිකම් අධිකරණය <= රු. මිලියන 2.',
        deadlineRuleTa: 'வாங்கிய அல்லது மீறப்பட்ட 3 மாதங்களுக்குள் எழுத்துப்பூர்வ முறைப்பாடு; சிறு கோரிக்கை நீதிமன்றம் <= ரூ. 2M.',
        primaryStatutes: ['Consumer Affairs Authority Act No. 9 of 2003 (s.13)', 'Sale of Goods Ordinance', 'Small Claims Act No. 33 of 2022'],
        faqs: [
          {
            qEn: 'Can a shop display a "No Refund / No Exchange" sign for a defective item?',
            qSi: 'දෝෂ සහිත භාණ්ඩයකට "ආපසු ගැනීමක් නැත" යනුවෙන් පුවරුවක් දැමිය හැකිද?',
            qTa: 'குறைபாடுள்ள பொருளுக்கு "பணம் திருப்பித் தரப்படாது" என கடை கூற முடியுமா?',
            aEn: 'No. Under CAA Act No. 9 of 2003 and the Sale of Goods Ordinance, implied warranties of merchantable quality cannot be waived by shop notices.',
            aSi: 'නැත. පාරිභෝගික කටයුතු පනත සහ භාණ්ඩ විකිණීමේ ආඥාපනත යටතේ ගුණාත්මකභාවය පිළිබඳ නීතිමය වගකීම ඉවත් කළ නොහැක.',
            aTa: 'இல்லை. நுகர்வோர் அதிகாரசபை சட்டம் மற்றும் பொருட்கள் விற்பனைக் கட்டளைச் சட்டத்தின் கீழ் தரத்திற்கான உத்தரவாதத்தை மறுக்க முடியாது.',
          },
          {
            qEn: 'What proof must I keep before complaining to the Consumer Affairs Authority?',
            qSi: 'පාරිභෝගික අධිකාරියට පැමිණිලි කිරීමට පෙර තබා ගත යුතු සාක්ෂි මොනවාද?',
            qTa: 'நுகர்வோர் அதிகாரசபைக்கு முறைப்பாடு செய்ய முன் என்ன ஆதாரங்களை வைத்திருக்க வேண்டும்?',
            aEn: 'Keep the original tax invoice or receipt, warranty card, photographs of defects, and dates of refusal by the seller.',
            aSi: 'මුල් රිසිට්පත, වගකීම් කාඩ්පත, දෝෂයේ ඡායාරූප සහ වෙළෙන්දා ප්‍රතික්ෂේප කළ දිනයන් සුරකින්න.',
            aTa: 'அசல் பற்றுச்சீட்டு, உத்தரவாத அட்டை, குறைபாடு புகைப்படங்கள் மற்றும் மறுப்பு தேதிகளைப் பாதுகாக்கவும்.',
          },
        ],
        docTemplates: [
          { id: 'caa-complaint', nameEn: 'Formal Consumer Affairs Authority Complaint (s.13)', nameSi: 'පාරිභෝගික අධිකාරි විධිමත් පැමිණිල්ල', nameTa: 'நுகர்வோர் அதிகாரசபை முறையான முறைப்பாடு', templateType: 'authority_complaint' },
          { id: 'caa-seller-demand', nameEn: '14-Day Pre-Action Replacement / Refund Notice to Trader', nameSi: 'වෙළෙන්දා වෙත දින 14 ඉල්ලීම් නොතීසිය', nameTa: 'வியாபாரிக்கு 14 நாள் மாற்று / பணம் திருப்பி கோரிக்கை', templateType: 'demand_letter' },
          { id: 'caa-evidence-schedule', nameEn: 'Invoice, Warranty & Defect Evidence Index', nameSi: 'රිසිට්පත් සහ සාක්ෂි ලේඛන සටහන', nameTa: 'பற்றுச்சீட்டு மற்றும் ஆதார அட்டவணை', templateType: 'evidence_schedule' },
        ],
      },
      {
        areaSlug: 'labor-laws',
        sortOrder: 2,
        nameEn: 'Labor Laws',
        nameSi: 'කම්කරු නීති',
        nameTa: 'தொழில் சட்டங்கள்',
        summaryEn: 'Unfair termination, unpaid wages, EPF/ETF defaults, constructive dismissal, and statutory gratuity.',
        summarySi: 'අසාධාරණ සේවය අවසන් කිරීම, නොගෙවූ වැටුප්, EPF/ETF හිඟ සහ පාරිතෝෂික ගෙවීම්.',
        summaryTa: 'நியாயமற்ற பணிநீக்கம், சம்பள நிலுவை, EPF/ETF மற்றும் பணிக்கொடை உரிமைகள்.',
        authorityNameEn: 'Department of Labour / Labour Tribunal',
        authorityNameSi: 'කම්කරු දෙපාර්තමේන්තුව / කම්කරු විනිශ්චය සභාව',
        authorityNameTa: 'தொழில் திணைக்களம் / தொழில் நியாயசபை',
        authorityContact: 'Mehewara Piyesa, Narahenpita · 011-2581142 · labourdept.gov.lk',
        supportsOnlinePortal: true,
        authorityEmail: 'complaints@labourdept.gov.lk',
        authorityPortalUrl: 'https://www.labourdept.gov.lk/',
        deadlineRuleEn: 'STRICT 6 MONTHS from termination date to file Labour Tribunal Application (IDA s.31B(7)). EPF/ETF prosecuted via Commissioner of Labour.',
        deadlineRuleSi: 'සේවය අවසන් කළ දින සිට මාස 6ක් ඇතුළත කම්කරු විනිශ්චය සභාවට අයදුම් කිරීම අනිවාර්ය වේ.',
        deadlineRuleTa: 'பணிநீக்கம் செய்யப்பட்ட 6 மாதங்களுக்குள் தொழில் நியாயசபைக்கு விண்ணப்பிப்பது கட்டாயம் (IDA பிரிவு 31B(7)).',
        primaryStatutes: ['Industrial Disputes Act (Cap. 131, s.31B)', 'Payment of Gratuity Act No. 12 of 1983', 'EPF Act No. 15 of 1958'],
        faqs: [
          {
            qEn: 'Do I have to pay Stamp Duty to file in the Labour Tribunal?',
            qSi: 'කම්කරු විනිශ්චය සභාවේ අයදුම්පතක් ගොනු කිරීමට මුද්දර ගාස්තු අවශ්‍යද?',
            qTa: 'தொழில் நியாயசபையில் விண்ணப்பிக்க முத்திரைக் கட்டணம் செலுத்த வேண்டுமா?',
            aEn: 'No. Under the Industrial Disputes Act, Labour Tribunal applications require zero stamp duty and zero court filing fees.',
            aSi: 'නැත. කම්කරු විනිශ්චය සභා අයදුම්පත් සඳහා මුද්දර ගාස්තු හෝ අධිකරණ ගාස්තු අය නොකෙරේ.',
            aTa: 'இல்லை. தொழில் நியாயசபை விண்ணப்பங்களுக்கு முத்திரைக் கட்டணம் அல்லது நீதிமன்றக் கட்டணம் கிடையாது.',
          },
          {
            qEn: 'When am I entitled to statutory Gratuity in Sri Lanka?',
            qSi: 'ශ්‍රී ලංකාවේ පාරිතෝෂික ගෙවීම් සඳහා හිමිකම් ලැබෙන්නේ කවදාද?',
            qTa: 'இலங்கையில் பணிக்கொடை பெற எப்போது உரிமை கிடைக்கும்?',
            aEn: 'After 5 years of continuous service with an employer employing 15 or more workmen during the 12 months preceding termination (Gratuity Act No. 12 of 1983).',
            aSi: 'සේවකයින් 15ක් හෝ ඊට වැඩි ආයතනයක අඛණ්ඩව වසර 5ක සේවය සම්පූර්ණ කළ පසු පාරිතෝෂික හිමිවේ.',
            aTa: '15 அல்லது அதற்கு மேற்பட்ட ஊழியர்களைக் கொண்ட நிறுவனத்தில் 5 ஆண்டுகள் தொடர்ச்சியான சேவைக்குப் பிறகு பணிக்கொடை கிடைக்கும்.',
          },
        ],
        docTemplates: [
          { id: 'lt-form-a', nameEn: 'Department of Labour Grievance & Conciliation Application', nameSi: 'කම්කරු දෙපාර්තමේන්තු පැමිණිලි අයදුම්පත', nameTa: 'தொழில் திணைக்கள முறைப்பாட்டு விண்ணப்பம்', templateType: 'authority_complaint' },
          { id: 'lt-tribunal-draft', nameEn: 'Labour Tribunal Application Draft (IDA s.31B)', nameSi: 'කම්කරු විනිශ්චය සභා අයදුම්පත් කෙටුම්පත', nameTa: 'தொழில் நியாயசபை விண்ணப்ப வரைவு (IDA s.31B)', templateType: 'tribunal_notice' },
          { id: 'lt-wage-demand', nameEn: 'Employer Demand for Arrears Wages / Gratuity / EPF', nameSi: 'හිඟ වැටුප් සහ පාරිතෝෂික ඉල්ලීම් ලිපිය', nameTa: 'நிலுவைச் சம்பளம் மற்றும் பணிக்கொடை கோரிக்கை', templateType: 'demand_letter' },
        ],
      },
      {
        areaSlug: 'human-rights',
        sortOrder: 3,
        nameEn: 'Human Rights',
        nameSi: 'මානව හිමිකම්',
        nameTa: 'மனித உரிமைகள்',
        summaryEn: 'Administrative unfairness, custodial abuse, public-sector harassment, and HRCSL inquiries.',
        summarySi: 'පරිපාලන අසාධාරණකම්, අත්අඩංගුවේ හිංසනය සහ මානව හිමිකම් කොමිෂන් පැමිණිලි.',
        summaryTa: 'நிருவாக அநீதி, தடுப்புத் துன்புறுத்தல் மற்றும் மனித உரிமைகள் ஆணைக்குழு முறைப்பாடுகள்.',
        authorityNameEn: 'Human Rights Commission of Sri Lanka (HRCSL)',
        authorityNameSi: 'ශ්‍රී ලංකා මානව හිමිකම් කොමිෂන් සභාව',
        authorityNameTa: 'இலங்கை மனித உரிமைகள் ஆணைக்குழு',
        authorityContact: '1996 Hotline · 14 R.A. De Mel Mawatha, Colombo 04 · hrcsl.lk',
        supportsOnlinePortal: true,
        authorityEmail: 'complaints@hrcsl.lk',
        authorityPortalUrl: 'https://www.hrcsl.lk/',
        deadlineRuleEn: 'Filing an HRCSL complaint within 1 month pauses the Supreme Court Art. 126 limitation clock (HRCSL Act s.13(1)).',
        deadlineRuleSi: 'මාස 1ක් ඇතුළත HRCSL වෙත පැමිණිලි කිරීමෙන් ශ්‍රේෂ්ඨාධිකරණ FR කාල සීමාව අත්හිටුවනු ලැබේ.',
        deadlineRuleTa: '1 மாதத்திற்குள் HRCSL இல் முறைப்பாடு செய்வதால் உயர் நீதிமன்ற FR காலவரையறை நிறுத்தப்படும்.',
        primaryStatutes: ['HRCSL Act No. 21 of 1996 (s.13(1))', '1978 Constitution Arts. 11–14'],
        faqs: [
          {
            qEn: 'Does complaining to HRCSL stop my 1-month Supreme Court FR deadline?',
            qSi: 'HRCSL වෙත පැමිණිලි කිරීමෙන් ශ්‍රේෂ්ඨාධිකරණ මාස 1 කාල සීමාව නතර වේද?',
            qTa: 'HRCSL இல் முறைப்பாடு செய்வது 1 மாத உயர் நீதிமன்ற கால எல்லையை நிறுத்துமா?',
            aEn: 'Yes, under Section 13(1) of HRCSL Act No. 21 of 1996, time pending before HRCSL (after filing within 1 month) is excluded while computing the Art. 126 period.',
            aSi: 'ඔව්. මාස 1ක් ඇතුළත HRCSL වෙත පැමිණිලි කළ විට එම විභාග කාලය 126 වගන්තිය ගණනය කිරීමෙන් බැහැර කෙරේ.',
            aTa: 'ஆம். 1 மாதத்திற்குள் HRCSL இல் தாக்கல் செய்தால், விசாரணைக் காலம் உறுப்புரை 126 கணக்கீட்டிலிருந்து விலக்கப்படும்.',
          },
        ],
        docTemplates: [
          { id: 'hrcsl-petition', nameEn: 'HRCSL Formal Human Rights Complaint', nameSi: 'HRCSL මානව හිමිකම් පැමිණිල්ල', nameTa: 'HRCSL மனித உரிமை முறைப்பாடு', templateType: 'commission_complaint' },
          { id: 'hrcsl-tolling-note', nameEn: 'Section 13(1) Limitation Preservation Cover Note', nameSi: '13(1) කාල සීමා සුරැකුම් ලිපිය', nameTa: 'பிரிவு 13(1) காலவரையறை பாதுகாப்புக் கடிதம்', templateType: 'cover_note' },
        ],
      },
      {
        areaSlug: 'fundamental-rights',
        sortOrder: 4,
        nameEn: 'Fundamental Rights',
        nameSi: 'මූලික අයිතිවාසිකම්',
        nameTa: 'அடிப்படை உரிமைகள்',
        summaryEn: 'Violations by executive or administrative action (Arts. 11–14) directly petitionable to the Supreme Court.',
        summarySi: 'විධායක හෝ පරිපාලන ක්‍රියා මගින් සිදුවන මූලික අයිතිවාසිකම් කඩකිරීම්.',
        summaryTa: 'நிறைவேற்று அல்லது நிருவாக நடவடிக்கையால் ஏற்படும் அடிப்படை உரிமை மீறல்கள்.',
        authorityNameEn: 'Supreme Court of Sri Lanka (Registry, Hulftsdorp)',
        authorityNameSi: 'ශ්‍රී ලංකා ශ්‍රේෂ්ඨාධිකරණය',
        authorityNameTa: 'இலங்கை உயர் நீதிமன்றம்',
        authorityContact: 'Superior Courts Complex, Colombo 12 · AG mandatory under Art. 134(1)',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://supremecourt.lk/',
        deadlineRuleEn: 'FATAL 1 CALENDAR MONTH from infringement (Art. 126(2)), subject only to HRCSL s.13(1) tolling.',
        deadlineRuleSi: 'උල්ලංඝනය වී සම්පූර්ණ මාස 1ක් ඇතුළත ශ්‍රේෂ්ඨාධිකරණයට ගොනු කළ යුතුය (126(2) වගන්තිය).',
        deadlineRuleTa: 'மீறல் நிகழ்ந்து 1 மாதத்திற்குள் கட்டாயம் தாக்கல் செய்ய வேண்டும் (உறுப்புரை 126(2)).',
        primaryStatutes: ['1978 Constitution Arts. 17, 126, 134(1)', 'Supreme Court Rules 1990 (Rule 44)'],
        faqs: [
          {
            qEn: 'Can I file a Fundamental Rights petition against a private company?',
            qSi: 'පෞද්ගලික සමාගමකට එරෙහිව මූලික අයිතිවාසිකම් පෙත්සමක් ගොනු කළ හැකිද?',
            qTa: 'தனியார் நிறுவனத்திற்கு எதிராக அடிப்படை உரிமை மனு தாக்கல் செய்ய முடியுமா?',
            aEn: 'Article 126 covers executive or administrative action by the State or statutory organs; private employers are generally addressed via Labour Tribunal or Civil Court.',
            aSi: '126 වගන්තිය රාජ්‍ය විධායක හෝ පරිපාලන ක්‍රියා ආවරණය කරයි; පෞද්ගලික සේවායෝජකයින් සඳහා කම්කරු විනිශ්චය සභාව හෝ සිවිල් අධිකරණය භාවිත කළ යුතුය.',
            aTa: 'உறுப்புரை 126 அரச நிருவாக நடவடிக்கைகளை உள்ளடக்கும்; தனியார் நிறுவனங்களுக்குத் தொழில் நியாயசபை அல்லது சிவில் நீதிமன்றம் செல்ல வேண்டும்.',
          },
        ],
        docTemplates: [
          { id: 'fr-summary-brief', nameEn: 'FR Incident Chronology & Legal Aid Intake Brief', nameSi: 'මූලික අයිතිවාසිකම් සිදුවීම් වාර්තාව', nameTa: 'அடிப்படை உரிமைச் சம்பவ அறிக்கை', templateType: 'court_brief' },
          { id: 'fr-ag-notice', nameEn: 'Attorney General & Respondent Documentary Index (Art. 134)', nameSi: 'නීතිපති දැනුම්දීම සහ ලේඛන ලැයිස්තුව', nameTa: 'சட்டமா அதிபர் அறிவிப்பு மற்றும் ஆவணப் பட்டியல்', templateType: 'evidence_schedule' },
        ],
      },
      {
        areaSlug: 'land-laws',
        sortOrder: 5,
        nameEn: 'Land Laws (Property, Lease & Rent)',
        nameSi: 'ඉඩම් නීති (දේපළ, බදු සහ කුලී)',
        nameTa: 'காணிச் சட்டங்கள் (சொத்து, குத்தகை & வாடகை)',
        summaryEn: 'Boundary encroachments, tenant eviction, Notices to Quit, co-ownership partition, and deed verification.',
        summarySi: 'මායිම් ආක්‍රමණ, කුලී නිවැසි ඉවත් කිරීම්, බෙදුම් නඩු සහ ඔප්පු පරීක්ෂාව.',
        summaryTa: 'எல்லை ஆக்கிரமிப்பு, வாடகைதாரர் வெளியேற்றம், பாகப்பிரிவினை மற்றும் உறுதிப்பத்திரம்.',
        authorityNameEn: 'District Court (Situs) / Mediation Board / Land Registry',
        authorityNameSi: 'දිසා අධිකරණය / සමථ මණ්ඩලය / ඉඩම් රෙජිස්ට්‍රාර් කාර්යාලය',
        authorityNameTa: 'மாவட்ட நீதிமன்றம் / சமரச சபை / காணிப் பதிவகம்',
        authorityContact: 'District Court & Land Registry of property situs · CPC s.9(b)',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.rgd.gov.lk/',
        deadlineRuleEn: '10 years prescription for land/mortgages (Cap. 68 s.3); Common-Law Notice to Quit = 1 full calendar month (Rent Act 3–12 months). Note: Deeds require notarial execution (ETA s.23).',
        deadlineRuleSi: 'ඉඩම් කාලාවරෝධය වසර 10කි; සාමාන්‍ය නීතිය යටතේ ඉවත්වීමේ නොතීසිය සම්පූර්ණ මාස 1කි.',
        deadlineRuleTa: 'காணி காலவரையறை 10 ஆண்டுகள்; பொதுச் சட்ட வெளியேற்ற அறிவிப்பு 1 முழு மாதம்.',
        primaryStatutes: ['Prescription Ordinance (s.3)', 'Prevention of Frauds Ordinance', 'Rent Act No. 7 of 1972', 'Registration of Documents Ordinance (Cap. 117)'],
        faqs: [
          {
            qEn: 'Can a Sri Lankan land lease or property deed be signed purely digitally?',
            qSi: 'ඉඩම් ඔප්පුවක් හෝ බදු ගිවිසුමක් සම්පූර්ණයෙන්ම ඩිජිටල් ලෙස අත්සන් කළ හැකිද?',
            qTa: 'இலங்கைக் காணி உறுதிப்பத்திரத்தை டிஜிட்டல் முறையில் மட்டும் கையெழுத்திட முடியுமா?',
            aEn: 'No. Under Electronic Transactions Act No. 19 of 2006 s.23 and Prevention of Frauds Ordinance, immovable property transfers require paper notarial attestation.',
            aSi: 'නැත. 2006 අංක 19 ETA 23 වගන්තිය යටතේ නිශ්චල දේපළ ඔප්පු නොතාරිස්වරයෙකු ඉදිරියේ ලිඛිතව සිදු කළ යුතුය.',
            aTa: 'இல்லை. ETA பிரிவு 23 கீழ் அசையாச் சொத்துப் பத்திரங்களுக்கு நொத்தாரிஸ் சான்றொப்பம் கட்டாயம்.',
          },
        ],
        docTemplates: [
          { id: 'notice-to-quit', nameEn: 'Formal Notice to Quit / Encroachment Demand', nameSi: 'ඉඩම් ඉවත්වීමේ හෝ මායිම් දැනුම්දීමේ ලිපිය', nameTa: 'காணி வெளியேற்றம் / எல்லை அறிவிப்புக் கடிதம்', templateType: 'notice_to_quit' },
          { id: 'land-mediation-ref', nameEn: 'Mediation Board & Land Registry Paththiru Request Pack', nameSi: 'සමථ මණ්ඩල සහ පත්තිරු පරීක්ෂණ ඉල්ලීම', nameTa: 'சமரச சபை மற்றும் பத்திரப் பதிவு கோரிக்கை', templateType: 'authority_complaint' },
        ],
      },
      {
        areaSlug: 'road-traffic',
        sortOrder: 6,
        nameEn: 'Road & Traffic Laws',
        nameSi: 'මාර්ග සහ රථවාහන නීති',
        nameTa: 'வீதி மற்றும் போக்குவரத்துச் சட்டங்கள்',
        summaryEn: 'Spot fines, traffic accident liability, insurance compensation claims, and driving licence suspension.',
        summarySi: 'ස්ථානීය දඩ, රථවාහන අනතුරු වන්දි සහ රියදුරු බලපත්‍ර අත්හිටුවීම.',
        summaryTa: 'உடனடி அபராதம், வீதி விபத்து நஷ்டஈடு மற்றும் சாரதி அனுமதிப்பத்திர இடைநிறுத்தம்.',
        authorityNameEn: 'Sri Lanka Police Traffic Division / Magistrate Court',
        authorityNameSi: 'පොලිස් රථවාහන අංශය / මහේස්ත්‍රාත් අධිකරණය',
        authorityNameTa: 'போக்குவரத்துக் காவல்துறை / நீதவான் நீதிமன்றம்',
        authorityContact: '119 Police Emergency · Nearest Traffic OIC · Magistrate Court',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.police.lk/',
        deadlineRuleEn: '2 years civil prescription for accident personal injury/property delict (Cap. 68 s.9). Notify insurer immediately.',
        deadlineRuleSi: 'රථවාහන අනතුරු සිවිල් වන්දි නඩු සඳහා කාලාවරෝධය වසර 2කි.',
        deadlineRuleTa: 'விபத்து நஷ்டஈட்டு சிவில் வழக்கு காலவரையறை 2 ஆண்டுகள்.',
        primaryStatutes: ['Motor Traffic Act (Cap. 203)', 'Prescription Ordinance (s.9)'],
        faqs: [
          {
            qEn: 'How long do I have to sue for accident repair or injury damages?',
            qSi: 'රථවාහන අනතුරු වන්දි ඉල්ලා නඩු පැවරීමට ඇති කාල සීමාව කොපමණද?',
            qTa: 'வீதி விபத்து நஷ்டஈடு கோர எவ்வளவு காலம் உள்ளது?',
            aEn: 'Under Prescription Ordinance s.9, civil delict claims for property damage or bodily injury prescribe after 2 years from the accident date.',
            aSi: 'කාලාවරෝධ ආඥාපනතේ 9 වගන්තිය යටතේ අනතුර සිදුවූ දින සිට වසර 2ක් ඇතුළත සිවිල් නඩු පැවරිය යුතුය.',
            aTa: 'காலவரையறை சட்டம் பிரிவு 9 கீழ் விபத்து நாளிலிருந்து 2 ஆண்டுகளுக்குள் வழக்குத் தொடர வேண்டும்.',
          },
        ],
        docTemplates: [
          { id: 'traffic-insurance-demand', nameEn: 'Motor Accident Insurance & Third-Party Demand Letter', nameSi: 'රථවාහන අනතුරු රක්ෂණ සහ වන්දි ඉල්ලීම් ලිපිය', nameTa: 'வீதி விபத்து காப்புறுதி மற்றும் நஷ்டஈட்டுக் கோரிக்கை', templateType: 'demand_letter' },
          { id: 'traffic-police-extract', nameEn: 'Police Traffic IB Certified Copy Request', nameSi: 'පොලිස් අනතුරු වාර්තා පිටපත් ඉල්ලීම', nameTa: 'காவல்துறை விபத்து அறிக்கை நகல் கோரிக்கை', templateType: 'authority_complaint' },
        ],
      },
      {
        areaSlug: 'minor-crimes',
        sortOrder: 7,
        nameEn: 'Minor Crimes',
        nameSi: 'සුළු වැරදි',
        nameTa: 'சிறு குற்றங்கள்',
        summaryEn: 'Simple hurt, criminal trespass, intimidation, minor property damage, and Mediation Board criminal track.',
        summarySi: 'සුළු තුවාල, අයුතු ඇතුළුවීම, බිය ගැන්වීම සහ සමථ මණ්ඩලයට යොමු කළ හැකි වැරදි.',
        summaryTa: 'சிறு காயம், அத்துமீறல், மிரட்டல் மற்றும் சமரச சபைக்கு அனுப்பக்கூடிய குற்றங்கள்.',
        authorityNameEn: 'Community Mediation Board / Magistrate Court',
        authorityNameSi: 'ප්‍රජා සමථ මණ්ඩලය / මහේස්ත්‍රාත් අධිකරණය',
        authorityNameTa: 'சமூக சமரச சபை / நீதவான் நீதிமன்றம்',
        authorityContact: 'Local Divisional Secretariat Mediation Board · Area Police Station',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.moj.gov.lk/',
        deadlineRuleEn: 'Second Schedule minor offences require Mediation Non-Settlement Certificate (within 30 days) before MC proceedings.',
        deadlineRuleSi: 'දෙවන උපලේඛන සුළු වැරදි සඳහා දින 30ක් ඇතුළත සමථ මණ්ඩල සහතිකය අවශ්‍ය වේ.',
        deadlineRuleTa: '2ஆம் அட்டவணை சிறு குற்றங்களுக்கு 30 நாட்களுக்குள் சமரச சபை சான்றிதழ் தேவை.',
        primaryStatutes: ['Mediation Boards Act No. 72 of 1988 (2nd Schedule)', 'Penal Code (Cap. 19)'],
        faqs: [
          {
            qEn: 'Which criminal matters go to the Community Mediation Board first?',
            qSi: 'ප්‍රජා සමථ මණ්ඩලයට පළමුව යොමු කෙරෙන සුළු වැරදි මොනවාද?',
            qTa: 'சமூக சமரச சபைக்கு முதலில் அனுப்பப்படும் சிறு குற்றங்கள் எவை?',
            aEn: 'Second Schedule offences under Act No. 72 of 1988 (simple hurt, insult, criminal intimidation, minor mischief) require mediation before Magistrate Court prosecution.',
            aSi: 'සුළු තුවාල, බැන වැදීම්, බිය ගැන්වීම් සහ සුළු අලාභ කිරීම් මහේස්ත්‍රාත් අධිකරණයට පෙර සමථ මණ්ඩලයට යොමු කෙරේ.',
            aTa: 'சிறு காயம், அவமதிப்பு, மிரட்டல் மற்றும் சிறு சேதம் ஆகியவை நீதவான் நீதிமன்றத்திற்கு முன் சமரச சபைக்கு அனுப்பப்படும்.',
          },
        ],
        docTemplates: [
          { id: 'cmb-referral', nameEn: 'Community Mediation Board Complaint Form', nameSi: 'සමථ මණ්ඩල පැමිණිලි අයදුම්පත', nameTa: 'சமரச சபை முறைப்பாட்டுப் படிவம்', templateType: 'mediation_form' },
          { id: 'cmb-police-entry', nameEn: 'Police Station Written Statement Outline', nameSi: 'පොලිස් ස්ථාන ලිඛිත පැමිණිල්ල', nameTa: 'காவல் நிலைய எழுத்துப்பூர்வ முறைப்பாடு', templateType: 'police_statement' },
        ],
      },
      {
        areaSlug: 'financial-matters',
        sortOrder: 8,
        nameEn: 'Financial Matters',
        nameSi: 'මූල්‍ය කටයුතු',
        nameTa: 'நிதி விவகாரங்கள்',
        summaryEn: 'Unpaid loans, dishonoured cheques, banking/leasing disputes, microfinance harassment, and credit bureau errors.',
        summarySi: 'නොගෙවූ ණය, අගරු වූ චෙක්පත්, බැංකු/ලීසිං ආරවුල් සහ ක්ෂුද්‍ර මූල්‍ය හිංසන.',
        summaryTa: 'செலுத்தப்படாத கடன்கள், மறுக்கப்பட்ட காசோலைகள், வங்கி/குத்தகைப் பிணக்குகள்.',
        authorityNameEn: 'Financial Ombudsman / Small Claims Court / District Court',
        authorityNameSi: 'මූල්‍ය ඔම්බුඩ්ස්මන් / සුළු හිමිකම් / දිසා අධිකරණය',
        authorityNameTa: 'நிதி ஒம்புட்ஸ்மன் / சிறு கோரிக்கை / மாவட்ட நீதிமன்றம்',
        authorityContact: '143A Vajira Road, Colombo 05 · financialombudsman.lk · Small Claims <= LKR 2M',
        supportsOnlinePortal: true,
        authorityEmail: 'info@financialombudsman.lk',
        authorityPortalUrl: 'https://www.financialombudsman.lk/',
        deadlineRuleEn: '6 yrs written loan/cheque (s.6); 3 yrs unwritten debt (s.7); Immediate Notice of Dishonour under Bills of Exchange Ordinance.',
        deadlineRuleSi: 'ලිඛිත ණය වසර 6; අලිඛිත ණය වසර 3; චෙක්පත් අගරු වීමේ දැනුම්දීම වහාම යැවිය යුතුය.',
        deadlineRuleTa: 'எழுத்து கடன் 6 ஆண்டுகள்; வாய்மொழி கடன் 3 ஆண்டுகள்; காசோலை மறுப்பு அறிவிப்பு உடனடி.',
        primaryStatutes: ['Bills of Exchange Ordinance', 'Debt Recovery (Special Provisions) Act', 'CPC Ch. LIII (ss.703–711)', 'Prescription Ordinance ss.6–7'],
        faqs: [
          {
            qEn: 'What can the Financial Ombudsman investigate?',
            qSi: 'මූල්‍ය ඔම්බුඩ්ස්මන්වරයාට විමර්ශනය කළ හැකි ගැටලු මොනවාද?',
            qTa: 'நிதி ஒம்புட்ஸ்மன் எவற்றை விசாரிக்க முடியும்?',
            aEn: 'Disputes against participating Sri Lankan licensed commercial banks, finance companies, and insurers after first lodging a written complaint with the institution.',
            aSi: 'පළමුව අදාළ බැංකුවට හෝ මූල්‍ය ආයතනයට ලිඛිතව පැමිණිලි කිරීමෙන් පසු මූල්‍ය ඔම්බුඩ්ස්මන් වෙත යොමු කළ හැක.',
            aTa: 'முதலில் வங்கி அல்லது நிதி நிறுவனத்தில் எழுத்துப்பூர்வ முறைப்பாடு செய்த பிறகு நிதி ஒம்புட்ஸ்மனிடம் முறையிடலாம்.',
          },
        ],
        docTemplates: [
          { id: 'fin-demand-dishonour', nameEn: 'Loan Recovery Letter of Demand / Notice of Dishonour', nameSi: 'ණය අයකර ගැනීමේ හෝ අගරු චෙක්පත් ඉල්ලීම් ලිපිය', nameTa: 'கடன் மீட்பு / காசோலை மறுப்பு கோரிக்கைக் கடிதம்', templateType: 'demand_letter' },
          { id: 'fin-ombudsman-submission', nameEn: 'Financial Ombudsman Dispute Referral Form', nameSi: 'මූල්‍ය ඔම්බුඩ්ස්මන් පැමිණිලි පෝරමය', nameTa: 'நிதி ஒம்புட்ஸ்மன் பிணக்கு முறைப்பாட்டுப் படிவம்', templateType: 'authority_complaint' },
        ],
      },
      {
        areaSlug: 'arrest-detention',
        sortOrder: 9,
        nameEn: 'Arrest, Detention & Criminal Process Laws',
        nameSi: 'අත්අඩංගුවට ගැනීම, රඳවා තබා ගැනීම සහ අපරාධ ක්‍රියාවලිය',
        nameTa: 'கைது, தடுப்பு மற்றும் குற்றவியல் நடைமுறைச் சட்டங்கள்',
        summaryEn: 'Rights upon arrest, 24-hour Magistrate production rule, Bail Act rights, and B-Report scrutiny.',
        summarySi: 'අත්අඩංගුවේ අයිතිවාසිකම්, පැය 24 අධිකරණ ඉදිරිපත් කිරීම සහ ඇප පනතේ අයිතිවාසිකම්.',
        summaryTa: 'கைது உரிமைகள், 24 மணி நேர நீதிமன்ற ஆஜர்படுத்தல் மற்றும் பிணைச் சட்ட உரிமைகள்.',
        authorityNameEn: 'Magistrate Court / Legal Aid Commission / HRCSL',
        authorityNameSi: 'මහේස්ත්‍රාත් අධිකරණය / නීති ආධාර කොමිෂන් සභාව',
        authorityNameTa: 'நீதவான் நீதிமன்றம் / சட்ட உதவி ஆணைக்குழு',
        authorityContact: 'Legal Aid Commission: 129 Hulftsdorp St, Colombo 12 · 011-2433618',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.legalaid.gov.lk/',
        deadlineRuleEn: 'Suspect MUST be produced before a Magistrate within 24 hours (Art. 13(2) & CCPA s.37). Anticipatory Bail available under Bail Act s.21.',
        deadlineRuleSi: 'පැය 24ක් ඇතුළත මහේස්ත්‍රාත්වරයෙකු වෙත ඉදිරිපත් කිරීම අනිවාර්ය වේ. පූර්ව ඇප 21 වගන්තිය යටතේ ඇත.',
        deadlineRuleTa: '24 மணி நேரத்திற்குள் நீதவான் முன் ஆஜர்படுத்தப்படல் கட்டாயம். பிரிவு 21 கீழ் முன்பிணை உண்டு.',
        primaryStatutes: ['1978 Constitution Art. 13', 'Code of Criminal Procedure Act (ss.37, 109, 115)', 'Bail Act No. 30 of 1996 (ss.14, 21)'],
        faqs: [
          {
            qEn: 'How long can Police hold an arrested person before Magistrate production?',
            qSi: 'මහේස්ත්‍රාත්වරයා වෙත ඉදිරිපත් කිරීමට පෙර පොලිසියට පුද්ගලයෙකු රඳවා ගත හැක්කේ කොපමණ වේලාවක්ද?',
            qTa: 'நீதவான் முன் ஆஜர்படுத்தும் முன் காவல்துறை எவ்வளவு நேரம் தடுத்து வைக்க முடியும்?',
            aEn: 'Under Article 13(2) and CCPA s.37, the person must be produced before the nearest Magistrate within 24 hours (excluding travel time unless special statutory detention applies).',
            aSi: '13(2) වගන්තිය යටතේ ගමන් කාලය හැර පැය 24ක් ඇතුළත ළඟම ඇති මහේස්ත්‍රාත් අධිකරණයට ඉදිරිපත් කළ යුතුය.',
            aTa: 'உறுப்புரை 13(2) கீழ் பயண நேரம் நீங்கலாக 24 மணி நேரத்திற்குள் நீதவான் முன் ஆஜர்படுத்த வேண்டும்.',
          },
        ],
        docTemplates: [
          { id: 'custody-right-brief', nameEn: 'Custody Family Notification & Legal Aid Urgency Brief', nameSi: 'අත්අඩංගුවට ගැනීම පිළිබඳ හදිසි නීති ආධාර දැනුම්දීම', nameTa: 'கைது மற்றும் அவசர சட்ட உதவி அறிவிப்பு', templateType: 'urgency_brief' },
          { id: 'custody-hrcsl-alert', nameEn: 'HRCSL Custodial Inspection & Bail Support Brief', nameSi: 'HRCSL රඳවා තබා ගැනීමේ පරීක්ෂණ ඉල්ලීම', nameTa: 'HRCSL தடுப்பு ஆய்வு மற்றும் பிணை ஆதரவு மனு', templateType: 'commission_complaint' },
        ],
      },
      {
        areaSlug: 'everyday-offences',
        sortOrder: 10,
        nameEn: 'Everyday Public & Criminal Offences',
        nameSi: 'එදිනෙදා මහජන සහ අපරාධ වැරදි',
        nameTa: 'அன்றாட பொது மற்றும் குற்றவியல் தவறுகள்',
        summaryEn: 'Public nuisance, online harassment (Online Safety Act 2024), cyber fraud, and municipal noise/waste disputes.',
        summarySi: 'මහජන පීඩා, මාර්ගගත හිංසන, සයිබර් වංචා සහ පළාත් පාලන පැමිණිලි.',
        summaryTa: 'பொதுத் தொல்லை, இணையத் துன்புறுத்தல், சைபர் மோசடி மற்றும் நகராட்சி முறைப்பாடுகள்.',
        authorityNameEn: 'SLCERT / Police Cyber Crime / Magistrate Court (s.98 CCPA)',
        authorityNameSi: 'SLCERT / පොලිස් සයිබර් අපරාධ ඒකකය / මහේස්ත්‍රාත් අධිකරණය',
        authorityNameTa: 'SLCERT / சைபர் குற்றப்பிரிவு / நீதவான் நீதிமன்றம்',
        authorityContact: 'SLCERT: 011-2691692 · report@slcert.gov.lk · Police Station OIC',
        supportsOnlinePortal: true,
        authorityEmail: 'report@slcert.gov.lk',
        authorityPortalUrl: 'https://www.slcert.gov.lk/',
        deadlineRuleEn: 'Preserve electronic evidence with device details per Evidence (Special Provisions) Act No. 14 of 1995; immediate Police IB entry.',
        deadlineRuleSi: '1995 අංක 14 දරන සාක්ෂි (විශේෂ විධිවිධාන) පනත යටතේ ඉලෙක්ට්‍රොනික සාක්ෂි සුරකින්න.',
        deadlineRuleTa: '1995 இன் 14 ஆம் இலக்க சான்று (விசேட ஏற்பாடுகள்) சட்டத்தின் கீழ் மின்னணு ஆதாரங்களைப் பாதுகாக்கவும்.',
        primaryStatutes: ['Computer Crimes Act No. 24 of 2007', 'Online Safety Act No. 9 of 2024', 'CCPA s.98 Public Nuisance', 'Evidence (Special Provisions) Act 1995'],
        faqs: [
          {
            qEn: 'How should I preserve WhatsApp or social media harassment screenshots?',
            qSi: 'WhatsApp හෝ සමාජ මාධ්‍ය හිංසන සාක්ෂි සුරැකිය යුත්තේ කෙසේද?',
            qTa: 'WhatsApp அல்லது சமூக ஊடகத் துன்புறுத்தல் ஆதாரங்களை எவ்வாறு பாதுகாக்க வேண்டும்?',
            aEn: 'Do not delete messages or overwrite the original device. Export chat logs, record URLs/phone numbers, and preserve device metadata for Evidence (Special Provisions) Act 1995 certification.',
            aSi: 'මුල් පණිවිඩ මකා නොදමා උපාංගය සුරකින්න; URL, දුරකථන අංක සහ දිනයන් සටහන් කර ගන්න.',
            aTa: 'அசல் சாதனம் மற்றும் செய்திகளை அழிக்க வேண்டாம்; URL, தொலைபேசி எண் மற்றும் தேதி விவரங்களைச் சேமிக்கவும்.',
          },
        ],
        docTemplates: [
          { id: 'police-ib-complaint', nameEn: 'SLCERT / Police Cyber Crime Written Report', nameSi: 'SLCERT සහ පොලිස් සයිබර් පැමිණිලි වාර්තාව', nameTa: 'SLCERT மற்றும் சைபர் குற்ற அறிக்கை', templateType: 'authority_complaint' },
          { id: 'digital-evidence-affidavit', nameEn: 'Electronic Evidence Preservation Log (Act No. 14 of 1995)', nameSi: 'ඉලෙක්ට්‍රොනික සාක්ෂි සුරැකුම් සටහන', nameTa: 'மின்னணு ஆதாரப் பாதுகாப்புப் பதிவு', templateType: 'evidence_schedule' },
        ],
      },
      {
        areaSlug: 'civil-laws',
        sortOrder: 11,
        nameEn: 'Civil Laws',
        nameSi: 'සිවිල් නීති',
        nameTa: 'குடியியல் சட்டங்கள்',
        summaryEn: 'Breach of contract, negligence/delict damages, service agreements, defamation, and small claims.',
        summarySi: 'ගිවිසුම් කඩකිරීම, සිවිල් වරද වන්දි සහ සුළු හිමිකම් නඩු.',
        summaryTa: 'ஒப்பந்த மீறல், சிவில் தீங்கு நஷ்டஈடு மற்றும் சிறு கோரிக்கை வழக்குகள்.',
        authorityNameEn: 'Mediation Board (<=1M) / Small Claims Court (<=2M) / District Court (>2M)',
        authorityNameSi: 'සමථ මණ්ඩලය / සුළු හිමිකම් අධිකරණය / දිසා අධිකරණය',
        authorityNameTa: 'சமரச சபை / சிறு கோரிக்கை நீதிமன்றம் / மாவட்ட நீதிமன்றம்',
        authorityContact: 'Mediation Board first if <= LKR 1,000,000 (unless urgent injunction)',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.moj.gov.lk/',
        deadlineRuleEn: 'Written contract: 6 yrs (Cap. 68 s.6); Unwritten: 3 yrs (s.7); Delict: 2 yrs (s.9). CPC s.461 1-month notice if State party.',
        deadlineRuleSi: 'ලිඛිත ගිවිසුම් වසර 6; අලිඛිත වසර 3; සිවිල් වරද වසර 2. රජය නම් මාස 1ක නොතීසිය.',
        deadlineRuleTa: 'எழுத்து ஒப்பந்தம் 6 ஆண்டுகள்; வாய்மொழி 3 ஆண்டுகள்; சிவில் தீங்கு 2 ஆண்டுகள். அரசு எனில் 1 மாத அறிவிப்பு.',
        primaryStatutes: ['Civil Procedure Code (Cap. 101)', 'Prescription Ordinance (Cap. 68)', 'Small Claims Act No. 33 of 2022', 'Mediation Boards Act No. 72 of 1988'],
        faqs: [
          {
            qEn: 'Which court hears a breach of contract claim for LKR 1.5 Million?',
            qSi: 'රු. මිලියන 1.5ක ගිවිසුම් කඩකිරීමේ නඩුවක් විභාග කරන්නේ කුමන අධිකරණයද?',
            qTa: 'ரூ. 1.5 மில்லியன் ஒப்பந்த மீறல் வழக்கை எந்த நீதிமன்றம் விசாரிக்கும்?',
            aEn: 'Claims up to LKR 2,000,000 fall under the Small Claims Court (Act No. 33 of 2022), while claims <= LKR 1,000,000 generally require Mediation Board referral first.',
            aSi: 'රු. 2,000,000 දක්වා ඉල්ලීම් සුළු හිමිකම් අධිකරණයට අයත් වේ (රු. මිලියන 1ට අඩු නම් පළමුව සමථ මණ්ඩලය අනිවාර්ය වේ).',
            aTa: 'ரூ. 2,000,000 வரையிலான கோரிக்கைகள் சிறு கோரிக்கை நீதிமன்றத்திற்குரியது (ரூ. 1M க்கு உட்பட்டவை முதலில் சமரச சபைக்குச் செல்லும்).',
          },
        ],
        docTemplates: [
          { id: 'civil-lod', nameEn: 'Formal Civil Letter of Demand (Pre-Action)', nameSi: 'සිවිල් නීතිමය ඉල්ලීම් ලිපිය', nameTa: 'குடியியல் கோரிக்கைக் கடிதம்', templateType: 'demand_letter' },
          { id: 'civil-small-claims-intake', nameEn: 'Small Claims / Mediation Statement of Claim Outline', nameSi: 'සුළු හිමිකම් / සමථ ප්‍රකාශ කෙටුම්පත', nameTa: 'சிறு கோரிக்கை / சமரச சபை கோரிக்கை வரைவு', templateType: 'court_brief' },
        ],
      },
      {
        areaSlug: 'family-laws',
        sortOrder: 12,
        nameEn: 'Family Laws',
        nameSi: 'පවුල් නීති',
        nameTa: 'குடும்பச் சட்டங்கள்',
        summaryEn: 'Maintenance, Domestic Violence Protection Orders (PDVA), custody, divorce (General/Kandyan/Thesawalamai), and Quazi jurisdiction.',
        summarySi: 'නඩත්තු, ගෘහස්ථ හිංසන ආරක්ෂණ නියෝග, භාරකාරත්වය, දික්කසාද සහ ක්වාසි අධිකරණ කටයුතු.',
        summaryTa: 'பராமரிப்பு, குடும்ப வன்முறை பாதுகாப்புக் கட்டளை, குழந்தை பராமரிப்பு, விவாகரத்து மற்றும் காழி நீதிமன்றம்.',
        authorityNameEn: 'Magistrate Court (Maintenance & PDVA) / District Court (Divorce) / Quazi Court (MMDA)',
        authorityNameSi: 'මහේස්ත්‍රාත් අධිකරණය (නඩත්තු/PDVA) / දිසා අධිකරණය / ක්වාසි අධිකරණය',
        authorityNameTa: 'நீதவான் நீதிமன்றம் (பராமரிப்பு/PDVA) / மாவட்ட நீதிமன்றம் / காழி நீதிமன்றம்',
        authorityContact: 'Women & Children Desk 1938 · Magistrate Court · District/Family Court',
        supportsOnlinePortal: false,
        authorityEmail: '',
        authorityPortalUrl: 'https://www.legalaid.gov.lk/',
        deadlineRuleEn: 'PDVA No. 34 of 2005 Interim Protection Order (IPO) available urgently at Magistrate Court; Decree Nisi -> Absolute = 3 months.',
        deadlineRuleSi: '2005 අංක 34 දරන ගෘහස්ථ හිංසන පනත යටතේ මහේස්ත්‍රාත් අධිකරණයෙන් හදිසි ආරක්ෂණ නියෝග ලබා ගත හැක.',
        deadlineRuleTa: '2005 இன் 34 ஆம் இலக்க குடும்ப வன்முறைச் சட்டத்தின் கீழ் நீதவான் நீதிமன்றத்தில் உடனடி பாதுகாப்புக் கட்டளை பெறலாம்.',
        primaryStatutes: ['Maintenance Act No. 37 of 1999', 'PDVA No. 34 of 2005', 'CPC Ch. XLII (ss.596–618)', 'MMDA / Kandyan / Thesawalamai Laws'],
        faqs: [
          {
            qEn: 'Where do I apply for an urgent Domestic Violence Protection Order?',
            qSi: 'හදිසි ගෘහස්ථ හිංසන ආරක්ෂණ නියෝගයක් සඳහා ඉල්ලුම් කළ යුත්තේ කොතැනටද?',
            qTa: 'அவசர குடும்ப வன்முறை பாதுகாப்புக் கட்டளைக்கு எங்கு விண்ணப்பிக்க வேண்டும்?',
            aEn: 'File an application directly before the local Magistrate Court under PDVA No. 34 of 2005 (or seek assistance via Women & Children Desk 1938 or Police W&C Bureau).',
            aSi: '2005 අංක 34 දරන පනත යටතේ ළඟම ඇති මහේස්ත්‍රාත් අධිකරණයට සෘජුවම ඉල්ලුම් කළ හැක (සහය 1938).',
            aTa: '2005 இன் 34 ஆம் இலக்க சட்டத்தின் கீழ் நீதவான் நீதிமன்றத்தில் நேரடியாக விண்ணப்பிக்கலாம் (உதவி எண் 1938).',
          },
        ],
        docTemplates: [
          { id: 'family-maintenance-pdva', nameEn: 'Maintenance & Domestic Protection Urgent Petition Guide', nameSi: 'නඩත්තු සහ ගෘහස්ථ ආරක්ෂණ පෙත්සම් කෙටුම්පත', nameTa: 'பராமரிப்பு மற்றும் குடும்பப் பாதுகாப்பு மனு வரைவு', templateType: 'family_petition' },
          { id: 'family-expense-schedule', nameEn: 'Child & Household Monthly Maintenance Schedule', nameSi: 'මාසික නඩත්තු වියදම් උපලේඛනය', nameTa: 'மாதாந்திர பராமரிப்புச் செலவு அட்டவணை', templateType: 'evidence_schedule' },
        ],
      },
    ];

    for (const area of areas) {
      const meta = AREA_CHANNEL_METADATA[area.areaSlug];
      await db
        .insert(rightsMaps)
        .values({
          ...area,
          ...(meta || {}),
          dateChecked: CHECKED_DATE,
        })
        .onConflictDoUpdate({
          target: rightsMaps.areaSlug,
          set: {
            supportsOnlinePortal: area.supportsOnlinePortal,
            authorityEmail: meta?.authorityEmail ?? area.authorityEmail,
            authorityPortalUrl: meta?.authorityPortalUrl ?? area.authorityPortalUrl,
            ...(meta || {}),
            faqs: area.faqs,
            docTemplates: area.docTemplates,
          },
        });
    }

    await syncPublicRegistryAndDirectory();

    // 6. Trilingual Legal Dictionary
    await db
      .insert(legalDictionary)
      .values([
        {
          termEn: 'Uberrima Fides',
          termSi: 'පූර්ණ විශ්වාසය හා සත්‍යවාදී හෙළිදරව් කිරීම',
          termTa: 'முழுமையான நன்னம்பிக்கை மற்றும் வெளிப்படுத்தல்',
          latinRoot: 'Latin - Utmost Good Faith',
          category: 'Equity & Injunctions',
          definitionEn:
            'Mandatory duty in ex-parte applications (Enjoining Orders, Writs) to disclose every material fact, including facts adverse to the petitioner. Suppression leads to dismissal in limine.',
          definitionSi:
            'අනෙක් පාර්ශ්වය නොමැතිව ලබා ගන්නා හදිසි වාරණ හෝ රිට් පෙත්සම්වලදී පෙත්සම්කරුට අවාසිදායක කරුණු පවා සම්පූර්ණයෙන් හෙළි කිරීමේ නීතිමය යුතුකම.',
          definitionTa:
            'எதிர்தரப்பு இல்லாமல் கோரும் அவசர தடையாணை அல்லது நீதிப்பேராணை மனுக்களில், மனுதாரருக்குப் பாதகமான உண்மைகள் உட்பட அனைத்தையும் வெளிப்படுத்தும் கட்டாயக் கடமை.',
          exampleEn: 'Failure to disclose prior settlement correspondence violates uberrima fides.',
          exampleSi: 'පෙර සමථ ලිපි හුවමාරු සැඟවීම පූර්ණ විශ්වාසයේ යුතුකම උල්ලංඝනය කරයි.',
          exampleTa: 'முந்தைய சமரச கடிதங்களை மறைப்பது நன்னம்பிக்கை கடமையை மீறுவதாகும்.',
          statutoryRef: 'CPC ss.662–667 · Art. 140 Writ Practice',
        },
        {
          termEn: 'Lis Pendens',
          termSi: 'විභාග වෙමින් පවතින නඩු දැන්වීම',
          termTa: 'நிலுவையிலுள்ள வழக்குப் பதிவு',
          latinRoot: 'Latin - Suit Pending',
          category: 'Land & Property',
          definitionEn:
            'Notice registered at the District Land Registry in triplicate upon filing a land Plaint, binding subsequent purchasers to the outcome of the pending title lawsuit.',
          definitionSi:
            'ඉඩම් නඩුවක් ගොනු කළ විට ඉඩම් රෙජිස්ට්‍රාර් කාර්යාලයේ ලියාපදිංචි කරන නිවේදනය; නඩුව අතරතුර ඉඩම මිලදී ගන්නා අය නඩු තීන්දුවට බැඳේ.',
          definitionTa:
            'காணி வழக்குத் தாக்கல் செய்தவுடன் காணிப் பதிவகத்தில் மும்மடங்காகப் பதிவு செய்யப்படும் அறிவிப்பு; இதன் பின்னர் வாங்குபவர்கள் தீர்ப்புக்குக் கட்டுப்படுவார்கள்.',
          exampleEn: 'Register the stamped Lis Pendens immediately after filing the Plaint in District Court.',
          exampleSi: 'දිසා අධිකරණයේ පැමිණිල්ල ගොනු කළ වහාම මුද්දර ගැසූ Lis Pendens පත්‍රිකාව ලියාපදිංචි කරන්න.',
          exampleTa: 'மாவட்ட நீதிமன்றத்தில் வழக்குரை தாக்கல் செய்தவுடன் Lis Pendens பதிவு செய்யவும்.',
          statutoryRef: 'Registration of Documents Ordinance (Cap. 117)',
        },
        {
          termEn: 'Ratio Decidendi',
          termSi: 'තීන්දුවේ නීතිමය පදනම',
          termTa: 'தீர்ப்பின் சட்ட அடிப்படை',
          latinRoot: 'Latin - Reason for Deciding',
          category: 'Appellate & Precedent',
          definitionEn:
            'The binding legal principle established by the court upon the material facts of a case, forming stare decisis precedent for lower courts.',
          definitionSi:
            'නඩුවක මූලික කරුණු මත අධිකරණය විසින් පිහිටුවන බැඳීම් සහගත නීති මූලධර්මය.',
          definitionTa:
            'வழக்கின் முக்கிய உண்மைகளின் அடிப்படையில் நீதிமன்றம் நிறுவும் கட்டுப்படுத்தும் சட்டக் கோட்பாடு.',
          exampleEn: 'Identify the ratio decidendi in SLR headnotes rather than obiter dicta.',
          exampleSi: 'SLR වාර්තාවල අතුරු අදහස් වෙනුවට තීන්දුවේ නීතිමය පදනම හඳුනා ගන්න.',
          exampleTa: 'SLR அறிக்கைகளில் பக்கக் கருத்துகளை விட தீர்ப்பின் சட்ட அடிப்படையை அடையாளம் காணவும்.',
          statutoryRef: 'Stare Decisis Doctrine',
        },
        {
          termEn: 'Audi Alteram Partem',
          termSi: 'අනෙක් පාර්ශ්වයටද සවන් දීම',
          termTa: 'எதிர்தரப்பினரையும் கேட்டல்',
          latinRoot: 'Latin - Hear the Other Side',
          category: 'Public Law & Natural Justice',
          definitionEn:
            'Core pillar of natural justice requiring a public authority or tribunal to give fair notice and an opportunity to be heard before making an adverse order.',
          definitionSi:
            'අහිතකර තීරණයක් ගැනීමට පෙර බලපෑමට ලක්වන පුද්ගලයාට සාධාරණ දැනුම්දීමක් සහ කරුණු දැක්වීමේ අවස්ථාවක් ලබා දීම.',
          definitionTa:
            'பாதகமான உத்தரவு பிறப்பிக்கும் முன் பாதிக்கப்பட்ட நபருக்கு நியாயமான அறிவிப்பும் விளக்கம் அளிக்க வாய்ப்பும் வழங்கும் இயற்கை நீதி.',
          exampleEn: 'Dismissing an employee without a domestic inquiry breaches audi alteram partem.',
          exampleSi: 'විමසීමකින් තොරව සේවකයෙකු ඉවත් කිරීම මෙම මූලධර්මය කඩ කරයි.',
          exampleTa: 'விசாரணையின்றி ஊழியரை நீக்குவது இயற்கை நீதியை மீறுவதாகும்.',
          statutoryRef: 'Constitution Art. 140 · Writ of Certiorari',
        },
        {
          termEn: 'Prescription (Time-Bar)',
          termSi: 'කාලාවරෝධය (නඩු පැවරීමේ කාල සීමාව ඉක්මවීම)',
          termTa: 'காலவரையறை (வழக்குத் தொடரும் காலம் முடிவடைதல்)',
          latinRoot: 'Roman-Dutch / Statutory Limitation',
          category: 'Limitation',
          definitionEn:
            'Statutory expiration of the right to institute a civil action or petition (Cap. 68: 10y land, 6y written, 3y unwritten, 2y delict; FR 1 month; LT 6 months).',
          definitionSi:
            'නීතියෙන් නියමිත කාලය ඉක්මවීම නිසා නඩු පැවරීමේ අයිතිය අහිමි වීම (ඉඩම් 10, ලිඛිත 6, අලිඛිත 3, අලාභහානි 2, FR මාස 1, LT මාස 6).',
          definitionTa:
            'சட்டபூர்வ கால அளவு முடிவடைவதால் வழக்குத் தொடரும் உரிமை இழக்கப்படுதல் (காணி 10, எழுத்து 6, வாய்மொழி 3, தீங்கு 2, FR 1 மாதம், LT 6 மாதம்).',
          exampleEn: 'A delict claim filed 25 months after the accident is prescribed under Cap. 68 s.9.',
          exampleSi: 'අනතුරෙන් මාස 25කට පසු ගොනු කරන වන්දි නඩුව 9 වගන්තිය යටතේ කාලාවරෝධ වේ.',
          exampleTa: 'விபத்து நடந்து 25 மாதங்களுக்குப் பின் தொடரும் வழக்கு பிரிவு 9 கீழ் காலாவதியாகும்.',
          statutoryRef: 'Prescription Ordinance (Cap. 68)',
        },
        {
          termEn: 'Paththiru (Land Title Folio)',
          termSi: 'පත්තිරු (ඉඩම් ලියාපදිංචි පිටපත)',
          termTa: 'பத்திரம் / காணிப் பதிவேட்டுத் தாள்',
          latinRoot: 'Sinhala Legal Term - Registration of Documents Folio',
          category: 'Land & Conveyancing',
          definitionEn:
            'Certified Land Registry folio sheet recording every deed, mortgage, caveat, and lis pendens affecting a parcel across a 30-year title pedigree.',
          definitionSi:
            'වසර 30ක හිමිකම් පෙළපත පරීක්ෂා කිරීම සඳහා ඉඩම් රෙජිස්ට්‍රාර් කාර්යාලයෙන් ලබා ගන්නා සියලු ඔප්පු, උකස් සහ ලියාපදිංචි සටහන් අඩංගු සහතික කළ පත්‍රිකාව.',
          definitionTa:
            '30 ஆண்டு உரிமை வரலாற்றைச் சரிபார்க்க காணிப் பதிவகத்தில் உள்ள உறுதிப்பத்திரங்கள், அடமானங்கள் மற்றும் வழக்குப் பதிவுகள் அடங்கிய சான்றளிக்கப்பட்ட தாள்.',
          exampleEn: 'Extract certified Paththiru extracts covering 30 years prior to filing a Partition action.',
          exampleSi: 'බෙදුම් නඩුවක් ගොනු කිරීමට පෙර වසර 30ක සහතික කළ පත්තිරු ලබා ගන්න.',
          exampleTa: 'பாகப்பிரிவினை வழக்கு தாக்கல் செய்ய முன் 30 ஆண்டு சான்றளிக்கப்பட்ட பத்திரப் பதிவுகளைப் பெறுங்கள்.',
          statutoryRef: 'Registration of Documents Ordinance',
        },
        {
          termEn: 'Pendente Lite',
          termSi: 'නඩුව විභාග වෙමින් පවතින අතරතුර',
          termTa: 'வழக்கு நிலுவையில் உள்ள காலத்தில்',
          latinRoot: 'Latin - Pending Litigation',
          category: 'Family Law',
          definitionEn:
            'Temporary orders granted under CPC s.614 for interim alimony, child maintenance, and legal expenses while a matrimonial divorce action is ongoing.',
          definitionSi:
            'දික්කසාද නඩුවක් විභාග වන අතරතුර සිවිල් නඩු විධාන සංග්‍රහයේ 614 වගන්තිය යටතේ නියම කරන අතුරු නඩත්තු සහ නඩු වියදම් නියෝග.',
          definitionTa:
            'விவாகரத்து வழக்கு நிலுவையில் உள்ளபோது CPC பிரிவு 614 கீழ் வழங்கப்படும் இடைக்கால ஜீவனாம்சம் மற்றும் வழக்குச் செலவு உத்தரவுகள்.',
          exampleEn: 'File a separate Summary Petition and Affidavit for pendente lite alimony under CPC s.614.',
          exampleSi: '614 වගන්තිය යටතේ අතුරු නඩත්තු ඉල්ලා වෙනම පෙත්සමක් සහ දිවුරුම් ප්‍රකාශයක් ගොනු කරන්න.',
          exampleTa: 'பிரிவு 614 கீழ் இடைக்கால ஜீவனாம்சத்திற்காக தனியான மனு மற்றும் சத்தியக்கடதாசி தாக்கல் செய்யவும்.',
          statutoryRef: 'CPC s.614',
        },
        {
          termEn: 'Certificate of Non-Settlement',
          termSi: 'නොවිසඳුණු සහතිකය',
          termTa: 'தீர்வற்ற சான்றிதழ்',
          latinRoot: 'Statutory Gate - Mediation Boards Act No. 72 of 1988',
          category: 'Pre-Litigation ADR',
          definitionEn:
            'Mandatory certificate issued by the Community Mediation Board (within 60 days civil / 30 days minor offence) required before filing court proceedings for claims <= LKR 1,000,000.',
          definitionSi:
            'රු. 1,000,000ට අඩු සිවිල් නඩු හෝ දෙවන උපලේඛන වැරදි අධිකරණයේ ගොනු කිරීමට පෙර සමථ මණ්ඩලයෙන් නිකුත් කරන අනිවාර්ය සහතිකය.',
          definitionTa:
            'ரூ. 1,000,000 க்குட்பட்ட குடியியல் வழக்குகள் அல்லது 2ஆம் அட்டவணை குற்றங்களை நீதிமன்றத்தில் தாக்கல் செய்ய முன் சமரச சபை வழங்கும் கட்டாயச் சான்றிதழ்.',
          exampleEn: 'Attach the original Certificate of Non-Settlement to the Plaint at the District Court Registry.',
          exampleSi: 'දිසා අධිකරණ රෙජිස්ට්‍රාර් කාර්යාලයේදී පැමිණිල්ල සමඟ මුල් නොවිසඳුණු සහතිකය අමුණන්න.',
          exampleTa: 'மாவட்ட நீதிமன்ற பதிவகத்தில் வழக்குரையுடன் மூல தீர்வற்ற சான்றிதழை இணைக்கவும்.',
          statutoryRef: 'Mediation Boards Act No. 72 of 1988 (s.7)',
        },
      ])
      .onConflictDoNothing();

    await syncRefactoredSriLankaNews();
  } catch (error) {
    console.error('Seed error:', error);
    throw new Error('Failed to seed legal corpus.', { cause: error });
  }
}

async function syncRefactoredSriLankaNews() {
    // 7. Legal News & Trending Legal Topics
    await db
      .delete(legalNews)
      .where(
        inArray(legalNews.slug, [
          'global-ai-evidence-standards-2026',
          'sri-lanka-pdpa-authority-rollout-2026',
          'commercial-mediation-act-2026-cost-sanctions',
        ])
      );

    await db
      .insert(legalNews)
      .values([
        {
          slug: 'commercial-mediation-act-2026-parliament-enactment',
          kind: 'news',
          publishedDate: '2026-12-02',
          titleEn: 'Parliament Enacts Mediation (Civil and Commercial Disputes) Act No. 13 of 2026',
          titleSi: '2026 අංක 13 දරන සිවිල් සහ වාණිජ ආරවුල් සමථ පනත පාර්ලිමේන්තුවේදී සම්මත වෙයි',
          titleTa: '2026 சிவில் மற்றும் வர்த்தக பிணக்குகள் சமரசச் சட்டம் இல. 13 பாராளுமன்றத்தில் நிறைவேற்றம்',
          summaryEn:
            'Parliament enacted comprehensive statutory reform requiring commercial disputes exceeding LKR 1M to undergo pre-trial mediation with Section 11 adverse cost sanctions for unreasonable refusal, and granting High Court decree status to mediated settlements.',
          summarySi:
            'රු. මිලියන 1ට වැඩි වාණිජ ආරවුල් පූර්ව නඩු සමථයට යොමු කිරීම අනිවාර්ය කරමින් සහ සමථ ගිවිසුම්වලට මහාධිකරණ තීන්දු බලය ලබා දෙමින් පාර්ලිමේන්තුව නව පනත සම්මත කළේය.',
          summaryTa:
            'ரூ. 1M க்கு மேற்பட்ட வர்த்தக பிணக்குகளுக்கு வழக்குக்கு முந்தைய சமரசத்தை கட்டாயமாக்கி, சமரசத் தீர்வுகளுக்கு மேல் நீதிமன்ற தீர்ப்பு அந்தஸ்து வழங்கும் சட்டம் நிறைவேற்றப்பட்டது.',
          impactEn: 'ADR Desk and Commercial Litigation tracks automatically enforce Section 11 cost-sanction screening.',
          impactSi: 'ADR සහ වාණිජ නඩු මැදිරි ස්වයංක්‍රීයව 11 වැනි වගන්තියේ නඩු ගාස්තු අවදානම් පරීක්ෂාව ක්‍රියාත්මක කරයි.',
          impactTa: 'ADR மற்றும் வர்த்தக வழக்குப் பிரிவுகள் தானாகவே பிரிவு 11 செலவு-தண்டனைச் சோதனையைச் செயல்படுத்துகின்றன.',
          linkedCitation: 'Parliament Act No. 13 of 2026',
          sourceUrl: 'https://www.parliament.lk/',
        },
        {
          slug: 'chc-50m-pecuniary-threshold-practice',
          kind: 'news',
          publishedDate: '2026-11-19',
          titleEn: 'Supreme Court & Commercial High Court Judgment: LKR 50M Threshold vs. Zero-Floor Company & IP Writs',
          titleSi: 'ශ්‍රේෂ්ඨාධිකරණ සහ වාණිජ මහාධිකරණ තීන්දුව: රු. මිලියන 50 සීමාව සහ සමාගම්/IP නඩු ව්‍යතිරේකය',
          titleTa: 'உச்ச & வர்த்தக மேல் நீதிமன்றத் தீர்ப்பு: ரூ. 50M எல்லை & கம்பெனி/IP விதிவிலக்குகள்',
          summaryEn:
            'In a landmark jurisdictional ruling, the Court reaffirmed that regular commercial Plaints in Colombo Commercial High Court must exceed LKR 50 Million with Western Province nexus, whereas Companies Act (ss.224-271) and IP Act (ss.126/170) petitions carry zero pecuniary floor.',
          summarySi:
            'සාමාන්‍ය වාණිජ ගිවිසුම් නඩු සඳහා රු. මිලියන 50 ඉක්මවීම අනිවාර්ය වුවද, සමාගම් සහ බුද්ධිමය දේපළ පනත් යටතේ ගොනු කරන නඩු සඳහා මූල්‍ය සීමාවක් නොමැති බව තහවුරු කෙරිණි.',
          summaryTa:
            'சாதாரண வர்த்தக வழக்குகளுக்கு ரூ. 50M எல்லை அவசியம் என்றாலும், கம்பெனி மற்றும் IP சட்ட மனுக்களுக்கு எவ்வித நிதி எல்லையும் இல்லை எனத் தீர்ப்பளிக்கப்பட்டது.',
          impactEn: 'Jurisdiction Engine routes <= LKR 50M commercial suits automatically to District or Small Claims Court.',
          impactSi: 'රු. මිලියන 50ට අඩු වාණිජ නඩු ස්වයංක්‍රීයව දිසා හෝ සුළු හිමිකම් අධිකරණයට යොමු කෙරේ.',
          impactTa: 'ரூ. 50M க்கு உட்பட்ட வர்த்தக வழக்குகள் தானாகவே மாவட்ட அல்லது சிறு கோரிக்கை நீதிமன்றத்திற்கு அனுப்பப்படும்.',
          linkedCitation: 'Act No. 10 of 1996 (Gazette)',
          sourceUrl: 'https://www.lawnet.gov.lk/',
        },
        {
          slug: 'cpc-461-one-month-state-notice-trap',
          kind: 'news',
          publishedDate: '2026-11-08',
          titleEn: 'Parliament Amendment & SC Bench Review: Strict CPC Section 461 Notice Rule Against Public Officers',
          titleSi: 'පාර්ලිමේන්තු සංශෝධන සහ ශ්‍රේෂ්ඨාධිකරණ සමාලෝචනය: රාජ්‍ය නිලධාරීන්ට එරෙහි CPC 461 නොතීසි නීතිය',
          titleTa: 'பாராளுமன்ற திருத்தம் & உச்ச நீதிமன்ற மீளாய்வு: அரசு அதிகாரிகளுக்கு எதிரான CPC பிரிவு 461 விதி',
          summaryEn:
            'Following appellate bench scrutiny alongside Gazette procedural updates, filing a civil Plaint against the Attorney General or a Public Officer even one day prior to completing one full calendar month after Section 461 notice receipt results in mandatory dismissal.',
          summarySi:
            'නීතිපතිවරයාට හෝ රාජ්‍ය නිලධාරියෙකුට එරෙහිව CPC 461 වගන්තියේ නොතීසිය ලැබී සම්පූර්ණ කැලැන්ඩර මාසයක් ගතවීමට පෙර නඩු පැවරීම නඩුව ප්‍රතික්ෂේප වීමට හේතුවන බව නැවත අවධාරණය කෙරිණි.',
          summaryTa:
            'சட்டமா அதிபர் அல்லது அரசு அதிகாரிக்கு எதிராக CPC பிரிவு 461 அறிவிப்பு கிடைத்து ஒரு முழு மாதம் முடியும் முன் வழக்குத் தாக்கல் செய்வது கட்டாயமாக நிராகரிக்கப்படும்.',
          impactEn: 'Practice Desk Calculator enforces 1 full calendar month + 1 clear day clearance automatically.',
          impactSi: 'Practice Desk ගණකය ස්වයංක්‍රීයව සම්පූර්ණ කැලැන්ඩර මාසය + එක් දිනක් ගණනය කරයි.',
          impactTa: 'Practice Desk கணிப்பான் ஒரு முழு மாதம் + 1 நாளை தானாகக் கணக்கிடுகிறது.',
          linkedCitation: 'CPC Section 461',
          sourceUrl: 'https://www.parliament.lk/',
        },
        {
          slug: 'hc-bail-exceptional-circumstances-audit',
          kind: 'trending',
          publishedDate: '2026-12-10',
          titleEn: 'High Court Bail Orders & Arrest Scrutiny: "Exceptional Circumstances" Under Special Statutes',
          titleSi: 'මහාධිකරණ ඇප නියෝග සහ අත්අඩංගුවට ගැනීම්: විශේෂ පනත් යටතේ "සුවිශේෂී හේතු"',
          titleTa: 'மேல் நீதிமன்றப் பிணை உத்தரவுகள் & கைதுகள்: சிறப்புச் சட்டங்களில் "விதிவிலக்கான சூழ்நிலைகள்"',
          summaryEn:
            'Ongoing High Court bail applications involving arrests under the Public Property Act (> LKR 25,000), PO&DDO, and Firearms Ordinance highlight heightened judicial scrutiny over B-Report contradictions, prolonged pre-indictment remand exceeding 12 months, and urgent medical grounds.',
          summarySi:
            'පොදු දේපළ පනත, විෂ සහ මත්ද්‍රව්‍ය ආඥා පනත යටතේ සිදු කළ අත්අඩංගුවට ගැනීම්වලදී B-වාර්තා පරස්පරතා, මාස 12 ඉක්මවූ රඳවා තැබීම් සහ වෛද්‍ය හේතු ඇප ප්‍රදානය සඳහා තීරණාත්මක වී ඇත.',
          summaryTa:
            'பொதுச் சொத்து சட்டம், PO&DDO ஆகியவற்றின் கீழான கைதுகளில் B-அறிக்கை முரண்பாடுகள், 12 மாதங்களுக்கு மேலான விளக்கமறியல் மற்றும் மருத்துவ காரணிகள் பிணை வழங்குவதில் முக்கியமாகப் பார்க்கப்படுகின்றன.',
          impactEn: 'Bail Motion Builder and Arrest & Detention guide track cumulative exceptional factors and Art. 13(1) safeguards.',
          impactSi: 'ඇප පෙත්සම් සැකසුම සහ අත්අඩංගුවට ගැනීම් මාර්ගෝපදේශය සුවිශේෂී හේතු සහ 13(1) ව්‍යවස්ථා ආරක්ෂණ පෙන්වා දෙයි.',
          impactTa: 'பிணை மனு உருவாக்கி மற்றும் கைது வழிகாட்டி பிரிவு 13(1) பாதுகாப்புகளையும் விதிவிலக்கான காரணிகளையும் கண்காணிக்கிறது.',
          linkedCitation: 'Bail Act No. 30 of 1996',
          sourceUrl: 'https://www.lawnet.gov.lk/',
        },
        {
          slug: 'online-financial-fraud-cid-investigations-2026',
          kind: 'trending',
          publishedDate: '2026-12-09',
          titleEn: 'Ongoing Police, CID & Financial Crimes Investigations: Digital Escrow Freezing & Suspect Remands',
          titleSi: 'පවතින CID සහ මූල්‍ය අපරාධ විමර්ශන: ඩිජිටල් මුදල් වංචා ගිණුම් අත්හිටුවීම සහ සැකකරුවන් රිමාන්ඩ් කිරීම',
          titleTa: 'நடந்து வரும் CID & நிதி குற்ற விசாரணைகள்: டிஜிட்டல் மோசடி கணக்கு முடக்கம் & சந்தேகநபர் விளக்கமறியல்',
          summaryEn:
            'Sri Lanka Police Cyber Crime Division and CID financial units actively execute Magistrate freezing orders on mule bank accounts alongside FinTech OTP phishing arrests under Computer Crimes Act No. 24 of 2007 and Payment Devices Frauds Act No. 30 of 2006.',
          summarySi:
            '2007 අංක 24 දරන පරිගණක අපරාධ පනත යටතේ මාර්ගගත බැංකු වංචා විමර්ශනවලදී මහේස්ත්‍රාත් නියෝග මත ගිණුම් අත්හිටුවීම් සහ සැකකරුවන් අත්අඩංගුවට ගැනීම් වේගවත් කර ඇත.',
          summaryTa:
            '2007 ஆம் இலக்க 24 கணினி குற்றச் சட்டத்தின் கீழ் இணைய நிதி மோசடி விசாரணைகளில் நீதவான் உத்தரவின் பேரில் வங்கிக் கணக்கு முடக்கம் மற்றும் கைதுகள் தீவிரப்படுத்தப்பட்டுள்ளன.',
          impactEn: 'Banking Desk & Public Cyber Offences intake prioritize 24-hour bank fraud dispute logs + Police CID B-Report filing.',
          impactSi: 'බැංකු මැදිරිය සහ මහජන සයිබර් පැමිණිලි පැය 24 බැංකු දැනුම්දීම් සහ CID වාර්තාකරණයට ප්‍රමුඛතාව දෙයි.',
          impactTa: 'வங்கிப் பிரிவு மற்றும் பொது சைபர் முறைப்பாடுகள் 24 மணி நேர வங்கி அறிவிப்பு & CID புகார்களுக்கு முன்னுரிமை அளிக்கின்றன.',
          linkedCitation: 'Computer Crimes Act No. 24 of 2007',
          sourceUrl: 'https://www.police.lk/',
        },
        {
          slug: 'bribery-commission-enforcement-raids-2026',
          kind: 'trending',
          publishedDate: '2026-12-06',
          titleEn: 'CIABOC & Magistrate Implementation: Ongoing Public Procurement Probes, Arrests & Conditional Bail',
          titleSi: 'CIABOC සහ මහේස්ත්‍රාත් අධිකරණ ක්‍රියාත්මක කිරීම්: රාජ්‍ය ප්‍රසම්පාදන විමර්ශන, අත්අඩංගුවට ගැනීම් සහ කොන්දේසි සහිත ඇප',
          titleTa: 'CIABOC & நீதவான் அமலாக்கம்: பொது கொள்முதல் விசாரணைகள், கைதுகள் & நிபந்தனைப் பிணை',
          summaryEn:
            'Under the Anti-Corruption Act No. 9 of 2023, active investigations into public tender irregularities have seen swift preventive arrests, travel bans imposed by Magistrate Courts, and strict surety bail conditions pending High Court indictments.',
          summarySi:
            '2023 අංක 9 දරන දූෂණ විරෝධී පනත යටතේ පවතින රාජ්‍ය ටෙන්ඩර් විමර්ශනවලදී අත්අඩංගුවට ගැනීම්, විදේශ ගමන් තහනම් සහ දැඩි ඇප කොන්දේසි ක්‍රියාත්මක කෙරේ.',
          summaryTa:
            '2023 ஆம் இலக்க 9 ஊழல் எதிர்ப்புச் சட்டத்தின் கீழ் நடக்கும் விசாரணைகளில் கைதுகள், பயணத் தடைகள் மற்றும் கடுமையான பிணை நிபந்தனைகள் விதிக்கப்படுகின்றன.',
          impactEn: 'Practitioners tracking criminal/FR briefs receive structured timeline compliance checklists for pre-trial bail hearings.',
          impactSi: 'අපරාධ සහ මූලික අයිතිවාසිකම් නඩු මෙහෙයවන නීතිඥවරුන්ට ඇප විභාග කාලසටහන් පරීක්ෂාව ලබා දේ.',
          impactTa: 'குற்றவியல் & அடிப்படை உரிமை வழக்குகளைக் கையாளும் வழக்கறிஞர்களுக்கு பிணை விசாரணை சரிபார்ப்புப் பட்டியல் கிடைக்கிறது.',
          linkedCitation: 'Anti-Corruption Act No. 9 of 2023',
          sourceUrl: 'https://www.ciaboc.gov.lk/',
        },
      ])
      .onConflictDoUpdate({
        target: legalNews.slug,
        set: {
          kind: sql`excluded.kind`,
          publishedDate: sql`excluded.published_date`,
          titleEn: sql`excluded.title_en`,
          titleSi: sql`excluded.title_si`,
          titleTa: sql`excluded.title_ta`,
          summaryEn: sql`excluded.summary_en`,
          summarySi: sql`excluded.summary_si`,
          summaryTa: sql`excluded.summary_ta`,
          impactEn: sql`excluded.impact_en`,
          impactSi: sql`excluded.impact_si`,
          impactTa: sql`excluded.impact_ta`,
          linkedCitation: sql`excluded.linked_citation`,
          sourceUrl: sql`excluded.source_url`,
        },
      });
}
