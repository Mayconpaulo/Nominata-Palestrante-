export interface LineAdjustment {
  /** Percentage scale relative to auto-fitted size (e.g., 50 to 150, default 100) */
  size: number;
  /** Vertical offset in percentage of canvas height (e.g., -35 to 35, default 0) */
  offsetY: number;
}

export interface PlateConfig {
  rank: string;
  name: string;
  role: string;
  adjustments: {
    rank: LineAdjustment;
    name: LineAdjustment;
    role: LineAdjustment;
  };
}

export const DEFAULT_ADJUSTMENT: LineAdjustment = {
  size: 100,
  offsetY: 0,
};

export interface RenderDimensions {
  width: number;
  height: number;
}

export const PREVIEW_DIMENSIONS: RenderDimensions = {
  width: 1920,
  height: 1080,
};

export const EXPORT_DIMENSIONS: RenderDimensions = {
  width: 3840,
  height: 2160,
};

export const BACKDROP_URL = './brasao-fundo.jpg';

let cachedBackdropPromise: Promise<HTMLImageElement> | null = null;

export function loadBackdropImage(): Promise<HTMLImageElement> {
  if (!cachedBackdropPromise) {
    cachedBackdropPromise = new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => {
        cachedBackdropPromise = null;
        reject(new Error('Não foi possível carregar a imagem do brasão.'));
      };
      img.src = BACKDROP_URL;
    });
  }
  return cachedBackdropPromise;
}

export async function ensureFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return;
  }
  try {
    await Promise.all([
      document.fonts.load('600 120px "Oswald"'),
      document.fonts.load('700 120px "Oswald"'),
    ]);
    await document.fonts.ready;
  } catch {
    // Proceed even if font loading rejects in restricted environments.
  }
}

function normalizeDisplayText(value: string): string {
  return value.trim().replace(/\s+/g, ' ').toLocaleUpperCase('pt-BR');
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  width: number,
  height: number,
): void {
  const imgRatio = img.naturalWidth / img.naturalHeight;
  const canvasRatio = width / height;

  let drawW = width;
  let drawH = height;
  let offsetX = 0;
  let offsetY = 0;

  if (imgRatio > canvasRatio) {
    drawW = height * imgRatio;
    offsetX = (width - drawW) / 2;
  } else {
    drawH = width / imgRatio;
    offsetY = (height - drawH) / 2;
  }

  ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null,
  width: number,
  height: number,
): void {
  // Deep crimson base fallback in case image has not yet decoded
  const baseGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.04,
    width * 0.5,
    height * 0.5,
    width * 0.65,
  );
  baseGrad.addColorStop(0, '#3a0b0c');
  baseGrad.addColorStop(0.55, '#210506');
  baseGrad.addColorStop(1, '#0d0102');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, width, height);

  if (img && img.complete && img.naturalWidth > 0) {
    drawCoverImage(ctx, img, width, height);

    // Subtle warm crimson-bronze atmospheric toning so the crest preserves
    // the exact rich recessed bronze depth from the reference artwork
    ctx.save();
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = 'rgba(176, 108, 92, 0.52)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = 'rgba(34, 4, 4, 0.34)';
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    // Soft cinema vignette framing the centered crest
    const vignette = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      height * 0.22,
      width * 0.5,
      height * 0.5,
      width * 0.68,
    );
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(0.65, 'rgba(16, 2, 2, 0.24)');
    vignette.addColorStop(1, 'rgba(6, 0, 0, 0.66)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, width, height);
  }
}

interface TextLayout {
  text: string;
  fontSize: number;
  centerY: number;
  letterSpacing: number;
  scaleX: number;
}

function measureTrackedWidth(
  ctx: CanvasRenderingContext2D,
  text: string,
  letterSpacing: number,
): number {
  if (!text) return 0;
  const baseWidth = ctx.measureText(text).width;
  return baseWidth + Math.max(0, text.length - 1) * letterSpacing;
}

function drawTrackedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  centerX: number,
  y: number,
  letterSpacing: number,
  mode: 'fill' | 'stroke',
): void {
  if (!text) return;
  if (Math.abs(letterSpacing) < 0.05) {
    if (mode === 'fill') {
      ctx.fillText(text, centerX, y);
    } else {
      ctx.strokeText(text, centerX, y);
    }
    return;
  }

  const chars = Array.from(text);
  const widths = chars.map((ch) => ctx.measureText(ch).width);
  const totalWidth =
    widths.reduce((acc, w) => acc + w, 0) + Math.max(0, chars.length - 1) * letterSpacing;

  let cursorX = centerX - totalWidth / 2;
  const prevAlign = ctx.textAlign;
  ctx.textAlign = 'left';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (mode === 'fill') {
      ctx.fillText(ch, cursorX, y);
    } else {
      ctx.strokeText(ch, cursorX, y);
    }
    cursorX += widths[i] + letterSpacing;
  }

  ctx.textAlign = prevAlign;
}

function fitLineFontSize(
  ctx: CanvasRenderingContext2D,
  text: string,
  idealSize: number,
  minSize: number,
  maxWidth: number,
  trackingFactor: number,
  scaleX: number,
): number {
  let size = idealSize;
  const fontFamily = '"Oswald", sans-serif';

  ctx.font = `600 ${size}px ${fontFamily}`;
  const measured = measureTrackedWidth(ctx, text, size * trackingFactor) * scaleX;

  if (measured > maxWidth && measured > 0) {
    size = size * (maxWidth / measured);
  }

  size = Math.max(minSize, Math.min(idealSize, size));

  // Fine refinement pass to ensure exact containment after rounding
  ctx.font = `600 ${size}px ${fontFamily}`;
  const refined = measureTrackedWidth(ctx, text, size * trackingFactor) * scaleX;
  if (refined > maxWidth && refined > 0) {
    size = size * (maxWidth / refined);
  }

  return size;
}

function computeLayouts(
  ctx: CanvasRenderingContext2D,
  config: PlateConfig,
  width: number,
  height: number,
): TextLayout[] {
  const rank = normalizeDisplayText(config.rank);
  const name = normalizeDisplayText(config.name);
  const role = normalizeDisplayText(config.role);

  const scaleX = 0.94;
  const trackingFactor = 0.018;

  type LineKey = 'rank' | 'name' | 'role';
  interface ActiveLine {
    key: LineKey;
    text: string;
    baseSize: number;
    adjustment: LineAdjustment;
  }

  const active: ActiveLine[] = [];

  const rankAdj = config.adjustments?.rank ?? DEFAULT_ADJUSTMENT;
  const nameAdj = config.adjustments?.name ?? DEFAULT_ADJUSTMENT;
  const roleAdj = config.adjustments?.role ?? DEFAULT_ADJUSTMENT;

  const hasRank = rank.length > 0;
  const hasName = name.length > 0;
  const hasRole = role.length > 0;
  const count = Number(hasRank) + Number(hasName) + Number(hasRole);

  if (count === 0) return [];

  if (hasRank) {
    const ideal = count === 3 ? height * 0.185 : count === 2 ? height * 0.228 : height * 0.27;
    const baseSize = fitLineFontSize(
      ctx,
      rank,
      ideal,
      height * 0.075,
      width * 0.78,
      trackingFactor,
      scaleX,
    );
    active.push({key: 'rank', text: rank, baseSize, adjustment: rankAdj});
  }

  if (hasName) {
    const ideal = count === 3 ? height * 0.222 : count === 2 ? height * 0.242 : height * 0.27;
    const baseSize = fitLineFontSize(
      ctx,
      name,
      ideal,
      height * 0.075,
      width * 0.91,
      trackingFactor,
      scaleX,
    );
    active.push({key: 'name', text: name, baseSize, adjustment: nameAdj});
  }

  if (hasRole) {
    const ideal = count === 3 ? height * 0.145 : count === 2 ? height * 0.165 : height * 0.25;
    const baseSize = fitLineFontSize(
      ctx,
      role,
      ideal,
      height * 0.06,
      width * 0.86,
      trackingFactor,
      scaleX,
    );
    active.push({key: 'role', text: role, baseSize, adjustment: roleAdj});
  }

  // Keep relative visual hierarchy balanced before user slider multiplier
  const rankItem = active.find((item) => item.key === 'rank');
  const nameItem = active.find((item) => item.key === 'name');
  const roleItem = active.find((item) => item.key === 'role');

  if (rankItem && nameItem) {
    rankItem.baseSize = Math.min(rankItem.baseSize, nameItem.baseSize * 1.12);
  }
  if (roleItem && nameItem) {
    roleItem.baseSize = Math.min(roleItem.baseSize, nameItem.baseSize * 0.78);
  }

  // Apply each line's individual size slider (50% - 150%) with safe frame containment
  const sized = active.map((item) => {
    const scaleFactor = Math.max(0.4, Math.min(1.8, (item.adjustment.size ?? 100) / 100));
    let finalSize = item.baseSize * scaleFactor;
    ctx.font = `600 ${finalSize}px "Oswald", sans-serif`;
    const measured = measureTrackedWidth(ctx, item.text, finalSize * trackingFactor) * scaleX;
    const hardMaxWidth = width * 0.96;
    if (measured > hardMaxWidth && measured > 0) {
      finalSize = finalSize * (hardMaxWidth / measured);
    }
    return {
      ...item,
      fontSize: Math.max(height * 0.04, finalSize),
    };
  });

  // Compute balanced automatic vertical centers, then apply each line's vertical slider
  const gapRatio = count === 3 ? 0.15 : 0.13;
  const gaps: number[] = [];
  for (let i = 0; i < sized.length - 1; i++) {
    const g = Math.max(
      height * 0.032,
      (sized[i].fontSize + sized[i + 1].fontSize) * gapRatio,
    );
    gaps.push(g);
  }

  const capHeights = sized.map((item) => item.fontSize * 0.82);
  const totalBlockH =
    capHeights.reduce((sum, h) => sum + h, 0) + gaps.reduce((sum, g) => sum + g, 0);

  const blockCenterY = height * 0.515;
  let cursorY = blockCenterY - totalBlockH / 2;

  return sized.map((item, idx) => {
    const autoCenterY = cursorY + capHeights[idx] / 2;
    cursorY += capHeights[idx] + (gaps[idx] ?? 0);

    const verticalShift = ((item.adjustment.offsetY ?? 0) / 100) * height;
    const minY = item.fontSize * 0.42;
    const maxY = height - item.fontSize * 0.42;
    const clampedCenterY = Math.max(minY, Math.min(maxY, autoCenterY + verticalShift));

    return {
      text: item.text,
      fontSize: item.fontSize,
      centerY: clampedCenterY,
      letterSpacing: item.fontSize * trackingFactor,
      scaleX,
    };
  });
}

