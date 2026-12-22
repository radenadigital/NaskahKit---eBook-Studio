import { jsPDF } from 'jspdf';
import type { CoverBgMode, CoverConfig, EbookChapter, EbookProject } from '../types/ebook';
import { getPresetById } from './coverPresets';

export function buildManuscriptMarkdown(ebook: EbookProject, chapters: EbookChapter[]): string {
  const lines: string[] = [];
  const title = ebook.selectedTitle || 'Ebook Tanpa Judul';
  const tagline = ebook.selectedTagline || '';
  const author = ebook.authorName || 'Penulis';

  lines.push(`# ${title}`);
  if (tagline) lines.push(`\n> ${tagline}`);
  lines.push(`\n**Penulis:** ${author}`);
  if (ebook.niche) lines.push(`**Kategori:** ${ebook.niche}`);
  lines.push('\n---\n');

  if (ebook.summaryText) {
    lines.push('## Ringkasan Buku');
    lines.push(ebook.summaryText);
    if (ebook.themes.length > 0) {
      lines.push('\n### Benang Merah');
      ebook.themes.forEach((t) => lines.push(`- ${t}`));
    }
    lines.push('\n---\n');
  }

  lines.push('## Daftar Isi');
  chapters.forEach((ch) => {
    lines.push(`${ch.chapterNumber}. Bab ${ch.chapterNumber} — ${ch.title}`);
  });
  if (ebook.bonuses.length > 0) {
    lines.push(`${chapters.length + 1}. Bonus Pendukung`);
  }
  lines.push('\n---\n');

  chapters.forEach((ch) => {
    lines.push(`## Bab ${ch.chapterNumber} — ${ch.title}`);
    if (ch.subtitle) lines.push(`*${ch.subtitle}*\n`);

    if (ch.subchapters.length > 0) {
      lines.push('### Peta Sub-bab');
      ch.subchapters.forEach((s, idx) => {
        lines.push(`${idx + 1}. **${s.title}** — ${s.objective}`);
      });
      lines.push('');
    }

    if (ch.openingHook) {
      lines.push(ch.openingHook);
      lines.push('');
    }
    if (ch.storyIllustration) {
      lines.push('### Cerita & Ilustrasi');
      lines.push(ch.storyIllustration);
      lines.push('');
    }
    if (ch.conceptExplanation) {
      lines.push('### Pelajaran & Langkah Nyata');
      lines.push(ch.conceptExplanation);
      lines.push('');
    }
    if (ch.lightHumor) {
      lines.push(`> ${ch.lightHumor}`);
      lines.push('');
    }
    if (ch.summaryPoints.length > 0) {
      lines.push('### Ringkasan Bab');
      ch.summaryPoints.forEach((p) => lines.push(`- ${p}`));
      lines.push('');
    }
    if (ch.reflectionTasks.length > 0) {
      lines.push('### Latihan & Refleksi');
      ch.reflectionTasks.forEach((t) => lines.push(`- ${t}`));
      lines.push('');
    }
    lines.push('---\n');
  });

  if (ebook.bonuses.length > 0) {
    lines.push('## Bonus Pendukung');
    ebook.bonuses.forEach((b, idx) => {
      lines.push(`### ${idx + 1}. ${b.title} (${b.category})`);
      lines.push(b.description);
      lines.push(`\n**Manfaat:** ${b.benefit}`);
      if (b.deliverableDraft) {
        lines.push('\n' + b.deliverableDraft);
      }
      lines.push('');
    });
  }

  return lines.join('\n');
}

export function downloadTextFile(content: string, filename: string, mimeType = 'text/markdown;charset=utf-8'): void {
  const blob = new Blob([content], { type: mimeType });
  downloadBlob(blob, filename);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .slice(0, 60) || 'ebook-naskahkit'
  );
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar latar cover.'));
    img.src = src;
  });
}

function wrapLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function renderCoverToCanvas(
  config: CoverConfig,
  overrideBgMode?: CoverBgMode,
  width = 2480,
  height = 3508
): Promise<HTMLCanvasElement> {
  const scaleFactor = width / 2480;
  const bgMode = overrideBgMode ?? config.bgMode;

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung browser ini.');

  await document.fonts.ready;

  if (bgMode === 'transparent') {
    ctx.clearRect(0, 0, width, height);
  } else if (bgMode === 'solid') {
    ctx.fillStyle = config.bgColor;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = config.accentColor;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(0, height - 540 * scaleFactor, width, 540 * scaleFactor);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(width - 520 * scaleFactor, height - 820 * scaleFactor, 320 * scaleFactor, 820 * scaleFactor);
    ctx.globalAlpha = 1;
  } else {
    const preset = getPresetById(config.presetId);
    try {
      const img = await loadImage(preset.imageUrl);
      const scale = Math.max(width / img.naturalWidth, height / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh);
    } catch {
      ctx.fillStyle = config.bgColor;
      ctx.fillRect(0, 0, width, height);
    }

    const alpha = Math.min(0.85, Math.max(0, config.scrimOpacity / 100));
    if (alpha > 0) {
      const isLightText =
        config.textColor.toLowerCase().startsWith('#f') ||
        config.textColor.toLowerCase().startsWith('#e');
      const scrimColor = isLightText ? `rgba(10, 38, 29, ${alpha})` : `rgba(244, 248, 246, ${alpha})`;
      ctx.fillStyle = scrimColor;
      ctx.fillRect(0, 0, width, height);
    }
  }

  const padX = 220 * scaleFactor;
  const maxTextW = width - padX * 2;

  if (config.showFrame) {
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = Math.max(2, 8 * scaleFactor);
    const inset = 110 * scaleFactor;
    ctx.strokeRect(inset, inset, width - inset * 2, height - inset * 2);
  }

  const titleFontFamily =
    config.fontStyle === 'serif'
      ? '"Lora", Georgia, serif'
      : '"Plus Jakarta Sans", system-ui, sans-serif';
  const bodyFontFamily = '"Plus Jakarta Sans", system-ui, sans-serif';

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  let titleSize = 176 * scaleFactor;
  ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
  let titleLines = wrapLines(ctx, config.titleText || 'Judul Ebook', maxTextW);
  if (titleLines.length > 4) {
    titleSize = 136 * scaleFactor;
    ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
    titleLines = wrapLines(ctx, config.titleText || 'Judul Ebook', maxTextW);
  }
  const titleLineH = titleSize * 1.12;

  const subSize = 72 * scaleFactor;
  ctx.font = `400 ${subSize}px ${bodyFontFamily}`;
  const subLines = config.subtitleText
    ? wrapLines(ctx, config.subtitleText, maxTextW * 0.92)
    : [];
  const subLineH = subSize * 1.4;

  const blockH =
    (26 + 70) * scaleFactor +
    titleLines.length * titleLineH +
    56 * scaleFactor +
    subLines.length * subLineH;

  let startY = 300 * scaleFactor;
  if (config.textPosition === 'center') {
    startY = Math.round((height - blockH) / 2) - 80 * scaleFactor;
  } else if (config.textPosition === 'bottom') {
    startY = height - blockH - 420 * scaleFactor;
  }

  ctx.fillStyle = config.accentColor;
  ctx.fillRect(padX, startY, 220 * scaleFactor, 18 * scaleFactor);

  let cursorY = startY + 90 * scaleFactor;
  ctx.fillStyle = config.textColor;
  ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
  for (const line of titleLines.slice(0, 6)) {
    ctx.fillText(line, padX, cursorY);
    cursorY += titleLineH;
  }

  if (subLines.length > 0) {
    cursorY += 44 * scaleFactor;
    ctx.globalAlpha = 0.88;
    ctx.font = `400 ${subSize}px ${bodyFontFamily}`;
    for (const line of subLines.slice(0, 4)) {
      ctx.fillText(line, padX, cursorY);
      cursorY += subLineH;
    }
    ctx.globalAlpha = 1;
  }

  const authorY =
    config.textPosition === 'bottom' ? 280 * scaleFactor : height - 320 * scaleFactor;
  ctx.fillStyle = config.textColor;
  ctx.globalAlpha = 0.92;
  ctx.font = `600 ${64 * scaleFactor}px ${bodyFontFamily}`;
  ctx.fillText(config.authorText || 'Nama Penulis', padX, authorY);
  ctx.globalAlpha = 0.65;
  ctx.font = `400 ${44 * scaleFactor}px "JetBrains Mono", monospace`;
  ctx.fillText('A4 · 2480×3508 · EDISI DIGITAL', padX, authorY + 92 * scaleFactor);
  ctx.globalAlpha = 1;

  return canvas;
}

