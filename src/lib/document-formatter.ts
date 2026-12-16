// Shared Sri Lankan Legal Document Structure Normalizer & Block Parser
// Used by Gemini document generation, browser React document views, and A4 PDF rendering
// to guarantee clear section headings, metadata blocks, separated paragraphs, lists, and signatures.

export type StructuredDocBlock =
  | { type: 'court_caption'; lines: string[] }
  | { type: 'heading'; level: 1 | 2; text: string }
  | { type: 'meta_group'; rows: Array<{ label: string; value: string }> }
  | { type: 'numbered_item'; marker: string; text: string }
  | { type: 'bullet_item'; text: string }
  | { type: 'signature'; lines: string[] }
  | { type: 'paragraph'; text: string };

const META_LABEL_RE =
  /^(To|From|Sender|Recipient|Respondent|Complainant|Plaintiff|Defendant|Petitioner|Date|Filing Date|Notice Date|Ref(?:erence)?|Matter Ref|Case Ref|Subject|In Re|Attention|Attn|Via|Mode|Venue|Court|Forum|Client|Opposing Party|Claim Value|Monetary Value|NIC(?:\s*No\.?)?)\s*:\s*(.+)$/i;

const META_HEADER_ONLY_RE =
  /^(To|From|Sender|Recipient|Respondent|Complainant|Plaintiff|Defendant|Petitioner|Client|Attention|Attn|Counsel|Address|Schedule of Annexures|Documents Attached)\s*:\s*$/i;

const KNOWN_SECTION_TITLES_RE =
  /^(?:(PART|SECTION|ANNEXURE|SCHEDULE)\s+[A-Z0-9]+(?:\s*[-:]\s*.*)?|\d+\.\s+[A-Z0-9\s,&/()-]{3,80}|[IVXLCDM]+\.\s+[A-Z0-9\s,&/()-]{3,80}|(?:STATEMENT OF FACTS|CHRONOLOGY(?:\s+OF\s+EVENTS)?|MATERIAL FACTS|BACKGROUND|STATUTORY GROUNDS|LEGAL BASIS|LEGAL ANALYSIS|APPLICABLE STATUTES|RELIEF SOUGHT|PRAYER(?:S)?|REMEDIES|DEMAND|CURE NOTICE|SCHEDULE OF (?:DOCUMENTS|ANNEXURES)|LIST OF WITNESSES|DECLARATION|VERIFICATION|JURAT|CONCLUSION|RECOMMENDED ACTION))\s*:?$/;

const SIGNATURE_START_RE =
  /^(Yours faithfully|Yours sincerely|Respectfully submitted|Signed(?: Electronically)?|Signature|Dated at|Witness(?:es)?|Counsel for|Attorney-at-Law|Complainant|Petitioner)\b/i;

/**
 * Splits an overly dense single-block prose paragraph (> 420 chars) at sentence
 * boundaries into balanced 2-3 sentence paragraphs so legal submissions remain readable.
 */
