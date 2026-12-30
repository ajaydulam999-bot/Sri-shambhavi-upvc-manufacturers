import { jsPDF } from 'jspdf';
import { BRAND_LOGO_CROP, BRAND_LOGO_PATH } from '../components/BrandLogo';
import {
  getMatchedHardwareItems,
  loadHardwareImageDataUrl,
  type HardwareCatalogItem,
} from './hardwareCatalog';
import {
  getGlassFinish,
  getProfileFinish,
  loadMaterialImageDataUrl,
  type GlassFinishItem,
  type ProfileFinishItem,
} from './materialCatalog';
import {
  DEFAULT_COMPANY_SETTINGS,
  DEFAULT_HARDWARE,
  DEFAULT_WARRANTY,
  HARDWARE_COMPONENTS,
  computePaymentSummary,
  computeQuotationSummary,
  formatDimensions,
  generateInvoiceNumber,
  getFrameMeta,
  getGlassMeta,
  getSeriesMeta,
  getWindowMeta,
  mmToFt,
  numberToIndianWords,
  todayISO,
  type CompanySettings,
  type PaymentRecord,
  type QuotationHeader,
  type QuotationItem,
} from '../types';

function formatPdfINR(amount: number): string {
  const num = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(
    Math.round(amount || 0)
  );
  return `Rs. ${num}`;
}

function formatPdfNum(amount: number, decimals = 0): string {
  return new Intl.NumberFormat('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function cleanPdfText(value: string): string {
  return String(value || '')
    .replace(/\u20B9/g, 'Rs. ')
    .replace(/\u2022/g, '-')
    .replace(/\u00B7/g, ' | ')
    .replace(/\u00D7/g, 'x')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[^\x20-\x7E\n]/g, '');
}

