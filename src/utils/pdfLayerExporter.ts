import {
  LineCapStyle,
  PDFArray,
  PDFDocument,
  PDFName,
  PDFOperator,
  PDFOperatorNames,
  PDFPage,
  PDFRef,
  PDFString,
  StandardFonts,
  rgb,
} from 'pdf-lib';
import { HOLGURA_FOOTNOTE_TEXT } from '../config/constants';
import type { LightsAndSocketsPowerSummary } from '../types/plan';
import {
  buildLightsAndSocketsPowerSummary,
  getModuleHeaderDimensions,
} from './geometryAndMetrics';

interface PhaseConfigEntry {
  label: string;
  short: string;
  color: string;
  dashArray?: string;
}

export interface ExportPdfWithLayersParams {
  svgElement: SVGSVGElement;
  darkMode: boolean;
  fileName: string;
  companyInfo: {
    projectName?: string;
    projectDescription?: string;
    clientName?: string;
    centerName?: string;
    coordinates?: string;
    googleMapsUrl?: string;
    companyName?: string;
    code?: string;
    responsibleName?: string;
    responsibleRole?: string;
    logoDataUrl?: string;
    signatureDataUrl?: string;
    technicalNote?: string;
  };
  mapsLink: string;
  cages: any[];
  objects: any[];
  conduits: any[];
  annotations: any[];
  modules: any[];
  moduleBoundsMap: Record<string, any>;
  summarizedEquipment: any[];
  lightsAndSocketsPower?: LightsAndSocketsPowerSummary;
  phaseConfigs?: Record<string, { label: string; color?: string }>;
  conduitPhaseConfig: Record<string, PhaseConfigEntry>;
  typeGenericLabels: Record<string, string>;
  calculateConduitMetrics: (conduit: any) => {
    horizontalMeters: number;
    dropMeters: number;
    totalMeters: number;
  };
  resolveConduitModuleId: (conduit: any, cagesList: any[], modulesList: any[]) => string;
}

const WIN_ANSI_EXTRAS = new Set([
  0x20ac, 0x201a, 0x0192, 0x201e, 0x2026, 0x2020, 0x2021, 0x02c6, 0x2030, 0x0160,
  0x2039, 0x0152, 0x017d, 0x2018, 0x2019, 0x201c, 0x201d, 0x2022, 0x2013, 0x2014,
  0x02dc, 0x2122, 0x0161, 0x203a, 0x0153, 0x017e, 0x0178,
]);

function toPdfText(input: unknown): string {
  const raw = String(input ?? '')
    .replace(/\r?\n/g, ' ')
    .replace(/[✓✔]/g, 'OK')
    .replace(/[→➜]/g, '->')
    .replace(/[←]/g, '<-')
    .replace(/\u00a0/g, ' ');

  let out = '';
  for (let i = 0; i < raw.length; i++) {
    const code = raw.charCodeAt(i);
    if (
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      WIN_ANSI_EXTRAS.has(code)
    ) {
      out += raw[i];
    } else if (code >= 0xd800 && code <= 0xdbff) {
      // Skip surrogate pairs cleanly
      i++;
    } else {
      out += ' ';
    }
  }
  return out.replace(/\s+/g, ' ').trim();
}

function hexToRgbColor(hex: string, fallback = { r: 0.06, g: 0.09, b: 0.16 }) {
  const cleaned = String(hex || '').replace('#', '').trim();
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return rgb(
      parseInt(cleaned.slice(0, 2), 16) / 255,
      parseInt(cleaned.slice(2, 4), 16) / 255,
      parseInt(cleaned.slice(4, 6), 16) / 255
    );
  }
  return rgb(fallback.r, fallback.g, fallback.b);
}

function parsePdfDashArray(dashStr?: string, scale = 0.55, minDash = 1.2): number[] | undefined {
  if (!dashStr || dashStr === 'none') return undefined;
  const nums = dashStr
    .trim()
    .split(/[\s,]+/)
    .map((n) => Math.max(minDash, Number(n) * scale))
    .filter((n) => Number.isFinite(n) && n > 0);
  return nums.length > 0 ? nums : undefined;
}

function wrapPdfText(
  text: string,
  font: any,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toPdfText(text);
  if (!safe) return [''];

  const words = safe.split(' ');
  const lines: string[] = [];
  let current = '';

  const pushBrokenWord = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      const test = chunk + ch;
      if (font.widthOfTextAtSize(test, fontSize) <= maxWidth || chunk.length === 0) {
        chunk = test;
      } else {
        lines.push(chunk);
        chunk = ch;
      }
    }
    if (chunk) lines.push(chunk);
  };

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      if (current) {
        lines.push(current);
        current = '';
      }
      if (font.widthOfTextAtSize(word, fontSize) <= maxWidth) {
        current = word;
      } else {
        pushBrokenWord(word);
      }
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : [''];
}

function wrapPdfMultilineText(
  text: string,
  font: any,
  fontSize: number,
  maxWidth: number
): string[] {
  const normalized = String(text ?? '').replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rawParagraphs = normalized.split('\n');
  const lines: string[] = [];
  for (const para of rawParagraphs) {
    const cleaned = toPdfText(para);
    if (!cleaned) {
      lines.push('');
    } else {
      lines.push(...wrapPdfText(cleaned, font, fontSize, maxWidth));
    }
  }
  while (lines.length > 0 && lines[0] === '') lines.shift();
  while (lines.length > 0 && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

async function dataUrlToPngBytes(dataUrl: string): Promise<Uint8Array | null> {
  if (!dataUrl || typeof dataUrl !== 'string') return null;
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const w = Math.max(1, img.naturalWidth || img.width || 200);
        const h = Math.max(1, img.naturalHeight || img.height || 100);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(async (blob) => {
          if (!blob) {
            resolve(null);
            return;
          }
          const buf = await blob.arrayBuffer();
          resolve(new Uint8Array(buf));
        }, 'image/png');
      };
      img.onerror = () => resolve(null);
      img.src = dataUrl;
    });
  } catch {
    return null;
  }
}

async function svgElementToPngBytes(
  svgNode: SVGSVGElement,
  canvasWidth: number,
  canvasHeight: number
): Promise<Uint8Array> {
  const svgStr = new XMLSerializer().serializeToString(svgNode);
  const blob = new Blob([svgStr], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    return await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo inicializar el lienzo de exportación'));
          return;
        }
        ctx.clearRect(0, 0, canvasWidth, canvasHeight);
        ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
        canvas.toBlob(async (pngBlob) => {
          if (!pngBlob) {
            reject(new Error('No se pudo convertir la capa SVG a PNG'));
            return;
          }
          const buf = await pngBlob.arrayBuffer();
          resolve(new Uint8Array(buf));
        }, 'image/png');
      };
      img.onerror = () => reject(new Error('Error al renderizar capa del plano SVG'));
      img.src = url;
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function parseSvgTranslate(transformStr: string | null): { x: number; y: number } {
  if (!transformStr) return { x: 0, y: 0 };
  const m = /translate\(\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*(?:,|\s)\s*([+-]?\d*\.?\d+(?:e[+-]?\d+)?)\s*\)/i.exec(
    transformStr
  );
  if (!m) return { x: 0, y: 0 };
  return { x: Number(m[1]) || 0, y: Number(m[2]) || 0 };
}

function buildIsolatedSvgElement(
  innerNodesHtml: string,
  viewBoxMinX: number,
  viewBoxMinY: number,
  viewBoxW: number,
  viewBoxH: number,
  pixelW: number,
  pixelH: number
): SVGSVGElement {
  const doc = new DOMParser().parseFromString(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBoxMinX} ${viewBoxMinY} ${viewBoxW} ${viewBoxH}" width="${pixelW}" height="${pixelH}" font-family="Segoe UI, Arial, Helvetica, sans-serif">${innerNodesHtml}</svg>`,
    'image/svg+xml'
  );
  return doc.documentElement as unknown as SVGSVGElement;
}