function drawMetallicLine(
  ctx: CanvasRenderingContext2D,
  layout: TextLayout,
  width: number,
  height: number,
): void {
  const {text, fontSize, centerY, letterSpacing, scaleX} = layout;
  const centerX = width / 2;

  // Offscreen canvas for crisp chamfered bevel and chrome reflections
  const off = document.createElement('canvas');
  off.width = width;
  off.height = height;
  const octx = off.getContext('2d');
  if (!octx) return;

  const capHeight = fontSize * 0.78;
  const yTop = centerY - capHeight / 2;
  const yBottom = centerY + capHeight / 2;

  const setupTextCtx = (target: CanvasRenderingContext2D) => {
    target.font = `600 ${fontSize}px "Oswald", sans-serif`;
    target.textAlign = 'center';
    target.textBaseline = 'middle';
    target.lineJoin = 'round';
    target.lineCap = 'round';
  };

  // 1. Soft atmospheric drop shadow behind the 3D block
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scaleX, 1);
  ctx.translate(-centerX, -centerY);
  setupTextCtx(ctx);
  ctx.shadowColor = 'rgba(0, 0, 0, 0.76)';
  ctx.shadowBlur = fontSize * 0.14;
  ctx.shadowOffsetX = fontSize * 0.025;
  ctx.shadowOffsetY = fontSize * 0.05;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
  drawTrackedText(ctx, text, centerX, centerY, letterSpacing, 'fill');
  ctx.restore();

  // 2. 3D Extruded steel side wall (stepped depth down-right)
  const depthSteps = Math.max(8, Math.round(fontSize * 0.06));
  const depthX = fontSize * 0.03;
  const depthY = fontSize * 0.04;

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scaleX, 1);
  ctx.translate(-centerX, -centerY);
  setupTextCtx(ctx);

  for (let i = depthSteps; i >= 1; i--) {
    const t = i / depthSteps;
    const dx = depthX * t;
    const dy = depthY * t;

    const sideGrad = ctx.createLinearGradient(0, yTop + dy, 0, yBottom + dy);
    if (i === depthSteps) {
      sideGrad.addColorStop(0, '#101216');
      sideGrad.addColorStop(0.5, '#191c22');
      sideGrad.addColorStop(1, '#090a0d');
    } else {
      const shadeTop = Math.round(58 + (1 - t) * 44);
      const shadeMid = Math.round(28 + (1 - t) * 28);
      const shadeBot = Math.round(40 + (1 - t) * 34);
      sideGrad.addColorStop(0, `rgb(${shadeTop}, ${shadeTop + 2}, ${shadeTop + 6})`);
      sideGrad.addColorStop(0.52, `rgb(${shadeMid}, ${shadeMid + 2}, ${shadeMid + 5})`);
      sideGrad.addColorStop(1, `rgb(${shadeBot}, ${shadeBot + 2}, ${shadeBot + 4})`);
    }

    ctx.fillStyle = sideGrad;
    ctx.strokeStyle = i === depthSteps ? '#0a0b0e' : sideGrad;
    ctx.lineWidth = fontSize * 0.024;
    drawTrackedText(ctx, text, centerX + dx, centerY + dy, letterSpacing, 'stroke');
    drawTrackedText(ctx, text, centerX + dx, centerY + dy, letterSpacing, 'fill');
  }
  ctx.restore();

  // 3. Outer gunmetal containment stroke + champagne-gold beveled rim
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(scaleX, 1);
  ctx.translate(-centerX, -centerY);
  setupTextCtx(ctx);

  // Dark steel outer border
  ctx.strokeStyle = '#1b1e23';
  ctx.lineWidth = fontSize * 0.044;
  drawTrackedText(ctx, text, centerX, centerY, letterSpacing, 'stroke');

  // Signature warm champagne-gold chamfer rim (matching reference edge glow)
  const goldRimGrad = ctx.createLinearGradient(0, yTop, 0, yBottom);
  goldRimGrad.addColorStop(0, '#fff2c9');
  goldRimGrad.addColorStop(0.18, '#cfa963');
  goldRimGrad.addColorStop(0.42, '#f5dfaa');
  goldRimGrad.addColorStop(0.54, '#7a5a26');
  goldRimGrad.addColorStop(0.76, '#d9b56e');
  goldRimGrad.addColorStop(0.92, '#f8e6b8');
  goldRimGrad.addColorStop(1, '#8c6930');

  ctx.strokeStyle = goldRimGrad;
  ctx.lineWidth = fontSize * 0.028;
  drawTrackedText(ctx, text, centerX, centerY, letterSpacing, 'stroke');
  ctx.restore();

  // 4. Chrome-silver reflective letter face rendered on offscreen layer
  octx.save();
  octx.translate(centerX, centerY);
  octx.scale(scaleX, 1);
  octx.translate(-centerX, -centerY);
  setupTextCtx(octx);

  // Classic polished-chrome vertical horizon reflection gradient
  const chromeGrad = octx.createLinearGradient(0, yTop, 0, yBottom);
  chromeGrad.addColorStop(0.0, '#ffffff');
  chromeGrad.addColorStop(0.1, '#eef1f6');
  chromeGrad.addColorStop(0.24, '#c7cdd6');
  chromeGrad.addColorStop(0.39, '#fbfcfe');
  chromeGrad.addColorStop(0.48, '#7a828e');
  chromeGrad.addColorStop(0.53, '#313740');
  chromeGrad.addColorStop(0.59, '#555d68');
  chromeGrad.addColorStop(0.72, '#cfd5de');
  chromeGrad.addColorStop(0.86, '#f6f8fb');
  chromeGrad.addColorStop(0.94, '#d3d8e0');
  chromeGrad.addColorStop(1.0, '#8d95a1');

  octx.fillStyle = chromeGrad;
  drawTrackedText(octx, text, centerX, centerY, letterSpacing, 'fill');

  // Lock subsequent shading passes strictly inside the letter silhouette
  octx.globalCompositeOperation = 'source-atop';

  // Subtle horizontal metallic sheen bands across the word (studio lighting variation)
  const sweepGrad = octx.createLinearGradient(width * 0.06, yTop, width * 0.94, yBottom);
  sweepGrad.addColorStop(0.0, 'rgba(255, 255, 255, 0.14)');
  sweepGrad.addColorStop(0.18, 'rgba(20, 24, 30, 0.16)');
  sweepGrad.addColorStop(0.36, 'rgba(255, 255, 255, 0.18)');
  sweepGrad.addColorStop(0.54, 'rgba(18, 22, 28, 0.18)');
  sweepGrad.addColorStop(0.74, 'rgba(255, 255, 255, 0.16)');
  sweepGrad.addColorStop(0.9, 'rgba(18, 22, 28, 0.14)');
  sweepGrad.addColorStop(1.0, 'rgba(255, 255, 255, 0.12)');
  octx.fillStyle = sweepGrad;
  octx.fillRect(0, yTop - fontSize * 0.25, width, capHeight + fontSize * 0.5);

  // Subtle top-down brushed steel fine vertical grain lines
  octx.fillStyle = 'rgba(255, 255, 255, 0.05)';
  const grainStep = Math.max(2, Math.round(fontSize * 0.014));
  for (let gx = 0; gx < width; gx += grainStep * 2) {
    octx.fillRect(gx, yTop - fontSize * 0.2, 1, capHeight + fontSize * 0.4);
  }

  // Inner upper-left bright specular bevel edge
  octx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  octx.lineWidth = fontSize * 0.017;
  drawTrackedText(
    octx,
    text,
    centerX - fontSize * 0.008,
    centerY - fontSize * 0.008,
    letterSpacing,
    'stroke',
  );

  // Inner lower-right dark machined bevel crease
  octx.strokeStyle = 'rgba(20, 24, 30, 0.72)';
  octx.lineWidth = fontSize * 0.015;
  drawTrackedText(
    octx,
    text,
    centerX + fontSize * 0.01,
    centerY + fontSize * 0.011,
    letterSpacing,
    'stroke',
  );

  // Subtle recessed inner silver border to emphasize the 3D faceted face
  const facetGrad = octx.createLinearGradient(0, yTop, 0, yBottom);
  facetGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  facetGrad.addColorStop(0.45, 'rgba(185, 194, 206, 0.22)');
  facetGrad.addColorStop(0.55, 'rgba(30, 34, 42, 0.45)');
  facetGrad.addColorStop(1, 'rgba(245, 247, 250, 0.45)');
  octx.strokeStyle = facetGrad;
  octx.lineWidth = fontSize * 0.009;
  drawTrackedText(octx, text, centerX, centerY, letterSpacing, 'stroke');

  octx.restore();

  // Composite the finished metallic chrome face onto the main canvas
  ctx.drawImage(off, 0, 0);
}

