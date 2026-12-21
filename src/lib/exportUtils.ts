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

/**
 * Exports cover artwork at exact A4 300 DPI print resolution: 2480 x 3508 px PNG.
 * Supports full photo background, solid minimalist color, or alpha-transparent typography layer.
 */
export async function renderCoverToPngBlob(
  config: CoverConfig,
  overrideBgMode?: CoverBgMode
): Promise<Blob> {
  const WIDTH = 2480;
  const HEIGHT = 3508;
  const bgMode = overrideBgMode ?? config.bgMode;

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak didukung browser ini.');

  await document.fonts.ready;

  if (bgMode === 'transparent') {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
  } else if (bgMode === 'solid') {
    ctx.fillStyle = config.bgColor;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    // Minimal architectural geometric accent (inanimate only)
    ctx.fillStyle = config.accentColor;
    ctx.globalAlpha = 0.12;
    ctx.fillRect(0, HEIGHT - 540, WIDTH, 540);
    ctx.globalAlpha = 0.22;
    ctx.fillRect(WIDTH - 520, HEIGHT - 820, 320, 820);
    ctx.globalAlpha = 1;
  } else {
    const preset = getPresetById(config.presetId);
    try {
      const img = await loadImage(preset.imageUrl);
      const scale = Math.max(WIDTH / img.naturalWidth, HEIGHT / img.naturalHeight);
      const dw = img.naturalWidth * scale;
      const dh = img.naturalHeight * scale;
      ctx.drawImage(img, (WIDTH - dw) / 2, (HEIGHT - dh) / 2, dw, dh);
    } catch {
      ctx.fillStyle = config.bgColor;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }

    // Measured contrast scrim behind typography zone
    const alpha = Math.min(0.85, Math.max(0, config.scrimOpacity / 100));
    if (alpha > 0) {
      const isLightText = config.textColor.toLowerCase().startsWith('#f') || config.textColor.toLowerCase().startsWith('#e');
      const scrimColor = isLightText ? `rgba(36, 22, 14, ${alpha})` : `rgba(251, 247, 242, ${alpha})`;
      ctx.fillStyle = scrimColor;
      ctx.fillRect(0, 0, WIDTH, HEIGHT);
    }
  }

  const padX = 220;
  const maxTextW = WIDTH - padX * 2;

  if (config.showFrame) {
    ctx.strokeStyle = config.accentColor;
    ctx.lineWidth = 8;
    ctx.strokeRect(110, 110, WIDTH - 220, HEIGHT - 220);
  }

  // Accent hairline bar
  const titleFontFamily = config.fontStyle === 'serif' ? '"Lora", Georgia, serif' : '"Plus Jakarta Sans", system-ui, sans-serif';
  const bodyFontFamily = '"Plus Jakarta Sans", system-ui, sans-serif';

  ctx.textBaseline = 'top';
  ctx.textAlign = 'left';

  // Compute Title lines
  ctx.font = `700 176px ${titleFontFamily}`;
  let titleLines = wrapLines(ctx, config.titleText || 'Judul Ebook', maxTextW);
  let titleSize = 176;
  if (titleLines.length > 4) {
    titleSize = 136;
    ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
    titleLines = wrapLines(ctx, config.titleText || 'Judul Ebook', maxTextW);
  }
  const titleLineH = titleSize * 1.12;

  ctx.font = `400 72px ${bodyFontFamily}`;
  const subLines = config.subtitleText ? wrapLines(ctx, config.subtitleText, maxTextW * 0.92) : [];
  const subLineH = 72 * 1.4;

  const blockH = 26 + 70 + titleLines.length * titleLineH + 56 + subLines.length * subLineH;

  let startY = 300;
  if (config.textPosition === 'center') {
    startY = Math.round((HEIGHT - blockH) / 2) - 80;
  } else if (config.textPosition === 'bottom') {
    startY = HEIGHT - blockH - 420;
  }

  // Accent rule
  ctx.fillStyle = config.accentColor;
  ctx.fillRect(padX, startY, 220, 18);

  // Title text
  let cursorY = startY + 90;
  ctx.fillStyle = config.textColor;
  ctx.font = `700 ${titleSize}px ${titleFontFamily}`;
  for (const line of titleLines.slice(0, 6)) {
    ctx.fillText(line, padX, cursorY);
    cursorY += titleLineH;
  }

  // Subtitle / tagline
  if (subLines.length > 0) {
    cursorY += 44;
    ctx.globalAlpha = 0.88;
    ctx.font = `400 72px ${bodyFontFamily}`;
    for (const line of subLines.slice(0, 4)) {
      ctx.fillText(line, padX, cursorY);
      cursorY += subLineH;
    }
    ctx.globalAlpha = 1;
  }

  // Author bottom zone
  const authorY = config.textPosition === 'bottom' ? 280 : HEIGHT - 320;
  ctx.fillStyle = config.textColor;
  ctx.globalAlpha = 0.92;
  ctx.font = `600 64px ${bodyFontFamily}`;
  ctx.fillText(config.authorText || 'Nama Penulis', padX, authorY);
  ctx.globalAlpha = 0.65;
  ctx.font = `400 44px "JetBrains Mono", monospace`;
  ctx.fillText('A4 · 2480×3508 · EDISI DIGITAL', padX, authorY + 92);
  ctx.globalAlpha = 1;

  return await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Gagal menghasilkan file PNG.'));
    }, 'image/png');
  });
}
