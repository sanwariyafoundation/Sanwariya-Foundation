import fs from 'fs';
import { createRequire } from 'module';
import path from 'path';
import type PDFKit from 'pdfkit';
import type { CentralFoundationInfo } from './docsCatalog.ts';
import {
  BRAND_EMBLEM_PATH,
  BRAND_FULL_LOGO_PATH,
  DOC_PDFS_DIR,
  DOC_SOURCES_DIR,
  FONTS_DIR,
} from './paths.ts';

type PdfDocumentConstructor = new (options?: PDFKit.PDFDocumentOptions) => PDFKit.PDFDocument;
let cachedPdfDocCtor: Promise<PdfDocumentConstructor> | null = null;

async function loadPdfDocumentConstructor(): Promise<PdfDocumentConstructor> {
  if (!cachedPdfDocCtor) {
    cachedPdfDocCtor = (async () => {
      const baseDir = typeof __dirname !== 'undefined' ? __dirname : process.cwd();
      const standaloneCandidates = [
        path.resolve(process.cwd(), 'node_modules', 'pdfkit', 'js', 'pdfkit.standalone.js'),
        path.resolve(baseDir, '..', 'node_modules', 'pdfkit', 'js', 'pdfkit.standalone.js'),
        path.resolve(baseDir, '..', '..', 'node_modules', 'pdfkit', 'js', 'pdfkit.standalone.js'),
      ];
      for (const candidate of standaloneCandidates) {
        if (fs.existsSync(candidate)) {
          const req = createRequire(candidate);
          const loaded = req(candidate) as {
            default?: PdfDocumentConstructor;
          } & PdfDocumentConstructor;
          return typeof loaded.default === 'function' ? loaded.default : loaded;
        }
      }
      const mod = (await import('pdfkit')) as unknown as {
        default?: PdfDocumentConstructor;
      } & PdfDocumentConstructor;
      return typeof mod.default === 'function' ? mod.default : mod;
    })();
  }
  return cachedPdfDocCtor;
}

export { DOC_PDFS_DIR, DOC_SOURCES_DIR };

export interface PdfDocumentInput {
  docCode: string;
  title: string;
  version: string;
  status: string;
  updatedAt: string;
  markdownContent: string;
  useFullLogoHeader?: boolean;
}

const FONT_PATHS = {
  sans: path.join(FONTS_DIR, 'NotoSans-Regular.ttf'),
  sansBold: path.join(FONTS_DIR, 'NotoSans-Bold.ttf'),
  serifBold: path.join(FONTS_DIR, 'NotoSerif-SemiBold.ttf'),
  deva: path.join(FONTS_DIR, 'NotoSansDevanagari-Regular.ttf'),
  devaBold: path.join(FONTS_DIR, 'NotoSansDevanagari-Bold.ttf'),
};

function registerFonts(doc: PDFKit.PDFDocument): {
  hasNoto: boolean;
  hasDeva: boolean;
} {
  const hasNoto =
    fs.existsSync(FONT_PATHS.sans) &&
    fs.existsSync(FONT_PATHS.sansBold) &&
    fs.existsSync(FONT_PATHS.serifBold);
  const hasDeva =
    fs.existsSync(FONT_PATHS.deva) && fs.existsSync(FONT_PATHS.devaBold);

  if (hasNoto) {
    doc.registerFont('SF-Sans', fs.readFileSync(FONT_PATHS.sans));
    doc.registerFont('SF-SansBold', fs.readFileSync(FONT_PATHS.sansBold));
    doc.registerFont('SF-SerifBold', fs.readFileSync(FONT_PATHS.serifBold));
  }
  if (hasDeva) {
    doc.registerFont('SF-Deva', fs.readFileSync(FONT_PATHS.deva));
    doc.registerFont('SF-DevaBold', fs.readFileSync(FONT_PATHS.devaBold));
  }
  return { hasNoto, hasDeva };
}

interface TextSegment {
  text: string;
  bold: boolean;
  isDeva: boolean;
}