function splitDenseProse(paragraph: string): string[] {
  const trimmed = paragraph.trim();
  if (trimmed.length <= 420) return [trimmed];

  // Protect common legal abbreviations from false sentence splits
  const protectedText = trimmed
    .replace(/\b(No|Cap|Sec|s|ss|Art|Arts|vs|v|Ltd|Pvt|Dr|Mr|Mrs|Ms|Hon|Ref|Rs|LKR|Dept|Col|St)\./gi, '$1__DOT__')
    .replace(/(\d)\.(\d)/g, '$1__DOT__$2');

  const rawSentences = protectedText
    .split(/(?<=[.!?])\s+(?=[A-Z0-9(\u0D80-\u0DFF\u0B80-\u0BFF])/)
    .map((s) => s.replace(/__DOT__/g, '.').trim())
    .filter(Boolean);

  if (rawSentences.length <= 2) {
    return [trimmed];
  }

  const chunks: string[] = [];
  let current: string[] = [];
  let charCount = 0;

  for (const sentence of rawSentences) {
    current.push(sentence);
    charCount += sentence.length;
    if (current.length >= 3 || charCount >= 340) {
      chunks.push(current.join(' '));
      current = [];
      charCount = 0;
    }
  }
  if (current.length > 0) {
    chunks.push(current.join(' '));
  }
  return chunks;
}

/**
 * Normalizes AI-generated or template-generated legal documents into clean,
 * consistently paragraph-separated plain text (preserving Sinhala, Tamil, and English).
 */
export function normalizeStructuredLegalDocument(raw: string): string {
  if (!raw) return '';

  let text = String(raw)
    // Convert literal escaped newlines from JSON responses if present
    .replace(/\\r\\n/g, '\n')
    .replace(/\\n/g, '\n')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\u2014/g, '-')
    .replace(/\u2013/g, '-');

  // Remove fenced code block markers if AI emitted ```text or ```markdown
  text = text.replace(/^```[a-zA-Z]*\n?/gm, '').replace(/```$/gm, '');

  // Strip Markdown bold/italic wrappers while keeping text cleanly
  text = text.replace(/\*\*([^*\n]+)\*\*/g, '$1').replace(/__([^_\n]+)__/g, '$1');

  // Convert Markdown headings (### Heading) into clean plain uppercase/standalone headings
  text = text.replace(/^#{1,6}\s+(.+)$/gm, (_m, heading: string) => `\n${heading.trim()}\n`);

  // Convert Markdown horizontal rules into clean blank separators
  text = text.replace(/^\s*[-*_]{3,}\s*$/gm, '');

  // Inject structural breaks if an AI response jammed inline section headers or bullets into one line
  text = text
    .replace(/([^\n])[ \t]+(?=(?:1?\d)\.[ \t]+[A-Z]{3,}[A-Z \t/&-]{2,})/g, '$1\n\n')
    .replace(
      /((?:^|\n)(?:1?\d\.[ \t]+)?[A-Z][A-Z \t,&/()]{3,50}:?)[ \t]+(?=[A-Z][a-z(\u0D80-\u0DFF\u0B80-\u0BFF])/g,
      '$1\n\n'
    )
    .replace(
      /([^\n])[ \t]+(?=(?:To|From|Sender|Recipient|Date|Subject|Reference|In Re|Respondent|Complainant)[ \t]*:[ \t]+)/g,
      '$1\n'
    )
    .replace(
      /([^\n.\d][^\n]?)[ \t]+(?=(?:STATUTORY GROUNDS|RELIEF SOUGHT|SCHEDULE OF (?:ANNEXURES|DOCUMENTS)|STATEMENT OF FACTS|Yours faithfully,|Yours sincerely,))/g,
      '$1\n\n'
    )
    .replace(/([^\n])[ \t]+([•*][ \t]+(?=[A-Z0-9(\u0D80-\u0DFF\u0B80-\u0BFF]))/g, '$1\n$2');

  // Split into raw blocks by blank lines; if there are very few blank lines relative to length,
  // respect single newlines as paragraph/line boundaries cleanly.
  const rawParagraphs = text.split(/\n{2,}/);
  const normalizedBlocks: string[] = [];

  for (const rawBlock of rawParagraphs) {
    const lines = rawBlock
      .split('\n')
      .map((l) => l.replace(/[ \t]+/g, ' ').trim())
      .filter((l, idx, arr) => l.length > 0 || (idx > 0 && idx < arr.length - 1));

    if (lines.length === 0) continue;

    // Keep compact To:/From: address blocks grouped together
    if (lines.length >= 2 && lines.length <= 6 && META_HEADER_ONLY_RE.test(lines[0])) {
      normalizedBlocks.push(lines.join('\n'));
      continue;
    }

    // If this block contains multiple distinct elements packed on adjacent single lines,
    // separate narrative paragraphs & numbered items while keeping meta/signature lines grouped.
    let pendingGroup: string[] = [];
    let pendingType: 'meta' | 'sig' | 'other' | null = null;

    const flushPending = () => {
      if (pendingGroup.length > 0) {
        normalizedBlocks.push(pendingGroup.join('\n'));
        pendingGroup = [];
        pendingType = null;
      }
    };

    for (const line of lines) {
      if (!line) {
        flushPending();
        continue;
      }

      const isMeta = META_LABEL_RE.test(line);
      const isHeading = KNOWN_SECTION_TITLES_RE.test(line) || /^===\s*.+\s*===$/.test(line);
      const isSig =
        SIGNATURE_START_RE.test(line) ||
        /^_{4,}$/.test(line) ||
        /^NIC\s*No/i.test(line) ||
        pendingType === 'sig';
      const isBullet = /^[-*•]\s+/.test(line);
      const isNumbered = /^(?:\d+[.)]|\([a-z0-9]+\)|[ivx]+\))\s+/i.test(line);

      if (isHeading) {
        flushPending();
        const cleanedHeading = line.replace(/^===\s*|\s*===$/g, '').trim();
        normalizedBlocks.push(cleanedHeading);
        continue;
      }

      if (isMeta) {
        if (pendingType !== 'meta') flushPending();
        pendingType = 'meta';
        pendingGroup.push(line);
        continue;
      }

      if (isSig) {
        if (pendingType !== 'sig') flushPending();
        pendingType = 'sig';
        pendingGroup.push(line);
        continue;
      }

      if (isBullet || isNumbered) {
        flushPending();
        if (line.length > 420) {
          normalizedBlocks.push(...splitDenseProse(line));
        } else {
          normalizedBlocks.push(line);
        }
        continue;
      }

      // Narrative prose line
      flushPending();
      if (line.length > 420) {
        normalizedBlocks.push(...splitDenseProse(line));
      } else {
        normalizedBlocks.push(line);
      }
    }

    flushPending();
  }

  return normalizedBlocks
    .filter((b) => b.trim().length > 0)
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Parses normalized document text into semantic layout blocks for structured React views
 * and high-fidelity A4 PDF layout rendering.
 */
export function parseStructuredDocumentBlocks(raw: string): StructuredDocBlock[] {
  const normalized = normalizeStructuredLegalDocument(raw);
  if (!normalized) return [];

  const blocks: StructuredDocBlock[] = [];
  const chunks = normalized.split(/\n{2,}/);

  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i].trim();
    if (!chunk) continue;

    const lines = chunk
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    // 1. Court / Formal Caption Banner (usually early lines in UPPERCASE or "IN THE ... COURT")
    if (
      i <= 2 &&
      lines.every(
        (l) =>
          !/^\d+[.)]\s+/.test(l) &&
          (/^IN THE\b/i.test(l) ||
            /^BY REGISTERED POST\b/i.test(l) ||
            /^WITHOUT PREJUDICE\b/i.test(l) ||
            (/^FORMAL\b/i.test(l) && l.length < 100) ||
            (l === l.toUpperCase() && /[A-Z]{4,}/.test(l) && l.length <= 110 && !META_LABEL_RE.test(l)))
      )
    ) {
      blocks.push({ type: 'court_caption', lines });
      continue;
    }

    // 2. Signature / Closing Block
    if (SIGNATURE_START_RE.test(lines[0]) || /^_{4,}$/.test(lines[0])) {
      blocks.push({ type: 'signature', lines });
      continue;
    }

    // 3. Multi-line To:/From: address block
    if (lines.length >= 2 && META_HEADER_ONLY_RE.test(lines[0])) {
      blocks.push({
        type: 'meta_group',
        rows: [
          {
            label: lines[0].replace(/:$/, '').trim(),
            value: lines.slice(1).join('\n'),
          },
        ],
      });
      continue;
    }

    // 4. Metadata / Header Block (To:, From:, Date:, Subject:, Ref:)
    if (lines.every((l) => META_LABEL_RE.test(l))) {
      blocks.push({
        type: 'meta_group',
        rows: lines.map((l) => {
          const m = l.match(META_LABEL_RE);
          return m
            ? { label: m[1].trim(), value: m[2].trim() }
            : { label: '', value: l };
        }),
      });
      continue;
    }

    // 4. Single-line Section Heading
    if (
      lines.length === 1 &&
      lines[0].length <= 120 &&
      (KNOWN_SECTION_TITLES_RE.test(lines[0]) ||
        (/^[A-Z0-9\s,&/().-]{4,80}:?$/.test(lines[0]) && /[A-Z]{3,}/.test(lines[0])))
    ) {
      const isMajor = /^\d+\.|^PART\s+|^SECTION\s+|^SCHEDULE\s+|^ANNEXURE\s+/i.test(lines[0]) ||
        lines[0] === lines[0].toUpperCase();
      blocks.push({
        type: 'heading',
        level: isMajor ? 1 : 2,
        text: lines[0].replace(/:$/, '').trim(),
      });
      continue;
    }

    // 5. Handle multi-line chunks where lines might be individual list items or sub-paragraphs
    for (const line of lines) {
      const numMatch = line.match(/^(\d+[.)]|\([a-z0-9]+\)|[ivx]+\))\s+(.+)$/i);
      if (numMatch) {
        blocks.push({
          type: 'numbered_item',
          marker: numMatch[1],
          text: numMatch[2].trim(),
        });
        continue;
      }

      const bulletMatch = line.match(/^[-*•]\s+(.+)$/);
      if (bulletMatch) {
        blocks.push({
          type: 'bullet_item',
          text: bulletMatch[1].trim(),
        });
        continue;
      }

      const metaMatch = line.match(META_LABEL_RE);
      if (metaMatch) {
        const last = blocks[blocks.length - 1];
        if (last && last.type === 'meta_group') {
          last.rows.push({ label: metaMatch[1].trim(), value: metaMatch[2].trim() });
        } else {
          blocks.push({
            type: 'meta_group',
            rows: [{ label: metaMatch[1].trim(), value: metaMatch[2].trim() }],
          });
        }
        continue;
      }

      if (KNOWN_SECTION_TITLES_RE.test(line) && line.length <= 120) {
        blocks.push({
          type: 'heading',
          level: 2,
          text: line.replace(/:$/, '').trim(),
        });
        continue;
      }

      blocks.push({
        type: 'paragraph',
        text: line,
      });
    }
  }

  return blocks;
}