/**
 * Exports cover artwork at exact A4 300 DPI print resolution: 2480 x 3508 px PNG.
 * Supports full photo background, solid minimalist color, or alpha-transparent typography layer.
 */
export async function renderCoverToPngBlob(
  config: CoverConfig,
  overrideBgMode?: CoverBgMode
): Promise<Blob> {
  const canvas = await renderCoverToCanvas(config, overrideBgMode, 2480, 3508);
  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal menghasilkan file PNG.'));
    }, 'image/png');
  });
}

function sanitizePdfText(input: string): string {
  return String(input || '')
    .replace(/\u00a0/g, ' ')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/—/g, ' - ')
    .replace(/–/g, '-')
    .replace(/…/g, '...')
    .replace(/•/g, '-')
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, '');
}

/**
 * Generates and downloads a real multi-page A4 PDF file directly in the browser.
 * Works reliably inside sandboxed iframes where window.print() may be restricted.
 */
export async function exportManuscriptToPdf(
  ebook: EbookProject,
  chapters: EbookChapter[]
): Promise<string> {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const PAGE_W = 210;
  const PAGE_H = 297;
  const MARGIN_X = 20;
  const MARGIN_TOP = 24;
  const MARGIN_BOTTOM = 22;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;
  const MAX_Y = PAGE_H - MARGIN_BOTTOM;

  // Brand Emerald & Gold colors
  const EMERALD_DARK = [10, 38, 29] as const;
  const EMERALD_ACCENT = [6, 95, 70] as const;
  const GOLD = [184, 134, 45] as const;
  const TEXT_BODY = [28, 52, 44] as const;
  const TEXT_MUTED = [82, 115, 103] as const;
  const BORDER_SOFT = [207, 224, 216] as const;
  const BG_SOFT = [237, 244, 240] as const;

  const title = sanitizePdfText(ebook.selectedTitle || 'Ebook Tanpa Judul');
  const author = sanitizePdfText(ebook.authorName || 'Penulis');

  // --- Page 1: Full-Bleed A4 Cover ---
  const coverBgOverride: CoverBgMode | undefined =
    ebook.coverConfig.bgMode === 'transparent' ? 'solid' : undefined;
  const coverCanvas = await renderCoverToCanvas(ebook.coverConfig, coverBgOverride, 1240, 1754);
  const coverDataUrl = coverCanvas.toDataURL('image/jpeg', 0.9);
  pdf.addImage(coverDataUrl, 'JPEG', 0, 0, PAGE_W, PAGE_H);

  let y = MARGIN_TOP;

  const addContentPage = () => {
    pdf.addPage();
    y = MARGIN_TOP;
  };

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > MAX_Y) {
      addContentPage();
    }
  };

  const drawParagraphs = (
    text: string,
    fontSize = 10.5,
    lineHeight = 5.4,
    fontFamily: 'times' | 'helvetica' = 'times',
    fontStyle: 'normal' | 'italic' | 'bold' = 'normal',
    color: readonly [number, number, number] = TEXT_BODY
  ) => {
    const cleaned = sanitizePdfText(text).trim();
    if (!cleaned) return;
    pdf.setFont(fontFamily, fontStyle);
    pdf.setFontSize(fontSize);
    pdf.setTextColor(color[0], color[1], color[2]);

    const paragraphs = cleaned.split(/\n{2,}/);
    for (const para of paragraphs) {
      const lines = pdf.splitTextToSize(para.replace(/\n/g, ' ').trim(), CONTENT_W) as string[];
      for (const line of lines) {
        ensureSpace(lineHeight + 1);
        pdf.text(line, MARGIN_X, y);
        y += lineHeight;
      }
      y += 2.6;
    }
  };

  const drawSectionHeading = (label: string) => {
    ensureSpace(14);
    y += 2;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.5);
    pdf.setTextColor(EMERALD_ACCENT[0], EMERALD_ACCENT[1], EMERALD_ACCENT[2]);
    pdf.text(sanitizePdfText(label), MARGIN_X, y);
    y += 6.2;
  };

  const drawBulletList = (items: string[], numbered = false) => {
    pdf.setFont('times', 'normal');
    pdf.setFontSize(10.2);
    pdf.setTextColor(TEXT_BODY[0], TEXT_BODY[1], TEXT_BODY[2]);

    items.forEach((raw, idx) => {
      const clean = sanitizePdfText(raw).trim();
      if (!clean) return;
      const prefix = numbered ? `${idx + 1}. ` : '- ';
      const lines = pdf.splitTextToSize(clean, CONTENT_W - 6) as string[];
      ensureSpace(lines.length * 5 + 2);
      pdf.text(prefix, MARGIN_X, y);
      lines.forEach((line) => {
        ensureSpace(5.4);
        pdf.text(line, MARGIN_X + 5.5, y);
        y += 5;
      });
      y += 1.4;
    });
  };

  // --- Page 2+: Daftar Isi & Ringkasan ---
  interface TocRow {
    tocPage: number;
    y: number;
    targetPage: number;
  }

  const tocRows: {
    intro?: TocRow;
    chapters: TocRow[];
    bonuses?: TocRow;
  } = {
    chapters: [],
  };

  const drawTocRow = (label: string, isBold: boolean): TocRow => {
    ensureSpace(10);
    const tocPage = pdf.getNumberOfPages();
    const rowY = y;
    pdf.setFont('helvetica', isBold ? 'bold' : 'normal');
    pdf.setFontSize(10.5);
    pdf.setTextColor(
      isBold ? EMERALD_DARK[0] : TEXT_BODY[0],
      isBold ? EMERALD_DARK[1] : TEXT_BODY[1],
      isBold ? EMERALD_DARK[2] : TEXT_BODY[2]
    );

    const maxLabelW = CONTENT_W - 22;
    let displayLabel = sanitizePdfText(label);
    if (pdf.getTextWidth(displayLabel) > maxLabelW) {
      while (displayLabel.length > 3 && pdf.getTextWidth(`${displayLabel}...`) > maxLabelW) {
        displayLabel = displayLabel.slice(0, -1);
      }
      displayLabel = `${displayLabel.trimEnd()}...`;
    }

    pdf.text(displayLabel, MARGIN_X, rowY);
    pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
    pdf.line(MARGIN_X, rowY + 2, PAGE_W - MARGIN_X, rowY + 2);
    y += 8;
    return { tocPage, y: rowY, targetPage: tocPage };
  };

  addContentPage();
  pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
  pdf.rect(MARGIN_X, y, 18, 1.4, 'F');
  y += 7;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(20);
  pdf.setTextColor(EMERALD_DARK[0], EMERALD_DARK[1], EMERALD_DARK[2]);
  pdf.text('Daftar Isi', MARGIN_X, y);
  y += 10;

  if (ebook.summaryText) {
    tocRows.intro = drawTocRow('Pengantar & Benang Merah', false);
  }

  chapters.forEach((ch) => {
    tocRows.chapters.push(drawTocRow(`Bab ${ch.chapterNumber} - ${ch.title}`, true));
  });

  if (ebook.bonuses.length > 0) {
    tocRows.bonuses = drawTocRow('Bonus Pendukung', true);
  }

  if (ebook.summaryText) {
    y += 8;
    ensureSpace(24);
    if (tocRows.intro) {
      tocRows.intro.targetPage = pdf.getNumberOfPages();
    }
    drawSectionHeading('Ringkasan Buku');
    drawParagraphs(ebook.summaryText, 10.5, 5.5, 'times', 'normal');
    if (ebook.themes.length > 0) {
      y += 2;
      drawSectionHeading('Benang Merah Cerita');
      drawBulletList(ebook.themes, false);
    }
  }

  // --- Chapters ---
  chapters.forEach((ch, idx) => {
    addContentPage();
    if (tocRows.chapters[idx]) {
      tocRows.chapters[idx].targetPage = pdf.getNumberOfPages();
    }

    pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
    pdf.rect(MARGIN_X, y, 16, 1.3, 'F');
    y += 6;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(GOLD[0], GOLD[1], GOLD[2]);
    pdf.text(`BAB ${ch.chapterNumber}`, MARGIN_X, y);
    y += 6.5;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(18);
    pdf.setTextColor(EMERALD_DARK[0], EMERALD_DARK[1], EMERALD_DARK[2]);
    const chTitleLines = pdf.splitTextToSize(sanitizePdfText(ch.title), CONTENT_W) as string[];
    chTitleLines.forEach((line) => {
      pdf.text(line, MARGIN_X, y);
      y += 7.5;
    });

    if (ch.subtitle) {
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10.8);
      pdf.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
      const subLines = pdf.splitTextToSize(sanitizePdfText(ch.subtitle), CONTENT_W) as string[];
      subLines.forEach((line) => {
        pdf.text(line, MARGIN_X, y);
        y += 5.2;
      });
    }

    y += 2;
    pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
    pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
    y += 7;

    if (ch.openingHook) {
      drawParagraphs(ch.openingHook, 10.6, 5.6, 'times', 'normal');
    }

    if (ch.storyIllustration) {
      drawSectionHeading('Cerita & Ilustrasi');
      drawParagraphs(ch.storyIllustration, 10.5, 5.5, 'times', 'normal');
    }

    if (ch.conceptExplanation) {
      drawSectionHeading('Pelajaran & Langkah Nyata');
      drawParagraphs(ch.conceptExplanation, 10.5, 5.5, 'times', 'normal');
    }

    if (ch.lightHumor) {
      const humorLines = pdf.splitTextToSize(sanitizePdfText(ch.lightHumor), CONTENT_W - 12) as string[];
      const boxH = humorLines.length * 5.2 + 8;
      ensureSpace(boxH + 4);
      pdf.setFillColor(BG_SOFT[0], BG_SOFT[1], BG_SOFT[2]);
      pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
      pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 2, 2, 'FD');
      pdf.setFont('times', 'italic');
      pdf.setFontSize(10.2);
      pdf.setTextColor(EMERALD_DARK[0], EMERALD_DARK[1], EMERALD_DARK[2]);
      let by = y + 6.5;
      humorLines.forEach((line) => {
        pdf.text(line, MARGIN_X + 6, by);
        by += 5.2;
      });
      y += boxH + 6;
    }

    if (ch.summaryPoints.length > 0) {
      drawSectionHeading('Ringkasan Bab');
      drawBulletList(ch.summaryPoints, false);
      y += 2;
    }

    if (ch.reflectionTasks.length > 0) {
      drawSectionHeading('Latihan & Refleksi');
      drawBulletList(ch.reflectionTasks, true);
    }
  });

  // --- Bonuses Page(s) ---
  if (ebook.bonuses.length > 0) {
    addContentPage();
    if (tocRows.bonuses) {
      tocRows.bonuses.targetPage = pdf.getNumberOfPages();
    }
    pdf.setFillColor(GOLD[0], GOLD[1], GOLD[2]);
    pdf.rect(MARGIN_X, y, 18, 1.4, 'F');
    y += 7;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(20);
    pdf.setTextColor(EMERALD_DARK[0], EMERALD_DARK[1], EMERALD_DARK[2]);
    pdf.text('Bonus Pendukung', MARGIN_X, y);
    y += 10;

    ebook.bonuses.forEach((b, idx) => {
      ensureSpace(32);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(GOLD[0], GOLD[1], GOLD[2]);
      pdf.text(sanitizePdfText(`BONUS ${idx + 1} - ${b.category.toUpperCase()}`), MARGIN_X, y);
      y += 5;

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(13);
      pdf.setTextColor(EMERALD_DARK[0], EMERALD_DARK[1], EMERALD_DARK[2]);
      pdf.text(sanitizePdfText(b.title), MARGIN_X, y);
      y += 6;

      drawParagraphs(b.description, 10, 5, 'helvetica', 'normal', TEXT_BODY);
      drawParagraphs(`Manfaat: ${b.benefit}`, 10, 5, 'helvetica', 'bold', EMERALD_ACCENT);

      if (b.deliverableDraft) {
        const draftLines = pdf.splitTextToSize(sanitizePdfText(b.deliverableDraft), CONTENT_W - 10) as string[];
        const boxH = draftLines.length * 4.8 + 8;
        ensureSpace(boxH + 4);
        pdf.setFillColor(BG_SOFT[0], BG_SOFT[1], BG_SOFT[2]);
        pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
        pdf.roundedRect(MARGIN_X, y, CONTENT_W, boxH, 1.5, 1.5, 'FD');
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(9.2);
        pdf.setTextColor(TEXT_BODY[0], TEXT_BODY[1], TEXT_BODY[2]);
        let dy = y + 6;
        draftLines.forEach((line) => {
          pdf.text(line, MARGIN_X + 5, dy);
          dy += 4.8;
        });
        y += boxH + 6;
      }

      pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
      pdf.line(MARGIN_X, y, PAGE_W - MARGIN_X, y);
      y += 7;
    });
  }

  // --- Back-fill exact page numbers & links on Daftar Isi ---
  const renderTocPageNumber = (row?: TocRow) => {
    if (!row) return;
    pdf.setPage(row.tocPage);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    pdf.text(`Hal. ${row.targetPage}`, PAGE_W - MARGIN_X, row.y, { align: 'right' });
    pdf.link(MARGIN_X, row.y - 4.5, CONTENT_W, 7.5, { pageNumber: row.targetPage });
  };

  renderTocPageNumber(tocRows.intro);
  tocRows.chapters.forEach(renderTocPageNumber);
  renderTocPageNumber(tocRows.bonuses);

  // --- Running headers & footers on pages 2..N ---
  const totalPages = pdf.getNumberOfPages();
  const shortTitle = title.length > 56 ? `${title.slice(0, 53)}...` : title;
  for (let p = 2; p <= totalPages; p++) {
    pdf.setPage(p);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(TEXT_MUTED[0], TEXT_MUTED[1], TEXT_MUTED[2]);
    pdf.text(shortTitle, MARGIN_X, 12);
    pdf.setDrawColor(BORDER_SOFT[0], BORDER_SOFT[1], BORDER_SOFT[2]);
    pdf.line(MARGIN_X, 14.5, PAGE_W - MARGIN_X, 14.5);

    pdf.line(MARGIN_X, PAGE_H - 14.5, PAGE_W - MARGIN_X, PAGE_H - 14.5);
    pdf.text(author, MARGIN_X, PAGE_H - 10);
    pdf.text(`Halaman ${p} dari ${totalPages}`, PAGE_W - MARGIN_X, PAGE_H - 10, { align: 'right' });
  }

  const filename = `${slugifyFilename(ebook.selectedTitle)}-ebook-a4.pdf`;
  pdf.save(filename);
  return filename;
}