function splitMarkdownBoldAndScripts(input: string): TextSegment[] {
  const cleaned = input
    .replace(/`([^`]+)`/g, '$1')
    .replace(/(^|[^*])\*([^*]+)\*([^*]|$)/g, '$1$2$3');
  const tokens = cleaned.split(/(\*\*[^*]+\*\*)/g);
  const segments: TextSegment[] = [];

  for (const tok of tokens) {
    if (!tok) continue;
    const isBold = tok.startsWith('**') && tok.endsWith('**') && tok.length > 4;
    const raw = isBold ? tok.slice(2, -2) : tok;
    const scriptParts = raw.split(/([\u0900-\u097F]+(?:\s+[\u0900-\u097F]+)*)/g);
    for (const part of scriptParts) {
      if (!part) continue;
      const isDeva = /[\u0900-\u097F]/.test(part);
      segments.push({ text: part, bold: isBold, isDeva });
    }
  }
  return segments;
}

function drawRichText(
  doc: PDFKit.PDFDocument,
  text: string,
  fonts: { hasNoto: boolean; hasDeva: boolean },
  options: {
    x?: number;
    width?: number;
    fontSize?: number;
    color?: string;
    lineGap?: number;
    boldDefault?: boolean;
    serifHeading?: boolean;
  } = {}
): void {
  const fontSize = options.fontSize ?? 10;
  const color = options.color ?? '#242B27';
  const lineGap = options.lineGap ?? 3;
  const segs = splitMarkdownBoldAndScripts(text);
  if (segs.length === 0) {
    doc.moveDown(0.3);
    return;
  }

  doc.fillColor(color).fontSize(fontSize);

  segs.forEach((seg, idx) => {
    const isLast = idx === segs.length - 1;
    const isBold = seg.bold || Boolean(options.boldDefault);
    let fontName = isBold ? 'Helvetica-Bold' : 'Helvetica';
    if (seg.isDeva && fonts.hasDeva) {
      fontName = isBold ? 'SF-DevaBold' : 'SF-Deva';
    } else if (fonts.hasNoto) {
      if (options.serifHeading && !seg.isDeva) {
        fontName = 'SF-SerifBold';
      } else {
        fontName = isBold ? 'SF-SansBold' : 'SF-Sans';
      }
    }

    doc.font(fontName);
    const textOpts: PDFKit.Mixins.TextOptions = {
      width: options.width,
      lineGap,
      continued: !isLast,
    };
    if (idx === 0 && options.x !== undefined) {
      doc.text(seg.text, options.x, doc.y, textOpts);
    } else {
      doc.text(seg.text, textOpts);
    }
  });
}

function drawLogoMark(
  doc: PDFKit.PDFDocument,
  info: CentralFoundationInfo,
  x: number,
  y: number,
  fitW: number,
  fitH: number,
  preferFullLogo = false
): void {
  if (info.logo_url && info.logo_url.startsWith('/uploads/')) {
    const uploadsBase = path.resolve(process.cwd(), 'uploads');
    const candidate = path.resolve(process.cwd(), info.logo_url.replace(/^\/+/, ''));
    if (candidate.startsWith(uploadsBase + path.sep) && fs.existsSync(candidate)) {
      try {
        doc.image(fs.readFileSync(candidate), x, y, { fit: [fitW, fitH] });
        return;
      } catch {
        // Fallback to official brand PNG on disk
      }
    }
  }

  const officialPath = preferFullLogo ? BRAND_FULL_LOGO_PATH : BRAND_EMBLEM_PATH;
  const fallbackPath = preferFullLogo ? BRAND_EMBLEM_PATH : BRAND_FULL_LOGO_PATH;
  for (const assetPath of [officialPath, fallbackPath]) {
    if (fs.existsSync(assetPath)) {
      try {
        doc.image(fs.readFileSync(assetPath), x, y, { fit: [fitW, fitH], align: 'center', valign: 'center' });
        return;
      } catch {
        // Try next path or clean navy monogram box
      }
    }
  }

  // Minimal clean Deep Forest Green monogram only if asset files are unexpectedly missing
  doc.save();
  doc.roundedRect(x, y, fitW, fitH, 6).fill('#145C43');
  doc
    .font('Helvetica-Bold')
    .fontSize(Math.max(10, Math.round(fitH * 0.4)))
    .fillColor('#F8F6EF')
    .text('SF', x, y + fitH * 0.28, { width: fitW, align: 'center' });
  doc.restore();
}

function ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number): void {
  const maxY = doc.page.height - 72;
  if (doc.y + neededHeight > maxY) {
    doc.addPage();
    doc.y = 58;
  }
}

export async function buildDocumentPdfBuffer(
  input: PdfDocumentInput,
  info: CentralFoundationInfo
): Promise<Buffer> {
  const PDFDocument = await loadPdfDocumentConstructor();
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 52, bottom: 64, left: 52, right: 52 },
      bufferPages: true,
      info: {
        Title: `${input.docCode} - ${input.title}`,
        Author: info.org_name,
        Subject: `${input.title} (${input.docCode} v${input.version})`,
        Creator: `${info.org_name} Documentation System`,
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (c) => chunks.push(c));
    doc.on('error', reject);
    doc.on('end', () => resolve(Buffer.concat(chunks)));

    const fonts = registerFonts(doc);
    const pageW = doc.page.width;
    const contentW = pageW - 104;
    const isPublished = input.status === 'published';

    // PAGE 1 DOCUMENT HEADER
    const useFullLogo = Boolean(input.useFullLogoHeader || input.docCode === 'SAN-TPL-011');
    const logoFitW = useFullLogo ? 62 : 38;
    const logoFitH = useFullLogo ? 50 : 38;
    const textStartX = 52 + logoFitW + 12;

    drawLogoMark(doc, info, 52, 38, logoFitW, logoFitH, useFullLogo);
    doc
      .font(fonts.hasNoto ? 'SF-SerifBold' : 'Helvetica-Bold')
      .fontSize(14)
      .fillColor('#145C43')
      .text(info.org_name, textStartX, 40, { width: contentW - logoFitW - 150 });

    const headerSubParts: string[] = [];
    if (info.website_domain) headerSubParts.push(info.website_domain);
    if (info.contact_email) headerSubParts.push(info.contact_email);
    if (info.contact_phone) headerSubParts.push(info.contact_phone);
    doc
      .font(fonts.hasNoto ? 'SF-Sans' : 'Helvetica')
      .fontSize(8)
      .fillColor('#57534E')
      .text(
        headerSubParts.length > 0
          ? headerSubParts.join(' · ')
          : 'Together, We Can Make a Difference · Official Foundation Documentation',
        textStartX,
        58,
        { width: contentW - logoFitW - 146 }
      );

    // Top-right Document ID & Status Badge
    const badgeColor = isPublished ? '#145C43' : '#B45309';
    const badgeBg = isPublished ? '#E8F0E9' : '#FFFBEB';
    const badgeText = isPublished ? 'PUBLISHED' : 'UNPUBLISHED DRAFT';
    doc.save();
    doc.roundedRect(pageW - 182, 40, 130, 32, 4).fillAndStroke(badgeBg, badgeColor);
    doc
      .font(fonts.hasNoto ? 'SF-SansBold' : 'Helvetica-Bold')
      .fontSize(7.5)
      .fillColor(badgeColor)
      .text(input.docCode, pageW - 178, 45, { width: 122, align: 'center' });
    doc
      .fontSize(7)
      .text(badgeText, pageW - 178, 57, { width: 122, align: 'center' });
    doc.restore();

    // Dual-tone brand accent divider line (Deep Forest Green + Muted Gold)
    const dividerY = useFullLogo ? 94 : 86;
    doc.save();
    doc.rect(52, dividerY, contentW * 0.72, 1.5).fill('#145C43');
    doc.rect(52 + contentW * 0.72, dividerY, contentW * 0.28, 1.5).fill('#D6A84F');
    doc.restore();

    doc.y = dividerY + 12;

    // Document Title Banner
    drawRichText(doc, input.title, fonts, {
      x: 52,
      width: contentW,
      fontSize: 17,
      color: '#242B27',
      serifHeading: true,
      boldDefault: true,
      lineGap: 2,
    });
    doc.moveDown(0.25);
    doc
      .font(fonts.hasNoto ? 'SF-Sans' : 'Helvetica')
      .fontSize(8.5)
      .fillColor('#57534E')
      .text(
        `Document ID: ${input.docCode}   |   Version: ${input.version}   |   Last Updated: ${input.updatedAt.slice(0, 10)}   |   Status: ${input.status.replace(/_/g, ' ').toUpperCase()}`,
        52,
        doc.y,
        { width: contentW }
      );
    doc.moveDown(0.6);

    if (!isPublished) {
      doc.save();
      const boxY = doc.y;
      doc.roundedRect(52, boxY, contentW, 28, 4).fillAndStroke('#FFFBEB', '#F59E0B');
      doc
        .font(fonts.hasNoto ? 'SF-SansBold' : 'Helvetica-Bold')
        .fontSize(8)
        .fillColor('#92400E')
        .text(
          'NOTICE: This document is an unpublished draft pending administrator verification and/or qualified legal review.',
          60,
          boxY + 8,
          { width: contentW - 16 }
        );
      doc.restore();
      doc.y = boxY + 38;
    }

    // Parse & render Markdown Body
    const lines = input.markdownContent.replace(/\r\n/g, '\n').split('\n');
    let i = 0;
    while (i < lines.length) {
      const rawLine = lines[i];
      const line = rawLine.trim();

      if (!line) {
        doc.moveDown(0.35);
        i++;
        continue;
      }

      // Skip redundant top-level H1 if identical to doc title
      if (i === 0 && line.startsWith('# ')) {
        i++;
        continue;
      }

      // Horizontal Rule
      if (line === '---' || line === '***') {
        ensureSpace(doc, 14);
        doc
          .moveTo(52, doc.y + 4)
          .lineTo(pageW - 52, doc.y + 4)
          .lineWidth(0.6)
          .stroke('#D5DFD8');
        doc.y += 12;
        i++;
        continue;
      }

      // Table block
      if (line.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
        const tableLines: string[] = [];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          tableLines.push(lines[i].trim());
          i++;
        }
        const rows = tableLines
          .filter((tl) => !/^\|[\s:-]+\|/.test(tl))
          .map((tl) =>
            tl
              .replace(/^\|/, '')
              .replace(/\|$/, '')
              .split('|')
              .map((cell) => cell.trim())
          );

        if (rows.length > 0) {
          const colCount = Math.max(...rows.map((r) => r.length));
          const colW = contentW / colCount;

          rows.forEach((row, rIdx) => {
            const isHeader = rIdx === 0;
            const estHeight = Math.max(
              24,
              Math.max(...row.map((c) => Math.ceil((c.length * 5) / Math.max(40, colW - 12)) * 13)) + 10
            );
            ensureSpace(doc, estHeight + 6);
            const startY = doc.y;

            if (isHeader) {
              doc.save();
              doc.rect(52, startY, contentW, estHeight).fill('#E8F0E9');
              doc.restore();
            }

            row.forEach((cell, cIdx) => {
              const cx = 52 + cIdx * colW;
              doc.save();
              doc.rect(cx, startY, colW, estHeight).lineWidth(0.5).stroke('#D5DFD8');
              doc.restore();

              doc.y = startY + 6;
              drawRichText(doc, cell, fonts, {
                x: cx + 6,
                width: colW - 12,
                fontSize: 8.5,
                color: '#242B27',
                boldDefault: isHeader,
                lineGap: 2,
              });
            });
            doc.y = startY + estHeight;
          });
          doc.moveDown(0.5);
        }
        continue;
      }

      // Headings
      if (line.startsWith('# ')) {
        ensureSpace(doc, 38);
        doc.moveDown(0.35);
        drawRichText(doc, line.slice(2).trim(), fonts, {
          x: 52,
          width: contentW,
          fontSize: 14,
          color: '#145C43',
          serifHeading: true,
          boldDefault: true,
          lineGap: 2,
        });
        doc.moveDown(0.25);
        i++;
        continue;
      }

      if (line.startsWith('## ')) {
        ensureSpace(doc, 34);
        doc.moveDown(0.35);
        drawRichText(doc, line.slice(3).trim(), fonts, {
          x: 52,
          width: contentW,
          fontSize: 11.5,
          color: '#145C43',
          serifHeading: true,
          boldDefault: true,
          lineGap: 2,
        });
        doc.moveDown(0.15);
        i++;
        continue;
      }

      if (line.startsWith('### ')) {
        ensureSpace(doc, 28);
        doc.moveDown(0.2);
        drawRichText(doc, line.slice(4).trim(), fonts, {
          x: 52,
          width: contentW,
          fontSize: 10.2,
          color: '#242B27',
          boldDefault: true,
          lineGap: 2,
        });
        doc.moveDown(0.1);
        i++;
        continue;
      }

      // Checkbox List item
      if (line.startsWith('- [ ] ') || line.startsWith('- [x] ')) {
        ensureSpace(doc, 18);
        const checked = line.startsWith('- [x] ');
        const boxY = doc.y + 2;
        doc.save();
        doc.rect(58, boxY, 8, 8).lineWidth(0.8).stroke('#57534E');
        if (checked) {
          doc.moveTo(60, boxY + 4).lineTo(62, boxY + 6).lineTo(65, boxY + 2).stroke('#145C43');
        }
        doc.restore();
        drawRichText(doc, line.slice(6).trim(), fonts, {
          x: 72,
          width: contentW - 20,
          fontSize: 9.5,
          color: '#242B27',
          lineGap: 2.5,
        });
        doc.moveDown(0.15);
        i++;
        continue;
      }

      // Bullet List item
      if (line.startsWith('- ') || line.startsWith('* ')) {
        ensureSpace(doc, 18);
        doc.save();
        doc.circle(60, doc.y + 5, 1.8).fill('#145C43');
        doc.restore();
        drawRichText(doc, line.slice(2).trim(), fonts, {
          x: 69,
          width: contentW - 17,
          fontSize: 9.5,
          color: '#242B27',
          lineGap: 2.5,
        });
        doc.moveDown(0.15);
        i++;
        continue;
      }

      // Numbered List item
      const numMatch = line.match(/^(\d+\.)\s+(.*)$/);
      if (numMatch) {
        ensureSpace(doc, 18);
        const curY = doc.y;
        doc
          .font(fonts.hasNoto ? 'SF-SansBold' : 'Helvetica-Bold')
          .fontSize(9.5)
          .fillColor('#145C43')
          .text(numMatch[1], 54, curY, { width: 18 });
        doc.y = curY;
        drawRichText(doc, numMatch[2], fonts, {
          x: 72,
          width: contentW - 20,
          fontSize: 9.5,
          color: '#242B27',
          lineGap: 2.5,
        });
        doc.moveDown(0.15);
        i++;
        continue;
      }

      // Normal Paragraph
      ensureSpace(doc, 22);
      drawRichText(doc, line, fonts, {
        x: 52,
        width: contentW,
        fontSize: 9.8,
        color: '#242B27',
        lineGap: 3,
      });
      doc.moveDown(0.2);
      i++;
    }

    // Add consistent branded footers with accurate page numbers across all pages
    const range = doc.bufferedPageRange();
    const totalPages = range.count;
    for (let p = 0; p < totalPages; p++) {
      doc.switchToPage(range.start + p);
      const footerY = doc.page.height - 46;
      doc.save();
      doc
        .moveTo(52, footerY - 6)
        .lineTo(pageW - 52, footerY - 6)
        .lineWidth(0.6)
        .stroke('#DDE5DF');

      doc
        .font(fonts.hasNoto ? 'SF-Sans' : 'Helvetica')
        .fontSize(7.5)
        .fillColor('#57534E')
        .text(
          `${info.org_name}  |  ${input.title} (${input.docCode} v${input.version})  |  Updated: ${input.updatedAt.slice(0, 10)}`,
          52,
          footerY,
          { width: contentW - 95, lineBreak: false }
        );

      const rightLabel = `${info.website_domain ? `${info.website_domain}  ·  ` : ''}Page ${p + 1} of ${totalPages}`;
      doc.text(rightLabel, pageW - 220, footerY, {
        width: 168,
        align: 'right',
        lineBreak: false,
      });
      doc.restore();
    }

    doc.end();
  });
}

function twoDigitToWords(num: number): string {
  const ones = [
    '', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
    'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen',
    'Seventeen', 'Eighteen', 'Nineteen',
  ];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  if (num < 20) return ones[num];
  return `${tens[Math.floor(num / 10)]}${num % 10 ? ` ${ones[num % 10]}` : ''}`;
}

function integerToIndianWords(n: number): string {
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  const crore = Math.floor(n / 10000000);
  const lakh = Math.floor((n % 10000000) / 100000);
  const thousand = Math.floor((n % 100000) / 1000);
  const hundred = Math.floor((n % 1000) / 100);
  const rest = n % 100;

  if (crore > 0) parts.push(`${crore >= 100 ? integerToIndianWords(crore) : twoDigitToWords(crore)} Crore`);
  if (lakh > 0) parts.push(`${twoDigitToWords(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${twoDigitToWords(thousand)} Thousand`);
  if (hundred > 0) parts.push(`${twoDigitToWords(hundred)} Hundred`);
  if (rest > 0) parts.push(twoDigitToWords(rest));
  return parts.join(' ').trim();
}

export function numberToIndianRupeesWords(amountPaise: number): string {
  const safePaise = Math.max(0, Math.round(amountPaise));
  const rupees = Math.floor(safePaise / 100);
  const paise = safePaise % 100;
  const rupeePart = `Rupees ${integerToIndianWords(rupees)}`;
  if (paise === 0) return `${rupeePart} Only`;
  return `${rupeePart} and ${twoDigitToWords(paise)} Paise Only`;
}

export function generateDonationReceiptPdfBuffer(
  record: {
    receiptNumber: string;
    donorName: string;
    donorAddress?: string;
    amountPaise: number;
    campaignTitle: string;
    transactionRef: string;
    paymentMethod: string;
    donationDate: string;
    verificationStatus: string;
  },
  info: CentralFoundationInfo
): Promise<Buffer> {
  const inrFormatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(record.amountPaise / 100);
  const amountWords = numberToIndianRupeesWords(record.amountPaise);

  const taxDisclosure = info.tax_exemption_verified
    ? `Section 80G Status: Verified (${info.status_80g}). ${info.tax_exemption_note}`
    : `${info.tax_exemption_note} (This receipt acknowledges a verified contribution and does not automatically claim Section 80G tax deduction.)`;

  const markdown = `# DONATION RECEIPT
**Organisation:** ${info.org_name}  
**Registration Summary:** ${info.legal_registration_summary || info.registration_number || '[Registration details pending verification]'}  
**Official Website:** ${info.website_domain || '[Pending configuration]'}  
**Contact:** ${info.contact_email || '[Email pending]'} ${info.contact_phone ? `| ${info.contact_phone}` : ''}

---

## Verified Contribution Details

| Receipt Field | Recorded Value |
|---|---|
| **Receipt Number** | ${record.receiptNumber} |
| **Verification Status** | ${record.verificationStatus || 'Verified'} |
| **Donation Date & Time** | ${record.donationDate} |
| **Donor Name** | ${record.donorName} |
${record.donorAddress ? `| **Donor Address** | ${record.donorAddress} |\n` : ''}| **Verified Amount** | ${inrFormatted} |
| **Amount in Words** | ${amountWords} |
| **Campaign / Designated Fund** | ${record.campaignTitle} |
| **Transaction Reference** | ${record.transactionRef} |
| **Payment Method** | ${record.paymentMethod} |

---

## Statutory & Acknowledgement Note
${taxDisclosure}

**Authorised Signatory:** ${info.authorised_signatory || 'Foundation Treasurer / Authorised Signatory'} (${info.org_name})  
**Registered Office:** ${info.office_address || '[Pending administrator configuration]'}  
Verify this receipt anytime at ${info.website_domain ? `${info.website_domain}/verify-receipt` : '/verify-receipt'}.
`;

  return buildDocumentPdfBuffer(
    {
      docCode: record.receiptNumber,
      title: 'DONATION RECEIPT',
      version: '1.0',
      status: 'published',
      updatedAt: record.donationDate || new Date().toISOString(),
      markdownContent: markdown,
      useFullLogoHeader: true,
    },
    info
  );
}

export function writeEditableSourceFile(docCode: string, markdown: string): string {
  const safeCode = docCode.replace(/[^A-Za-z0-9_-]/g, '');
  const target = path.resolve(DOC_SOURCES_DIR, `${safeCode}.md`);
  if (!target.startsWith(DOC_SOURCES_DIR + path.sep)) {
    throw new Error('Invalid source document path.');
  }
  fs.writeFileSync(target, markdown, 'utf8');
  return target;
}

export function writePdfFileOnDisk(docCode: string, buffer: Buffer): string {
  const safeCode = docCode.replace(/[^A-Za-z0-9_-]/g, '');
  const target = path.resolve(DOC_PDFS_DIR, `${safeCode}.pdf`);
  if (!target.startsWith(DOC_PDFS_DIR + path.sep)) {
    throw new Error('Invalid PDF path.');
  }
  fs.writeFileSync(target, buffer);
  return target;
}