export async function renderPlateToCanvas(
  canvas: HTMLCanvasElement,
  config: PlateConfig,
  dimensions: RenderDimensions = PREVIEW_DIMENSIONS,
): Promise<void> {
  await ensureFontsLoaded();

  let backdropImg: HTMLImageElement | null = null;
  try {
    backdropImg = await loadBackdropImage();
  } catch {
    backdropImg = null;
  }

  if (canvas.width !== dimensions.width || canvas.height !== dimensions.height) {
    canvas.width = dimensions.width;
    canvas.height = dimensions.height;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  // Draw fixed crimson background and 1º BI MEC (ES) crest
  drawBackdrop(ctx, backdropImg, dimensions.width, dimensions.height);

  // Compute auto-sized, centered text lines with per-line adjustments
  const layouts = computeLayouts(ctx, config, dimensions.width, dimensions.height);

  for (const layout of layouts) {
    drawMetallicLine(ctx, layout, dimensions.width, dimensions.height);
  }
}

export function buildExportFilename(config: PlateConfig): string {
  const parts = [config.rank, config.name, config.role]
    .map((s) =>
      s
        .trim()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-zA-Z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .toLowerCase(),
    )
    .filter(Boolean);

  const suffix = parts.length > 0 ? parts.join('-').slice(0, 72) : 'placa';
  return `1-bi-mec-${suffix}.png`;
}

export async function exportHighResPng(config: PlateConfig): Promise<void> {
  const exportCanvas = document.createElement('canvas');
  await renderPlateToCanvas(exportCanvas, config, EXPORT_DIMENSIONS);

  const blob = await new Promise<Blob | null>((resolve) =>
    exportCanvas.toBlob((result) => resolve(result), 'image/png', 1.0),
  );

  if (!blob) {
    throw new Error('Falha ao gerar o arquivo PNG em alta resolução.');
  }

  const url = URL.createObjectURL(blob);
  try {
    const link = document.createElement('a');
    link.href = url;
    link.download = buildExportFilename(config);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  }
}
