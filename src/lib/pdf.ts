import { jsPDF } from 'jspdf';

interface PdfSection {
  heading: string;
  body: string;
}

const PAGE_W = 1240;
const PAGE_H = 1754; // A4 aspect at ~150 DPI
const MARGIN_X = 88;
const MARGIN_TOP = 92;
const MARGIN_BOTTOM = 110;
const CONTENT_W = PAGE_W - MARGIN_X * 2;

const BODY_FONT = `'DM Sans', 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif`;
const DISPLAY_FONT = `'Plus Jakarta Sans', 'Noto Sans Sinhala', 'Noto Sans Tamil', sans-serif`;

function wrapParagraph(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const rawLines = text.split('\n');
  const wrapped: string[] = [];

  for (const raw of rawLines) {
    if (!raw.trim()) {
      wrapped.push('');
      continue;
    }
    const words = raw.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) wrapped.push(current);
        if (ctx.measureText(word).width <= maxWidth) {
          current = word;
        } else {
          // Fallback character wrap for ultra-long tokens
          let chunk = '';
          for (const ch of Array.from(word)) {
            if (ctx.measureText(chunk + ch).width > maxWidth) {
              wrapped.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) wrapped.push(current);
  }
  return wrapped;
}

function createCanvasPage(title: string, subtitle: string, pageNum: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  y: number;
} {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Header strip
  ctx.fillStyle = '#09090B';
  ctx.font = `700 22px ${DISPLAY_FONT}`;
  ctx.fillText('NEETHI', MARGIN_X, MARGIN_TOP);

  ctx.fillStyle = '#52525B';
  ctx.font = `500 18px ${BODY_FONT}`;
  ctx.fillText(subtitle, MARGIN_X, MARGIN_TOP + 28);

  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, MARGIN_TOP + 46);
  ctx.lineTo(PAGE_W - MARGIN_X, MARGIN_TOP + 46);
  ctx.stroke();

  let startY = MARGIN_TOP + 86;
  if (pageNum === 1 && title) {
    ctx.fillStyle = '#09090B';
    ctx.font = `700 30px ${DISPLAY_FONT}`;
    const titleLines = wrapParagraph(ctx, title, CONTENT_W);
    for (const line of titleLines) {
      ctx.fillText(line, MARGIN_X, startY);
      startY += 38;
    }
    startY += 16;
  }

  // Footer disclaimer
  ctx.strokeStyle = '#E4E4E7';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, PAGE_H - 72);
  ctx.lineTo(PAGE_W - MARGIN_X, PAGE_H - 72);
  ctx.stroke();

  ctx.fillStyle = '#71717A';
  ctx.font = `400 16px ${BODY_FONT}`;
  ctx.fillText(
    `Legal information, not legal advice — Neethi Citizen Copy · Page ${pageNum}`,
    MARGIN_X,
    PAGE_H - 42
  );

  return { canvas, ctx, y: startY };
}

export async function downloadTrilingualPdf(params: {
  fileName: string;
  title: string;
  subtitle: string;
  sections: PdfSection[];
}) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const pages: HTMLCanvasElement[] = [];
  let pageNum = 1;
  let current = createCanvasPage(params.title, params.subtitle, pageNum);

  const ensureSpace = (needed: number) => {
    if (current.y + needed > PAGE_H - MARGIN_BOTTOM) {
      pages.push(current.canvas);
      pageNum += 1;
      current = createCanvasPage(params.title, params.subtitle, pageNum);
    }
  };

  for (const section of params.sections) {
    if (section.heading) {
      ensureSpace(64);
      current.ctx.fillStyle = '#09090B';
      current.ctx.font = `700 22px ${DISPLAY_FONT}`;
      const headLines = wrapParagraph(current.ctx, section.heading, CONTENT_W);
      for (const hLine of headLines) {
        ensureSpace(32);
        current.ctx.fillText(hLine, MARGIN_X, current.y);
        current.y += 30;
      }
      current.y += 8;
    }

    current.ctx.fillStyle = '#18181B';
    current.ctx.font = `400 20px ${BODY_FONT}`;
    const bodyLines = wrapParagraph(current.ctx, section.body, CONTENT_W);
    for (const line of bodyLines) {
      ensureSpace(30);
      if (line) {
        current.ctx.fillText(line, MARGIN_X, current.y);
      }
      current.y += 28;
    }
    current.y += 24;
  }

  pages.push(current.canvas);

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();

  pages.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.92);
    pdf.addImage(imgData, 'JPEG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const cleanName = params.fileName.endsWith('.pdf') ? params.fileName : `${params.fileName}.pdf`;
  pdf.save(cleanName);
}

export async function downloadComplaintPackPdf(params: {
  trackingRef: string;
  areaName: string;
  docs: Array<{ title: string; content: string }>;
}) {
  await downloadTrilingualPdf({
    fileName: `${params.trackingRef}-neethi-document-pack.pdf`,
    title: `${params.trackingRef} — Complete Complaint Document Pack`,
    subtitle: `${params.areaName} · Generated ${new Date().toISOString().slice(0, 10)}`,
    sections: params.docs.map((d) => ({
      heading: d.title,
      body: d.content,
    })),
  });
}

export async function downloadCaseSummaryPdf(params: {
  trackingRef: string;
  title: string;
  areaName: string;
  pathwayMode: string;
  status: string;
  authority: string;
  enquiryText: string;
  milestones: Array<{ label: string; note: string; timestamp: string }>;
  outcomeNotes: string;
  rating?: number | null;
}) {
  const milestoneText =
    params.milestones.length > 0
      ? params.milestones
          .map(
            (m, i) =>
              `${i + 1}. ${m.label} (${m.timestamp.slice(0, 10)})\n   ${m.note || 'Logged'}`
          )
          .join('\n')
      : 'No milestones recorded.';

  await downloadTrilingualPdf({
    fileName: `${params.trackingRef}-case-summary.pdf`,
    title: `${params.trackingRef} — Complaint Case Summary`,
    subtitle: `${params.areaName} · Pathway: ${params.pathwayMode.toUpperCase()} · Status: ${params.status.toUpperCase()}`,
    sections: [
      {
        heading: 'Matter Overview',
        body: `Title: ${params.title}\nPrimary Authority / Forum: ${params.authority}\nApp Rating: ${params.rating ? `${params.rating} / 5 Stars` : 'Pending'}`,
      },
      {
        heading: 'Original Enquiry Summary',
        body: params.enquiryText,
      },
      {
        heading: 'Timeline & Claim Milestones',
        body: milestoneText,
      },
      {
        heading: 'Outcome Notes',
        body: params.outcomeNotes || 'Completed and archived in Neethi Public Tier.',
      },
    ],
  });
}