async function loadCroppedLogoDataUrl(): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.crossOrigin = 'anonymous';
      i.onload = () => resolve(i);
      i.onerror = (e) => reject(e);
      i.src = BRAND_LOGO_PATH;
    });
    const outW = 360;
    const outH = Math.round(outW * (BRAND_LOGO_CROP.sh / BRAND_LOGO_CROP.sw));
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outW, outH);
    ctx.drawImage(
      img,
      BRAND_LOGO_CROP.sx,
      BRAND_LOGO_CROP.sy,
      BRAND_LOGO_CROP.sw,
      BRAND_LOGO_CROP.sh,
      0,
      0,
      outW,
      outH
    );
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function savePdfDocument(doc: jsPDF, filename: string): void {
  const safeName = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  const pdfBlob = new Blob([doc.output('arraybuffer')], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(pdfBlob);
  try {
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = safeName;
    link.rel = 'noopener noreferrer';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    window.setTimeout(() => {
      link.remove();
      URL.revokeObjectURL(blobUrl);
    }, 60000);
  } catch {
    URL.revokeObjectURL(blobUrl);
    doc.save(safeName);
  }
}

async function svgElementToPngDataUrl(
  svgEl: SVGSVGElement | null
): Promise<{ dataUrl: string; aspect: number } | null> {
  if (!svgEl) return null;
  try {
    const clone = svgEl.cloneNode(true) as SVGSVGElement;
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const vb = (clone.getAttribute('viewBox') || '0 0 420 340').split(/\s+/).map(Number);
    const w = vb[2] || 420;
    const h = vb[3] || 340;
    const scale = 2.6;
    clone.setAttribute('width', String(Math.round(w * scale)));
    clone.setAttribute('height', String(Math.round(h * scale)));

    const serialized = new XMLSerializer().serializeToString(clone);
    const svgBlob = new Blob([serialized], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = (e) => reject(e);
      i.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      URL.revokeObjectURL(url);
      return null;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);
    return { dataUrl: canvas.toDataURL('image/png'), aspect: w / h };
  } catch {
    return null;
  }
}

export function getFilledHardwareEntries(settings: CompanySettings) {
  const hw = settings.hardware ?? DEFAULT_HARDWARE;
  return HARDWARE_COMPONENTS.map((comp) => ({
    ...comp,
    entry: hw[comp.key] ?? { brand: '', grade: '', spec: '' },
  })).filter(
    ({ entry }) =>
      entry.brand.trim().length > 0 ||
      entry.grade.trim().length > 0 ||
      entry.spec.trim().length > 0
  );
}

export interface PdfGenerationOptions {
  quote: QuotationHeader;
  items: QuotationItem[];
  settings: CompanySettings;
  includeCoverLetter?: boolean;
  includeWarrantyPage: boolean;
  includeHardwarePage: boolean;
  svgContainer: HTMLElement | null;
}

export async function downloadQuotationPdf({
  quote,
  items,
  settings,
  includeCoverLetter = true,
  includeWarrantyPage,
  includeHardwarePage,
  svgContainer,
}: PdfGenerationOptions): Promise<string> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 10;
  const contentW = pageW - margin * 2;
  const bodyBottomY = pageH - 16;

  // Brand palette extracted directly from Sri Shambhavi logo
  const brandNavy: [number, number, number] = [0, 51, 113]; // #003371
  const accentGold: [number, number, number] = [176, 142, 77]; // #B08E4D
  const bandTint: [number, number, number] = [230, 237, 245]; // #E6EDF5 (reference card section headers)
  const labelTint: [number, number, number] = [247, 249, 252]; // #F7F9FC
  const borderDark: [number, number, number] = [51, 65, 85]; // crisp card outer frame
  const borderLight: [number, number, number] = [203, 213, 225];
  const slateDark: [number, number, number] = [15, 23, 42];
  const slateMid: [number, number, number] = [71, 85, 105];

  const warranty = settings.warranty ?? DEFAULT_WARRANTY;
  const bank = settings.bankDetails;
  const hasBankDetails = Boolean(
    bank &&
      (bank.accountName.trim() ||
        bank.accountNumber.trim() ||
        bank.bankName.trim() ||
        bank.ifsc.trim() ||
        bank.branch.trim())
  );

  const filledHardware = getFilledHardwareEntries(settings);
  const itemHardwareNotes = items
    .filter((i) => i.hardwareSpec && i.hardwareSpec.trim().length > 0)
    .map((i) => ({ code: i.code, location: i.location, spec: i.hardwareSpec.trim() }));

  const summary = computeQuotationSummary(
    items,
    quote.discountPercent,
    quote.gstPercent,
    quote.installationCharge,
    quote.transportCharge
  );
  const avgPerSqFtExclGst =
    summary.totalAreaSqFt > 0 ? summary.afterDiscount / summary.totalAreaSqFt : 0;

  // Deduplicate 3D hardware catalog items actually used across this quotation
  const usedHardwareCatalog = Array.from(
    items.reduce((map, it) => {
      for (const hw of getMatchedHardwareItems(it.hardwareSpec)) {
        const existing = map.get(hw.id);
        if (existing) {
          if (!existing.codes.includes(it.code)) existing.codes.push(it.code);
        } else {
          map.set(hw.id, { item: hw, codes: [it.code] });
        }
      }
      return map;
    }, new Map<string, { item: HardwareCatalogItem; codes: string[] }>())
  ).map(([, v]) => v);

  // Deduplicate ProMax profile finishes actually used across this quotation
  const usedProfileFinishes = Array.from(
    items.reduce((map, it) => {
      const pf = getProfileFinish(it.frameColor);
      const existing = map.get(pf.id);
      if (existing) {
        if (!existing.codes.includes(it.code)) existing.codes.push(it.code);
      } else {
        map.set(pf.id, { item: pf, codes: [it.code] });
      }
      return map;
    }, new Map<string, { item: ProfileFinishItem; codes: string[] }>())
  ).map(([, v]) => v);

  // Deduplicate 3D glass finishes actually used across this quotation
  const usedGlassFinishes = Array.from(
    items.reduce((map, it) => {
      const gf = getGlassFinish(it.glassType);
      const existing = map.get(gf.id);
      if (existing) {
        if (!existing.codes.includes(it.code)) existing.codes.push(it.code);
      } else {
        map.set(gf.id, { item: gf, codes: [it.code] });
      }
      return map;
    }, new Map<string, { item: GlassFinishItem; codes: string[] }>())
  ).map(([, v]) => v);

  const shouldRenderVisualPage =
    includeHardwarePage &&
    (usedProfileFinishes.length > 0 ||
      usedGlassFinishes.length > 0 ||
      filledHardware.length > 0 ||
      itemHardwareNotes.length > 0 ||
      usedHardwareCatalog.length > 0);

  // Load cropped logo + all SVG window elevations + used 3D material & hardware images
  const logoPromise = loadCroppedLogoDataUrl();
  const hardwareImages: Record<string, string | null> = {};
  const profileImages: Record<string, string | null> = {};
  const glassImages: Record<string, string | null> = {};
  const hwImagesPromise = Promise.all([
    ...usedHardwareCatalog.map(async ({ item: hw }) => {
      hardwareImages[hw.id] = await loadHardwareImageDataUrl(hw.imageUrl);
    }),
    ...usedProfileFinishes.map(async ({ item: pf }) => {
      profileImages[pf.id] = await loadMaterialImageDataUrl(pf.imageUrl);
    }),
    ...usedGlassFinishes.map(async ({ item: gf }) => {
      glassImages[gf.id] = await loadMaterialImageDataUrl(gf.imageUrl);
    }),
  ]);
  const svgImages: Record<string, { dataUrl: string; aspect: number } | null> = {};
  if (svgContainer) {
    for (const item of items) {
      const el = svgContainer.querySelector(
        `[data-window-svg="${item.id}"] svg`
      ) as SVGSVGElement | null;
      svgImages[item.id] = await svgElementToPngDataUrl(el);
    }
  }
  const [logoDataUrl] = await Promise.all([logoPromise, hwImagesPromise]);
  const logoAspect = BRAND_LOGO_CROP.sw / BRAND_LOGO_CROP.sh;

  const refLeftText = cleanPdfText(
    [
      `Prepared for: ${quote.customerName || 'Valued Customer'}`,
      quote.customerPhone ? quote.customerPhone : '',
    ]
      .filter(Boolean)
      .join('  |  ')
  );
  const refRightText = cleanPdfText(`${quote.quoteNumber}  |  ${quote.quoteDate}`);

  // Running letterhead + gold rule + quote reference bar (returns Y where body begins)
  const drawRunningHeader = (): number => {
    const headerTop = 7;
    const logoH = 20;
    const logoW = logoH * logoAspect;
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', margin, headerTop, logoW, logoH);
      } catch {
        doc.setFont('times', 'bold');
        doc.setFontSize(14);
        doc.setTextColor(...brandNavy);
        doc.text(cleanPdfText(settings.companyName), margin, headerTop + 10);
      }
    } else {
      doc.setFont('times', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(...brandNavy);
      doc.text(cleanPdfText(settings.companyName), margin, headerTop + 10);
    }

    // Right company contact block (matching reference PDF)
    const rightX = pageW - margin;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(...brandNavy);
    doc.text(cleanPdfText(settings.companyName.toUpperCase()), rightX, headerTop + 3.2, {
      align: 'right',
    });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(...slateDark);
    const addrLines = doc.splitTextToSize(cleanPdfText(settings.address), 88);
    doc.text(addrLines, rightX, headerTop + 6.9, { align: 'right' });
    let ry = headerTop + 6.9 + addrLines.length * 3.1;
    if (settings.phone) {
      doc.text(cleanPdfText(`Contact No. : ${settings.phone}`), rightX, ry, { align: 'right' });
      ry += 3.1;
    }
    if (settings.email) {
      doc.text(cleanPdfText(`Email : ${settings.email}`), rightX, ry, { align: 'right' });
      ry += 3.1;
    }
    if (settings.gstin) {
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...brandNavy);
      doc.text(cleanPdfText(`GSTIN : ${settings.gstin}`), rightX, ry, { align: 'right' });
      ry += 3.1;
    }

    const lineY = Math.max(headerTop + logoH + 2, ry + 1.5);
    doc.setDrawColor(...accentGold);
    doc.setLineWidth(0.7);
    doc.line(margin, lineY, pageW - margin, lineY);

    // Balanced left/right executive reference bar under gold divider
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, lineY + 0.4, contentW, 6.4, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...brandNavy);
    const leftClipped = doc.splitTextToSize(refLeftText, contentW * 0.65)[0] || refLeftText;
    doc.text(leftClipped, margin + 2.5, lineY + 4.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.0);
    doc.setTextColor(...slateDark);
    doc.text(refRightText, pageW - margin - 2.5, lineY + 4.6, { align: 'right' });

    const bottomLineY = lineY + 6.8;
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.25);
    doc.line(margin, bottomLineY, pageW - margin, bottomLineY);
    return bottomLineY + 3.5;
  };

  const drawFooter = (pageNum: number, totalPages: number) => {
    doc.setDrawColor(...borderDark);
    doc.setLineWidth(0.35);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...slateDark);
    doc.text(`${pageNum} of ${totalPages}`, margin, pageH - 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...slateMid);
    doc.text(
      cleanPdfText(`${settings.companyName}${settings.email ? `  |  ${settings.email}` : ''}`),
      pageW - margin,
      pageH - 7.5,
      { align: 'right' }
    );
  };

  let started = false;
  const startNewPage = (): number => {
    if (!started) {
      started = true;
    } else {
      doc.addPage();
    }
    return drawRunningHeader();
  };

  // ---------------- PAGE 1: OPTIONAL EXECUTIVE COVER LETTER ----------------
  if (includeCoverLetter) {
    let y = startNewPage() + 4;

    // Executive "Prepared For" Client Card (left: serif name & site; right: mobile & reference rows)
    const metaRows: [string, string, boolean][] = [];
    if (quote.customerPhone) metaRows.push(['MOBILE', quote.customerPhone, true]);
    if (quote.customerEmail) metaRows.push(['EMAIL', quote.customerEmail, false]);
    metaRows.push(['QUOTE NO.', quote.quoteNumber, false]);
    metaRows.push(['DATE', quote.quoteDate, false]);
    metaRows.push(['VALIDITY', `${quote.validityDays} Days`, false]);

    const leftCardW = contentW * 0.56;
    const rightCardX = margin + leftCardW;
    const rightCardW = contentW - leftCardW;
    const rowStep = 7.2;

    const addrLines = quote.customerAddress
      ? doc.splitTextToSize(cleanPdfText(quote.customerAddress), leftCardW - 12)
      : [];
    const nameLines = doc.splitTextToSize(
      cleanPdfText(quote.customerName || 'Valued Customer'),
      leftCardW - 12
    );
    const leftNeedH =
      15 +
      nameLines.slice(0, 2).length * 6.5 +
      (quote.siteName ? 5 : 0) +
      addrLines.slice(0, 3).length * 3.8;
    const cardHeight = Math.max(metaRows.length * rowStep, leftNeedH, 32);

    // Card backgrounds & hairline outer border
    doc.setFillColor(248, 250, 252);
    doc.rect(margin, y, leftCardW, cardHeight, 'F');
    doc.setFillColor(255, 255, 255);
    doc.rect(rightCardX, y, rightCardW, cardHeight, 'F');
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.3);
    doc.rect(margin, y, contentW, cardHeight);
    doc.line(rightCardX, y, rightCardX, y + cardHeight);

    // Full-width brushed gold top rule
    doc.setFillColor(...accentGold);
    doc.rect(margin, y, contentW, 0.9, 'F');

    // Left column: Prepared For kicker + display serif customer name + short gold rule + site/address
    let ly = y + 7.2;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.8);
    doc.setTextColor(153, 121, 61);
    doc.text('PREPARED FOR', margin + 6, ly);
    ly += 7.2;

    doc.setFont('times', 'bold');
    doc.setFontSize(17.5);
    doc.setTextColor(...brandNavy);
    doc.text(nameLines.slice(0, 2), margin + 6, ly);
    ly += nameLines.slice(0, 2).length * 6.4 - 2.6;

    doc.setDrawColor(...accentGold);
    doc.setLineWidth(0.4);
    doc.line(margin + 6, ly, margin + 20, ly);
    ly += 4.6;

    if (quote.siteName) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...slateDark);
      doc.text(
        doc.splitTextToSize(cleanPdfText(quote.siteName), leftCardW - 12)[0] || '',
        margin + 6,
        ly
      );
      ly += 4.4;
    }
    if (addrLines.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor(...slateMid);
      doc.text(addrLines.slice(0, 3), margin + 6, ly);
    }

    // Right column: structured Mobile / Email / Quote No. / Date / Validity rows
    const actualRowStep = cardHeight / metaRows.length;
    metaRows.forEach(([label, val, highlight], idx) => {
      const ryTop = y + idx * actualRowStep;
      if (idx > 0) {
        doc.setDrawColor(241, 245, 249);
        doc.setLineWidth(0.25);
        doc.line(rightCardX, ryTop, rightCardX + rightCardW, ryTop);
      }
      const midY = ryTop + actualRowStep / 2 + 1.1;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.6);
      doc.setTextColor(...slateMid);
      doc.text(label, rightCardX + 4.5, midY);

      doc.setFont('helvetica', highlight ? 'bold' : idx <= 2 ? 'bold' : 'normal');
      doc.setFontSize(highlight ? 9.4 : 7.6);
      doc.setTextColor(...(highlight ? brandNavy : slateDark));
      const maxValW = rightCardW - 26;
      const clippedVal = doc.splitTextToSize(cleanPdfText(val), maxValW)[0] || cleanPdfText(val);
      doc.text(clippedVal, rightCardX + rightCardW - 4.5, midY, { align: 'right' });
    });

    y += cardHeight + 13;
    const letterText = (settings.coverLetter || DEFAULT_COMPANY_SETTINGS.coverLetter).trim();
    const paragraphs = letterText.split(/\n\s*\n/);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.2);
    doc.setTextColor(...slateDark);
    for (const para of paragraphs) {
      const lines = doc.splitTextToSize(cleanPdfText(para), contentW);
      doc.text(lines, margin, y);
      y += lines.length * 4.8 + 4.5;
    }

    // Compact quotation snapshot strip (no fake client logos)
    y = Math.max(y + 10, 210);
    if (y + 24 < bodyBottomY) {
      const boxW = (contentW - 6) / 3;
      const metrics: [string, string, boolean][] = [
        ['DESIGNS / TOTAL UNITS', `${summary.totalItems} / ${summary.totalQty} Pcs`, false],
        ['TOTAL AREA', `${summary.totalAreaSqFt.toFixed(2)} Sq.Ft.`, false],
        ['QUOTATION VALIDITY', `${quote.validityDays} Days`, true],
      ];
      const lightBlueText: [number, number, number] = [219, 234, 254];
      const pureWhite: [number, number, number] = [255, 255, 255];
      metrics.forEach(([label, val, highlight], idx) => {
        const bx = margin + idx * (boxW + 3);
        doc.setFillColor(...(highlight ? brandNavy : labelTint));
        doc.setDrawColor(...(highlight ? brandNavy : borderLight));
        doc.rect(bx, y, boxW, 20, 'FD');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.6);
        doc.setTextColor(...(highlight ? lightBlueText : slateMid));
        doc.text(label, bx + boxW / 2, y + 6.5, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(...(highlight ? pureWhite : brandNavy));
        doc.text(val, bx + boxW / 2, y + 14.5, { align: 'center' });
      });
    }
  }

  // ---------------- PAGES 2+: 2-UP ENGINEERING SPECIFICATION CARDS ----------------
  let y = startNewPage();
  const cardH = 97; // Fits 2 full cards + Quote Total cleanly on A4 (or 2 cards per page)
  const cardGap = 3.5;

  const drawWindowCard = (item: QuotationItem, topY: number) => {
    const meta = getWindowMeta(item.windowType);
    const sm = getSeriesMeta(item.profileSeries || '80-series');
    const fm = getFrameMeta(item.frameColor);
    const gm = getGlassMeta(item.glassType);
    const unitPrice = item.quantity > 0 ? Math.round(item.lineTotal / item.quantity) : 0;

    const leftColW = 79;
    const rightColX = margin + leftColW;
    const rightColW = contentW - leftColW;

    // Header 3 rows
    const rowH = 5.8;
    const headerH = rowH * 3;
    const leftLblW = 21;
    const rightLblW = 26;

    // Draw outer frame
    doc.setDrawColor(...borderDark);
    doc.setLineWidth(0.35);
    doc.rect(margin, topY, contentW, cardH);

    // Header horizontal grid lines
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.2);
    for (let r = 1; r <= 3; r++) {
      doc.line(margin, topY + rowH * r, pageW - margin, topY + rowH * r);
    }
    doc.setDrawColor(...borderDark);
    doc.setLineWidth(0.3);
    doc.line(rightColX, topY, rightColX, topY + cardH);

    // Vertical label dividers inside header
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.2);
    doc.line(margin + leftLblW, topY, margin + leftLblW, topY + headerH);
    doc.line(rightColX + rightLblW, topY, rightColX + rightLblW, topY + headerH);

    // Subtle label background fills
    doc.setFillColor(...labelTint);
    doc.rect(margin + 0.15, topY + 0.15, leftLblW - 0.15, headerH - 0.3, 'F');
    doc.rect(rightColX + 0.15, topY + 0.15, rightLblW - 0.15, headerH - 0.3, 'F');

    const sizeFt = `${mmToFt(item.widthMm).toFixed(2)} x ${mmToFt(item.heightMm).toFixed(2)} ft`;
    const leftRows: [string, string, boolean][] = [
      ['Code :', item.code, true],
      ['Type :', meta.label, false],
      ['Location :', item.location || '-', false],
    ];
    const rightRows: [string, string][] = [
      ['Size :', `W = ${Math.round(item.widthMm)}; H = ${Math.round(item.heightMm)} mm (${sizeFt})`],
      [
        'Profile System :',
        `${item.profileBrand ? `${item.profileBrand.toUpperCase()} | ` : ''}${sm.label.toUpperCase()} (${sm.frameDepthMm}mm)`,
      ],
      ['Glass :', (item.glassSpec || gm.label).toUpperCase()],
    ];

    leftRows.forEach(([lbl, val, isCode], idx) => {
      const ty = topY + rowH * idx + 4.1;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.1);
      doc.setTextColor(...slateDark);
      doc.text(lbl, margin + 2, ty);
      doc.setFont('helvetica', isCode ? 'bold' : 'normal');
      doc.setTextColor(...(isCode ? brandNavy : slateDark));
      doc.text(doc.splitTextToSize(cleanPdfText(val), leftColW - leftLblW - 3)[0] || '', margin + leftLblW + 2, ty);
    });

    rightRows.forEach(([lbl, val], idx) => {
      const ty = topY + rowH * idx + 4.1;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(...slateDark);
      doc.text(lbl, rightColX + 2, ty);
      doc.setFont('helvetica', idx === 1 ? 'bold' : 'normal');
      doc.setTextColor(...(idx === 1 ? brandNavy : slateDark));
      doc.setFontSize(6.8);
      doc.text(doc.splitTextToSize(cleanPdfText(val), rightColW - rightLblW - 3)[0] || '', rightColX + rightLblW + 2, ty);
    });

    // -------- Left Body: CAD Elevation Drawing + "View From Inside" --------
    const bodyTop = topY + headerH;
    const bodyH = cardH - headerH;
    const imgObj = svgImages[item.id];
    const drawPad = 4;
    const availW = leftColW - drawPad * 2;
    const availH = bodyH - 13;
    if (imgObj) {
      let dw = availW;
      let dh = dw / imgObj.aspect;
      if (dh > availH) {
        dh = availH;
        dw = dh * imgObj.aspect;
      }
      const dx = margin + (leftColW - dw) / 2;
      const dy = bodyTop + 3 + (availH - dh) / 2;
      try {
        doc.addImage(imgObj.dataUrl, 'PNG', dx, dy, dw, dh);
      } catch {
        // Skip broken elevation image so the PDF still downloads cleanly
      }
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...slateDark);
    doc.text('View From Inside', margin + leftColW / 2, topY + cardH - 4.2, { align: 'center' });

    // -------- Right Body: Computed Values + Profile/Accessories + Remarks --------
    let cy = bodyTop;
    const bandH = 5.4;

    // Band 1: Computed Values
    doc.setFillColor(...bandTint);
    doc.rect(rightColX + 0.15, cy, rightColW - 0.3, bandH, 'F');
    doc.setDrawColor(...borderLight);
    doc.line(rightColX, cy + bandH, pageW - margin, cy + bandH);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...slateDark);
    doc.text('Computed Values', rightColX + 2.5, cy + 3.8);
    cy += bandH;

    const valColX = pageW - margin - 16;
    const numColX = valColX - 28;
    const cRows: [string, string, string, boolean][] = [
      ['Sq.Ft. per window', formatPdfNum(item.areaSqFt, 2), 'Sq.Ft.', false],
      ['Unit Price', unitPrice > 0 ? formatPdfNum(unitPrice, 0) : '-', 'Rs.', false],
      ['Quantity', `${item.quantity}`, 'Pcs', false],
      ['Value', item.lineTotal > 0 ? formatPdfNum(item.lineTotal, 0) : '0', 'Rs.', true],
    ];
    const cRowH = 5.4;
    cRows.forEach(([lbl, val, unit, isBold]) => {
      if (isBold) {
        doc.setFillColor(...labelTint);
        doc.rect(rightColX + 0.15, cy, rightColW - 0.3, cRowH, 'F');
      }
      doc.setDrawColor(...borderLight);
      doc.line(rightColX, cy + cRowH, pageW - margin, cy + cRowH);
      doc.line(numColX, cy, numColX, cy + cRowH);
      doc.line(valColX, cy, valColX, cy + cRowH);

      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setFontSize(7.0);
      doc.setTextColor(...slateDark);
      doc.text(lbl, rightColX + 2.5, cy + 3.8);
      doc.setFont('helvetica', isBold ? 'bold' : 'normal');
      doc.setTextColor(...(isBold ? brandNavy : slateDark));
      doc.text(val, valColX - 2, cy + 3.8, { align: 'right' });
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...slateMid);
      doc.text(unit, valColX + 2, cy + 3.8);
      cy += cRowH;
    });

    // Band 2: Profile | Accessories (2 columns)
    const halfRight = rightColW / 2;
    const accX = rightColX + halfRight;
    const remarksH = 9.5;
    const paBottom = topY + cardH - remarksH;

    doc.setFillColor(...bandTint);
    doc.rect(rightColX + 0.15, cy, rightColW - 0.3, bandH, 'F');
    doc.setDrawColor(...borderLight);
    doc.line(rightColX, cy + bandH, pageW - margin, cy + bandH);
    doc.line(accX, cy, accX, paBottom);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...slateDark);
    doc.text('Profile', rightColX + 2.5, cy + 3.8);
    doc.text('Accessories', accX + 2.5, cy + 3.8);
    cy += bandH;

    // Profile details (left sub-column) with paired 3D Profile Texture & 3D Glass Sample thumbnails
    const pf = getProfileFinish(item.frameColor);
    const gf = getGlassFinish(item.glassType);
    const pThumbGap = 2.0;
    const pThumbW = (halfRight - 5 - pThumbGap) / 2;
    const pThumbH = 16.5;
    const pTiles: { img: string | null; label: string }[] = [
      { img: profileImages[pf.id] ?? null, label: pf.shortLabel },
      { img: glassImages[gf.id] ?? null, label: gf.shortLabel },
    ];
    pTiles.forEach((tile, ti) => {
      const tx = rightColX + 2.5 + ti * (pThumbW + pThumbGap);
      const ty = cy + 1.4;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...borderLight);
      doc.setLineWidth(0.18);
      doc.rect(tx, ty, pThumbW, pThumbH, 'FD');
      if (tile.img) {
        try {
          const side = Math.min(pThumbW - 2.2, pThumbH - 5.2);
          doc.addImage(tile.img, 'JPEG', tx + (pThumbW - side) / 2, ty + 0.8, side, side);
        } catch {
          // Skip broken sample image cleanly
        }
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(4.7);
      doc.setTextColor(...slateDark);
      const lblLine = doc.splitTextToSize(cleanPdfText(tile.label), pThumbW - 1.2)[0] || '';
      doc.text(lblLine, tx + pThumbW / 2, ty + pThumbH - 1.2, { align: 'center' });
    });

    const profTextY = cy + 1.4 + pThumbH + 2.8;
    const features = [
      item.hasGrill ? 'Safety Grill' : null,
      item.hasTopFixed ? 'Top Fixed' : null,
      item.hasBottomFixed ? 'Bottom Fixed' : null,
      item.hasExhaustCutout
        ? `Exhaust Cutout${item.exhaustFlatCharge > 0 ? ` (${formatPdfINR(item.exhaustFlatCharge)})` : ''}`
        : null,
      item.openDirection && item.openDirection !== 'left' ? `Open: ${item.openDirection}` : null,
    ].filter(Boolean);

    const profileLines: string[] = [
      ...(item.profileBrand ? [`Brand : ${item.profileBrand.toUpperCase()}`] : []),
      `Color : ${fm.label.toUpperCase()}`,
      `Mesh : ${item.hasMesh ? 'Yes (Mosquito Mesh)' : 'No'}`,
      `Series : ${sm.shortLabel} (${sm.tracksLabel})`,
    ];
    if (features.length > 0) profileLines.push(`Features : ${features.join(', ')}`);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.1);
    doc.setTextColor(...slateDark);
    const wrappedProf: string[] = [];
    for (const ln of profileLines) {
      wrappedProf.push(...doc.splitTextToSize(cleanPdfText(ln), halfRight - 4.5));
    }
    const maxProfLines = Math.max(2, Math.floor((paBottom - profTextY) / 2.8));
    doc.text(wrappedProf.slice(0, maxProfLines), rightColX + 2.5, profTextY);

    // Accessories (ONLY user-added hardwareSpec + matched 3D hardware thumbnails!)
    const matchedHw = getMatchedHardwareItems(item.hardwareSpec);
    const hwText =
      item.hardwareSpec && item.hardwareSpec.trim() ? item.hardwareSpec.trim() : 'Not specified';
    let accTextY = cy + 4.0;
    if (matchedHw.length > 0) {
      const thumbCols = 3;
      const thumbGap = 1.6;
      const thumbBoxW = (halfRight - 5 - thumbGap * (thumbCols - 1)) / thumbCols;
      const thumbBoxH = 14.5;
      const maxThumbs = Math.min(matchedHw.length, 6);
      for (let ti = 0; ti < maxThumbs; ti++) {
        const hw = matchedHw[ti];
        const col = ti % thumbCols;
        const row = Math.floor(ti / thumbCols);
        const tx = accX + 2.5 + col * (thumbBoxW + thumbGap);
        const ty = cy + 1.8 + row * (thumbBoxH + 1.4);
        if (ty + thumbBoxH > paBottom - 1) break;
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...borderLight);
        doc.setLineWidth(0.18);
        doc.rect(tx, ty, thumbBoxW, thumbBoxH, 'FD');
        const hwImg = hardwareImages[hw.id];
        if (hwImg) {
          try {
            const imgSide = Math.min(thumbBoxW - 2, thumbBoxH - 5.2);
            doc.addImage(hwImg, 'JPEG', tx + (thumbBoxW - imgSide) / 2, ty + 0.8, imgSide, imgSide);
          } catch {
            // Skip broken thumbnail cleanly
          }
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(4.7);
        doc.setTextColor(...slateDark);
        const shortLines = doc.splitTextToSize(cleanPdfText(hw.shortLabel), thumbBoxW - 1.2);
        doc.text(shortLines[0] || '', tx + thumbBoxW / 2, ty + thumbBoxH - 1.2, {
          align: 'center',
        });
      }
      const rowsDrawn = Math.min(2, Math.ceil(maxThumbs / thumbCols));
      accTextY = cy + 1.8 + rowsDrawn * (thumbBoxH + 1.4) + 2.4;
    }
    const maxTextLines = Math.max(2, Math.floor((paBottom - accTextY) / 3.0));
    doc.setFont('helvetica', item.hardwareSpec?.trim() ? 'normal' : 'italic');
    doc.setFontSize(6.2);
    doc.setTextColor(...(item.hardwareSpec?.trim() ? slateDark : slateMid));
    const wrappedHw = doc.splitTextToSize(cleanPdfText(hwText), halfRight - 4.5);
    if (accTextY < paBottom - 1.5) {
      doc.text(wrappedHw.slice(0, maxTextLines), accX + 2.5, accTextY);
    }

    // Remarks row at bottom of card
    doc.setDrawColor(...borderLight);
    doc.line(rightColX, paBottom, pageW - margin, paBottom);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(...slateDark);
    doc.text('Remarks :', rightColX + 2.5, paBottom + 4.2);
    if (item.remarks && item.remarks.trim()) {
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...slateMid);
      const rLines = doc.splitTextToSize(cleanPdfText(item.remarks), rightColW - 20);
      doc.text(rLines.slice(0, 2), rightColX + 17, paBottom + 4.2);
    }
  };

  if (items.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(10);
    doc.setTextColor(...slateMid);
    doc.text('No windows added to this quotation yet.', pageW / 2, y + 20, { align: 'center' });
    y += 32;
  } else {
    items.forEach((item, idx) => {
      if (idx > 0 && (idx % 2 === 0 || y + cardH > bodyBottomY)) {
        y = startNewPage();
      }
      drawWindowCard(item, y);
      y += cardH + cardGap;
    });
  }

  // ---------------- QUOTE TOTAL BLOCK (with Average Price per Sq.Ft. without GST) ----------------
  const totalRows: [string, string, string, boolean][] = [
    ['No. of Components', `${summary.totalQty}`, 'Pcs', false],
    ['Total Area', formatPdfNum(summary.totalAreaSqFt, 2), 'Sq.Ft.', false],
    ['Basic Value', formatPdfNum(summary.subtotal, 0), 'Rs.', false],
  ];
  if (summary.discountAmount > 0) {
    totalRows.push([
      `Discount (${quote.discountPercent}%)`,
      `-${formatPdfNum(summary.discountAmount, 0)}`,
      'Rs.',
      false,
    ]);
  }
  if (quote.installationCharge > 0) {
    totalRows.push(['Installation Charges', formatPdfNum(quote.installationCharge, 0), 'Rs.', false]);
  }
  totalRows.push([
    'Transportation Charges',
    quote.transportCharge > 0 ? formatPdfNum(quote.transportCharge, 0) : 'Included',
    quote.transportCharge > 0 ? 'Rs.' : '',
    false,
  ]);
  if (quote.gstPercent > 0) {
    totalRows.push([`CGST (${quote.gstPercent / 2}%)`, formatPdfNum(summary.cgstAmount, 0), 'Rs.', false]);
    totalRows.push([`SGST (${quote.gstPercent / 2}%)`, formatPdfNum(summary.sgstAmount, 0), 'Rs.', false]);
  }

  const qtRowH = 6.2;
  const qtBlockH = 7 + totalRows.length * qtRowH + 7.5 + qtRowH + 16;
  if (y + qtBlockH > bodyBottomY) {
    y = startNewPage();
  } else {
    y += 1.5;
  }

  const qtValX = pageW - margin - 20;
  const qtNumX = qtValX - 38;

  // Header
  doc.setFillColor(...bandTint);
  doc.rect(margin, y, contentW, 6.8, 'F');
  doc.setDrawColor(...borderDark);
  doc.setLineWidth(0.35);
  doc.rect(margin, y, contentW, 6.8 + totalRows.length * qtRowH + 7.5 + qtRowH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.4);
  doc.setTextColor(...slateDark);
  doc.text('Quote Total', margin + 3, y + 4.7);
  y += 6.8;

  totalRows.forEach(([lbl, val, unit]) => {
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.2);
    doc.line(margin, y + qtRowH, pageW - margin, y + qtRowH);
    doc.line(qtNumX, y, qtNumX, y + qtRowH);
    doc.line(qtValX, y, qtValX, y + qtRowH);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.6);
    doc.setTextColor(...slateDark);
    doc.text(lbl, margin + 3, y + 4.3);
    doc.text(val, qtValX - 2.5, y + 4.3, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...slateMid);
    doc.text(unit, qtValX + 2.5, y + 4.3);
    y += qtRowH;
  });

  // Grand Total row (royal navy + gold rule)
  doc.setFillColor(...accentGold);
  doc.rect(margin, y, contentW, 0.7, 'F');
  y += 0.7;
  doc.setFillColor(...brandNavy);
  doc.rect(margin, y, contentW, 6.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.6);
  doc.setTextColor(255, 255, 255);
  doc.text('Grand Total', margin + 3, y + 4.7);
  doc.text(formatPdfNum(summary.grandTotal, 0), qtValX - 2.5, y + 4.7, { align: 'right' });
  doc.text('Rs.', qtValX + 2.5, y + 4.7);
  y += 6.8;

  // Average Price per Sq.Ft. without GST (matching Reference PDF Page 4)
  doc.setFillColor(...labelTint);
  doc.rect(margin + 0.15, y, contentW - 0.3, qtRowH, 'F');
  doc.setDrawColor(...borderLight);
  doc.line(qtNumX, y, qtNumX, y + qtRowH);
  doc.line(qtValX, y, qtValX, y + qtRowH);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.6);
  doc.setTextColor(...slateDark);
  doc.text('Average Price per Sq.Ft. without GST', margin + 3, y + 4.3);
  doc.setTextColor(...brandNavy);
  doc.text(
    avgPerSqFtExclGst > 0 ? avgPerSqFtExclGst.toFixed(2) : '0.00',
    qtValX - 2.5,
    y + 4.3,
    { align: 'right' }
  );
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...slateMid);
  doc.text('Rs.', qtValX + 2.5, y + 4.3);
  y += qtRowH + 3.5;

  // Amount in words line
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...slateMid);
  doc.text('AMOUNT IN WORDS:', margin, y + 3);
  doc.setTextColor(...slateDark);
  doc.text(
    doc.splitTextToSize(cleanPdfText(numberToIndianWords(summary.grandTotal)), contentW - 30),
    margin + 28,
    y + 3
  );
  if (quote.notes && quote.notes.trim()) {
    doc.setFont('helvetica', 'italic');
    doc.setTextColor(...slateMid);
    doc.text(doc.splitTextToSize(cleanPdfText(`Note: ${quote.notes}`), contentW), margin, y + 7.5);
  }

  // ---------------- WARRANTY CERTIFICATE & TERMS AND CONDITIONS PAGES ----------------
  if (includeWarrantyPage) {
    let wy = startNewPage() + 1;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brandNavy);
    doc.text('WARRANTY CERTIFICATE & TERMS AND CONDITIONS - WINDOWS & DOORS', margin, wy + 2.5);
    wy += 7;

    // Dynamic customizable warranty duration cards (only shown when filled in)
    const pWar =
      quote.profileWarranty?.trim() ||
      (warranty.profileYears > 0
        ? `${warranty.profileYears} ${warranty.profileYears === 1 ? 'Year' : 'Years'}`
        : '');
    const hWar =
      quote.hardwareWarranty?.trim() ||
      (warranty.hardwareYears > 0
        ? `${warranty.hardwareYears} ${warranty.hardwareYears === 1 ? 'Year' : 'Years'}`
        : '');
    const sWar =
      quote.serviceWarranty?.trim() ||
      (warranty.workmanshipYears > 0
        ? `${warranty.workmanshipYears} ${warranty.workmanshipYears === 1 ? 'Year' : 'Years'}`
        : '');

    const wCards = [
      pWar ? { yrs: pWar, label: 'uPVC Profile Warranty' } : null,
      hWar ? { yrs: hWar, label: 'Hardware Warranty' } : null,
      sWar ? { yrs: sWar, label: 'Service & Installation' } : null,
    ].filter(Boolean) as { yrs: string; label: string }[];

    if (wCards.length > 0) {
      const boxW = (contentW - (wCards.length - 1) * 3) / wCards.length;
      wCards.forEach((wc, idx) => {
        const bx = margin + idx * (boxW + 3);
        doc.setFillColor(...labelTint);
        doc.setDrawColor(...accentGold);
        doc.setLineWidth(0.3);
        doc.rect(bx, wy, boxW, 17.5, 'FD');
        doc.setFont('times', 'bold');
        doc.setFontSize(wc.yrs.length > 14 ? 11 : 13.5);
        doc.setTextColor(...brandNavy);
        doc.text(cleanPdfText(wc.yrs), bx + boxW / 2, wy + 8.5, { align: 'center' });
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.1);
        doc.setTextColor(...slateDark);
        doc.text(wc.label, bx + boxW / 2, wy + 13.8, { align: 'center' });
      });
      wy += 22.5;
    }

    const writeWrappedSection = (heading: string, content: string) => {
      if (!content || !content.trim()) return;
      if (wy + 16 > bodyBottomY) {
        wy = startNewPage() + 1;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.2);
      doc.setTextColor(...brandNavy);
      doc.text(cleanPdfText(heading), margin, wy + 3);
      wy += 4.6;
      doc.setDrawColor(...borderLight);
      doc.setLineWidth(0.25);
      doc.line(margin, wy, pageW - margin, wy);
      wy += 3.5;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.4);
      doc.setTextColor(...slateDark);
      const lines = doc.splitTextToSize(cleanPdfText(content), contentW);
      for (const ln of lines) {
        if (wy + 4.2 > bodyBottomY) {
          wy = startNewPage() + 1;
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(7.4);
          doc.setTextColor(...slateDark);
        }
        doc.text(ln, margin, wy);
        wy += 3.65;
      }
      wy += 3.5;
    };

    writeWrappedSection('TERMS & CONDITIONS', settings.terms || DEFAULT_COMPANY_SETTINGS.terms);

    // Optional Bank Details box (ONLY rendered when user entered bank details)
    if (hasBankDetails && bank) {
      const bankRows: [string, string][] = [];
      if (bank.accountName.trim()) bankRows.push(['Account Name', bank.accountName.trim()]);
      if (bank.accountNumber.trim()) bankRows.push(['Account Number', bank.accountNumber.trim()]);
      if (bank.bankName.trim()) bankRows.push(['Bank Name', bank.bankName.trim()]);
      if (bank.ifsc.trim()) bankRows.push(['IFSC Code', bank.ifsc.trim()]);
      if (bank.branch.trim()) bankRows.push(['Branch', bank.branch.trim()]);

      const bh = 10 + bankRows.length * 4.8;
      if (wy + bh > bodyBottomY) {
        wy = startNewPage() + 1;
      }
      doc.setFillColor(...labelTint);
      doc.setDrawColor(...borderDark);
      doc.setLineWidth(0.3);
      doc.rect(margin, wy, contentW, bh, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.8);
      doc.setTextColor(...brandNavy);
      doc.text('Bank Details (For NEFT / RTGS Transfers)', margin + 3.5, wy + 5.2);
      let by = wy + 10.2;
      for (const [k, v] of bankRows) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...slateMid);
        doc.text(`${k} :`, margin + 3.5, by);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(...slateDark);
        doc.text(cleanPdfText(v), margin + 36, by);
        by += 4.6;
      }
      wy += bh + 5;
    }

    writeWrappedSection('WARRANTY COVERAGE SUMMARY', warranty.coverageSummary);
    writeWrappedSection('WARRANTY EXCLUSIONS', warranty.exclusions);
    writeWrappedSection('GLASS COVERAGE NOTE', warranty.glassNote);
    writeWrappedSection('CARE & MAINTENANCE GUIDE', warranty.careGuide);

    // Signature block matching Reference Page 8
    if (wy + 24 > bodyBottomY) {
      wy = startNewPage() + 8;
    } else {
      wy += 12;
    }
    doc.setDrawColor(...borderDark);
    doc.setLineWidth(0.35);
    doc.line(margin, wy, margin + 72, wy);
    doc.line(pageW - margin - 62, wy, pageW - margin, wy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...brandNavy);
    doc.text('Signed by Representative / Business Associate', margin, wy + 4.5);
    doc.setTextColor(...slateDark);
    doc.text('Signed by Client', pageW - margin, wy + 4.5, { align: 'right' });
  }

  // ---------------- OPTIONAL 3D PROFILE, GLASS & HARDWARE VISUAL GUIDE ----------------
  if (shouldRenderVisualPage) {
    let hy = startNewPage() + 1;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brandNavy);
    doc.text('3D PROFILE, GLASS & HARDWARE VISUAL GUIDE', margin, hy + 2.5);
    hy += 8;

    const drawVisualCardsSection = (
      heading: string,
      entries: {
        id: string;
        img: string | null;
        eyebrow: string;
        name: string;
        description: string;
        codes: string[];
      }[]
    ) => {
      if (entries.length === 0) return;
      if (hy + 62 > bodyBottomY) {
        hy = startNewPage() + 2;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...brandNavy);
      doc.text(cleanPdfText(heading), margin, hy);
      hy += 4.5;

      const cols = 3;
      const cardGapX = 3.5;
      const cardGapY = 3.5;
      const hCardW = (contentW - cardGapX * (cols - 1)) / cols;
      const hCardH = 54;

      entries.forEach((entry, idx) => {
        const col = idx % cols;
        if (col === 0 && idx > 0) {
          hy += hCardH + cardGapY;
        }
        if (col === 0 && hy + hCardH > bodyBottomY) {
          hy = startNewPage() + 2;
        }
        const cx = margin + col * (hCardW + cardGapX);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...borderLight);
        doc.setLineWidth(0.3);
        doc.rect(cx, hy, hCardW, hCardH, 'FD');

        const imgBoxH = 29;
        if (entry.img) {
          try {
            const side = 25;
            doc.addImage(entry.img, 'JPEG', cx + (hCardW - side) / 2, hy + 2.5, side, side);
          } catch {
            // Skip image cleanly
          }
        }
        doc.setDrawColor(...borderLight);
        doc.line(cx, hy + imgBoxH, cx + hCardW, hy + imgBoxH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.5);
        doc.setTextColor(...accentGold);
        const eyebrowLine = doc.splitTextToSize(cleanPdfText(entry.eyebrow.toUpperCase()), hCardW - 5)[0] || '';
        doc.text(eyebrowLine, cx + 2.5, hy + imgBoxH + 3.6);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...brandNavy);
        const nameLine = doc.splitTextToSize(cleanPdfText(entry.name), hCardW - 5)[0] || entry.name;
        doc.text(nameLine, cx + 2.5, hy + imgBoxH + 7.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.9);
        doc.setTextColor(...slateMid);
        const descLines = doc.splitTextToSize(cleanPdfText(entry.description), hCardW - 5);
        doc.text(descLines.slice(0, 3), cx + 2.5, hy + imgBoxH + 11.2);

        doc.setFillColor(...labelTint);
        doc.rect(cx + 0.15, hy + hCardH - 6.2, hCardW - 0.3, 6.0, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(...slateDark);
        const winText =
          doc.splitTextToSize(cleanPdfText(`Windows: ${entry.codes.join(', ')}`), hCardW - 4)[0] || '';
        doc.text(winText, cx + 2.5, hy + hCardH - 2.2);
      });
      hy += hCardH + 7;
    };

    drawVisualCardsSection(
      'SELECTED uPVC PROFILE TEXTURES (PROMAX LAMINATED FINISH GUIDE)',
      usedProfileFinishes.map(({ item: pf, codes }) => ({
        id: pf.id,
        img: profileImages[pf.id] ?? null,
        eyebrow: `${pf.sourceLabel} | ${pf.finishType}`,
        name: pf.name,
        description: pf.description,
        codes,
      }))
    );

    drawVisualCardsSection(
      'SELECTED GLASS COLOURS & GLAZING (3D VISUAL REFERENCE)',
      usedGlassFinishes.map(({ item: gf, codes }) => ({
        id: gf.id,
        img: glassImages[gf.id] ?? null,
        eyebrow: `${gf.categoryLabel} | ${gf.thicknessLabel}`,
        name: gf.name,
        description: gf.description,
        codes,
      }))
    );

    if (filledHardware.length > 0) {
      if (hy + 22 > bodyBottomY) {
        hy = startNewPage() + 2;
      }
      doc.setFillColor(...brandNavy);
      doc.rect(margin, hy, contentW, 7.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.2);
      doc.setTextColor(255, 255, 255);
      doc.text('COMPONENT', margin + 2.5, hy + 4.8);
      doc.text('BRAND / TYPE', margin + 48, hy + 4.8);
      doc.text('GRADE', margin + 98, hy + 4.8);
      doc.text('SPECIFICATION', margin + 128, hy + 4.8);
      hy += 7.2;

      filledHardware.forEach((row, idx) => {
        const specLines = doc.splitTextToSize(cleanPdfText(row.entry.spec || '-'), contentW - 131);
        const rh = Math.max(9.2, specLines.length * 3.6 + 4);
        if (hy + rh > bodyBottomY) {
          hy = startNewPage() + 2;
        }
        if (idx % 2 === 1) {
          doc.setFillColor(...labelTint);
          doc.rect(margin, hy, contentW, rh, 'F');
        }
        doc.setDrawColor(...borderLight);
        doc.rect(margin, hy, contentW, rh);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...slateDark);
        doc.text(cleanPdfText(row.label), margin + 2.5, hy + 5.2);
        doc.setFont('helvetica', 'normal');
        doc.text(cleanPdfText(row.entry.brand || '-'), margin + 48, hy + 5.2);
        doc.setTextColor(...brandNavy);
        doc.text(cleanPdfText(row.entry.grade || '-'), margin + 98, hy + 5.2);
        doc.setTextColor(...slateMid);
        doc.text(specLines, margin + 128, hy + 5.2);
        hy += rh;
      });
      hy += 7;
    }

    // Visual 3D Hardware Guide Grid (exact locks, handles, rollers & hinges selected in this quote)
    if (usedHardwareCatalog.length > 0) {
      if (hy + 62 > bodyBottomY) {
        hy = startNewPage() + 2;
      }
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...brandNavy);
      doc.text('SELECTED LOCKS, HANDLES & HARDWARE (3D VISUAL REFERENCE)', margin, hy);
      hy += 4.5;

      const cols = 3;
      const cardGapX = 3.5;
      const cardGapY = 3.5;
      const hCardW = (contentW - cardGapX * (cols - 1)) / cols;
      const hCardH = 54;

      usedHardwareCatalog.forEach(({ item: hw, codes }, idx) => {
        const col = idx % cols;
        if (col === 0 && idx > 0) {
          hy += hCardH + cardGapY;
        }
        if (col === 0 && hy + hCardH > bodyBottomY) {
          hy = startNewPage() + 2;
        }
        const cx = margin + col * (hCardW + cardGapX);
        doc.setFillColor(255, 255, 255);
        doc.setDrawColor(...borderLight);
        doc.setLineWidth(0.3);
        doc.rect(cx, hy, hCardW, hCardH, 'FD');

        const imgBoxH = 29;
        const hwImg = hardwareImages[hw.id];
        if (hwImg) {
          try {
            const side = 25;
            doc.addImage(hwImg, 'JPEG', cx + (hCardW - side) / 2, hy + 2.5, side, side);
          } catch {
            // Skip image cleanly
          }
        }
        doc.setDrawColor(...borderLight);
        doc.line(cx, hy + imgBoxH, cx + hCardW, hy + imgBoxH);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.7);
        doc.setTextColor(...accentGold);
        doc.text(cleanPdfText(`${hw.categoryLabel.toUpperCase()} | ${hw.bestFor.toUpperCase()}`), cx + 2.5, hy + imgBoxH + 3.6);

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...brandNavy);
        const nameLine = doc.splitTextToSize(cleanPdfText(hw.name), hCardW - 5)[0] || hw.name;
        doc.text(nameLine, cx + 2.5, hy + imgBoxH + 7.5);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.9);
        doc.setTextColor(...slateMid);
        const descLines = doc.splitTextToSize(cleanPdfText(hw.description), hCardW - 5);
        doc.text(descLines.slice(0, 3), cx + 2.5, hy + imgBoxH + 11.2);

        doc.setFillColor(...labelTint);
        doc.rect(cx + 0.15, hy + hCardH - 6.2, hCardW - 0.3, 6.0, 'F');
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(5.8);
        doc.setTextColor(...slateDark);
        const winText = doc.splitTextToSize(cleanPdfText(`Windows: ${codes.join(', ')}`), hCardW - 4)[0] || '';
        doc.text(winText, cx + 2.5, hy + hCardH - 2.2);
      });
      hy += hCardH + 7;
    }

    if (itemHardwareNotes.length > 0) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.4);
      doc.setTextColor(...brandNavy);
      doc.text('Window-Wise Hardware Included in This Quote', margin, hy);
      hy += 4;
      for (const note of itemHardwareNotes) {
        const lines = doc.splitTextToSize(cleanPdfText(note.spec), contentW - 50);
        const rh = Math.max(8.5, lines.length * 3.6 + 3.5);
        if (hy + rh > bodyBottomY) {
          hy = startNewPage() + 2;
        }
        doc.setDrawColor(...borderLight);
        doc.rect(margin, hy, contentW, rh);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.4);
        doc.setTextColor(...brandNavy);
        doc.text(cleanPdfText(note.code), margin + 2.5, hy + 5.2);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(...slateMid);
        doc.text(cleanPdfText(note.location || '-'), margin + 18, hy + 5.2);
        doc.setTextColor(...slateDark);
        doc.text(lines, margin + 46, hy + 5.2);
        hy += rh;
      }
    }
  }

  // Stamp running "X of Y" footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    drawFooter(p, totalPages);
  }

  const safeFile = `Quotation-${quote.quoteNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  savePdfDocument(doc, safeFile);
  return safeFile;
}

export interface InvoicePdfOptions {
  quote: QuotationHeader;
  items: QuotationItem[];
  payments: PaymentRecord[];
  settings: CompanySettings;
}

export async function downloadInvoicePdf({
  quote,
  items,
  payments,
  settings,
}: InvoicePdfOptions): Promise<string> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = 210;
  const pageH = 297;
  const margin = 10;
  const contentW = pageW - margin * 2;
  const bodyBottomY = pageH - 16;

  const brandNavy: [number, number, number] = [0, 51, 113];
  const accentGold: [number, number, number] = [176, 142, 77];
  const bandTint: [number, number, number] = [230, 237, 245];
  const labelTint: [number, number, number] = [247, 249, 252];
  const borderDark: [number, number, number] = [51, 65, 85];
  const borderLight: [number, number, number] = [203, 213, 225];
  const slateDark: [number, number, number] = [15, 23, 42];
  const slateMid: [number, number, number] = [71, 85, 105];
  const greenDark: [number, number, number] = [21, 128, 61];
  const amberDark: [number, number, number] = [180, 83, 9];

  const invoiceNumber = quote.invoiceNumber?.trim() || generateInvoiceNumber(quote.quoteNumber);
  const invoiceDate = quote.invoiceDate?.trim() || todayISO();
  const summary = computeQuotationSummary(
    items,
    quote.discountPercent,
    quote.gstPercent,
    quote.installationCharge,
    quote.transportCharge
  );
  const paySummary = computePaymentSummary(summary.grandTotal, payments);
  const logoDataUrl = await loadCroppedLogoDataUrl();
  const logoAspect = BRAND_LOGO_CROP.sw / BRAND_LOGO_CROP.sh;

  const drawHeader = (): number => {
    doc.setFillColor(...brandNavy);
    doc.rect(margin, 7, contentW, 1.4, 'F');
    doc.setFillColor(...accentGold);
    doc.rect(margin, 8.9, contentW, 0.5, 'F');

    const topY = 12;
    const logoH = 20;
    const logoW = logoH * logoAspect;
    let textX = margin;
    if (logoDataUrl) {
      try {
        doc.addImage(logoDataUrl, 'PNG', margin, topY, logoW, logoH);
        textX = margin + logoW + 4;
      } catch {
        textX = margin;
      }
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...accentGold);
    doc.text('TAX INVOICE & PAYMENT RECEIPT', textX, topY + 3.2);
    doc.setFont('times', 'bold');
    doc.setFontSize(14.5);
    doc.setTextColor(...brandNavy);
    doc.text(cleanPdfText(settings.companyName), textX, topY + 8.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.9);
    doc.setTextColor(...slateMid);
    const addrLines = doc.splitTextToSize(cleanPdfText(settings.address), 90);
    doc.text(addrLines, textX, topY + 12.2);
    const contactLine = [
      settings.phone ? `Ph: ${settings.phone}` : '',
      settings.email || '',
      settings.gstin ? `GSTIN: ${settings.gstin}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    doc.text(cleanPdfText(contactLine), textX, topY + 12.2 + addrLines.length * 3.1);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...brandNavy);
    doc.text(cleanPdfText(invoiceNumber), pageW - margin, topY + 4, { align: 'right' });
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(...slateDark);
    doc.text(cleanPdfText(`Invoice Date: ${invoiceDate}`), pageW - margin, topY + 8.5, { align: 'right' });
    doc.text(cleanPdfText(`Quote Ref: ${quote.quoteNumber}`), pageW - margin, topY + 12.5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(
      ...(paySummary.status === 'Paid' || paySummary.status === 'Overpaid'
        ? greenDark
        : paySummary.status === 'Partially Paid'
        ? amberDark
        : slateMid)
    );
    doc.text(`STATUS: ${paySummary.status.toUpperCase()}`, pageW - margin, topY + 16.8, {
      align: 'right',
    });

    const lineY = Math.max(topY + logoH + 2.5, topY + 12.2 + addrLines.length * 3.1 + 3.5);
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.3);
    doc.line(margin, lineY, pageW - margin, lineY);
    return lineY + 4;
  };

  let y = drawHeader();

  // Bill To + Balance Snapshot
  doc.setFillColor(...labelTint);
  doc.setDrawColor(...borderLight);
  doc.rect(margin, y, contentW, 22, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.setTextColor(...slateMid);
  doc.text('BILL TO', margin + 3.5, y + 4.5);
  doc.text('PAYMENT SNAPSHOT', pageW - margin - 3.5, y + 4.5, { align: 'right' });

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...slateDark);
  doc.text(cleanPdfText(quote.customerName || 'Valued Customer'), margin + 3.5, y + 9.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(...slateMid);
  const billMeta = [
    quote.siteName,
    quote.customerAddress,
    quote.customerPhone ? `Ph: ${quote.customerPhone}` : '',
    quote.customerEmail ? `Email: ${quote.customerEmail}` : '',
  ]
    .filter(Boolean)
    .join(' | ');
  const billLines = doc.splitTextToSize(cleanPdfText(billMeta || 'Hyderabad, Telangana'), 115);
  doc.text(billLines.slice(0, 2), margin + 3.5, y + 14);

  doc.setFontSize(7.6);
  doc.setTextColor(...slateDark);
  doc.text(`Grand Total: ${formatPdfINR(summary.grandTotal)}`, pageW - margin - 3.5, y + 9.5, {
    align: 'right',
  });
  doc.setTextColor(...greenDark);
  doc.text(`Net Received: ${formatPdfINR(paySummary.netReceived)}`, pageW - margin - 3.5, y + 14, {
    align: 'right',
  });
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...brandNavy);
  doc.text(
    `${paySummary.balanceDue < 0 ? 'Credit Balance' : 'Balance Due'}: ${formatPdfINR(
      Math.abs(paySummary.balanceDue)
    )}`,
    pageW - margin - 3.5,
    y + 18.8,
    { align: 'right' }
  );

  y += 26;

  // Itemized BOQ table WITH Profile Brand column
  const drawItemsHead = () => {
    doc.setFillColor(...brandNavy);
    doc.rect(margin, y, contentW, 7.2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(255, 255, 255);
    doc.text('CODE', margin + 2, y + 4.8);
    doc.text('TYPE / LOCATION', margin + 15, y + 4.8);
    doc.text('PROFILE BRAND', margin + 62, y + 4.8);
    doc.text('SERIES', margin + 92, y + 4.8);
    doc.text('SIZE', margin + 114, y + 4.8);
    doc.text('AREA', margin + 151, y + 4.8, { align: 'right' });
    doc.text('QTY', margin + 163, y + 4.8, { align: 'right' });
    doc.text('AMOUNT', pageW - margin - 2, y + 4.8, { align: 'right' });
    y += 7.2;
  };

  drawItemsHead();

  items.forEach((item, idx) => {
    const meta = getWindowMeta(item.windowType);
    const sm = getSeriesMeta(item.profileSeries || '80-series');
    const sizeText = formatDimensions(item.widthMm, item.heightMm, item.displayUnit).split(' (')[0];
    const rh = 9.4;
    if (y + rh > bodyBottomY) {
      doc.addPage();
      y = drawHeader();
      drawItemsHead();
    }
    if (idx % 2 === 1) {
      doc.setFillColor(...labelTint);
      doc.rect(margin, y, contentW, rh, 'F');
    }
    doc.setDrawColor(...borderLight);
    doc.setLineWidth(0.2);
    doc.rect(margin, y, contentW, rh);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...brandNavy);
    doc.text(cleanPdfText(item.code), margin + 2, y + 5.7);

    doc.setTextColor(...slateDark);
    doc.text(doc.splitTextToSize(cleanPdfText(meta.shortLabel), 44)[0] || '', margin + 15, y + 4.2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...slateMid);
    doc.text(doc.splitTextToSize(cleanPdfText(item.location || '-'), 44)[0] || '', margin + 15, y + 7.6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.9);
    doc.setTextColor(...slateDark);
    doc.text(
      doc.splitTextToSize(cleanPdfText(item.profileBrand || '-'), 28)[0] || '-',
      margin + 62,
      y + 5.7
    );

    doc.setFont('helvetica', 'normal');
    doc.text(cleanPdfText(sm.shortLabel), margin + 92, y + 5.7);
    doc.text(cleanPdfText(sizeText), margin + 114, y + 5.7);
    doc.text(`${item.areaSqFt.toFixed(2)}`, margin + 151, y + 5.7, { align: 'right' });
    doc.text(`${item.quantity}`, margin + 163, y + 5.7, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    doc.text(formatPdfINR(item.lineTotal), pageW - margin - 2, y + 5.7, { align: 'right' });
    y += rh;
  });

  y += 6;

  // Totals Box (right) + Payment Summary Ledger (left)
  const sortedPayments = [...payments].sort((a, b) => {
    if (a.paymentDate !== b.paymentDate) return a.paymentDate.localeCompare(b.paymentDate);
    return (a.createdAtMs ?? 0) - (b.createdAtMs ?? 0);
  });

  const rightRows: [string, string][] = [['Basic Subtotal', formatPdfINR(summary.subtotal)]];
  if (summary.discountAmount > 0) {
    rightRows.push([`Discount (${quote.discountPercent}%)`, `-${formatPdfINR(summary.discountAmount)}`]);
  }
  if (quote.installationCharge > 0) {
    rightRows.push(['Installation', formatPdfINR(quote.installationCharge)]);
  }
  if (quote.transportCharge > 0) {
    rightRows.push(['Transportation', formatPdfINR(quote.transportCharge)]);
  }
  if (quote.gstPercent > 0) {
    rightRows.push([`CGST (${quote.gstPercent / 2}%)`, formatPdfINR(summary.cgstAmount)]);
    rightRows.push([`SGST (${quote.gstPercent / 2}%)`, formatPdfINR(summary.sgstAmount)]);
  }

  const leftW = 108;
  const rightW = contentW - leftW - 5;
  const rightX = margin + leftW + 5;
  const neededH = Math.max(46, rightRows.length * 5.6 + 28, sortedPayments.length * 5.4 + 22);
  if (y + neededH > bodyBottomY) {
    doc.addPage();
    y = drawHeader();
  }

  // Left: Payment In / Out Schedule
  let ly = y;
  doc.setFillColor(...bandTint);
  doc.setDrawColor(...borderDark);
  doc.rect(margin, ly, leftW, 6.2, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.2);
  doc.setTextColor(...slateDark);
  doc.text('Payment Schedule (In / Out Ledger)', margin + 2.5, ly + 4.3);
  ly += 6.2;

  if (sortedPayments.length === 0) {
    doc.setDrawColor(...borderLight);
    doc.rect(margin, ly, leftW, 10);
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(6.9);
    doc.setTextColor(...slateMid);
    doc.text('No payments recorded yet.', margin + 3, ly + 6.2);
    ly += 10;
  } else {
    sortedPayments.forEach((p) => {
      doc.setDrawColor(...borderLight);
      doc.rect(margin, ly, leftW, 6.0);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(6.4);
      doc.setTextColor(...slateMid);
      doc.text(cleanPdfText(p.paymentDate), margin + 2, ly + 4.0);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...(p.direction === 'in' ? greenDark : amberDark));
      doc.text(`[${p.direction.toUpperCase()}]`, margin + 19, ly + 4.0);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(...slateDark);
      const stageTxt = doc.splitTextToSize(cleanPdfText(`${p.stage} (${p.mode})`), 53)[0] || '';
      doc.text(stageTxt, margin + 28, ly + 4.0);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(...(p.direction === 'in' ? greenDark : amberDark));
      doc.text(
        `${p.direction === 'in' ? '+' : '-'}${formatPdfINR(p.amount)}`,
        margin + leftW - 2,
        ly + 4.0,
        { align: 'right' }
      );
      ly += 6.0;
    });
  }

  // Right: Totals & Balance Box
  let ry = y;
  doc.setDrawColor(...borderLight);
  for (const [k, v] of rightRows) {
    doc.rect(rightX, ry, rightW, 5.6);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.1);
    doc.setTextColor(...slateMid);
    doc.text(k, rightX + 2.5, ry + 3.9);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...slateDark);
    doc.text(v, rightX + rightW - 2.5, ry + 3.9, { align: 'right' });
    ry += 5.6;
  }
  doc.setFillColor(...accentGold);
  doc.rect(rightX, ry, rightW, 0.7, 'F');
  ry += 0.7;
  doc.setFillColor(...brandNavy);
  doc.rect(rightX, ry, rightW, 7.2, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.2);
  doc.setTextColor(255, 255, 255);
  doc.text('Grand Total', rightX + 2.5, ry + 4.9);
  doc.text(formatPdfINR(summary.grandTotal), rightX + rightW - 2.5, ry + 4.9, { align: 'right' });
  ry += 7.2;

  doc.setFillColor(236, 253, 245);
  doc.setDrawColor(...borderLight);
  doc.rect(rightX, ry, rightW, 5.8, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.1);
  doc.setTextColor(...greenDark);
  doc.text('Payment In (Received)', rightX + 2.5, ry + 4.0);
  doc.text(formatPdfINR(paySummary.totalIn), rightX + rightW - 2.5, ry + 4.0, { align: 'right' });
  ry += 5.8;

  if (paySummary.totalOut > 0) {
    doc.setFillColor(255, 251, 235);
    doc.rect(rightX, ry, rightW, 5.8, 'FD');
    doc.setTextColor(...amberDark);
    doc.text('Payment Out (Refund)', rightX + 2.5, ry + 4.0);
    doc.text(`-${formatPdfINR(paySummary.totalOut)}`, rightX + rightW - 2.5, ry + 4.0, {
      align: 'right',
    });
    ry += 5.8;
  }

  doc.setFillColor(...labelTint);
  doc.rect(rightX, ry, rightW, 6.8, 'FD');
  doc.setFontSize(7.8);
  doc.setTextColor(...brandNavy);
  doc.text(
    paySummary.balanceDue < 0 ? 'Credit / Overpaid' : 'Balance Due',
    rightX + 2.5,
    ry + 4.6
  );
  doc.text(formatPdfINR(Math.abs(paySummary.balanceDue)), rightX + rightW - 2.5, ry + 4.6, {
    align: 'right',
  });
  ry += 6.8;

  y = Math.max(ly, ry) + 6;

  // Amount in words
  doc.setFillColor(...labelTint);
  doc.setDrawColor(...borderLight);
  doc.rect(margin, y, contentW, 11, 'FD');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(6.6);
  doc.setTextColor(...slateMid);
  doc.text('INVOICE AMOUNT IN WORDS', margin + 3, y + 4.0);
  doc.setFontSize(7.7);
  doc.setTextColor(...slateDark);
  doc.text(
    doc.splitTextToSize(cleanPdfText(numberToIndianWords(summary.grandTotal)), contentW - 6)[0] || '',
    margin + 3,
    y + 8.3
  );
  y += 15;

  // Optional Bank Details
  const bank = settings.bankDetails;
  if (
    bank &&
    (bank.accountName.trim() ||
      bank.accountNumber.trim() ||
      bank.bankName.trim() ||
      bank.ifsc.trim() ||
      bank.branch.trim())
  ) {
    const bRows: [string, string][] = [];
    if (bank.accountName.trim()) bRows.push(['Account Name', bank.accountName.trim()]);
    if (bank.accountNumber.trim()) bRows.push(['Account Number', bank.accountNumber.trim()]);
    if (bank.bankName.trim()) bRows.push(['Bank Name', bank.bankName.trim()]);
    if (bank.ifsc.trim()) bRows.push(['IFSC Code', bank.ifsc.trim()]);
    if (bank.branch.trim()) bRows.push(['Branch', bank.branch.trim()]);
    const bh = 8.5 + bRows.length * 4.5;
    if (y + bh > bodyBottomY) {
      doc.addPage();
      y = drawHeader();
    }
    doc.setFillColor(...labelTint);
    doc.setDrawColor(...borderDark);
    doc.rect(margin, y, contentW, bh, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.setTextColor(...brandNavy);
    doc.text('Bank Details (For NEFT / RTGS)', margin + 3, y + 4.8);
    let by = y + 9.2;
    for (const [k, v] of bRows) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7.0);
      doc.setTextColor(...slateMid);
      doc.text(`${k}:`, margin + 3, by);
      doc.setTextColor(...slateDark);
      doc.text(cleanPdfText(v), margin + 32, by);
      by += 4.4;
    }
    y += bh + 6;
  }

  // Signatures
  if (y + 20 > bodyBottomY) {
    doc.addPage();
    y = drawHeader() + 6;
  } else {
    y += 8;
  }
  doc.setDrawColor(...borderDark);
  doc.setLineWidth(0.35);
  doc.line(margin, y, margin + 62, y);
  doc.line(pageW - margin - 62, y, pageW - margin, y);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.4);
  doc.setTextColor(...slateDark);
  doc.text('Customer Signature', margin, y + 4.2);
  doc.setTextColor(...brandNavy);
  doc.text(cleanPdfText(`For ${settings.companyName}`), pageW - margin, y + 4.2, { align: 'right' });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...borderDark);
    doc.setLineWidth(0.3);
    doc.line(margin, pageH - 12, pageW - margin, pageH - 12);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.1);
    doc.setTextColor(...slateDark);
    doc.text(`${p} of ${totalPages}`, margin, pageH - 7.5);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...slateMid);
    doc.text(
      cleanPdfText(`${settings.companyName}${settings.email ? ` | ${settings.email}` : ''}`),
      pageW - margin,
      pageH - 7.5,
      { align: 'right' }
    );
  }

  const safeInvFile = `Invoice-${invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  savePdfDocument(doc, safeInvFile);
  return safeInvFile;
}