function prepareNormalizedSvgClone(
  svgEl: SVGSVGElement,
  minX: number,
  minY: number,
  exportWidth: number,
  exportHeight: number
): SVGSVGElement {
  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${minX} ${minY} ${exportWidth} ${exportHeight}`);
  clone.setAttribute('width', String(exportWidth));
  clone.setAttribute('height', String(exportHeight));
  clone.setAttribute('font-family', 'Segoe UI, Arial, Helvetica, sans-serif');
  clone.style.backgroundColor = 'transparent';

  const gridRect = clone.querySelector('#sea-grid-bg');
  if (gridRect) gridRect.remove();

  const viewportG = clone.querySelector('#plan-viewport');
  if (viewportG) {
    viewportG.setAttribute('transform', 'translate(0, 0) scale(1)');
  }

  return clone;
}

function drawTableroVectorIcon(
  page: PDFPage,
  centerX: number,
  centerY: number,
  tb: {
    effectiveColor?: string;
    statusColor?: string;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
  }
) {
  const mainColor = hexToRgbColor(tb.effectiveColor || '#ef4444');
  const statusColor = hexToRgbColor(tb.statusColor || '#10b981');
  const r = 6.2;

  page.drawCircle({
    x: centerX,
    y: centerY,
    size: r,
    color: rgb(1, 1, 1),
    borderColor: mainColor,
    borderWidth: 1.1,
  });

  const boxW = 5.2;
  const boxH = 5.8;
  page.drawRectangle({
    x: centerX - boxW / 2,
    y: centerY - boxH / 2,
    width: boxW,
    height: boxH,
    color: mainColor,
  });

  // Small white lightning bolt inside the panel
  const sx = tb.flipX ? -1 : 1;
  const sy = tb.flipY ? -1 : 1;
  const rad = ((Number(tb.rotation) || 0) * Math.PI) / 180;
  const tx = (x: number, y: number) => {
    const px = x * sx;
    const py = y * sy;
    const rx = px * Math.cos(rad) - py * Math.sin(rad);
    const ry = px * Math.sin(rad) + py * Math.cos(rad);
    return { x: centerX + rx * 0.36, y: centerY - ry * 0.36 };
  };
  const p1 = tx(1, -4.5);
  const p2 = tx(-2.5, 0.8);
  const p3 = tx(0.5, 0.8);
  const p4 = tx(-1, 4.5);
  page.drawLine({ start: p1, end: p2, thickness: 0.9, color: rgb(1, 1, 1) });
  page.drawLine({ start: p2, end: p3, thickness: 0.9, color: rgb(1, 1, 1) });
  page.drawLine({ start: p3, end: p4, thickness: 0.9, color: rgb(1, 1, 1) });

  // Status dot top-right
  page.drawCircle({
    x: centerX + 4.8,
    y: centerY + 4.8,
    size: 1.8,
    color: statusColor,
    borderColor: rgb(1, 1, 1),
    borderWidth: 0.6,
  });
}

function drawEnchufeVectorIcon(
  page: PDFPage,
  centerX: number,
  centerY: number,
  tb: {
    effectiveColor?: string;
    statusColor?: string;
    rotation?: number;
    flipX?: boolean;
    flipY?: boolean;
  }
) {
  const mainColor = hexToRgbColor(tb.effectiveColor || '#2563eb');
  const statusColor = hexToRgbColor(tb.statusColor || '#10b981');
  const r = 6.2;

  page.drawCircle({
    x: centerX,
    y: centerY,
    size: r,
    color: rgb(1, 1, 1),
    borderColor: mainColor,
    borderWidth: 1.1,
  });

  const boxSize = 5.6;
  page.drawRectangle({
    x: centerX - boxSize / 2,
    y: centerY - boxSize / 2,
    width: boxSize,
    height: boxSize,
    color: mainColor,
  });

  const sx = tb.flipX ? -1 : 1;
  const sy = tb.flipY ? -1 : 1;
  const rad = ((Number(tb.rotation) || 0) * Math.PI) / 180;
  const tx = (x: number, y: number) => {
    const px = x * sx;
    const py = y * sy;
    const rx = px * Math.cos(rad) - py * Math.sin(rad);
    const ry = px * Math.sin(rad) + py * Math.cos(rad);
    return { x: centerX + rx * 0.36, y: centerY - ry * 0.36 };
  };

  // Two white plug holes
  const holeLeft = tx(-3.5, -1.5);
  const holeRight = tx(3.5, -1.5);
  page.drawCircle({ x: holeLeft.x, y: holeLeft.y, size: 0.72, color: rgb(1, 1, 1) });
  page.drawCircle({ x: holeRight.x, y: holeRight.y, size: 0.72, color: rgb(1, 1, 1) });

  // Yellow ground pin
  const gTop = tx(0, 1.8);
  const gBot = tx(0, 5.4);
  page.drawLine({
    start: gTop,
    end: gBot,
    thickness: 1.1,
    color: hexToRgbColor('#fde047'),
  });

  // Status dot top-right
  page.drawCircle({
    x: centerX + 4.8,
    y: centerY + 4.8,
    size: 1.8,
    color: statusColor,
    borderColor: rgb(1, 1, 1),
    borderWidth: 0.6,
  });
}

export async function buildPdfWithLayersBytes(
  params: ExportPdfWithLayersParams
): Promise<Uint8Array> {
  const {
    svgElement,
    darkMode,
    companyInfo,
    mapsLink,
    cages,
    objects,
    conduits,
    annotations,
    modules,
    moduleBoundsMap,
    summarizedEquipment,
    phaseConfigs,
    conduitPhaseConfig,
    typeGenericLabels,
    calculateConduitMetrics,
    resolveConduitModuleId,
  } = params;

  // 1. Calcular bounding box completo del plano SVG
  let minX = 40;
  let minY = 65;
  let maxX = 1860;
  let maxY = 535;

  const activeBounds = Object.values(moduleBoundsMap || {}).filter((b: any) => b && b.hasCages);
  if (activeBounds.length > 0) {
    minX = Math.min(...activeBounds.map((b: any) => b.boxX)) - 60;
    minY = Math.min(...activeBounds.map((b: any) => b.boxY - 90)) - 20;
    maxX = Math.max(...activeBounds.map((b: any) => b.boxX + b.totalW)) + 60;
    maxY = Math.max(...activeBounds.map((b: any) => b.boxY + b.totalH)) + 60;

    (modules || []).forEach((mod: any) => {
      const b = moduleBoundsMap?.[mod.id];
      if (!b || !b.hasCages) return;
      const { width: hw, height: hh } = getModuleHeaderDimensions(mod);
      const hx = b.boxX + (Number(mod.headerOffsetX) || 0);
      const hy = b.boxY - (hh + 10) + (Number(mod.headerOffsetY) || 0);
      minX = Math.min(minX, hx - 20);
      minY = Math.min(minY, hy - 20);
      maxX = Math.max(maxX, hx + hw + 20);
      maxY = Math.max(maxY, hy + hh + 20);
    });
  }

  if (annotations.length > 0) {
    minX = Math.min(minX, ...annotations.map((a) => a.x - (a.width || 100) - 30));
    minY = Math.min(minY, ...annotations.map((a) => a.y - (a.height || 60) - 30));
    maxX = Math.max(maxX, ...annotations.map((a) => a.x + (a.width || 100) + 30));
    maxY = Math.max(maxY, ...annotations.map((a) => a.y + (a.height || 60) + 30));
  }

  if (objects.length > 0) {
    objects.forEach((o) => {
      minX = Math.min(minX, Number(o.x || 0) - 65);
      minY = Math.min(minY, Number(o.y || 0) - 55);
      maxX = Math.max(maxX, Number(o.x || 0) + 65);
      maxY = Math.max(maxY, Number(o.y || 0) + 65);
      if (o.leaderTarget) {
        minX = Math.min(minX, Number(o.leaderTarget.x || 0) - 35);
        minY = Math.min(minY, Number(o.leaderTarget.y || 0) - 35);
        maxX = Math.max(maxX, Number(o.leaderTarget.x || 0) + 35);
        maxY = Math.max(maxY, Number(o.leaderTarget.y || 0) + 35);
      }
    });
  }

  conduits.forEach((c) => {
    (c.points || []).forEach((pt: any) => {
      minX = Math.min(minX, Number(pt.x || 0) - 70);
      minY = Math.min(minY, Number(pt.y || 0) - 45);
      maxX = Math.max(maxX, Number(pt.x || 0) + 70);
      maxY = Math.max(maxY, Number(pt.y || 0) + 45);
    });
  });

  const exportWidth = Math.max(800, Math.round(maxX - minX));
  const exportHeight = Math.max(380, Math.round(maxY - minY));

  // 2. Extraer datos vectoriales y sprites compactos por capa desde el SVG
  const masterClone = prepareNormalizedSvgClone(
    svgElement,
    minX,
    minY,
    exportWidth,
    exportHeight
  );

  const ICON_HALF_SVG = 56;
  const ICON_SPRITE_PX = 144;

  interface EquipmentItemRender {
    x: number;
    y: number;
    spriteKey: string;
    labelText: string | null;
    labelStroke: string;
    strokeColor: string;
    leaderTarget: { x: number; y: number } | null;
    leaderArrow: boolean;
    leaderStyle: 'solid' | 'dashed';
  }

  interface EquipmentLayerSpec {
    id: string;
    name: string;
    subGroup?: string;
    items: EquipmentItemRender[];
    hasLabels: boolean;
  }

  interface ConduitItemRender {
    points: { x: number; y: number }[];
    labelPt: { x: number; y: number };
    labelText: string | null;
  }

  interface ConduitLayerSpec {
    id: string;
    name: string;
    phaseKey: string;
    color: string;
    dashArray?: string;
    items: ConduitItemRender[];
    hasLabels: boolean;
  }

  interface AnnotationItemRender {
    x: number;
    y: number;
    halfSpan: number;
    spriteKey: string;
  }

  const objectsById = new Map<string, any>();
  (objects || []).forEach((o: any) => {
    if (o?.id) objectsById.set(o.id, o);
  });

  const conduitsById = new Map<string, any>();
  (conduits || []).forEach((c: any) => {
    if (c?.id) conduitsById.set(c.id, c);
  });

  const uniqueSpriteSvgs = new Map<string, { svgNode: SVGSVGElement; pxW: number; pxH: number }>();

  const objectEls = Array.from(masterClone.querySelectorAll('[data-pdf-layer="object"]'));
  const presentObjTypes = Array.from(
    new Set(objectEls.map((el) => el.getAttribute('data-obj-type') || '').filter(Boolean))
  );

  const equipmentLayers: EquipmentLayerSpec[] = [];
  let hasAnyLabels = masterClone.querySelectorAll('[data-pdf-label="true"]').length > 0;

  const extractEquipmentRender = (el: Element): EquipmentItemRender => {
    const objId = el.getAttribute('data-obj-id') || '';
    const objData = objId ? objectsById.get(objId) : null;
    const parsedPos = parseSvgTranslate(el.getAttribute('transform'));
    const x = objData ? Number(objData.x) || 0 : parsedPos.x;
    const y = objData ? Number(objData.y) || 0 : parsedPos.y;

    const lblEl = el.querySelector('[data-pdf-label="true"]');
    let labelText: string | null = null;
    let labelStroke = '#0284c7';
    if (lblEl) {
      hasAnyLabels = true;
      labelText = (lblEl.querySelector('text')?.textContent || objData?.tag || '').trim() || null;
      labelStroke =
        lblEl.querySelector('rect')?.getAttribute('stroke') ||
        objData?.customColor ||
        phaseConfigs?.[objData?.phase]?.color ||
        '#0284c7';
    }

    const iconClone = el.cloneNode(true) as Element;
    iconClone.querySelectorAll('[data-pdf-label="true"]').forEach((n) => n.remove());
    // Quitar anillo de selección si el equipo estaba seleccionado al exportar
    iconClone.querySelectorAll('[data-pdf-selection-ring="true"]').forEach((n) => n.remove());
    const firstChild = iconClone.firstElementChild;
    if (
      firstChild &&
      firstChild.tagName.toLowerCase() === 'circle' &&
      firstChild.getAttribute('r') === '24' &&
      firstChild.getAttribute('stroke-dasharray') === '4 3'
    ) {
      firstChild.remove();
    }

    const spriteKey = `sym::${iconClone.innerHTML}`;
    if (!uniqueSpriteSvgs.has(spriteKey)) {
      uniqueSpriteSvgs.set(spriteKey, {
        svgNode: buildIsolatedSvgElement(
          iconClone.innerHTML,
          -ICON_HALF_SVG,
          -ICON_HALF_SVG,
          ICON_HALF_SVG * 2,
          ICON_HALF_SVG * 2,
          ICON_SPRITE_PX,
          ICON_SPRITE_PX
        ),
        pxW: ICON_SPRITE_PX,
        pxH: ICON_SPRITE_PX,
      });
    }

    const strokeColor =
      (objData?.customColor && String(objData.customColor).trim()) ||
      phaseConfigs?.[objData?.phase]?.color ||
      '#2563eb';
    const leaderTarget =
      objData?.leaderTarget &&
      Number.isFinite(Number(objData.leaderTarget.x)) &&
      Number.isFinite(Number(objData.leaderTarget.y))
        ? { x: Number(objData.leaderTarget.x), y: Number(objData.leaderTarget.y) }
        : null;
    const leaderArrow = objData?.leaderArrow !== false;
    const leaderStyle: 'solid' | 'dashed' =
      objData?.leaderStyle === 'dashed' ? 'dashed' : 'solid';

    return {
      x,
      y,
      spriteKey,
      labelText,
      labelStroke,
      strokeColor,
      leaderTarget,
      leaderArrow,
      leaderStyle,
    };
  };

  const normalizeBrand = (el: Element) =>
    String(el.getAttribute('data-obj-brand') || '')
      .trim()
      .replace(/\s+/g, ' ') || 'Sin Marca';

  presentObjTypes.forEach((objType) => {
    const labelName = typeGenericLabels[objType] || objType;

    if (objType === 'proyector_led') {
      const projEls = objectEls.filter((el) => el.getAttribute('data-obj-type') === 'proyector_led');
      const brandDisplayMap = new Map<string, string>();
      projEls.forEach((el) => {
        const display = normalizeBrand(el);
        const key = display.toLowerCase();
        if (!brandDisplayMap.has(key)) brandDisplayMap.set(key, display);
      });

      const sortedBrands = Array.from(brandDisplayMap.entries()).sort((a, b) => {
        if (a[0] === 'sin marca') return 1;
        if (b[0] === 'sin marca') return -1;
        return a[1].localeCompare(b[1]);
      });

      sortedBrands.forEach(([brandKey, brandDisplay], bIdx) => {
        const matching = projEls.filter((el) => normalizeBrand(el).toLowerCase() === brandKey);
        const items = matching.map(extractEquipmentRender);
        equipmentLayers.push({
          id: `obj_proyector_led_brand_${bIdx}`,
          name: `${labelName} - ${brandDisplay}`,
          subGroup: 'proyector_led',
          items,
          hasLabels: items.some((it) => Boolean(it.labelText)),
        });
      });
      return;
    }

    const matching = objectEls.filter((el) => el.getAttribute('data-obj-type') === objType);
    const items = matching.map(extractEquipmentRender);
    equipmentLayers.push({
      id: `obj_${objType}`,
      name: labelName,
      items,
      hasLabels: items.some((it) => Boolean(it.labelText)),
    });
  });

  // Capas vectoriales de Canalizaciones por fase presente en el plano
  const conduitEls = Array.from(masterClone.querySelectorAll('[data-pdf-layer="conduit"]'));
  const conduitLayers: ConduitLayerSpec[] = [];

  Object.keys(conduitPhaseConfig).forEach((pKey) => {
    const matchingEls = conduitEls.filter((el) => {
      const raw = el.getAttribute('data-conduit-phase') || 'fase_r';
      const normalized = conduitPhaseConfig[raw] ? raw : 'fase_r';
      return normalized === pKey;
    });
    if (matchingEls.length === 0) return;

    const pCfg = conduitPhaseConfig[pKey] || { label: pKey, color: '#dc2626', short: pKey };
    const items: ConduitItemRender[] = [];

    matchingEls.forEach((el) => {
      const cid = el.getAttribute('data-conduit-id') || '';
      const cData = cid ? conduitsById.get(cid) : null;
      let pts: { x: number; y: number }[] = Array.isArray(cData?.points)
        ? cData.points.map((pt: any) => ({ x: Number(pt.x) || 0, y: Number(pt.y) || 0 }))
        : [];

      if (pts.length < 2) {
        const poly = el.querySelector('polyline[points]');
        const ptsAttr = poly?.getAttribute('points') || '';
        pts = ptsAttr
          .trim()
          .split(/\s+/)
          .map((pair) => {
            const [px, py] = pair.split(',').map(Number);
            return { x: px || 0, y: py || 0 };
          })
          .filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
      }
      if (pts.length < 2) return;

      let labelPt = pts[0];
      let maxSegLen = -1;
      for (let i = 0; i < pts.length - 1; i++) {
        const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
        if (d > maxSegLen) {
          maxSegLen = d;
          labelPt = {
            x: (pts[i].x + pts[i + 1].x) / 2,
            y: (pts[i].y + pts[i + 1].y) / 2,
          };
        }
      }

      const lblEl = el.querySelector('[data-pdf-label="true"]');
      let labelText: string | null = null;
      if (lblEl) {
        hasAnyLabels = true;
        labelText = (lblEl.querySelector('text')?.textContent || '').trim() || null;
      }

      items.push({ points: pts, labelPt, labelText });
    });

    if (items.length > 0) {
      conduitLayers.push({
        id: `conduit_${pKey}`,
        name: pCfg.label || pKey,
        phaseKey: pKey,
        color: pCfg.color || '#dc2626',
        dashArray: pCfg.dashArray,
        items,
        hasLabels: items.some((it) => Boolean(it.labelText)),
      });
    }
  });

  // Troncal Submarina (vectorial)
  const trunkEl = masterClone.querySelector('[data-pdf-layer="trunk"]');
  const trunkLineEl = trunkEl?.querySelector('line');
  const hasTrunk = Boolean(trunkLineEl);
  const trunkSpec = hasTrunk
    ? {
        x1: Number(trunkLineEl!.getAttribute('x1')) || 0,
        y1: Number(trunkLineEl!.getAttribute('y1')) || 0,
        x2: Number(trunkLineEl!.getAttribute('x2')) || 0,
        y2: Number(trunkLineEl!.getAttribute('y2')) || 0,
        labelText: (trunkEl?.querySelector('text')?.textContent || '').trim() || null,
        labelPos: parseSvgTranslate(trunkEl?.querySelector('g[transform]')?.getAttribute('transform') || null),
      }
    : null;

  // Anotaciones (sprites recortados exactamente al tamaño de cada figura/texto)
  const annEls = Array.from(masterClone.querySelectorAll('[data-pdf-layer="annotation"]'));
  const annotationItems: AnnotationItemRender[] = [];
  annEls.forEach((el, idx) => {
    const annData = annotations?.[idx];
    const parsedPos = parseSvgTranslate(el.getAttribute('transform'));
    const x = annData ? Number(annData.x) || parsedPos.x : parsedPos.x;
    const y = annData ? Number(annData.y) || parsedPos.y : parsedPos.y;
    const w = Math.max(40, Number(annData?.width) || 140);
    const h = Math.max(30, Number(annData?.height) || 70);
    const halfSpan = Math.max(64, Math.ceil(Math.hypot(w, h) / 2 + 24));
    const pxSize = Math.min(420, Math.max(120, Math.round(halfSpan * 2 * 1.5)));
    const spriteKey = `ann::${halfSpan}::${el.innerHTML}`;
    if (!uniqueSpriteSvgs.has(spriteKey)) {
      uniqueSpriteSvgs.set(spriteKey, {
        svgNode: buildIsolatedSvgElement(
          el.innerHTML,
          -halfSpan,
          -halfSpan,
          halfSpan * 2,
          halfSpan * 2,
          pxSize,
          pxSize
        ),
        pxW: pxSize,
        pxH: pxSize,
      });
    }
    annotationItems.push({ x, y, halfSpan, spriteKey });
  });

  // Rasterizar únicamente los sprites únicos (iconos repetidos comparten 1 solo PNG pequeño)
  const spritePngEntries = await Promise.all(
    Array.from(uniqueSpriteSvgs.entries()).map(async ([key, spec]) => ({
      key,
      pngBytes: await svgElementToPngBytes(spec.svgNode, spec.pxW, spec.pxH),
    }))
  );

  // 3. Crear documento PDF con pdf-lib y registrar OCGs (Capas PDF nativas)
  const pdfDoc = await PDFDocument.create();
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontItalic = await pdfDoc.embedFont(StandardFonts.HelveticaOblique);

  // Registrar OCGs únicos (el plano base siempre va fijo fuera de las capas)
  const ocgMap = new Map<
    string,
    { ref: PDFRef; propName: string; name: string; group: string; subGroup?: string }
  >();
  let ocCounter = 0;

  const registerOcg = (id: string, name: string, group: string, subGroup?: string) => {
    if (ocgMap.has(id)) return ocgMap.get(id)!;
    const propName = `OC${ocCounter++}`;
    const dict = pdfDoc.context.obj({
      Type: 'OCG',
      Name: PDFString.of(toPdfText(name)),
    });
    const ref = pdfDoc.context.register(dict);
    const entry = { ref, propName, name, group, subGroup };
    ocgMap.set(id, entry);
    return entry;
  };

  equipmentLayers.forEach((layer) => {
    registerOcg(layer.id, layer.name, 'equipment', layer.subGroup);
  });

  conduitLayers.forEach((layer) => {
    registerOcg(layer.id, layer.name, 'conduits');
  });

  if (trunkSpec) {
    registerOcg('trunk', 'Plansa Módulo a Módulo', 'extras');
  }

  if (annotationItems.length > 0) {
    registerOcg('annotation', 'Textos y Figuras', 'extras');
  }

  if (hasAnyLabels) {
    registerOcg('labels_master', 'Etiquetas en Plano', 'extras');
  }

  // Configurar OCProperties + PageMode UseOC para abrir panel de Capas al lado izquierdo en el lector PDF
  const allOcgRefs = Array.from(ocgMap.values()).map((o) => o.ref);
  if (allOcgRefs.length > 0) {
    const orderArray = PDFArray.withContext(pdfDoc.context);

    const equipmentOcgs = Array.from(ocgMap.values()).filter((o) => o.group === 'equipment');
    if (equipmentOcgs.length > 0) {
      const eqFolder = PDFArray.withContext(pdfDoc.context);
      eqFolder.push(PDFString.of('Equipos e Instalaciones'));

      const projectorOcgs = equipmentOcgs.filter((o) => o.subGroup === 'proyector_led');
      const otherEqOcgs = equipmentOcgs.filter((o) => o.subGroup !== 'proyector_led');

      if (projectorOcgs.length > 0) {
        const projFolder = PDFArray.withContext(pdfDoc.context);
        projFolder.push(PDFString.of(toPdfText(typeGenericLabels.proyector_led || 'Proyector LED')));
        projectorOcgs.forEach((o) => projFolder.push(o.ref));
        eqFolder.push(projFolder);
      }

      otherEqOcgs.forEach((o) => eqFolder.push(o.ref));
      orderArray.push(eqFolder);
    }

    const conduitOcgs = Array.from(ocgMap.values()).filter((o) => o.group === 'conduits');
    if (conduitOcgs.length > 0) {
      const condFolder = PDFArray.withContext(pdfDoc.context);
      condFolder.push(PDFString.of('Cableados / Canalizaciones'));
      conduitOcgs.forEach((o) => condFolder.push(o.ref));
      orderArray.push(condFolder);
    }

    const extraOcgs = Array.from(ocgMap.values()).filter((o) => o.group === 'extras');
    if (extraOcgs.length > 0) {
      const extraFolder = PDFArray.withContext(pdfDoc.context);
      extraFolder.push(PDFString.of('Capas Adicionales'));
      extraOcgs.forEach((o) => extraFolder.push(o.ref));
      orderArray.push(extraFolder);
    }

    const ocgsArray = PDFArray.withContext(pdfDoc.context);
    const onArray = PDFArray.withContext(pdfDoc.context);
    allOcgRefs.forEach((ref) => {
      ocgsArray.push(ref);
      onArray.push(ref);
    });

    const dConfig = pdfDoc.context.obj({
      BaseState: 'ON',
      ON: onArray,
      Order: orderArray,
      ListMode: 'AllPages',
    });

    const ocProperties = pdfDoc.context.obj({
      OCGs: ocgsArray,
      D: dConfig,
    });

    pdfDoc.catalog.set(PDFName.of('OCProperties'), ocProperties);
    pdfDoc.catalog.set(PDFName.of('PageMode'), PDFName.of('UseOC'));
  }

  // 4. Construir páginas A4 Horizontal (841.89 x 595.28 pt)
  const PAGE_W = 841.89;
  const PAGE_H = 595.28;
  const MARGIN_X = 22;
  const MARGIN_TOP = 20;
  const MARGIN_BOTTOM = 22;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  let page = pdfDoc.addPage([PAGE_W, PAGE_H]);
  let cursorY = PAGE_H - MARGIN_TOP;

  // Asignar Properties dictionary de capas OCG a Page 1
  const page1PropsDict = pdfDoc.context.obj({});
  ocgMap.forEach((entry) => {
    page1PropsDict.set(PDFName.of(entry.propName), entry.ref);
  });
  let page1Resources = page.node.Resources();
  if (!page1Resources) {
    page1Resources = pdfDoc.context.obj({});
    page.node.set(PDFName.of('Resources'), page1Resources);
  }
  page1Resources.set(PDFName.of('Properties'), page1PropsDict);

  // =========================================================================
  // ENCABEZADO PROFESIONAL: LOGO BEQA + TÍTULO DISTRIBUCIÓN DE EQUIPOS + METADATA
  // =========================================================================
  const headerH = 38;
  const headerTopY = cursorY;
  const headerBottomY = headerTopY - headerH;
  const accentBlue = hexToRgbColor('#0284c7');
  const slateDark = hexToRgbColor('#0f172a');
  const slateBg = hexToRgbColor('#f8fafc');
  const slateBorder = hexToRgbColor('#cbd5e1');

  // Fondo sutil y barra superior/inferior técnica del encabezado
  page.drawRectangle({
    x: MARGIN_X,
    y: headerBottomY,
    width: CONTENT_W,
    height: headerH,
    color: slateBg,
    borderColor: slateBorder,
    borderWidth: 0.7,
  });
  // Acento lateral izquierdo azul corporativo
  page.drawRectangle({
    x: MARGIN_X,
    y: headerBottomY,
    width: 4,
    height: headerH,
    color: accentBlue,
  });
  // Línea inferior pro bicolor
  page.drawLine({
    start: { x: MARGIN_X, y: headerBottomY },
    end: { x: MARGIN_X + CONTENT_W, y: headerBottomY },
    thickness: 1.4,
    color: slateDark,
  });
  page.drawLine({
    start: { x: MARGIN_X, y: headerBottomY },
    end: { x: MARGIN_X + 160, y: headerBottomY },
    thickness: 1.8,
    color: accentBlue,
  });

  // Logo izquierdo (imagen subida o logo vectorial BEQA integrado)
  let logoEndX = MARGIN_X + 12;
  let customLogoDrawn = false;
  if (companyInfo.logoDataUrl) {
    const logoBytes = await dataUrlToPngBytes(companyInfo.logoDataUrl);
    if (logoBytes) {
      try {
        const logoImg = await pdfDoc.embedPng(logoBytes);
        const maxLogoH = 26;
        const maxLogoW = 105;
        const scale = Math.min(maxLogoW / logoImg.width, maxLogoH / logoImg.height, 1);
        const lw = logoImg.width * scale;
        const lh = logoImg.height * scale;
        page.drawImage(logoImg, {
          x: MARGIN_X + 12,
          y: headerBottomY + (headerH - lh) / 2,
          width: lw,
          height: lh,
        });
        logoEndX = MARGIN_X + 12 + lw + 12;
        customLogoDrawn = true;
      } catch {
        // Fallback to built-in BEQA vector logo
      }
    }
  }

  if (!customLogoDrawn) {
    const badgeX = MARGIN_X + 12;
    const badgeY = headerBottomY + 6;
    const badgeW = 96;
    const badgeH = 26;
    page.drawRectangle({
      x: badgeX,
      y: badgeY,
      width: badgeW,
      height: badgeH,
      color: slateDark,
      borderColor: accentBlue,
      borderWidth: 0.9,
    });
    // Ícono geométrico de energía/acuicultura dentro del badge BEQA
    page.drawRectangle({
      x: badgeX + 5,
      y: badgeY + 5,
      width: 16,
      height: 16,
      color: accentBlue,
    });
    page.drawLine({
      start: { x: badgeX + 14.5, y: badgeY + 18 },
      end: { x: badgeX + 10.5, y: badgeY + 12.5 },
      thickness: 1.3,
      color: rgb(1, 1, 1),
    });
    page.drawLine({
      start: { x: badgeX + 10.5, y: badgeY + 12.5 },
      end: { x: badgeX + 14, y: badgeY + 12.5 },
      thickness: 1.3,
      color: rgb(1, 1, 1),
    });
    page.drawLine({
      start: { x: badgeX + 14, y: badgeY + 12.5 },
      end: { x: badgeX + 11.5, y: badgeY + 8 },
      thickness: 1.3,
      color: rgb(1, 1, 1),
    });
    page.drawText('BEQA', {
      x: badgeX + 26,
      y: badgeY + 11.5,
      size: 11.5,
      font: fontBold,
      color: rgb(1, 1, 1),
    });
    page.drawText('SERVICIOS SPA', {
      x: badgeX + 26,
      y: badgeY + 4.5,
      size: 5.5,
      font: fontBold,
      color: hexToRgbColor('#38bdf8'),
    });
    logoEndX = badgeX + badgeW + 14;
  }

  // Bloque derecho de metadata técnica (Código y Fecha)
  const metaW = 148;
  const metaX = MARGIN_X + CONTENT_W - metaW - 8;
  const metaY = headerBottomY + 5;
  const metaH = headerH - 10;
  page.drawRectangle({
    x: metaX,
    y: metaY,
    width: metaW,
    height: metaH,
    color: rgb(1, 1, 1),
    borderColor: slateBorder,
    borderWidth: 0.7,
  });
  const docCode = toPdfText(companyInfo.code || 'SIEP-2026-01');
  const docDate = toPdfText(new Date().toLocaleDateString('es-CL'));
  page.drawText('CÓDIGO LÁMINA:', {
    x: metaX + 6,
    y: metaY + 17.5,
    size: 5.8,
    font: fontBold,
    color: hexToRgbColor('#64748b'),
  });
  page.drawText(docCode, {
    x: metaX + 66,
    y: metaY + 17.5,
    size: 6.8,
    font: fontBold,
    color: slateDark,
  });
  page.drawText('FECHA EMISIÓN:', {
    x: metaX + 6,
    y: metaY + 6.5,
    size: 5.8,
    font: fontBold,
    color: hexToRgbColor('#64748b'),
  });
  page.drawText(docDate, {
    x: metaX + 66,
    y: metaY + 6.5,
    size: 6.8,
    font: fontBold,
    color: slateDark,
  });

  // Título central pro: DISTRIBUCIÓN DE EQUIPOS
  const titleAreaW = Math.max(120, metaX - logoEndX - 10);
  const titleCenterX = logoEndX + titleAreaW / 2;
  const eyebrowTxt = 'LÁMINA TÉCNICA DE INFRAESTRUCTURA ELÉCTRICA';
  const eyebrowW = fontBold.widthOfTextAtSize(eyebrowTxt, 6.4);
  page.drawText(eyebrowTxt, {
    x: titleCenterX - eyebrowW / 2,
    y: headerBottomY + 25.5,
    size: 6.4,
    font: fontBold,
    color: accentBlue,
  });

  const mainTitleTxt = 'DISTRIBUCIÓN DE EQUIPOS';
  const mainTitleW = fontBold.widthOfTextAtSize(mainTitleTxt, 15.5);
  page.drawText(mainTitleTxt, {
    x: titleCenterX - mainTitleW / 2,
    y: headerBottomY + 9.5,
    size: 15.5,
    font: fontBold,
    color: slateDark,
  });

  cursorY = headerBottomY - 6;

  // Caja del Plano con todas las capas OCG apiladas exactamente en el mismo rectángulo
  const maxPlanH = 206;
  const planPad = 4;
  const aspect = exportHeight / exportWidth;
  let planImgW = CONTENT_W - planPad * 2;
  let planImgH = planImgW * aspect;
  if (planImgH > maxPlanH) {
    planImgH = maxPlanH;
    planImgW = planImgH / aspect;
  }
  const planBoxH = planImgH + planPad * 2;
  const planBoxY = cursorY - planBoxH;

  page.drawRectangle({
    x: MARGIN_X,
    y: planBoxY,
    width: CONTENT_W,
    height: planBoxH,
    color: darkMode ? hexToRgbColor('#020617') : hexToRgbColor('#f8fafc'),
    borderColor: hexToRgbColor('#94a3b8'),
    borderWidth: 1,
  });

  const planImgX = MARGIN_X + (CONTENT_W - planImgW) / 2;
  const planImgY = planBoxY + planPad;
  const s = planImgW / exportWidth;
  const toPdfX = (svgX: number) => planImgX + (svgX - minX) * s;
  const toPdfY = (svgY: number) => planImgY + planImgH - (svgY - minY) * s;

  // Embeber solo los sprites únicos (compartidos por todas las instancias idénticas)
  const embeddedSpriteMap = new Map<string, any>();
  await Promise.all(
    spritePngEntries.map(async ({ key, pngBytes }) => {
      embeddedSpriteMap.set(key, await pdfDoc.embedPng(pngBytes));
    })
  );

  // 4A. PLANO BASE VECTORIAL (Módulos, pasillos y jaulas - siempre visible, 0 PNGs)
  (modules || []).forEach((mod: any) => {
    const bounds = moduleBoundsMap?.[mod.id];
    if (!bounds || !bounds.hasCages) return;

    const { width: headerWidth, height: headerHeight } = getModuleHeaderDimensions(mod);
    const headerX = bounds.boxX + (Number(mod.headerOffsetX) || 0);
    const headerY = bounds.boxY - (headerHeight + 10) + (Number(mod.headerOffsetY) || 0);

    // Encabezado del módulo
    page.drawRectangle({
      x: toPdfX(headerX),
      y: toPdfY(headerY + headerHeight),
      width: headerWidth * s,
      height: headerHeight * s,
      color: darkMode ? hexToRgbColor('#0f172a') : rgb(1, 1, 1),
      borderColor: hexToRgbColor('#94a3b8'),
      borderWidth: Math.max(0.5, 1.8 * s),
    });

    const modNameTxt = toPdfText(mod.name || '');
    const modHeaderFontSize = Math.max(5.5, 18 * s);
    const hasSub = Boolean(mod.subtitle && String(mod.subtitle).trim());
    page.drawText(modNameTxt, {
      x: toPdfX(headerX + 14),
      y: toPdfY(headerY + (hasSub ? 24 : 25)),
      size: modHeaderFontSize,
      font: fontBold,
      color: darkMode ? hexToRgbColor('#f8fafc') : slateDark,
    });
    if (hasSub) {
      page.drawText(toPdfText(mod.subtitle), {
        x: toPdfX(headerX + 14),
        y: toPdfY(headerY + 48),
        size: modHeaderFontSize,
        font: fontBold,
        color: darkMode ? hexToRgbColor('#94a3b8') : hexToRgbColor('#475569'),
      });
    }

    // Estructura/pasillos del módulo
    page.drawRectangle({
      x: toPdfX(bounds.boxX),
      y: toPdfY(bounds.boxY + bounds.totalH),
      width: bounds.totalW * s,
      height: bounds.totalH * s,
      color: darkMode ? hexToRgbColor('#334155') : hexToRgbColor('#64748b'),
      borderColor: darkMode ? hexToRgbColor('#475569') : hexToRgbColor('#334155'),
      borderWidth: Math.max(0.6, 2.5 * s),
    });
  });

  // Jaulas vectoriales
  (cages || []).forEach((cage: any) => {
    const cSize = Number(cage.size) || 96;
    const cx = Number(cage.x) || 0;
    const cy = Number(cage.y) || 0;

    page.drawRectangle({
      x: toPdfX(cx),
      y: toPdfY(cy + cSize),
      width: cSize * s,
      height: cSize * s,
      color: darkMode ? hexToRgbColor('#0c4a6e') : hexToRgbColor('#bae6fd'),
      borderColor: darkMode ? hexToRgbColor('#38bdf8') : hexToRgbColor('#0284c7'),
      borderWidth: Math.max(0.5, 1.8 * s),
    });

    if (cage.photoperiodActive) {
      const centerPdfX = toPdfX(cx + cSize / 2);
      const centerPdfY = toPdfY(cy + cSize / 2);
      page.drawCircle({
        x: centerPdfX,
        y: centerPdfY,
        size: cSize * 0.42 * s,
        color: hexToRgbColor('#f59e0b'),
        opacity: 0.14,
      });
      page.drawCircle({
        x: centerPdfX,
        y: centerPdfY,
        size: cSize * 0.28 * s,
        color: hexToRgbColor('#fde047'),
        opacity: 0.22,
      });
      page.drawCircle({
        x: toPdfX(cx + cSize - 14),
        y: toPdfY(cy + 14),
        size: Math.max(1.2, 5 * s),
        color: hexToRgbColor('#f59e0b'),
        borderColor: rgb(1, 1, 1),
        borderWidth: Math.max(0.4, 1.5 * s),
      });
    }

    const displayText =
      cage.label !== undefined ? String(cage.label) : String(cage.number ?? '');
    if (cage.showLabel !== false && displayText !== '') {
      const safeLabel = toPdfText(displayText);
      const fontSize = Math.max(5.0, 16 * s);
      const tw = fontBold.widthOfTextAtSize(safeLabel, fontSize);
      page.drawText(safeLabel, {
        x: toPdfX(cx + cSize / 2) - tw / 2,
        y: toPdfY(cy + cSize / 2) - fontSize * 0.34,
        size: fontSize,
        font: fontBold,
        color: darkMode ? hexToRgbColor('#f0f9ff') : slateDark,
      });
    }
  });

  // 4B. TRONCAL SUBMARINA (Vectorial dentro de su OCG)
  if (trunkSpec) {
    const trunkOcg = ocgMap.get('trunk');
    if (trunkOcg) {
      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(trunkOcg.propName),
        ])
      );
      page.drawLine({
        start: { x: toPdfX(trunkSpec.x1), y: toPdfY(trunkSpec.y1) },
        end: { x: toPdfX(trunkSpec.x2), y: toPdfY(trunkSpec.y2) },
        thickness: Math.max(1.0, 4 * s),
        color: hexToRgbColor('#0284c7'),
        dashArray: [Math.max(2, 10 * s), Math.max(1.5, 6 * s)],
      });
      if (trunkSpec.labelText) {
        const safeTxt = toPdfText(trunkSpec.labelText);
        const fs = Math.max(4.5, 10.5 * s);
        const tw = fontBold.widthOfTextAtSize(safeTxt, fs);
        const badgeW = Math.max(148 * s, tw + 8);
        const badgeH = Math.max(8, 22 * s);
        const bx = toPdfX(trunkSpec.labelPos.x) - badgeW / 2;
        const by = toPdfY(trunkSpec.labelPos.y - 2) - badgeH / 2;
        page.drawRectangle({
          x: bx,
          y: by,
          width: badgeW,
          height: badgeH,
          color: darkMode ? hexToRgbColor('#0f172a') : rgb(1, 1, 1),
          borderColor: hexToRgbColor('#0284c7'),
          borderWidth: Math.max(0.5, 1.5 * s),
        });
        page.drawText(safeTxt, {
          x: bx + (badgeW - tw) / 2,
          y: by + badgeH / 2 - fs * 0.34,
          size: fs,
          font: fontBold,
          color: darkMode ? hexToRgbColor('#38bdf8') : hexToRgbColor('#0369a1'),
        });
      }
      page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
    }
  }

  // 4C. CANALIZACIONES VECTORIALES POR FASE (Cero PNGs, respuesta instantánea)
  for (const layer of conduitLayers) {
    const ocgEntry = ocgMap.get(layer.id);
    if (!ocgEntry) continue;

    const strokeCol = hexToRgbColor(layer.color);
    const dashArr = parsePdfDashArray(layer.dashArray, s, 0.8);
    const lineThickness = Math.max(0.9, 3.5 * s);

    page.pushOperators(
      PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
        PDFName.of('OC'),
        PDFName.of(ocgEntry.propName),
      ])
    );

    for (const item of layer.items) {
      const pts = item.points;
      for (let i = 0; i < pts.length - 1; i++) {
        page.drawLine({
          start: { x: toPdfX(pts[i].x), y: toPdfY(pts[i].y) },
          end: { x: toPdfX(pts[i + 1].x), y: toPdfY(pts[i + 1].y) },
          thickness: lineThickness,
          color: strokeCol,
          lineCap: LineCapStyle.Round,
          ...(dashArr ? { dashArray: dashArr } : {}),
        });
      }

      // Nodos intermedios
      for (let i = 1; i < pts.length - 1; i++) {
        page.drawCircle({
          x: toPdfX(pts[i].x),
          y: toPdfY(pts[i].y),
          size: Math.max(1.0, 3 * s),
          color: strokeCol,
          borderColor: rgb(1, 1, 1),
          borderWidth: Math.max(0.35, 1.2 * s),
        });
      }

      // Nodo inicio
      const startPt = pts[0];
      page.drawCircle({
        x: toPdfX(startPt.x),
        y: toPdfY(startPt.y),
        size: Math.max(1.3, 4.2 * s),
        color: rgb(1, 1, 1),
        borderColor: strokeCol,
        borderWidth: Math.max(0.5, 1.8 * s),
      });
      page.drawCircle({
        x: toPdfX(startPt.x),
        y: toPdfY(startPt.y),
        size: Math.max(0.55, 1.7 * s),
        color: strokeCol,
      });

      // Nodo terminal
      const endPt = pts[pts.length - 1];
      const ex = toPdfX(endPt.x);
      const ey = toPdfY(endPt.y);
      page.drawCircle({
        x: ex,
        y: ey,
        size: Math.max(2.2, 8.5 * s),
        color: strokeCol,
        opacity: 0.16,
      });
      page.drawCircle({
        x: ex,
        y: ey,
        size: Math.max(1.5, 5.5 * s),
        color: rgb(1, 1, 1),
        borderColor: strokeCol,
        borderWidth: Math.max(0.55, 2.1 * s),
      });
      const crossR = Math.max(0.8, 2.4 * s);
      const crossThick = Math.max(0.45, 1.6 * s);
      page.drawLine({
        start: { x: ex - crossR, y: ey },
        end: { x: ex + crossR, y: ey },
        thickness: crossThick,
        color: strokeCol,
      });
      page.drawLine({
        start: { x: ex, y: ey - crossR },
        end: { x: ex, y: ey + crossR },
        thickness: crossThick,
        color: strokeCol,
      });
    }

    page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
  }

  // 4D. ANOTACIONES (Sprites recortados)
  if (annotationItems.length > 0) {
    const annOcg = ocgMap.get('annotation');
    if (annOcg) {
      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(annOcg.propName),
        ])
      );
      for (const annItem of annotationItems) {
        const img = embeddedSpriteMap.get(annItem.spriteKey);
        if (!img) continue;
        const halfPdf = annItem.halfSpan * s;
        page.drawImage(img, {
          x: toPdfX(annItem.x) - halfPdf,
          y: toPdfY(annItem.y) - halfPdf,
          width: halfPdf * 2,
          height: halfPdf * 2,
        });
      }
      page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
    }
  }

  // 4E. EQUIPOS (Sprites pequeños compartidos por tipo/marca)
  const iconHalfPdf = ICON_HALF_SVG * s;
  for (const layer of equipmentLayers) {
    const ocgEntry = ocgMap.get(layer.id);
    if (!ocgEntry) continue;

    page.pushOperators(
      PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
        PDFName.of('OC'),
        PDFName.of(ocgEntry.propName),
      ])
    );

    // Primero dibujar líneas/flechas de vínculo al punto real (quedan debajo del ícono y dentro de su misma capa OCG)
    for (const item of layer.items) {
      if (!item.leaderTarget) continue;
      const ox = item.x;
      const oy = item.y;
      const tx = item.leaderTarget.x;
      const ty = item.leaderTarget.y;
      const dist = Math.hypot(tx - ox, ty - oy);
      if (dist < 4) continue;

      const ux = (tx - ox) / dist;
      const uy = (ty - oy) / dist;
      const startOffset = Math.min(18, dist * 0.4);
      const sx = ox + ux * startOffset;
      const sy = oy + uy * startOffset;

      const lineCol = hexToRgbColor(item.strokeColor);
      const haloCol = darkMode ? hexToRgbColor('#0f172a') : rgb(1, 1, 1);
      const arrowLen = Math.min(11, dist * 0.45);
      const arrowHalfW = 4.6;
      const endX = item.leaderArrow ? tx - ux * (arrowLen * 0.85) : tx;
      const endY = item.leaderArrow ? ty - uy * (arrowLen * 0.85) : ty;
      const dashArr =
        item.leaderStyle === 'dashed' ? parsePdfDashArray('6 4', s, 0.9) : undefined;

      page.drawLine({
        start: { x: toPdfX(sx), y: toPdfY(sy) },
        end: { x: toPdfX(endX), y: toPdfY(endY) },
        thickness: Math.max(1.2, 4.2 * s),
        color: haloCol,
        opacity: 0.72,
        lineCap: LineCapStyle.Round,
      });

      page.drawLine({
        start: { x: toPdfX(sx), y: toPdfY(sy) },
        end: { x: toPdfX(endX), y: toPdfY(endY) },
        thickness: Math.max(0.75, 2.2 * s),
        color: lineCol,
        lineCap: LineCapStyle.Round,
        ...(dashArr ? { dashArray: dashArr } : {}),
      });

      if (item.leaderArrow) {
        const b1x = (-ux * arrowLen + -uy * arrowHalfW) * s;
        const b1y = (-uy * arrowLen + ux * arrowHalfW) * s;
        const b2x = (-ux * arrowLen - -uy * arrowHalfW) * s;
        const b2y = (-uy * arrowLen - ux * arrowHalfW) * s;
        page.drawSvgPath(
          `M 0 0 L ${b1x.toFixed(2)} ${b1y.toFixed(2)} L ${b2x.toFixed(2)} ${b2y.toFixed(2)} Z`,
          {
            x: toPdfX(tx),
            y: toPdfY(ty),
            color: lineCol,
            borderColor: haloCol,
            borderWidth: Math.max(0.3, 0.9 * s),
          }
        );
      } else {
        page.drawCircle({
          x: toPdfX(tx),
          y: toPdfY(ty),
          size: Math.max(1.4, 4.2 * s),
          color: lineCol,
          borderColor: haloCol,
          borderWidth: Math.max(0.45, 1.5 * s),
        });
      }
    }

    for (const item of layer.items) {
      const img = embeddedSpriteMap.get(item.spriteKey);
      if (!img) continue;
      page.drawImage(img, {
        x: toPdfX(item.x) - iconHalfPdf,
        y: toPdfY(item.y) - iconHalfPdf,
        width: iconHalfPdf * 2,
        height: iconHalfPdf * 2,
      });
    }

    page.pushOperators(PDFOperator.of(PDFOperatorNames.EndMarkedContent));
  }

  // 4F. ETIQUETAS VECTORIALES (Canalizaciones y Equipos, controladas por capa padre + Etiquetas en Plano)
  const labelsOcg = ocgMap.get('labels_master');
  if (labelsOcg) {
    for (const layer of conduitLayers) {
      if (!layer.hasLabels) continue;
      const parentOcg = ocgMap.get(layer.id);
      if (!parentOcg) continue;

      const strokeCol = hexToRgbColor(layer.color);
      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(parentOcg.propName),
        ]),
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(labelsOcg.propName),
        ])
      );

      for (const item of layer.items) {
        if (!item.labelText) continue;
        const safeTxt = toPdfText(item.labelText);
        const fs = Math.max(4.0, 8.2 * s);
        const tw = fontBold.widthOfTextAtSize(safeTxt, fs);
        const badgeW = Math.max(112 * s, tw + 6);
        const badgeH = Math.max(7.2, 16 * s);
        const cx = toPdfX(item.labelPt.x);
        const cy = toPdfY(item.labelPt.y - 13);

        page.drawRectangle({
          x: cx - badgeW / 2,
          y: cy - badgeH / 2,
          width: badgeW,
          height: badgeH,
          color: darkMode ? hexToRgbColor('#0f172a') : rgb(1, 1, 1),
          opacity: 0.94,
          borderColor: strokeCol,
          borderWidth: Math.max(0.45, 1.3 * s),
        });
        page.drawText(safeTxt, {
          x: cx - tw / 2,
          y: cy - fs * 0.34,
          size: fs,
          font: fontBold,
          color: strokeCol,
        });
      }

      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.EndMarkedContent),
        PDFOperator.of(PDFOperatorNames.EndMarkedContent)
      );
    }

    for (const layer of equipmentLayers) {
      if (!layer.hasLabels) continue;
      const parentOcg = ocgMap.get(layer.id);
      if (!parentOcg) continue;

      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(parentOcg.propName),
        ]),
        PDFOperator.of(PDFOperatorNames.BeginMarkedContentSequence, [
          PDFName.of('OC'),
          PDFName.of(labelsOcg.propName),
        ])
      );

      for (const item of layer.items) {
        if (!item.labelText) continue;
        const safeTxt = toPdfText(item.labelText);
        const fs = Math.max(4.0, 8.5 * s);
        const tw = fontBold.widthOfTextAtSize(safeTxt, fs);
        const badgeW = Math.max(68 * s, tw + 5);
        const badgeH = Math.max(6.8, 15 * s);
        const cx = toPdfX(item.x);
        const cy = toPdfY(item.y + 25.5);

        page.drawRectangle({
          x: cx - badgeW / 2,
          y: cy - badgeH / 2,
          width: badgeW,
          height: badgeH,
          color: darkMode ? hexToRgbColor('#0f172a') : rgb(1, 1, 1),
          opacity: 0.94,
          borderColor: hexToRgbColor(item.labelStroke),
          borderWidth: Math.max(0.4, 1.0 * s),
        });
        page.drawText(safeTxt, {
          x: cx - tw / 2,
          y: cy - fs * 0.34,
          size: fs,
          font: fontBold,
          color: darkMode ? hexToRgbColor('#f8fafc') : slateDark,
        });
      }

      page.pushOperators(
        PDFOperator.of(PDFOperatorNames.EndMarkedContent),
        PDFOperator.of(PDFOperatorNames.EndMarkedContent)
      );
    }
  }

  cursorY = planBoxY - 8;

  // =========================================================================
  // BLOQUE DE TÍTULO Y KPIs (SIEMPRE COMPLETOS Y SIN CAMBIOS)
  // =========================================================================
  const tbRow1H = 26;
  const tbRow2H = 26;
  const tbCol1W = CONTENT_W * 0.36;
  const tbCol2W = CONTENT_W * 0.32;
  const tbCol3W = CONTENT_W * 0.32;
  const borderDark = hexToRgbColor('#0f172a');
  const textDark = hexToRgbColor('#0f172a');
  const textMuted = hexToRgbColor('#475569');

  const drawLabeledBox = (
    x: number,
    topY: number,
    w: number,
    h: number,
    label: string,
    value: string,
    isLink = false
  ) => {
    page.drawRectangle({
      x,
      y: topY - h,
      width: w,
      height: h,
      borderColor: borderDark,
      borderWidth: 0.9,
      color: rgb(1, 1, 1),
    });
    page.drawText(toPdfText(label).toUpperCase(), {
      x: x + 5,
      y: topY - 9,
      size: 6.2,
      font: fontBold,
      color: textMuted,
    });
    const valText = wrapPdfText(value || '-', fontBold, 8.2, w - 10)[0];
    page.drawText(valText, {
      x: x + 5,
      y: topY - 20,
      size: 8.2,
      font: isLink ? fontBold : fontBold,
      color: isLink ? hexToRgbColor('#0284c7') : textDark,
    });
  };

  drawLabeledBox(MARGIN_X, cursorY, tbCol1W, tbRow1H, 'Proyecto', companyInfo.projectName || '-');
  drawLabeledBox(
    MARGIN_X + tbCol1W,
    cursorY,
    tbCol2W,
    tbRow1H,
    'Cliente / Mandante',
    companyInfo.clientName || '-'
  );
  drawLabeledBox(
    MARGIN_X + tbCol1W + tbCol2W,
    cursorY,
    tbCol3W,
    tbRow1H,
    'Centro / Pontón',
    companyInfo.centerName || '-'
  );
  cursorY -= tbRow1H;

  drawLabeledBox(
    MARGIN_X,
    cursorY,
    tbCol1W + tbCol2W,
    tbRow2H,
    'Descripción del Alcance',
    companyInfo.projectDescription || '-'
  );
  drawLabeledBox(
    MARGIN_X + tbCol1W + tbCol2W,
    cursorY,
    tbCol3W,
    tbRow2H,
    'Coordenadas Geográficas',
    companyInfo.coordinates || 'Sin coordenadas',
    Boolean(mapsLink)
  );

  // Link clickable de Google Maps en Coordenadas
  if (mapsLink && /^https?:\/\//i.test(mapsLink)) {
    const coordX = MARGIN_X + tbCol1W + tbCol2W;
    const linkAnnot = pdfDoc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: [coordX, cursorY - tbRow2H, coordX + tbCol3W, cursorY],
      Border: [0, 0, 0],
      A: {
        Type: 'Action',
        S: 'URI',
        URI: PDFString.of(mapsLink),
      },
    });
    const linkRef = pdfDoc.context.register(linkAnnot);
    const existingAnnots = page.node.get(PDFName.of('Annots'));
    if (existingAnnots instanceof PDFArray) {
      existingAnnots.push(linkRef);
    } else {
      page.node.set(PDFName.of('Annots'), pdfDoc.context.obj([linkRef]));
    }
  }

  cursorY -= tbRow2H + 7;

  // KPIs Row
  const safeObjects = Array.isArray(objects) ? objects : [];
  const safeConduits = Array.isArray(conduits) ? conduits : [];
  const safeCages = Array.isArray(cages) ? cages : [];

  const computedSuppliedWatts = safeObjects.reduce(
    (acc, o) => (o.type === 'tablero' ? acc + (Number(o.power) || Number(o.watts) || 0) : acc),
    0
  );
  const computedTotalWatts = safeObjects.reduce(
    (acc, o) => (o.type === 'tablero' ? acc : acc + (Number(o.power) || Number(o.watts) || 0)),
    0
  );
  const computedGrandTotalMeters = Number(
    safeConduits
      .reduce((acc, c) => acc + (Number(calculateConduitMetrics(c)?.totalMeters) || 0), 0)
      .toFixed(1)
  );

  const installedSystemsSet = new Set<string>();
  safeObjects.forEach((o) => {
    const rawPhase = String(o.phase || '').trim();
    if (!rawPhase) return;
    if (rawPhase === 'luces_perimetrales') installedSystemsSet.add('Luces Perimetrales');
    else if (rawPhase === 'fotoperiodo') installedSystemsSet.add('Fotoperiodo LED');
    else if (rawPhase === 'fuerza_aux') installedSystemsSet.add('Fuerza 220V Auxiliar');
    else if (rawPhase === 'control') installedSystemsSet.add('Control / Tableros');
    else if (rawPhase === 'monitoreo') installedSystemsSet.add('Monitoreo / Cámaras');
    else if (rawPhase === 'alimentacion') installedSystemsSet.add('Alimentación');
    else {
      installedSystemsSet.add(
        rawPhase.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
      );
    }
  });
  const installedSystems = Array.from(installedSystemsSet);

  const kpiGap = 5;
  const kpiW1 = 118;
  const kpiW3 = 108;
  const kpiW4 = 100;
  const kpiW5 = 100;
  const kpiW2 = Math.max(150, CONTENT_W - kpiGap * 4 - (kpiW1 + kpiW3 + kpiW4 + kpiW5));
  const kpiH = 30;
  const kpiBg = hexToRgbColor('#f1f5f9');
  const kpiBorder = hexToRgbColor('#cbd5e1');

  const drawKpiBox = (x: number, w: number, label: string, val?: string) => {
    page.drawRectangle({
      x,
      y: cursorY - kpiH,
      width: w,
      height: kpiH,
      color: kpiBg,
      borderColor: kpiBorder,
      borderWidth: 0.7,
    });
    page.drawText(toPdfText(label).toUpperCase(), {
      x: x + 6,
      y: cursorY - 10,
      size: 6.2,
      font: fontBold,
      color: hexToRgbColor('#64748b'),
    });
    if (val !== undefined) {
      page.drawText(toPdfText(val), {
        x: x + 6,
        y: cursorY - 22,
        size: 9.2,
        font: fontBold,
        color: textDark,
      });
    }
  };

  drawKpiBox(
    MARGIN_X,
    kpiW1,
    'Jaulas Totales',
    `${safeCages.length} (${safeCages[0]?.dimensions || '30m x 30m'})`
  );
  drawKpiBox(MARGIN_X + kpiW1 + kpiGap, kpiW2, 'Checklist Sistemas Instalados');

  // Badges dentro de Checklist Sistemas Instalados
  const badgeStartX = MARGIN_X + kpiW1 + kpiGap + 6;
  let badgeX = badgeStartX;
  let badgeY = cursorY - 23;
  if (installedSystems.length === 0) {
    page.drawText('Sin sistemas registrados', {
      x: badgeX,
      y: badgeY + 2,
      size: 7.5,
      font: fontBold,
      color: hexToRgbColor('#64748b'),
    });
  } else {
    for (const sys of installedSystems) {
      const labelTxt = toPdfText(sys);
      const txtW = fontBold.widthOfTextAtSize(labelTxt, 6.8);
      const pillW = txtW + 16;
      if (badgeX + pillW > MARGIN_X + kpiW1 + kpiGap + kpiW2 - 6) {
        break;
      }
      page.drawRectangle({
        x: badgeX,
        y: badgeY - 1,
        width: pillW,
        height: 11.5,
        color: hexToRgbColor('#ecfdf5'),
        borderColor: hexToRgbColor('#10b981'),
        borderWidth: 0.7,
      });
      // Vector check mark
      page.drawLine({
        start: { x: badgeX + 3.5, y: badgeY + 4.2 },
        end: { x: badgeX + 5.2, y: badgeY + 2.4 },
        thickness: 1.1,
        color: hexToRgbColor('#059669'),
      });
      page.drawLine({
        start: { x: badgeX + 5.2, y: badgeY + 2.4 },
        end: { x: badgeX + 8.5, y: badgeY + 6.8 },
        thickness: 1.1,
        color: hexToRgbColor('#059669'),
      });
      page.drawText(labelTxt, {
        x: badgeX + 11.5,
        y: badgeY + 2.2,
        size: 6.8,
        font: fontBold,
        color: hexToRgbColor('#065f46'),
      });
      badgeX += pillW + 4;
    }
  }

  drawKpiBox(
    MARGIN_X + kpiW1 + kpiW2 + kpiGap * 2,
    kpiW3,
    'Potencia Suministrada',
    `${(computedSuppliedWatts / 1000).toFixed(2)} kW`
  );
  drawKpiBox(
    MARGIN_X + kpiW1 + kpiW2 + kpiW3 + kpiGap * 3,
    kpiW4,
    'Potencia Total',
    `${(computedTotalWatts / 1000).toFixed(2)} kW`
  );
  drawKpiBox(
    MARGIN_X + kpiW1 + kpiW2 + kpiW3 + kpiW4 + kpiGap * 4,
    kpiW5,
    'Cable Canalizado',
    `${computedGrandTotalMeters} m`
  );

  cursorY -= kpiH + 5;

  const resolvedLightsSockets: LightsAndSocketsPowerSummary =
    params.lightsAndSocketsPower ||
    buildLightsAndSocketsPowerSummary(safeObjects, safeCages, modules, moduleBoundsMap);

  const hasSubModBreakdown =
    resolvedLightsSockets.lights.byModule.length > 1 ||
    resolvedLightsSockets.sockets.byModule.length > 1;
  const subKpiH = hasSubModBreakdown ? 36 : 28;
  const subKpiW = (CONTENT_W - kpiGap) / 2;

  const drawSubPowerKpiBox = (
    x: number,
    w: number,
    title: string,
    summary: LightsAndSocketsPowerSummary['lights'],
    bgHex: string,
    borderHex: string,
    labelHex: string
  ) => {
    page.drawRectangle({
      x,
      y: cursorY - subKpiH,
      width: w,
      height: subKpiH,
      color: hexToRgbColor(bgHex),
      borderColor: hexToRgbColor(borderHex),
      borderWidth: 0.7,
    });
    page.drawText(toPdfText(title).toUpperCase(), {
      x: x + 6,
      y: cursorY - 9.5,
      size: 6.2,
      font: fontBold,
      color: hexToRgbColor(labelHex),
    });
    const mainVal = toPdfText(`${summary.kw} kW`);
    page.drawText(mainVal, {
      x: x + 6,
      y: cursorY - 21,
      size: 9.2,
      font: fontBold,
      color: textDark,
    });
    const mainW = fontBold.widthOfTextAtSize(mainVal, 9.2);
    const detailTxt = toPdfText(`(${summary.watts} W · ${summary.count} unid.)`);
    page.drawText(detailTxt, {
      x: x + 6 + mainW + 6,
      y: cursorY - 20.5,
      size: 7.2,
      font: fontRegular,
      color: textMuted,
    });
    if (summary.byModule.length > 1) {
      const modsTxt = toPdfText(
        summary.byModule.map((m) => `${m.moduleId}: ${m.kw} kW (${m.count})`).join(' · ')
      );
      const wrappedMods = wrapPdfText(modsTxt, fontRegular, 6.6, w - 12)[0] || '';
      page.drawText(wrappedMods, {
        x: x + 6,
        y: cursorY - 31,
        size: 6.6,
        font: fontRegular,
        color: textMuted,
      });
    }
  };

  drawSubPowerKpiBox(
    MARGIN_X,
    subKpiW,
    'Potencia Luces (Proyectores)',
    resolvedLightsSockets.lights,
    '#fffbeb',
    '#fcd34d',
    '#92400e'
  );
  drawSubPowerKpiBox(
    MARGIN_X + subKpiW + kpiGap,
    subKpiW,
    'Potencia Enchufes (Estimada)',
    resolvedLightsSockets.sockets,
    '#f0f9ff',
    '#7dd3fc',
    '#075985'
  );

  cursorY -= subKpiH + 9;

  // =========================================================================
  // HELPERS DE PAGINACIÓN Y TABLAS VECTORIALES
  // =========================================================================
  const ensureSpace = (neededHeight: number) => {
    if (cursorY - neededHeight < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([PAGE_W, PAGE_H]);
      cursorY = PAGE_H - MARGIN_TOP;
      return true;
    }
    return false;
  };

  interface TableCol {
    header: string;
    superscript?: string;
    width: number;
    align?: 'left' | 'center' | 'right';
  }

  const drawTableHeader = (cols: TableCol[], headerH = 18) => {
    let x = MARGIN_X;
    for (const col of cols) {
      page.drawRectangle({
        x,
        y: cursorY - headerH,
        width: col.width,
        height: headerH,
        color: hexToRgbColor('#0f172a'),
        borderColor: hexToRgbColor('#334155'),
        borderWidth: 0.5,
      });
      const txt = toPdfText(col.header);
      const sup = col.superscript ? toPdfText(col.superscript) : '';
      const txtW = fontBold.widthOfTextAtSize(txt, 7.2);
      const supW = sup ? fontBold.widthOfTextAtSize(sup, 4.8) + 0.8 : 0;
      const totalW = txtW + supW;
      let tx = x + 4;
      if (col.align === 'center') tx = x + (col.width - totalW) / 2;
      else if (col.align === 'right') tx = x + col.width - totalW - 4;
      page.drawText(txt, {
        x: tx,
        y: cursorY - 11.5,
        size: 7.2,
        font: fontBold,
        color: rgb(1, 1, 1),
      });
      if (sup) {
        page.drawText(sup, {
          x: tx + txtW + 0.8,
          y: cursorY - 8.5,
          size: 4.8,
          font: fontBold,
          color: rgb(1, 1, 1),
        });
      }
      x += col.width;
    }
    cursorY -= headerH;
  };

  // =========================================================================
  // TABLA 1: EQUIPOS INSTALADOS (DATOS COMPLETOS)
  // =========================================================================
  const eqCols: TableCol[] = [
    { header: 'Cant.', width: 32, align: 'center' },
    { header: 'Marca', width: 64, align: 'left' },
    { header: 'TAGs Agrupados', width: 98, align: 'left' },
    { header: 'Módulo', width: 66, align: 'left' },
    { header: 'Ubicación', width: 78, align: 'left' },
    { header: 'Especificación Técnica', width: 178, align: 'left' },
    { header: 'Sistema', width: 88, align: 'left' },
    { header: 'Pot. Unit.', width: 48, align: 'right' },
    { header: 'Pot. Total', width: 52, align: 'right' },
    { header: 'Estado', width: CONTENT_W - (32 + 64 + 98 + 66 + 78 + 178 + 88 + 48 + 52), align: 'left' },
  ];

  if (summarizedEquipment.length > 0) {
    ensureSpace(36);
    drawTableHeader(eqCols);

    for (const g of summarizedEquipment) {
      const rawTags = Array.isArray(g.tags)
        ? g.tags.filter((t: any) => t && String(t).trim() !== '' && String(t).trim() !== '-').join(', ')
        : String(g.tagsLabel || '').trim();
      const hasValidTags = rawTags !== '' && rawTags !== '-' && rawTags.toLowerCase() !== 'sin tag';
      const displayTags = hasValidTags ? rawTags : 'SIN INFORMACION';
      const brandLabel = String(g.brand || '').trim() || 'Sin Marca';
      const specText = String(g.spec || '').trim() || '-';
      const notesText = String(g.notesLabel || '').trim();

      const rawSystem = String(g.phase || '').trim();
      const systemLabel = String(
        g.systemLabel ||
          phaseConfigs?.[rawSystem]?.label ||
          (rawSystem ? rawSystem.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : '')
      ).trim();
      const hasValidSystem = systemLabel !== '' && systemLabel !== '-';
      const systemDisplay = hasValidSystem ? systemLabel : 'SIN INFORMACION';

      const locationText = String(g.locationsLabel || '').trim();
      const hasValidLocation = locationText !== '' && locationText !== '-';
      const displayLocation = hasValidLocation ? locationText : 'SIN INFORMACION';
      const tableroItems = Array.isArray(g.tableroItems) ? g.tableroItems : [];

      const brandLines = wrapPdfText(brandLabel, fontBold, 7.2, eqCols[1].width - 8);
      const tagLines =
        tableroItems.length > 0
          ? tableroItems.map((tb: any) =>
              tb.tag && tb.tag !== '-' && tb.tag.toLowerCase() !== 'sin tag'
                ? tb.tag
                : 'SIN INFORMACION'
            )
          : wrapPdfText(displayTags, fontBold, 7.2, eqCols[2].width - 8);
      const modLines = wrapPdfText(g.modulesLabel || '-', fontRegular, 7.2, eqCols[3].width - 8);
      const locLines = wrapPdfText(displayLocation, fontRegular, 7.2, eqCols[4].width - 8);
      const specLines = wrapPdfText(specText, fontRegular, 7.2, eqCols[5].width - 8);
      const notesLines = notesText
        ? wrapPdfText(`Notas de mantención: ${notesText}`, fontRegular, 6.4, eqCols[5].width - 8)
        : [];
      const systemLines = wrapPdfText(systemDisplay, fontRegular, 7.2, eqCols[6].width - 8);
      const statusLines = wrapPdfText(g.summaryStatus || '-', fontRegular, 7.2, eqCols[9].width - 8);

      const maxLineCount = Math.max(
        1,
        brandLines.length,
        tableroItems.length > 0 ? tableroItems.length * 1.45 : tagLines.length,
        modLines.length,
        locLines.length,
        specLines.length + notesLines.length,
        systemLines.length,
        statusLines.length
      );
      const rowH = Math.max(17, Math.ceil(maxLineCount * 9.5) + 7);

      if (ensureSpace(rowH)) {
        drawTableHeader(eqCols);
      }

      let x = MARGIN_X;
      for (let ci = 0; ci < eqCols.length; ci++) {
        page.drawRectangle({
          x,
          y: cursorY - rowH,
          width: eqCols[ci].width,
          height: rowH,
          color: rgb(1, 1, 1),
          borderColor: kpiBorder,
          borderWidth: 0.5,
        });
        x += eqCols[ci].width;
      }

      const drawCellLines = (
        colIdx: number,
        lines: string[],
        font: any,
        size: number,
        color: any,
        align: 'left' | 'center' | 'right' = 'left'
      ) => {
        let cellX = MARGIN_X;
        for (let i = 0; i < colIdx; i++) cellX += eqCols[i].width;
        const colW = eqCols[colIdx].width;
        lines.forEach((ln, idx) => {
          const safeLn = toPdfText(ln);
          const tw = font.widthOfTextAtSize(safeLn, size);
          let tx = cellX + 4;
          if (align === 'center') tx = cellX + (colW - tw) / 2;
          else if (align === 'right') tx = cellX + colW - tw - 4;
          page.drawText(safeLn, {
            x: tx,
            y: cursorY - 10.5 - idx * 9.2,
            size,
            font,
            color,
          });
        });
      };

      drawCellLines(0, [String(g.count)], fontBold, 7.6, textDark, 'center');
      drawCellLines(1, brandLines, fontBold, 7.2, hexToRgbColor('#3730a3'));

      if (tableroItems.length > 0) {
        const tagCellX = MARGIN_X + eqCols[0].width + eqCols[1].width;
        tableroItems.forEach((tb: any, idx: number) => {
          const tbTag =
            tb.tag && tb.tag !== '-' && tb.tag.toLowerCase() !== 'sin tag'
              ? tb.tag
              : 'SIN INFORMACION';
          const isMuted = tbTag === 'SIN INFORMACION';
          const itemY = cursorY - 10 - idx * 14;
          if (tb.symbolType === 'enchufe_220v') {
            drawEnchufeVectorIcon(page, tagCellX + 10, itemY + 2, tb);
          } else {
            drawTableroVectorIcon(page, tagCellX + 10, itemY + 2, tb);
          }
          const wrappedTag = wrapPdfText(tbTag, fontBold, 7.1, eqCols[2].width - 24)[0];
          page.drawText(wrappedTag, {
            x: tagCellX + 20,
            y: itemY - 0.5,
            size: 7.1,
            font: isMuted ? fontItalic : fontBold,
            color: isMuted ? hexToRgbColor('#64748b') : textDark,
          });
        });
      } else {
        drawCellLines(
          2,
          tagLines,
          hasValidTags ? fontBold : fontItalic,
          7.2,
          hasValidTags ? textDark : hexToRgbColor('#64748b')
        );
      }

      drawCellLines(3, modLines, fontRegular, 7.2, textDark);
      drawCellLines(
        4,
        locLines,
        hasValidLocation ? fontRegular : fontItalic,
        7.2,
        hasValidLocation ? textDark : hexToRgbColor('#64748b')
      );

      // Spec + Notes
      let specCellX = MARGIN_X;
      for (let i = 0; i < 5; i++) specCellX += eqCols[i].width;
      specLines.forEach((ln, idx) => {
        page.drawText(toPdfText(ln), {
          x: specCellX + 4,
          y: cursorY - 10.5 - idx * 9.2,
          size: 7.2,
          font: fontRegular,
          color: textDark,
        });
      });
      notesLines.forEach((ln, idx) => {
        page.drawText(toPdfText(ln), {
          x: specCellX + 4,
          y: cursorY - 10.5 - (specLines.length + idx) * 8.6,
          size: 6.4,
          font: fontRegular,
          color: textMuted,
        });
      });

      drawCellLines(
        6,
        systemLines,
        hasValidSystem ? fontBold : fontItalic,
        7.2,
        hasValidSystem ? textDark : hexToRgbColor('#64748b')
      );
      drawCellLines(7, [`${g.unitPower || 0} W`], fontRegular, 7.2, textDark, 'right');
      drawCellLines(8, [`${g.totalPower || 0} W`], fontBold, 7.2, textDark, 'right');
      drawCellLines(9, statusLines, fontRegular, 7.2, textDark);

      cursorY -= rowH;
    }

    cursorY -= 8;
  }

  // =========================================================================
  // TABLAS DE CANALIZACIÓN Y TOTAL DE CABLE ELÉCTRICO (DATOS COMPLETOS)
  // =========================================================================
  if (safeConduits.length > 0) {
    const conduitPhaseGroupsMap = new Map<string, any>();
    const moduleOrderMap = new Map(modules.map((m, idx) => [m.id, idx]));
    const phaseOrderMap = new Map(
      Object.keys(conduitPhaseConfig).map((k, idx) => [k, idx])
    );

    safeConduits.forEach((c) => {
      const conduitModId = resolveConduitModuleId(c, safeCages, modules);
      const phaseKey = conduitPhaseConfig[c.phase] ? c.phase : 'fase_r';
      const phaseInfo = conduitPhaseConfig[phaseKey] || { label: c.phase || phaseKey };
      const conduitTypeLabel =
        String(c.conduitType || c.conduitSpec || '').trim() || 'Ducto HDPE 32mm PN10';
      const cableSpecLabel = String(c.cableSpec || '').trim() || '-';
      const groupKey = `${conduitModId}__${phaseKey}__${conduitTypeLabel.toLowerCase()}__${cableSpecLabel.toLowerCase()}`;
      const metrics = calculateConduitMetrics(c);

      if (!conduitPhaseGroupsMap.has(groupKey)) {
        conduitPhaseGroupsMap.set(groupKey, {
          moduleId: conduitModId,
          phaseKey,
          phaseLabel: phaseInfo.label,
          phaseColor: phaseInfo.color || '#dc2626',
          phaseDash: phaseInfo.dashArray || 'none',
          conduitTypeLabel,
          cableSpecLabel,
          horizontalMeters: 0,
          dropMeters: 0,
          totalMeters: 0,
        });
      }
      const grp = conduitPhaseGroupsMap.get(groupKey);
      grp.horizontalMeters = Number(
        (grp.horizontalMeters + (Number(metrics?.horizontalMeters) || 0)).toFixed(1)
      );
      grp.dropMeters = Number((grp.dropMeters + (Number(metrics?.dropMeters) || 0)).toFixed(1));
      grp.totalMeters = Number((grp.totalMeters + (Number(metrics?.totalMeters) || 0)).toFixed(1));
    });

    const sortedConduitGroups = Array.from(conduitPhaseGroupsMap.values()).sort((a, b) => {
      const modOrderA = moduleOrderMap.has(a.moduleId) ? moduleOrderMap.get(a.moduleId)! : 999;
      const modOrderB = moduleOrderMap.has(b.moduleId) ? moduleOrderMap.get(b.moduleId)! : 999;
      if (modOrderA !== modOrderB) return modOrderA - modOrderB;
      if (a.moduleId !== b.moduleId) return a.moduleId.localeCompare(b.moduleId);
      const pOrderA = phaseOrderMap.has(a.phaseKey) ? phaseOrderMap.get(a.phaseKey)! : 999;
      const pOrderB = phaseOrderMap.has(b.phaseKey) ? phaseOrderMap.get(b.phaseKey)! : 999;
      return pOrderA - pOrderB;
    });

    const condCols: TableCol[] = [
      { header: 'Módulo', width: 90, align: 'left' },
      { header: 'Tipo de Canalización', width: 170, align: 'left' },
      { header: 'Fase / Circuito', width: 150, align: 'left' },
      { header: 'Conductor / Cable', width: 220, align: 'left' },
      { header: 'Holgura', superscript: '1', width: 72, align: 'center' },
      {
        header: 'Longitud Calculada',
        width: CONTENT_W - (90 + 170 + 150 + 220 + 72),
        align: 'right',
      },
    ];

    ensureSpace(36);
    drawTableHeader(condCols);

    for (const grp of sortedConduitGroups) {
      const typeLines = wrapPdfText(grp.conduitTypeLabel, fontBold, 7.2, condCols[1].width - 8);
      const phaseLines = wrapPdfText(grp.phaseLabel, fontRegular, 7.2, condCols[2].width - 42);
      const cableLines = wrapPdfText(grp.cableSpecLabel, fontRegular, 7.2, condCols[3].width - 8);
      const maxLines = Math.max(1, typeLines.length, phaseLines.length, cableLines.length);
      const rowH = Math.max(16, Math.ceil(maxLines * 9.5) + 6);

      if (ensureSpace(rowH)) {
        drawTableHeader(condCols);
      }

      let x = MARGIN_X;
      for (const c of condCols) {
        page.drawRectangle({
          x,
          y: cursorY - rowH,
          width: c.width,
          height: rowH,
          color: rgb(1, 1, 1),
          borderColor: kpiBorder,
          borderWidth: 0.5,
        });
        x += c.width;
      }

      const drawCondCell = (
        colIdx: number,
        lines: string[],
        font: any,
        align: 'left' | 'center' | 'right' = 'left',
        leftPad = 4
      ) => {
        let cellX = MARGIN_X;
        for (let i = 0; i < colIdx; i++) cellX += condCols[i].width;
        const colW = condCols[colIdx].width;
        lines.forEach((ln, idx) => {
          const safeLn = toPdfText(ln);
          const tw = font.widthOfTextAtSize(safeLn, 7.2);
          let tx = cellX + leftPad;
          if (align === 'center') tx = cellX + (colW - tw) / 2;
          else if (align === 'right') tx = cellX + colW - tw - 4;
          page.drawText(safeLn, {
            x: tx,
            y: cursorY - 10.5 - idx * 9.2,
            size: 7.2,
            font,
            color: textDark,
          });
        });
      };

      let phaseCellX = MARGIN_X;
      for (let i = 0; i < 2; i++) phaseCellX += condCols[i].width;
      const phaseDash = parsePdfDashArray(grp.phaseDash, 0.55);
      page.drawLine({
        start: { x: phaseCellX + 5, y: cursorY - 8.2 },
        end: { x: phaseCellX + 31, y: cursorY - 8.2 },
        thickness: 2.2,
        color: hexToRgbColor(grp.phaseColor || '#dc2626'),
        ...(phaseDash ? { dashArray: phaseDash } : {}),
      });

      drawCondCell(0, [grp.moduleId], fontBold);
      drawCondCell(1, typeLines, fontBold);
      drawCondCell(2, phaseLines, fontBold, 'left', 36);
      drawCondCell(3, cableLines, fontRegular);
      drawCondCell(4, [`${grp.dropMeters} m`], fontRegular, 'center');
      drawCondCell(5, [`${grp.totalMeters} m`], fontBold, 'right');

      cursorY -= rowH;
    }

    cursorY -= 9;

    // Tabla 3: Total de Cable Eléctrico Utilizado en el Proyecto (Por Cable y Módulo)
    const conductorTotalsMap = new Map<string, any>();
    safeConduits.forEach((c) => {
      const conduitModId = resolveConduitModuleId(c, safeCages, modules) || 'Sin Módulo';
      const cableName = String(c.cableSpec || '').trim().replace(/\s+/g, ' ') || 'Sin Especificar';
      const cableKey = cableName.toLowerCase();
      const metrics = calculateConduitMetrics(c);
      const h = Number(metrics?.horizontalMeters) || 0;
      const d = Number(metrics?.dropMeters) || 0;
      const t = Number(metrics?.totalMeters) || 0;

      if (!conductorTotalsMap.has(cableKey)) {
        conductorTotalsMap.set(cableKey, {
          cableName,
          modules: new Set<string>(),
          byModule: new Map<string, { horizontalMeters: number; dropMeters: number; totalMeters: number }>(),
          horizontalMeters: 0,
          dropMeters: 0,
          totalMeters: 0,
        });
      }
      const entry = conductorTotalsMap.get(cableKey);
      entry.modules.add(conduitModId);
      entry.horizontalMeters = Number((entry.horizontalMeters + h).toFixed(1));
      entry.dropMeters = Number((entry.dropMeters + d).toFixed(1));
      entry.totalMeters = Number((entry.totalMeters + t).toFixed(1));

      if (!entry.byModule.has(conduitModId)) {
        entry.byModule.set(conduitModId, { horizontalMeters: 0, dropMeters: 0, totalMeters: 0 });
      }
      const modBucket = entry.byModule.get(conduitModId)!;
      modBucket.horizontalMeters = Number((modBucket.horizontalMeters + h).toFixed(1));
      modBucket.dropMeters = Number((modBucket.dropMeters + d).toFixed(1));
      modBucket.totalMeters = Number((modBucket.totalMeters + t).toFixed(1));
    });

    const conductorTotalsList = Array.from(conductorTotalsMap.values());
    const projectCableHorizontalTotal = Number(
      conductorTotalsList.reduce((acc, item) => acc + item.horizontalMeters, 0).toFixed(1)
    );
    const projectCableDropTotal = Number(
      conductorTotalsList.reduce((acc, item) => acc + item.dropMeters, 0).toFixed(1)
    );
    const projectCableGrandTotal = Number(
      conductorTotalsList.reduce((acc, item) => acc + item.totalMeters, 0).toFixed(1)
    );

    const totalCols: TableCol[] = [
      { header: 'Conductor / Cable', width: 290, align: 'left' },
      { header: 'Módulo(s)', width: 170, align: 'left' },
      { header: 'Tramo Pasillo', width: 110, align: 'right' },
      { header: 'Holgura', superscript: '1', width: 100, align: 'right' },
      {
        header: 'Total Cable Utilizado',
        width: CONTENT_W - (290 + 170 + 110 + 100),
        align: 'right',
      },
    ];

    ensureSpace(50);
    page.drawText(toPdfText('TOTAL DE CABLE ELÉCTRICO UTILIZADO EN EL PROYECTO (POR CABLE Y MÓDULO)'), {
      x: MARGIN_X,
      y: cursorY - 8,
      size: 7.5,
      font: fontBold,
      color: textDark,
    });
    cursorY -= 12;
    drawTableHeader(totalCols);

    const drawCableSummaryRow = (
      col0Text: string,
      col1Text: string,
      hMeters: number,
      dMeters: number,
      tMeters: number,
      isSubtotal = false
    ) => {
      const cableLines = wrapPdfText(col0Text, fontBold, 7.2, totalCols[0].width - 8);
      const modLines = wrapPdfText(col1Text || '-', isSubtotal ? fontBold : fontRegular, 7.2, totalCols[1].width - 8);
      const rowH = Math.max(16, Math.ceil(Math.max(cableLines.length, modLines.length) * 9.5) + 6);

      if (ensureSpace(rowH)) {
        drawTableHeader(totalCols);
      }

      const rowBg = isSubtotal ? hexToRgbColor('#f8fafc') : rgb(1, 1, 1);
      let x = MARGIN_X;
      for (const c of totalCols) {
        page.drawRectangle({
          x,
          y: cursorY - rowH,
          width: c.width,
          height: rowH,
          color: rowBg,
          borderColor: kpiBorder,
          borderWidth: 0.5,
        });
        x += c.width;
      }

      const drawTotalCell = (
        colIdx: number,
        lines: string[],
        font: any,
        align: 'left' | 'right' = 'left',
        color = textDark
      ) => {
        let cellX = MARGIN_X;
        for (let i = 0; i < colIdx; i++) cellX += totalCols[i].width;
        const colW = totalCols[colIdx].width;
        lines.forEach((ln, idx) => {
          const safeLn = toPdfText(ln);
          const tw = font.widthOfTextAtSize(safeLn, 7.2);
          const tx = align === 'right' ? cellX + colW - tw - 4 : cellX + 4;
          page.drawText(safeLn, {
            x: tx,
            y: cursorY - 10.5 - idx * 9.2,
            size: 7.2,
            font,
            color,
          });
        });
      };

      drawTotalCell(0, cableLines, fontBold, 'left', textDark);
      drawTotalCell(
        1,
        modLines,
        fontBold,
        'left',
        isSubtotal ? textMuted : hexToRgbColor('#0369a1')
      );
      drawTotalCell(2, [`${hMeters} m`], isSubtotal ? fontBold : fontRegular, 'right');
      drawTotalCell(3, [`${dMeters} m`], isSubtotal ? fontBold : fontRegular, 'right');
      drawTotalCell(4, [`${tMeters} m`], fontBold, 'right');

      cursorY -= rowH;
    };

    for (const item of conductorTotalsList) {
      const sortedMods = Array.from<string>(item.modules).sort((a, b) => {
        const orderA = moduleOrderMap.has(a) ? moduleOrderMap.get(a)! : 999;
        const orderB = moduleOrderMap.has(b) ? moduleOrderMap.get(b)! : 999;
        if (orderA !== orderB) return orderA - orderB;
        return String(a).localeCompare(String(b));
      });

      for (const modId of sortedMods) {
        const modMetrics = item.byModule.get(modId)!;
        drawCableSummaryRow(
          item.cableName,
          modId,
          modMetrics.horizontalMeters,
          modMetrics.dropMeters,
          modMetrics.totalMeters,
          false
        );
      }

      if (sortedMods.length > 1) {
        drawCableSummaryRow(
          `Subtotal ${item.cableName}`,
          sortedMods.join(', '),
          item.horizontalMeters,
          item.dropMeters,
          item.totalMeters,
          true
        );
      }
    }

    // Fila pie TOTAL CABLE ELÉCTRICO DEL PROYECTO
    const footH = 18;
    if (ensureSpace(footH)) {
      drawTableHeader(totalCols);
    }
    const labelSpanW = totalCols[0].width + totalCols[1].width;
    const footCells = [
      { width: labelSpanW, text: 'TOTAL CABLE ELÉCTRICO DEL PROYECTO', align: 'left' as const },
      { width: totalCols[2].width, text: `${projectCableHorizontalTotal} m`, align: 'right' as const },
      { width: totalCols[3].width, text: `${projectCableDropTotal} m`, align: 'right' as const },
      { width: totalCols[4].width, text: `${projectCableGrandTotal} m`, align: 'right' as const },
    ];
    let fx = MARGIN_X;
    for (const fc of footCells) {
      page.drawRectangle({
        x: fx,
        y: cursorY - footH,
        width: fc.width,
        height: footH,
        color: kpiBg,
        borderColor: borderDark,
        borderWidth: 0.7,
      });
      const safeTxt = toPdfText(fc.text);
      const tw = fontBold.widthOfTextAtSize(safeTxt, 7.4);
      const tx = fc.align === 'right' ? fx + fc.width - tw - 4 : fx + 4;
      page.drawText(safeTxt, {
        x: tx,
        y: cursorY - 11.5,
        size: 7.4,
        font: fontBold,
        color: textDark,
      });
      fx += fc.width;
    }
    cursorY -= footH + 6;

    // Descripción al pie de tabla sobre la columna Holgura¹
    ensureSpace(14);
    page.drawText('1', {
      x: MARGIN_X,
      y: cursorY - 6.2,
      size: 4.8,
      font: fontBold,
      color: textMuted,
    });
    page.drawText(
      toPdfText(` Holgura: ${HOLGURA_FOOTNOTE_TEXT}`),
      {
        x: MARGIN_X + fontBold.widthOfTextAtSize('1', 4.8) + 1,
        y: cursorY - 8.5,
        size: 7.0,
        font: fontRegular,
        color: textMuted,
      }
    );
    cursorY -= 14;
  }

  // =========================================================================
  // CUADRO DE NOTA TÉCNICA EDITABLE (MULTILÍNEA CON SOPORTE DE ENTER)
  // =========================================================================
  const rawTechNote = String(companyInfo.technicalNote || '').trim();
  if (rawTechNote) {
    const noteLines = wrapPdfMultilineText(rawTechNote, fontRegular, 7.6, CONTENT_W - 22);
    if (noteLines.length > 0) {
      const noteBoxH = Math.max(24, 14 + noteLines.length * 10);
      ensureSpace(noteBoxH + 8);

      page.drawRectangle({
        x: MARGIN_X,
        y: cursorY - noteBoxH,
        width: CONTENT_W,
        height: noteBoxH,
        color: hexToRgbColor('#fffbeb'),
        borderColor: hexToRgbColor('#f59e0b'),
        borderWidth: 0.8,
      });
      page.drawRectangle({
        x: MARGIN_X,
        y: cursorY - noteBoxH,
        width: 3.5,
        height: noteBoxH,
        color: hexToRgbColor('#d97706'),
      });
      page.drawText(toPdfText('NOTA TÉCNICA:'), {
        x: MARGIN_X + 10,
        y: cursorY - 10,
        size: 7.2,
        font: fontBold,
        color: hexToRgbColor('#92400e'),
      });
      noteLines.forEach((ln, idx) => {
        if (!ln) return;
        page.drawText(ln, {
          x: MARGIN_X + 10,
          y: cursorY - 20 - idx * 10,
          size: 7.6,
          font: fontRegular,
          color: textDark,
        });
      });
      cursorY -= noteBoxH + 16;
    }
  }

  // =========================================================================
  // PIE DE PÁGINA Y FIRMA (ESPACIO AMPLIO PARA FIRMAR Y EMPRESA CENTRADA ABAJO)
  // =========================================================================
  const footerNeededH = 98;
  ensureSpace(footerNeededH);

  page.drawLine({
    start: { x: MARGIN_X, y: cursorY },
    end: { x: MARGIN_X + CONTENT_W, y: cursorY },
    thickness: 0.8,
    color: kpiBorder,
  });

  const signW = 200;
  const signX = MARGIN_X + CONTENT_W - signW;
  let signLineY = cursorY - 46;

  if (companyInfo.signatureDataUrl) {
    const signBytes = await dataUrlToPngBytes(companyInfo.signatureDataUrl);
    if (signBytes) {
      try {
        const signImg = await pdfDoc.embedPng(signBytes);
        const maxSH = 34;
        const maxSW = 140;
        const scale = Math.min(maxSW / signImg.width, maxSH / signImg.height, 1);
        const sw = signImg.width * scale;
        const sh = signImg.height * scale;
        signLineY = cursorY - Math.max(46, sh + 12);
        page.drawImage(signImg, {
          x: signX + (signW - sw) / 2,
          y: signLineY + 4,
          width: sw,
          height: sh,
        });
      } catch {
        // Ignore invalid signature image
      }
    }
  }

  page.drawLine({
    start: { x: signX, y: signLineY },
    end: { x: signX + signW, y: signLineY },
    thickness: 0.7,
    color: hexToRgbColor('#334155'),
  });

  const respName = toPdfText(companyInfo.responsibleName || 'Responsable Técnico');
  const respW = fontBold.widthOfTextAtSize(respName, 8);
  page.drawText(respName, {
    x: signX + (signW - respW) / 2,
    y: signLineY - 11,
    size: 8,
    font: fontBold,
    color: textDark,
  });

  if (companyInfo.responsibleRole) {
    const roleTxt = toPdfText(companyInfo.responsibleRole);
    const roleW = fontRegular.widthOfTextAtSize(roleTxt, 7.2);
    page.drawText(roleTxt, {
      x: signX + (signW - roleW) / 2,
      y: signLineY - 21,
      size: 7.2,
      font: fontRegular,
      color: textMuted,
    });
  }

  const companyFooterTxt = toPdfText(companyInfo.companyName || 'SERVICIOS BEQA SPA');
  const companyFooterW = fontBold.widthOfTextAtSize(companyFooterTxt, 9.5);
  page.drawText(companyFooterTxt, {
    x: MARGIN_X + (CONTENT_W - companyFooterW) / 2,
    y: signLineY - 37,
    size: 9.5,
    font: fontBold,
    color: textDark,
  });

  return await pdfDoc.save();
}

export async function exportPdfWithLayers(params: ExportPdfWithLayersParams): Promise<void> {
  const pdfBytes = await buildPdfWithLayersBytes(params);
  const pdfBlob = new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
  const blobUrl = URL.createObjectURL(pdfBlob);
  const link = document.createElement('a');
  link.href = blobUrl;
  link.download = params.fileName.endsWith('.pdf') ? params.fileName : `${params.fileName}.pdf`;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    try {
      document.body.removeChild(link);
    } catch {
      // ignore
    }
    URL.revokeObjectURL(blobUrl);
  }, 2500);
}
