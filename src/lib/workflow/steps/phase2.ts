import { assessForumAndMediation, CaseTrackCategory } from '../../legal-rules';
import { PhaseDefinition, getCaseValue } from '../types';

export const PHASE_2_DEF: PhaseDefinition = {
  phaseNumber: 2,
  title: {
    en: 'Phase 2 - Jurisdiction, Procedural Track, Interim Relief & Budget',
    si: 'අදියර 2 - අධිකරණ බලය, කාර්ය පටිපාටිය, අතුරු සහන සහ අයවැය [Phase 2]',
    ta: 'கட்டம் 2 - நியாயாதிக்கம், நடைமுறைப் பாதை, இடைக்கால நிவாரணம் & செலவு [Phase 2]',
  },
  shortTitle: { en: '2. Jurisdiction & Track', si: '2. අධිකරණ බලය හා මඟ', ta: '2. நியாயாதிக்கம்' },
  description: {
    en: 'Lock exact subject-matter, pecuniary (Small Claims <= 2M vs DC vs CHC > 50M), and territorial nexus (CPC s. 9), procedural track, interim relief test, party capacity, and client-signed budget.',
    si: 'විෂය, මූල්‍ය (සුළු හිමිකම් / දිසා / වාණිජ මහාධිකරණ) සහ දේශීය අධිකරණ බලය හා නඩු අයවැය තහවුරු කරන්න.',
    ta: 'பொருள், பணம், ஆட்புல நியாயாதிக்கம், இடைக்கால நிவாரணம் & வழக்கு செலவு மதிப்பீடு.',
  },
  steps: [
    {
      phaseNumber: 2,
      stepNumber: 1,
      stepKey: 'p2_s1_subject_matter',
      title: { en: 'Step 2.1 - Subject-Matter Jurisdiction Allocation', si: 'පියවර 2.1 - විෂය අධිකරණ බලය', ta: 'படி 2.1 - பொருள் நியாயாதிக்கம்' },
      shortTitle: { en: 'Subject-Matter Jurisdiction', si: 'විෂය බලය', ta: 'பொருள் நியாயாதிக்கம்' },
      purpose: {
        en: 'Confirm exclusive statutory subject-matter forum (District Court, High Court, CHC Western Province, Labour Tribunal, Small Claims, Court of Appeal, or Supreme Court).',
        si: 'අදාළ වන අනන්‍ය අධිකරණ බලය තහවුරු කරන්න.',
        ta: 'தனிப்பட்ட சட்டரீதியான நீதிமன்ற அதிகாரத்தை உறுதிப்படுத்தவும்.',
      },
      rulesNotes: [
        {
          title: { en: 'Exclusive Statutory Forums', si: 'අනන්‍ය ව්‍යවස්ථාපිත අධිකරණ', ta: 'பிரத்தியேக மன்றங்கள்' },
          body: {
            en: 'Termination of workman -> Labour Tribunal; Fundamental Rights -> Supreme Court (Art. 126); Companies Act / IP Act -> Commercial High Court (Colombo) zero monetary floor.',
            si: 'කම්කරු ආරවුල් -> කම්කරු විනිශ්චය සභාව; මූලික අයිතිවාසිකම් -> ශ්‍රේෂ්ඨාධිකරණය; සමාගම්/IP -> කොළඹ වාණිජ මහාධිකරණය.',
            ta: 'தொழில் -> தொழில் நியாயசபை; அடிப்படை உரிமை -> உயர் நீதிமன்றம்; கம்பெனி/IP -> CHC கொழும்பு.',
          },
        },
      ],
      fields: [
        {
          key: 'legalCategoryTrack',
          type: 'select',
          required: true,
          defaultValue: 'civil',
          label: { en: 'Substantive Forum Track', si: 'නඩු විෂය ක්ෂේත්‍රය', ta: 'சட்டத் துறைப் பாதை' },
          options: [
            { value: 'civil', label: { en: 'General Civil / Contract / Land / Delict', si: 'සාමාන්‍ය සිවිල් / ඉඩම් / ගිවිසුම්', ta: 'பொது குடியியல் / காணி / ஒப்பந்தம்' } },
            { value: 'commercial_ip', label: { en: 'Commercial / Companies Act / Intellectual Property', si: 'වාණිජ / සමාගම් / බුද්ධිමය දේපළ', ta: 'வர்த்தகம் / கம்பெனி / அறிவுசார் சொத்து' } },
            { value: 'criminal', label: { en: 'Criminal / Bail / B-Report', si: 'අපරාධ / ඇප', ta: 'குற்றவியல் / பிணை' } },
            { value: 'labour', label: { en: 'Labour Tribunal (IDA s. 31B)', si: 'කම්කරු විනිශ්චය සභාව', ta: 'தொழில் நியாயசபை' } },
            { value: 'family', label: { en: 'Family / Divorce / Maintenance / PDVA', si: 'පවුල් / දික්කසාද / නඩත්තු / PDVA', ta: 'குடும்பம் / விவாகரத்து / PDVA' } },
            { value: 'appellate', label: { en: 'Civil / Criminal Appellate', si: 'අභියාචනා', ta: 'மேன்முறையீடு' } },
            { value: 'writ', label: { en: 'Prerogative Writ (Art. 140 / 154P)', si: 'රිට් ආඥා (140 / 154P)', ta: 'நீதிப்பேராணை (140 / 154P)' } },
            { value: 'fr', label: { en: 'Fundamental Rights (Art. 126)', si: 'මූලික අයිතිවාසිකම් (126)', ta: 'அடிப்படை உரிமை (126)' } },
          ],
        },
        {
          key: 'isCompaniesOrIpMatter',
          type: 'checkbox',
          visibleWhen: { field: 'legalCategoryTrack', equals: 'commercial_ip' },
          label: { en: 'Filed under Companies Act No. 7 of 2007 or IP Act No. 36 of 2003 (Zero Floor CHC)', si: 'සමාගම් පනත හෝ IP පනත යටතේ (අවම සීමාවක් නැත)', ta: 'கம்பெனிகள் சட்டம் / IP சட்டம் (நிதி எல்லை இல்லை)' },
        },
      ],
      validationChecklist: [
        { id: 'subject_forum_ok', label: { en: 'Subject-matter forum confirmed.', si: 'විෂය අධිකරණය තහවුරු කරන ලදී.', ta: 'பொருள் நியாயாதிக்கம் உறுதி செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 2,
      stepKey: 'p2_s2_pecuniary',
      title: { en: 'Step 2.2 - Pecuniary Jurisdiction & Small Claims <= LKR 2M Calculator', si: 'පියවර 2.2 - මූල්‍ය අධිකරණ බලය (සුළු හිමිකම් <= රු. මිලියන 2)', ta: 'படி 2.2 - நிதி நியாயாதிக்கம் & சிறு கோரிக்கை <= 2M' },
      shortTitle: { en: 'Pecuniary & <=2M Calculator', si: 'මූල්‍ය බලය', ta: 'நிதி எல்லை' },
      purpose: {
        en: 'Route between Small Claims Court (<= LKR 2,000,000 excluding interest & Ch. LIII), District Court, and Western Province Commercial High Court (> LKR 50,000,000).',
        si: 'සුළු හිමිකම් අධිකරණය, දිසා අධිකරණය හෝ වාණිජ මහාධිකරණය නිවැරදිව තීරණය කරන්න.',
        ta: 'சிறு கோரிக்கை, மாவட்ட நீதிமன்றம் அல்லது வர்த்தக மேல் நீதிமன்றத்தைத் தீர்மானிக்கவும்.',
      },
      rulesNotes: [
        {
          title: { en: 'Abandon Excess Option (Act No. 33 of 2022)', si: 'අතිරික්තය අත්හැරීමේ විකල්පය', ta: 'மிகைத் தொகையைத் துறக்கும் வாய்ப்பு' },
          body: {
            en: 'For claims slightly above LKR 2,000,000, abandoning the excess brings the matter inside fast-track Small Claims jurisdiction (except Ch. LIII liquid claims & bank recovery).',
            si: 'රු. මිලියන 2කට මදක් වැඩි ඉල්ලීම්වල අතිරික්තය අත්හැර සුළු හිමිකම් අධිකරණයේ ගොනු කළ හැක.',
            ta: 'ரூ. 2 மில்லியனுக்கு சற்று அதிகமான கோரிக்கையில் மிகையைத் துறந்து சிறு கோரிக்கையில் தொடரலாம்.',
          },
          statuteRef: 'Small Claims Courts Procedure Act No. 33 of 2022 / Act 10 of 1996',
        },
      ],
      fields: [
        {
          key: 'claimValueLkr',
          type: 'currencyLkr',
          required: true,
          carryForwardFrom: '1.6.claimValueLkr',
          label: { en: 'Principal Claim Value (LKR, excluding interest)', si: 'මූලික ඉල්ලුම් මුදල (පොලිය හැර - රු.)', ta: 'முதன்மை கோரிக்கை (வட்டி தவிர - LKR)' },
        },
        {
          key: 'isLiquidClaimCh53',
          type: 'checkbox',
          label: { en: 'Liquid claim on Promissory Note / Cheque / Written Contract under CPC Ch. LIII (Excluded from Small Claims)', si: 'CPC LIII පරිච්ඡේදයේ ද්‍රව හිමිකමකි (සුළු හිමිකම් නොවේ)', ta: 'CPC அத். LIII பணக் கோரிக்கை (சிறு கோரிக்கை அல்ல)' },
        },
        {
          key: 'abandonExcessTo2M',
          type: 'checkbox',
          label: { en: 'Client elects to abandon excess over LKR 2,000,000 to access Small Claims Court (if applicable)', si: 'සුළු හිමිකම් සඳහා රු. මිලියන 2 ඉක්මවන කොටස අත්හැරීමට කැමතියි', ta: 'சிறு கோரிக்கைக்காக ரூ. 2M க்கு மேற்பட்ட பகுதியைத் துறக்க சம்மதம்' },
        },
      ],
      validationChecklist: [
        { id: 'pecuniary_verified', label: { en: 'Pecuniary court threshold confirmed.', si: 'මූල්‍ය අධිකරණ සීමාව තහවුරු කරන ලදී.', ta: 'நிதி எல்லை உறுதி செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 3,
      stepKey: 'p2_s3_territorial',
      title: { en: 'Step 2.3 - Territorial Nexus (CPC s. 9 / CCPA s. 128)', si: 'පියවර 2.3 - දේශීය අධිකරණ බලය (CPC s. 9)', ta: 'படி 2.3 - ஆட்புல நியாயாதிக்கம் (CPC s. 9)' },
      shortTitle: { en: 'Territorial Nexus', si: 'දේශීය බලය', ta: 'ஆட்புல எல்லை' },
      purpose: {
        en: 'Verify where the defendant resides, where cause of action arose, where contract was made, or where immovable land is situated.',
        si: 'විත්තිකරු පදිංචි ස්ථානය, නඩු නිමිත්ත හටගත් ස්ථානය හෝ ඉඩම පිහිටි දිස්ත්‍රික්කය තහවුරු කරන්න.',
        ta: 'பிரதிவாதி வசிப்பிடம், வழக்கு மூலம் அல்லது காணி அமைந்துள்ள மாவட்டத்தை உறுதிப்படுத்தவும்.',
      },
      rulesNotes: [
        {
          title: { en: '4-Limb Territorial Rule (CPC s. 9)', si: 'දේශීය අධිකරණ බල නීතිය (CPC 9)', ta: 'CPC பிரிவு 9 விதி' },
          body: {
            en: 'For land title actions, ONLY the court in whose local limits the immovable property sits has jurisdiction.',
            si: 'ඉඩම් නඩු සඳහා ඉඩම පිහිටි දිස්ත්‍රික්කයේ අධිකරණයට පමණක් බලය ඇත.',
            ta: 'காணி வழக்குகளுக்கு காணி அமைந்துள்ள மாவட்ட நீதிமன்றத்திற்கு மட்டுமே அதிகாரம் உள்ளது.',
          },
          statuteRef: 'Civil Procedure Code s. 9 / CCPA s. 128',
        },
      ],
      fields: [
        {
          key: 'nexusGround',
          type: 'select',
          required: true,
          label: { en: 'Primary Territorial Nexus Ground', si: 'දේශීය අධිකරණ බල පදනම', ta: 'ஆட்புல அடிப்படை' },
          options: [
            { value: 'defendant_residence', label: { en: 'Defendant resides / carries on business within division', si: 'විත්තිකරු පදිංචි / ව්‍යාපාර ස්ථානය', ta: 'பிரதிவாதி வசிப்பிடம் / தொழில்' } },
            { value: 'cause_of_action', label: { en: 'Cause of action arose wholly or in part within division', si: 'නඩු නිමිත්ත හටගත් ස්ථානය', ta: 'வழக்கு மூலம் ஏற்பட்ட இடம்' } },
            { value: 'contract_made', label: { en: 'Contract was entered into within division', si: 'ගිවිසුම අත්සන් කළ ස්ථානය', ta: 'ஒப்பந்தம் கையொப்பமிடப்பட்ட இடம்' } },
            { value: 'immovable_land', label: { en: 'Immovable property / Land situated within division', si: 'නිශ්චල දේපළ / ඉඩම පිහිටි ස්ථානය', ta: 'அசையாச் சொத்து / காணி அமைவிடம்' } },
          ],
        },
        {
          key: 'courtDivisionName',
          type: 'text',
          required: true,
          minLength: 3,
          minWords: 1,
          label: { en: 'Specific Court Division (e.g. Colombo, Kandy, Jaffna)', si: 'නිශ්චිත අධිකරණ කලාපය', ta: 'குறிப்பிட்ட நீதிமன்றப் பிரிவு' },
        },
      ],
      validationChecklist: [
        { id: 'territorial_verified', label: { en: 'Territorial nexus under CPC s. 9 verified.', si: 'CPC 9 දේශීය බලය තහවුරුයි.', ta: 'CPC பிரிவு 9 சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 4,
      stepKey: 'p2_s4_procedural_track',
      title: { en: 'Step 2.4 - Procedural Track Selection', si: 'පියවර 2.4 - කාර්ය පටිපාටි මාර්ගය', ta: 'படி 2.4 - நடைமுறைப் பாதை தேர்வு' },
      shortTitle: { en: 'Procedural Track', si: 'කාර්ය පටිපාටිය', ta: 'நடைமுறைப் பாதை' },
      purpose: { en: 'Determine Regular Plaint vs Summary Procedure (CPC Ch. LIII / Ch. XXIV) vs Petition & Affidavit.', si: 'සාමාන්‍ය පැමිණිල්ල, සංක්ෂිප්ත ක්‍රමය (Ch. LIII) හෝ පෙත්සම තෝරන්න.', ta: 'சாதாரண வழக்குரை, சுருக்க முறை (Ch. LIII) அல்லது மனு தேர்வு.' },
      rulesNotes: [
        {
          title: { en: 'Summary Procedure Caution (CPC s. 703)', si: 'සංක්ෂිප්ත නඩු ක්‍රමය (CPC 703)', ta: 'சுருக்க முறை எச்சரிக்கை (CPC 703)' },
          body: {
            en: 'Available strictly on liquid instruments (cheques, promissory notes, bills of exchange, written agreements for liquidated debt). Requires affidavit verifying debt and no defence.',
            si: 'චෙක්පත්, පොරොන්දු නෝට්ටු සහ ලිඛිත ණය ගිවිසුම් සඳහා පමණක් CPC 703 යටතේ සංක්ෂිප්ත ක්‍රමය භාවිත කළ හැක.',
            ta: 'காசோலை, வாக்குறுதிப் பத்திரம் ஆகியவற்றுக்கு மட்டுமே CPC 703 பொருந்தும்.',
          },
          statuteRef: 'CPC ss. 39, 373, 703',
        },
      ],
      fields: [
        {
          key: 'proceduralTrack',
          type: 'select',
          required: true,
          label: { en: 'Selected Procedural Mode', si: 'තෝරාගත් කාර්ය පටිපාටිය', ta: 'தேர்ந்தெடுக்கப்பட்ட நடைமுறை' },
          options: [
            { value: 'regular_plaint', label: { en: 'Regular Action (Plaint + Summons - CPC s. 40)', si: 'සාමාන්‍ය නඩුව (පැමිණිල්ල - CPC 40)', ta: 'சாதாரண வழக்கு (வழக்குரை - CPC 40)' } },
            { value: 'summary_ch53', label: { en: 'Summary Procedure on Liquid Claim (CPC Ch. LIII s. 703)', si: 'සංක්ෂිප්ත ක්‍රමය (CPC 703)', ta: 'சுருக்க முறை (CPC 703)' } },
            { value: 'petition_affidavit', label: { en: 'Summary / Originating Petition & Affidavit (Writs / FR / Family)', si: 'පෙත්සම සහ දිවුරුම් ප්‍රකාශය', ta: 'மனு & சத்தியக்கடதாசி' } },
            { value: 'criminal_b_report_plaint', label: { en: 'Criminal Private Plaint (s. 136) / Bail / B-Report Defense', si: 'අපරාධ පැමිණිල්ල / ඇප / B-වාර්තාව', ta: 'குற்றவியல் வழக்கு / பிணை / B-அறிக்கை' } },
            { value: 'labour_lt_application', label: { en: 'Labour Tribunal Application (IDA s. 31B)', si: 'කම්කරු විනිශ්චය සභා අයදුම්පත', ta: 'தொழில் நியாயசபை விண்ணப்பம்' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'track_verified', label: { en: 'Procedural mode confirmed.', si: 'කාර්ය පටිපාටිය තහවුරුයි.', ta: 'நடைமுறைப் பாதை உறுதி செய்யப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 5,
      stepKey: 'p2_s5_interim_relief',
      title: { en: 'Step 2.5 - Interim Relief & Asset Preservation Assessment', si: 'පියවර 2.5 - අතුරු වාරණ හා දේපළ සුරැකීම', ta: 'படி 2.5 - இடைக்கால நிவாரணம் & சொத்துப் பாதுகாப்பு' },
      shortTitle: { en: 'Interim Relief', si: 'අතුරු වාරණ', ta: 'இடைக்கால நிவாரணம்' },
      purpose: { en: 'Assess Enjoining Orders / Interim Injunctions (Jinadasa v. Weerasinghe 3-limb test) or Sequestration before judgment.', si: 'අතුරු වාරණ නියෝග (31 NLR 33 පරීක්ෂණය) සහ දේපළ තහනම් කිරීම ඇගයීම.', ta: 'இடைக்காலத் தடையாணை சோதனை (31 NLR 33) & சொத்து முடக்கம்.' },
      rulesNotes: [
        {
          title: { en: 'Enjoining Order & Full Disclosure Duty', si: 'සම්පූර්ණ කරුණු හෙළි කිරීමේ යුතුකම', ta: 'முழு உண்மையை வெளியிடும் கடமை' },
          body: {
            en: 'Ex-parte enjoining orders require uberrima fides (utmost good faith); suppressing material facts risks vacating the injunction with punitive costs.',
            si: 'ඒකපාර්ශ්වික අතුරු වාරණ ලබා ගැනීමේදී සියලු සත්‍ය කරුණු අධිකරණයට හෙළි කළ යුතුය.',
            ta: 'தடையாணையின்போது அனைத்து உண்மைகளையும் நீதிமன்றத்திற்குத் தெரிவிக்க வேண்டும்.',
          },
          statuteRef: 'Judicature Act s. 54 / CPC ss. 653, 662-667 / 31 NLR 33',
        },
      ],
      fields: [
        {
          key: 'seekInterimRelief',
          type: 'radio',
          required: true,
          defaultValue: 'no',
          label: { en: 'Is Urgent Interim Injunction / Enjoining Order / Stay Needed?', si: 'හදිසි අතුරු වාරණ නියෝගයක් අවශ්‍යද?', ta: 'அவசர இடைக்காலத் தடையாணை தேவையா?' },
          options: [
            { value: 'no', label: { en: 'No urgent interim relief sought', si: 'අවශ්‍ය නැත', ta: 'தேவையில்லை' } },
            { value: 'yes', label: { en: 'Yes - Enjoining Order / Interim Injunction / Stay', si: 'ඔව් - අතුරු වාරණ / තහනම් නියෝග අවශ්‍යයි', ta: 'ஆம் - தடையாணை தேவை' } },
          ],
        },
        {
          key: 'interimGrounds',
          type: 'longText',
          required: true,
          minLength: 12,
          minWords: 3,
          visibleWhen: { field: 'seekInterimRelief', equals: 'yes' },
          label: { en: 'Prima Facie Case, Irreparable Injury & Balance of Convenience Basis', si: 'බැලූ බැල්මට නඩුව, පිරිමැසිය නොහැකි හානිය හා පහසුවේ තුලනය', ta: 'மேற்போக்கான வழக்கு, ஈடுசெய்ய முடியாத நஷ்டம் & சமநிலை' },
        },
      ],
      validationChecklist: [
        { id: 'interim_checked', label: { en: 'Interim relief necessity and full disclosure evaluated.', si: 'අතුරු සහන අවශ්‍යතාව පරීක්ෂා කරන ලදී.', ta: 'இடைக்கால நிவாரணத் தேவை மதிப்பிடப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 6,
      stepKey: 'p2_s6_party_capacity',
      title: { en: 'Step 2.6 - Party Capacity, Minors, Companies & AG / s. 461 Verification', si: 'පියවර 2.6 - පාර්ශ්ව හැකියාව, සමාගම් සහ නීතිපති සත්‍යාපනය', ta: 'படி 2.6 - தரப்புத் தகுதி, கம்பெனிகள் & சட்டமா அதிபர் சரிபார்ப்பு' },
      shortTitle: { en: 'Party Capacity & AG', si: 'පාර්ශ්ව හැකියාව', ta: 'தரப்புத் தகுதி' },
      purpose: { en: 'Check Next Friend / Guardian-ad-litem for minors, eROC Form 1/20 & Board Resolution for companies, and AG citation / CPC s. 461 clearance.', si: 'බාලවයස්කරුවන්, සමාගම් අධ්‍යක්ෂ මණ්ඩල තීරණ සහ නීතිපතිවරයා නම් කිරීම පරීක්ෂා කරන්න.', ta: 'சிறுவர் காப்பாளர், கம்பெனி தீர்மானம் & சட்டமா அதிபர் இணைப்பு சரிபார்ப்பு.' },
      rulesNotes: [
        {
          title: { en: 'Misjoinder & Company Authority', si: 'සමාගම් බලය සහ පාර්ශ්ව දෝෂ', ta: 'கம்பெனி அதிகாரம் & தரப்புப் பிழை' },
          body: {
            en: 'A Limited Liability Company sues/defends in its registered corporate name per Companies Act No. 7 of 2007 accompanied by a Board Resolution authorizing the signatory.',
            si: 'සමාගමක් නඩු පැවරීමේදී ලියාපදිංචි නම සහ අධ්‍යක්ෂ මණ්ඩල යෝජනාව අනිවාර්ය වේ.',
            ta: 'நிறுவனம் வழக்குத் தொடர இயக்குநர் சபைத் தீர்மானம் கட்டாயம்.',
          },
          statuteRef: 'CPC Ch. III, XXXV, s. 461 / Constitution Art. 134(1)',
        },
      ],
      fields: [
        {
          key: 'capacityCategory',
          type: 'select',
          required: true,
          label: { en: 'Special Party Capacity Check', si: 'විශේෂ පාර්ශ්ව තත්ත්වය', ta: 'சிறப்புத் தரப்பு வகை' },
          options: [
            { value: 'competent_adult', label: { en: 'Competent Adults (Age 18+)', si: 'නීත්‍යානුකූල වැඩිහිටියන්', ta: 'தகுதியுள்ள பெரியவர்கள்' } },
            { value: 'corporate_company', label: { en: 'Corporate Body (Board Resolution + Form 1/20 Checked)', si: 'සමාගමක් (අධ්‍යක්ෂ මණ්ඩල තීරණය සහිත)', ta: 'நிறுவனம் (இயக்குநர் தீர்மானம்)' } },
            { value: 'minor_incapable', label: { en: 'Minor / Person of Unsound Mind (Next Friend / Guardian)', si: 'බාලවයස්කරු (භාරකරු මගින්)', ta: 'சிறுவர் (காப்பாளர் மூலம்)' } },
            { value: 'state_ag_party', label: { en: 'State / Public Officer (AG Named + CPC s. 461 Satisfied)', si: 'රජය / නීතිපති (CPC 461 සම්පූර්ණයි)', ta: 'அரசு / சட்டமா அதிபர் (CPC 461)' } },
          ],
        },
      ],
      validationChecklist: [
        { id: 'capacity_verified', label: { en: 'Legal capacity and corporate/state citations verified.', si: 'පාර්ශ්ව හැකියාව සහ නීතිපති / සමාගම් තොරතුරු තහවුරුයි.', ta: 'சட்டத் தகுதி சரிபார்க்கப்பட்டது.' } },
      ],
    },
    {
      phaseNumber: 2,
      stepNumber: 7,
      stepKey: 'p2_s7_budget_signature',
      title: { en: 'Step 2.7 - Litigation Budget, Stamp Duty & Phase 2 Decision Summary', si: 'පියවර 2.7 - නඩු අයවැය, මුද්දර ගාස්තු සහ අධිකරණ තීරණ වාර්තාව', ta: 'படி 2.7 - வழக்கு செலவு, முத்திரைக் கட்டணம் & முடிவுச் சுருக்கம்' },
      shortTitle: { en: 'Budget & Forum Summary', si: 'අයවැය හා තීරණය', ta: 'செலவு & முடிவு' },
      purpose: { en: 'Estimate court stamp duty & counsel appearances, collect client e-signature approval, and issue Phase 2 Forum Decision Card.', si: 'මුද්දර ගාස්තු හා නඩු වියදම් ඇස්තමේන්තු කර සේවාදායක අත්සන සමග අදියර 2 තීරණ වාර්තාව නිකුත් කරන්න.', ta: 'முத்திரைக் கட்டணம், செலவு மதிப்பீடு & கட்டம் 2 முடிவு அட்டை.' },
      rulesNotes: [
        {
          title: { en: 'Stamp Duty Verification', si: 'මුද්දර ගාස්තු පරීක්ෂාව', ta: 'முத்திரைக் கட்டண சரிபார்ப்பு' },
          body: {
            en: 'Confirm prevailing Provincial / High Court stamp duty schedule prior to presenting plaints or proxies at Registry.',
            si: 'නඩු ගොනු කිරීමට පෙර අදාළ පළාත්/අධිකරණ මුද්දර ගාස්තු ප්‍රමාණය පරීක්ෂා කරන්න.',
            ta: 'வழக்குத் தாக்கலுக்கு முன் மாகாண முத்திரைக் கட்டண அட்டவணையைச் சரிபார்க்கவும்.',
          },
          verifyByLawyer: true,
        },
      ],
      fields: [
        {
          key: 'estimatedStampDutyLkr',
          type: 'currencyLkr',
          required: true,
          defaultValue: 2500,
          verifyByLawyerFlag: true,
          label: { en: 'Estimated Stamp Duty & Registry Fees (LKR)', si: 'ඇස්තමේන්තුගත මුද්දර ගාස්තු (රු.)', ta: 'மதிப்பிடப்பட்ட முத்திரைக் கட்டணம் (LKR)' },
        },
        {
          key: 'estimatedTotalCostLkr',
          type: 'currencyLkr',
          required: true,
          defaultValue: 45000,
          label: { en: 'Estimated Stage Counsel & Appearance Budget (LKR)', si: 'ඇස්තමේන්තුගත සම්පූර්ණ නඩු අයවැය (රු.)', ta: 'மதிப்பிடப்பட்ட மொத்த வழக்கு செலவு (LKR)' },
        },
        {
          key: 'budgetApprovalSignature',
          type: 'eSignature',
          required: true,
          label: { en: 'Client Approval E-Signature on Forum & Budget', si: 'අධිකරණ තෝරාගැනීම හා අයවැය සේවාදායක අත්සන', ta: 'மன்றம் & செலவு அங்கீகார மின் கையொப்பம்' },
        },
      ],
      validationChecklist: [
        { id: 'phase2_complete', verifyByLawyerFlag: true, label: { en: 'Forum, jurisdiction, track, and litigation budget confirmed.', si: 'අධිකරණය, බලය සහ අයවැය තහවුරුයි.', ta: 'மன்றம் மற்றும் செலவு மதிப்பீடு உறுதி செய்யப்பட்டது.' } },
      ],
      documents: [
        {
          id: 'phase2_forum_summary',
          docType: 'phase2_decision_summary',
          title: { en: 'Phase 2 Jurisdiction & Forum Decision Card', si: 'අදියර 2 අධිකරණ තීරණ වාර්තාව', ta: 'கட்டம் 2 மன்றத் தீர்மான அறிக்கை' },
          footerReviewNote: 'Draft for review by an Attorney-at-Law',
          templateBuilder: (ctx) => {
            const cat = (getCaseValue(ctx.allStepData, '2.1.legalCategoryTrack') || ctx.legalCategory || 'civil') as CaseTrackCategory;
            const val = Number(getCaseValue(ctx.allStepData, '2.2.claimValueLkr') || 0);
            const assess = assessForumAndMediation({
              category: cat,
              claimValueLkr: val,
              district: ctx.district,
              isLiquidClaimCh53: Boolean(getCaseValue(ctx.allStepData, '2.2.isLiquidClaimCh53')),
              isUrgentInjunction: getCaseValue(ctx.allStepData, '2.5.seekInterimRelief') === 'yes',
              isCompaniesOrIpMatter: Boolean(getCaseValue(ctx.allStepData, '2.1.isCompaniesOrIpMatter')),
              abandonExcessTo2M: Boolean(getCaseValue(ctx.allStepData, '2.2.abandonExcessTo2M')),
            });
            return {
              title: `Phase 2 Forum & Litigation Budget Decision - ${ctx.caseTitle}`,
              subtitle: `Matter Ref: ${ctx.caseCode} | Recommended Forum: ${assess.recommendedForumName}`,
              content: [
                `PHASE 2 JURISDICTION & TRACK DECISION CARD`,
                `Recommended Forum: ${assess.recommendedForumName} [${assess.recommendedForumCode}]`,
                `Territorial Nexus: ${String(getCaseValue(ctx.allStepData, '2.3.courtDivisionName') || ctx.district)} (${String(getCaseValue(ctx.allStepData, '2.3.nexusGround') || 'CPC s. 9')})`,
                `Procedural Track: ${String(getCaseValue(ctx.allStepData, '2.4.proceduralTrack') || 'regular_plaint')}`,
                `Claim Value: LKR ${val.toLocaleString()} | Small Claims Eligible: ${assess.smallClaimsEligible ? 'YES' : 'NO'} | CHC Eligible: ${assess.chcEligible ? 'YES' : 'NO'}`,
                `Applicable Statutes: ${assess.statutes.join('; ')}`,
                `Estimated Stamp Duty: LKR ${Number(ctx.formData.estimatedStampDutyLkr || 0).toLocaleString()} [Verify current schedule]`,
                `Total Stage Budget: LKR ${Number(ctx.formData.estimatedTotalCostLkr || 0).toLocaleString()}`,
              ].join('\n\n'),
            };
          },
        },
      ],
    },
  ],
};
