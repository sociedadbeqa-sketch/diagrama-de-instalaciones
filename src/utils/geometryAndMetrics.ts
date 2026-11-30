import {
  BASE_CAGE_METERS,
  BASE_CAGE_PX,
  CENTRAL_WALKWAY_METERS,
  CENTRAL_WALKWAY_PX,
  CONDUIT_PHASE_CONFIG,
  INNER_WALKWAY_METERS,
  INNER_WALKWAY_PX,
  OUTER_WALKWAY_METERS,
  OUTER_WALKWAY_PX,
  STATUS_CONFIG,
  TYPE_GENERIC_LABELS,
} from '../config/constants';
import type {
  AxisInterval,
  AxisMeterSegment,
  Cage,
  CompanyInfo,
  Conduit,
  ConduitMetrics,
  ConductorTotalEntry,
  EquipmentSummaryEntry,
  LightsAndSocketsPowerSummary,
  ModuleBounds,
  ModuleCableSummary,
  ModuleConfig,
  PhaseConfigEntry,
  PlanObject,
  Point2D,
} from '../types/plan';

// ============================================================================
// UTILIDADES DE FORMATO Y ENLACES
// ============================================================================
export const buildGoogleMapsLink = (coordsText?: string, customUrl = ''): string => {
  if (customUrl && customUrl.trim().startsWith('http')) return customUrl.trim();
  const clean = (coordsText || '').trim();
  if (!clean) return 'https://www.google.com/maps';
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(clean)}`;
};

export const getModuleHeaderDimensions = (mod: ModuleConfig): { width: number; height: number } => {
  const titleText = mod?.name || '';
  const subtitleText = mod?.subtitle || '';
  const estTitleWidth = titleText.length * 12.2 + 36;
  const estSubtitleWidth = subtitleText.length * 11.4 + 36;
  const width = Math.max(240, Math.ceil(Math.max(estTitleWidth, estSubtitleWidth)));
  const height = subtitleText.trim() ? 58 : 38;
  return { width, height };
};

export const slugifyId = (text: string, fallbackPrefix = 'proyecto'): string => {
  const slug = (text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || `${fallbackPrefix}-${Date.now()}`;
};

export const slugifyCenterFileName = (
  companyInfo: Partial<CompanyInfo>,
  fallbackPrefix = 'plano_centro'
): string => {
  const rawName = (
    companyInfo.centerName ||
    companyInfo.projectName ||
    companyInfo.companyName ||
    fallbackPrefix ||
    'plano_centro'
  )
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return rawName || fallbackPrefix;
};

// ============================================================================
// POSICIONAMIENTO DE FILAS Y PASILLOS (3m CENTRAL / 2m EXT-INT)
// ============================================================================
export const getModuleRowOffsetY = (
  rowIndex: number,
  totalRows: number,
  sizePx: number
): number => {
  const rIdx = Math.max(0, Math.round(rowIndex));
  const rows = Math.max(1, Number(totalRows) || 2);
  const centralBreak = rows >= 2 ? Math.floor(rows / 2) : -1;
  let yOff = 0;
  for (let r = 0; r < rIdx; r++) {
    const gapPx = r + 1 === centralBreak ? CENTRAL_WALKWAY_PX : INNER_WALKWAY_PX;
    yOff += sizePx + gapPx;
  }
  return yOff;
};

export const snapYToModuleRow = (
  rawY: number,
  baseOriginY: number,
  totalRows: number,
  sizePx: number
): { rowIndex: number; y: number } => {
  const rows = Math.max(1, Number(totalRows) || 2);
  const approxRow = Math.max(0, Math.round((rawY - baseOriginY) / (sizePx + INNER_WALKWAY_PX)));
  let bestRow = approxRow;
  let minDiff = Infinity;
  const searchMax = Math.max(approxRow + 2, rows);
  for (let r = 0; r <= searchMax; r++) {
    const candidateY = baseOriginY + getModuleRowOffsetY(r, rows, sizePx);
    const diff = Math.abs(rawY - candidateY);
    if (diff < minDiff) {
      minDiff = diff;
      bestRow = r;
    }
  }
  return {
    rowIndex: bestRow,
    y: baseOriginY + getModuleRowOffsetY(bestRow, rows, sizePx),
  };
};

// ============================================================================
// RESOLUCIÓN DE MÓDULOS Y LÍMITES DINÁMICOS DE JAULAS
// ============================================================================
export const resolveCageModuleCode = (cage: Cage, modsList: ModuleConfig[] = []): string => {
  const labelStr = String(cage?.label ?? '').trim();
  const raw = labelStr !== '' ? labelStr : String(cage?.number ?? '').trim();
  const numMatch = raw.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    if (num >= 100) {
      const series = Math.floor(num / 100) * 100;
      const seriesStr = String(series);
      const matched =
        (modsList || []).find((m) => String(m.id || '').includes(seriesStr)) ||
        (modsList || []).find(
          (m) => Math.floor((Number(m.startNumber) || 0) / 100) * 100 === series
        );
      return matched ? matched.id : `MOD-${series}`;
    }
  }
  if (cage?.moduleId) return cage.moduleId;
  return modsList?.[0]?.id || 'MOD-200';
};

export const clusterCageAxisIntervals = (
  cagesList: Cage[],
  axis: 'x' | 'y'
): AxisInterval[] => {
  const raw = cagesList
    .map((c) => {
      const size = Number(c.size) || BASE_CAGE_PX;
      const start = Number(c[axis]) || 0;
      const meters = Number(c.sizeMeters) || BASE_CAGE_METERS;
      return { start, end: start + size, meters };
    })
    .sort((a, b) => a.start - b.start);

  const merged: AxisInterval[] = [];
  raw.forEach((item) => {
    const prev = merged[merged.length - 1];
    if (prev && item.start <= prev.end + 2) {
      prev.end = Math.max(prev.end, item.end);
      prev.meters = Math.max(prev.meters, item.meters);
    } else {
      merged.push({ ...item });
    }
  });
  return merged;
};

export const buildModuleAxisMeterSegments = (
  intervals: AxisInterval[],
  boxStart: number,
  boxEnd: number,
  isYAxis: boolean
): AxisMeterSegment[] => {
  if (!intervals || intervals.length === 0) return [];
  const segments: AxisMeterSegment[] = [];
  let mCursor = 0;

  const pushSeg = (pxStart: number, pxEnd: number, mLen: number) => {
    if (pxEnd <= pxStart + 1e-6) return;
    segments.push({
      pxStart,
      pxEnd,
      mStart: mCursor,
      mEnd: mCursor + mLen,
    });
    mCursor += mLen;
  };

  pushSeg(boxStart, intervals[0].start, OUTER_WALKWAY_METERS);
  const centralGapIdx = isYAxis && intervals.length >= 2 ? Math.floor(intervals.length / 2) : -1;

  intervals.forEach((iv, idx) => {
    if (idx > 0 && iv.start > intervals[idx - 1].end) {
      const gapMeters =
        isYAxis && idx === centralGapIdx ? CENTRAL_WALKWAY_METERS : INNER_WALKWAY_METERS;
      pushSeg(intervals[idx - 1].end, iv.start, gapMeters);
    }
    pushSeg(iv.start, iv.end, iv.meters);
  });

  pushSeg(intervals[intervals.length - 1].end, boxEnd, OUTER_WALKWAY_METERS);
  return segments;
};

export const computeModuleBoundsMap = (
  modules: ModuleConfig[],
  cages: Cage[]
): Record<string, ModuleBounds> => {
  const map: Record<string, ModuleBounds> = {};
  modules.forEach((mod) => {
    const modCages = cages.filter((c) => resolveCageModuleCode(c, modules) === mod.id);
    const outerPx = OUTER_WALKWAY_PX;

    if (modCages.length === 0) {
      map[mod.id] = {
        hasCages: false,
        count: 0,
        boxX: mod.originX - outerPx,
        boxY: mod.originY - outerPx,
        totalW: 0,
        totalH: 0,
        midY: mod.originY + 80,
        rightEdge: mod.originX - outerPx,
        leftEdge: mod.originX - outerPx,
        bottomEdge: mod.originY - outerPx,
        colIntervals: [],
        rowIntervals: [],
        xSegments: [],
        ySegments: [],
      };
      return;
    }

    const minX = Math.min(...modCages.map((c) => c.x));
    const minY = Math.min(...modCages.map((c) => c.y));
    const maxX = Math.max(...modCages.map((c) => c.x + (Number(c.size) || BASE_CAGE_PX)));
    const maxY = Math.max(...modCages.map((c) => c.y + (Number(c.size) || BASE_CAGE_PX)));

    const boxX = minX - outerPx;
    const boxY = minY - outerPx;
    const totalW = maxX - minX + outerPx * 2;
    const totalH = maxY - minY + outerPx * 2;
    const rightEdge = boxX + totalW;
    const bottomEdge = boxY + totalH;

    const colIntervals = clusterCageAxisIntervals(modCages, 'x');
    const rowIntervals = clusterCageAxisIntervals(modCages, 'y');
    const xSegments = buildModuleAxisMeterSegments(colIntervals, boxX, rightEdge, false);
    const ySegments = buildModuleAxisMeterSegments(rowIntervals, boxY, bottomEdge, true);

    map[mod.id] = {
      hasCages: true,
      count: modCages.length,
      boxX,
      boxY,
      totalW,
      totalH,
      midY: boxY + totalH / 2,
      rightEdge,
      leftEdge: boxX,
      bottomEdge,
      colIntervals,
      rowIntervals,
      xSegments,
      ySegments,
    };
  });
  return map;
};

export const detectModuleIdFromBounds = (
  x: number,
  y: number | undefined,
  modsList: ModuleConfig[],
  boundsMap: Record<string, ModuleBounds> = {}
): string => {
  if (!modsList || modsList.length === 0) return 'MOD-200';
  if (modsList.length === 1) return modsList[0].id;

  let bestModId = modsList[0].id;
  let bestBoxDist = Infinity;
  let bestCenterDist = Infinity;
  const hasY = typeof y === 'number' && !Number.isNaN(y);

  modsList.forEach((mod) => {
    const b = boundsMap?.[mod.id];
    if (b && b.hasCages) {
      const dx = Math.max(b.boxX - x, 0, x - (b.boxX + b.totalW));
      const dy = hasY ? Math.max(b.boxY - y!, 0, y! - (b.boxY + b.totalH)) : 0;
      const boxDist = Math.hypot(dx, dy);
      const centerX = b.boxX + b.totalW / 2;
      const centerY = b.boxY + b.totalH / 2;
      const centerDist = hasY ? Math.hypot(x - centerX, y! - centerY) : Math.abs(x - centerX);

      if (
        boxDist < bestBoxDist - 0.001 ||
        (Math.abs(boxDist - bestBoxDist) <= 0.001 && centerDist < bestCenterDist)
      ) {
        bestBoxDist = boxDist;
        bestCenterDist = centerDist;
        bestModId = mod.id;
      }
    } else {
      const centerX = mod.originX + 200;
      const centerY = mod.originY + 120;
      const centerDist = hasY ? Math.hypot(x - centerX, y! - centerY) : Math.abs(x - centerX);
      if (bestBoxDist === Infinity && centerDist < bestCenterDist) {
        bestCenterDist = centerDist;
        bestModId = mod.id;
      }
    }
  });
  return bestModId;
};

export const getDirectCageModuleMatch = (
  x: number,
  y: number | undefined,
  cagesList: Cage[],
  modsList: ModuleConfig[],
  boundsMap: Record<string, ModuleBounds> = {}
): { moduleId: string; boxDist: number; anchorRadius: number; ambiguous: boolean } => {
  if (!cagesList || cagesList.length === 0) {
    return {
      moduleId: detectModuleIdFromBounds(x, y, modsList, boundsMap),
      boxDist: Infinity,
      anchorRadius: 72,
      ambiguous: false,
    };
  }

  const hasY = typeof y === 'number' && !Number.isNaN(y);
  const rankedByModule = new Map<
    string,
    { moduleId: string; boxDist: number; centerDist: number; anchorRadius: number }
  >();

  cagesList.forEach((c) => {
    const size = Number(c.size) || BASE_CAGE_PX;
    const dx = Math.max(c.x - x, 0, x - (c.x + size));
    const dy = hasY ? Math.max(c.y - y!, 0, y! - (c.y + size)) : 0;
    const boxDist = Math.hypot(dx, dy);
    const cx = c.x + size / 2;
    const cy = c.y + size / 2;
    const centerDist = hasY ? Math.hypot(x - cx, y! - cy) : Math.abs(x - cx);
    const code = resolveCageModuleCode(c, modsList);
    const prev = rankedByModule.get(code);
    if (
      !prev ||
      boxDist < prev.boxDist - 0.001 ||
      (Math.abs(boxDist - prev.boxDist) <= 0.001 && centerDist < prev.centerDist)
    ) {
      rankedByModule.set(code, {
        moduleId: code,
        boxDist,
        centerDist,
        anchorRadius: Math.max(48, Math.round(size * 0.55)),
      });
    }
  });

  const sorted = Array.from(rankedByModule.values()).sort((a, b) => {
    if (Math.abs(a.boxDist - b.boxDist) > 0.001) return a.boxDist - b.boxDist;
    return a.centerDist - b.centerDist;
  });

  const best = sorted[0];
  const second = sorted[1];
  const ambiguous = Boolean(second && Math.abs(second.boxDist - best.boxDist) <= 16);
  return {
    moduleId: best.moduleId,
    boxDist: best.boxDist,
    anchorRadius: best.anchorRadius,
    ambiguous,
  };
};

export const resolveAllObjectModuleCodes = (
  objsList: PlanObject[],
  cagesList: Cage[],
  modsList: ModuleConfig[],
  boundsMap: Record<string, ModuleBounds> = {}
): Map<string, string> => {
  const directMap = new Map<
    string,
    { moduleId: string; boxDist: number; anchorRadius: number; ambiguous: boolean }
  >();
  objsList.forEach((o) => {
    const refX = o.leaderTarget?.x ?? o.x;
    const refY = o.leaderTarget?.y ?? o.y;
    directMap.set(o.id, getDirectCageModuleMatch(refX, refY, cagesList, modsList, boundsMap));
  });

  const finalMap = new Map<string, string>();
  objsList.forEach((o) => {
    const direct = directMap.get(o.id);
    if (!direct) return;
    const oRefX = o.leaderTarget?.x ?? o.x ?? 0;
    const oRefY = o.leaderTarget?.y ?? o.y ?? 0;

    if (direct.boxDist > direct.anchorRadius || direct.ambiguous) {
      const scores = new Map<string, number>();
      objsList.forEach((other) => {
        if (other.id === o.id) return;
        const otherDirect = directMap.get(other.id);
        if (!otherDirect || otherDirect.ambiguous) return;
        if (
          otherDirect.boxDist > otherDirect.anchorRadius &&
          otherDirect.boxDist >= direct.boxDist
        ) {
          return;
        }

        const otherRefX = other.leaderTarget?.x ?? other.x ?? 0;
        const otherRefY = other.leaderTarget?.y ?? other.y ?? 0;
        const dist = Math.hypot(oRefX - otherRefX, oRefY - otherRefY);
        if (dist > 130) return;

        const weight = (otherDirect.boxDist <= otherDirect.anchorRadius ? 3 : 1) / (dist + 16);
        scores.set(otherDirect.moduleId, (scores.get(otherDirect.moduleId) || 0) + weight);
      });

      if (scores.size > 0) {
        let bestNeighborMod = direct.moduleId;
        let bestScore = -1;
        scores.forEach((score, modCode) => {
          if (score > bestScore) {
            bestScore = score;
            bestNeighborMod = modCode;
          }
        });
        finalMap.set(o.id, bestNeighborMod);
        return;
      }
    }

    finalMap.set(o.id, direct.moduleId);
  });

  return finalMap;
};

export const detectModuleIdAtPoint = (
  x: number,
  y: number | undefined,
  cages: Cage[],
  modules: ModuleConfig[],
  objects: PlanObject[],
  boundsMap: Record<string, ModuleBounds>
): string => {
  if (cages && cages.length > 0) {
    const direct = getDirectCageModuleMatch(x, y, cages, modules, boundsMap);
    if (direct.boxDist <= direct.anchorRadius && !direct.ambiguous) {
      return direct.moduleId;
    }
    const scores = new Map<string, number>();
    objects.forEach((other) => {
      const otherDirect = getDirectCageModuleMatch(other.x, other.y, cages, modules, boundsMap);
      if (otherDirect.ambiguous || otherDirect.boxDist > otherDirect.anchorRadius) return;
      const dist = Math.hypot((x || 0) - (other.x || 0), ((y ?? other.y) || 0) - (other.y || 0));
      if (dist <= 130) {
        const w = 1 / (dist + 16);
        scores.set(otherDirect.moduleId, (scores.get(otherDirect.moduleId) || 0) + w);
      }
    });
    if (scores.size > 0) {
      let bestMod = direct.moduleId;
      let bestW = -1;
      scores.forEach((w, code) => {
        if (w > bestW) {
          bestW = w;
          bestMod = code;
        }
      });
      return bestMod;
    }
    return direct.moduleId;
  }
  return detectModuleIdFromBounds(x, y, modules, boundsMap);
};

// ============================================================================
// CÁLCULO DE METROS DE CABLE POR TRAMOS (JAULA INTERIOR + PASILLOS 3m / 2m)
// ============================================================================
export const mapAxisPxToMeters = (px: number, segments: AxisMeterSegment[]): number => {
  if (!segments || segments.length === 0) return 0;
  if (px <= segments[0].pxStart) return segments[0].mStart;
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (px <= seg.pxEnd) {
      const spanPx = seg.pxEnd - seg.pxStart;
      if (spanPx <= 1e-6) return seg.mStart;
      const ratio = Math.max(0, Math.min(1, (px - seg.pxStart) / spanPx));
      return seg.mStart + ratio * (seg.mEnd - seg.mStart);
    }
  }
  return segments[segments.length - 1].mEnd;
};

export const getScaleMetersPerPixelAtPoint = (pt: Point2D, cages: Cage[]): number => {
  if (!cages || cages.length === 0) return BASE_CAGE_METERS / BASE_CAGE_PX;
  let nearestCage = cages[0];
  let minDist = Infinity;
  cages.forEach((c) => {
    const cx = c.x + (c.size || BASE_CAGE_PX) / 2;
    const cy = c.y + (c.size || BASE_CAGE_PX) / 2;
    const d = Math.hypot(pt.x - cx, pt.y - cy);
    if (d < minDist) {
      minDist = d;
      nearestCage = c;
    }
  });
  const cagePx = Number(nearestCage.size) || BASE_CAGE_PX;
  const cageMeters = Number(nearestCage.sizeMeters) || BASE_CAGE_METERS;
  return cageMeters / cagePx;
};

export const measureSegmentMeters = (
  p1: Point2D,
  p2: Point2D,
  moduleBoundsMap: Record<string, ModuleBounds>,
  cages: Cage[]
): number => {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const segPx = Math.hypot(dx, dy);
  if (segPx <= 1e-6) return 0;

  const boundsList = Object.values(moduleBoundsMap).filter((b) => b && b.hasCages);
  if (boundsList.length === 0) {
    return segPx * getScaleMetersPerPixelAtPoint({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, cages);
  }

  const ts = [0, 1];
  boundsList.forEach((b) => {
    if (Math.abs(dx) > 1e-6) {
      (b.xSegments || []).forEach((seg) => {
        [seg.pxStart, seg.pxEnd].forEach((bx) => {
          const t = (bx - p1.x) / dx;
          if (t > 1e-6 && t < 1 - 1e-6) ts.push(t);
        });
      });
    }
    if (Math.abs(dy) > 1e-6) {
      (b.ySegments || []).forEach((seg) => {
        [seg.pxStart, seg.pxEnd].forEach((by) => {
          const t = (by - p1.y) / dy;
          if (t > 1e-6 && t < 1 - 1e-6) ts.push(t);
        });
      });
    }
  });

  ts.sort((a, b) => a - b);
  const uniqueTs = [0];
  for (let i = 1; i < ts.length; i++) {
    if (ts[i] - uniqueTs[uniqueTs.length - 1] > 1e-6) {
      uniqueTs.push(ts[i]);
    }
  }
  if (uniqueTs[uniqueTs.length - 1] < 1) {
    uniqueTs[uniqueTs.length - 1] = 1;
  }

  let totalMeters = 0;
  for (let i = 0; i < uniqueTs.length - 1; i++) {
    const tA = uniqueTs[i];
    const tB = uniqueTs[i + 1];
    const subA = { x: p1.x + dx * tA, y: p1.y + dy * tA };
    const subB = { x: p1.x + dx * tB, y: p1.y + dy * tB };
    const subMid = { x: (subA.x + subB.x) / 2, y: (subA.y + subB.y) / 2 };

    const containingMod = boundsList.find(
      (b) =>
        subMid.x >= b.boxX - 1e-4 &&
        subMid.x <= b.rightEdge + 1e-4 &&
        subMid.y >= b.boxY - 1e-4 &&
        subMid.y <= b.bottomEdge + 1e-4
    );

    if (containingMod && containingMod.xSegments.length > 0 && containingMod.ySegments.length > 0) {
      const dxM = Math.abs(
        mapAxisPxToMeters(subB.x, containingMod.xSegments) -
          mapAxisPxToMeters(subA.x, containingMod.xSegments)
      );
      const dyM = Math.abs(
        mapAxisPxToMeters(subB.y, containingMod.ySegments) -
          mapAxisPxToMeters(subA.y, containingMod.ySegments)
      );
      totalMeters += Math.hypot(dxM, dyM);
    } else {
      const subPx = Math.hypot(subB.x - subA.x, subB.y - subA.y);
      totalMeters += subPx * getScaleMetersPerPixelAtPoint(subMid, cages);
    }
  }

  return totalMeters;
};

export const calculateConduitMetrics = (
  conduit: Pick<Conduit, 'points' | 'dropMeters'>,
  moduleBoundsMap: Record<string, ModuleBounds>,
  cages: Cage[]
): ConduitMetrics => {
  const pts = conduit?.points || [];
  const perSegmentDrop = Number(conduit?.dropMeters) || 0;
  if (pts.length < 2) {
    return {
      horizontalMeters: 0,
      dropMeters: 0,
      perSegmentDropMeters: Number(perSegmentDrop.toFixed(1)),
      segmentCount: 0,
      totalMeters: 0,
    };
  }

  let horizontalMeters = 0;
  let segmentCount = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const segPx = Math.hypot(p2.x - p1.x, p2.y - p1.y);
    if (segPx <= 1) continue;
    segmentCount += 1;
    horizontalMeters += measureSegmentMeters(p1, p2, moduleBoundsMap, cages);
  }

  const dropMeters = perSegmentDrop * segmentCount;
  const totalMeters = horizontalMeters + dropMeters;

  return {
    horizontalMeters: Number(horizontalMeters.toFixed(1)),
    dropMeters: Number(dropMeters.toFixed(1)),
    perSegmentDropMeters: Number(perSegmentDrop.toFixed(1)),
    segmentCount,
    totalMeters: Number(totalMeters.toFixed(1)),
  };
};

export const detectConduitModuleIdFromPoints = (
  pts: Point2D[],
  cagesList: Cage[],
  modsList: ModuleConfig[],
  boundsMap: Record<string, ModuleBounds> = {}
): string => {
  if (!pts || pts.length === 0) return modsList?.[0]?.id || 'MOD-200';
  const scores = new Map<string, number>();
  const addSample = (pt: Point2D, weight: number) => {
    const modId =
      cagesList && cagesList.length > 0
        ? getDirectCageModuleMatch(pt.x, pt.y, cagesList, modsList, boundsMap).moduleId
        : detectModuleIdFromBounds(pt.x, pt.y, modsList, boundsMap);
    scores.set(modId, (scores.get(modId) || 0) + weight);
  };

  if (pts.length === 1) {
    addSample(pts[0], 1);
  } else {
    for (let i = 0; i < pts.length - 1; i++) {
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const segLen = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      addSample({ x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 }, Math.max(10, segLen));
      addSample(p1, 5);
    }
    addSample(pts[pts.length - 1], 5);
  }

  let bestModId = modsList?.[0]?.id || 'MOD-200';
  let bestScore = -1;
  scores.forEach((score, modId) => {
    if (score > bestScore) {
      bestScore = score;
      bestModId = modId;
    }
  });
  return bestModId;
};

export const resolveConduitModuleId = (
  conduit: Conduit,
  cagesList: Cage[],
  modsList: ModuleConfig[],
  boundsMap: Record<string, ModuleBounds> = {}
): string => {
  if (conduit?.manualModule && conduit?.moduleId) return conduit.moduleId;
  if (Array.isArray(conduit?.points) && conduit.points.length >= 1) {
    return detectConduitModuleIdFromPoints(conduit.points, cagesList, modsList, boundsMap);
  }
  return conduit?.moduleId || modsList?.[0]?.id || 'MOD-200';
};

export const buildCableSummaryByModule = (
  conduits: Conduit[],
  modules: ModuleConfig[],
  cages: Cage[],
  conduitModuleMap: Map<string, string>,
  moduleBoundsMap: Record<string, ModuleBounds>
): ModuleCableSummary[] => {
  const orderedModIds: string[] = [];
  modules.forEach((m) => {
    if (m?.id && !orderedModIds.includes(m.id)) orderedModIds.push(m.id);
  });
  conduits.forEach((c) => {
    const mId =
      conduitModuleMap.get(c.id) || resolveConduitModuleId(c, cages, modules, moduleBoundsMap);
    if (mId && !orderedModIds.includes(mId)) orderedModIds.push(mId);
  });
  if (orderedModIds.length === 0) orderedModIds.push('MOD-200');

  const moduleMap = new Map<
    string,
    {
      moduleId: string;
      moduleName: string;
      totalMeters: number;
      phasesObj: Record<string, any>;
    }
  >();

  orderedModIds.forEach((mId) => {
    const modObj = modules.find((m) => m.id === mId);
    const phasesObj: Record<string, any> = {};
    Object.keys(CONDUIT_PHASE_CONFIG).forEach((k) => {
      phasesObj[k] = {
        moduleId: mId,
        phase: k,
        label: CONDUIT_PHASE_CONFIG[k].label,
        short: CONDUIT_PHASE_CONFIG[k].short,
        color: CONDUIT_PHASE_CONFIG[k].color,
        count: 0,
        horizontalMeters: 0,
        dropMeters: 0,
        totalMeters: 0,
      };
    });
    moduleMap.set(mId, {
      moduleId: mId,
      moduleName: modObj?.name || mId,
      totalMeters: 0,
      phasesObj,
    });
  });

  conduits.forEach((conduit) => {
    const mId =
      conduitModuleMap.get(conduit.id) ||
      resolveConduitModuleId(conduit, cages, modules, moduleBoundsMap);
    const bucket = moduleMap.get(mId);
    if (!bucket) return;
    const key = CONDUIT_PHASE_CONFIG[conduit.phase] ? conduit.phase : 'fase_r';
    const m = calculateConduitMetrics(conduit, moduleBoundsMap, cages);
    const pEntry = bucket.phasesObj[key];
    pEntry.count += 1;
    pEntry.horizontalMeters = Number((pEntry.horizontalMeters + m.horizontalMeters).toFixed(1));
    pEntry.dropMeters = Number((pEntry.dropMeters + m.dropMeters).toFixed(1));
    pEntry.totalMeters = Number((pEntry.totalMeters + m.totalMeters).toFixed(1));
    bucket.totalMeters = Number((bucket.totalMeters + m.totalMeters).toFixed(1));
  });

  return Array.from(moduleMap.values()).map((bucket) => ({
    moduleId: bucket.moduleId,
    moduleName: bucket.moduleName,
    totalMeters: bucket.totalMeters,
    phases: Object.values(bucket.phasesObj),
  }));
};

export const buildConductorTotalsSummary = (
  conduits: Conduit[],
  modules: ModuleConfig[],
  calculateMetricsFn: (c: Conduit) => ConduitMetrics,
  resolveModuleIdFn: (c: Conduit) => string
): {
  items: ConductorTotalEntry[];
  projectHorizontalTotal: number;
  projectDropTotal: number;
  projectGrandTotal: number;
} => {
  const moduleOrderMap = new Map(modules.map((m, idx) => [m.id, idx]));
  const sortModuleIds = (a: string, b: string) => {
    const orderA = moduleOrderMap.has(a) ? moduleOrderMap.get(a)! : 999;
    const orderB = moduleOrderMap.has(b) ? moduleOrderMap.get(b)! : 999;
    if (orderA !== orderB) return orderA - orderB;
    return String(a).localeCompare(String(b));
  };

  const map = new Map<
    string,
    {
      cableName: string;
      byModuleMap: Map<string, { horizontalMeters: number; dropMeters: number; totalMeters: number }>;
      horizontalMeters: number;
      dropMeters: number;
      totalMeters: number;
    }
  >();

  (conduits || []).forEach((c) => {
    const modId = resolveModuleIdFn(c) || 'Sin Módulo';
    const cableName =
      String(c.cableSpec || '')
        .trim()
        .replace(/\s+/g, ' ') || 'Sin Especificar';
    const cableKey = cableName.toLowerCase();
    const m = calculateMetricsFn(c);
    const h = Number(m?.horizontalMeters) || 0;
    const d = Number(m?.dropMeters) || 0;
    const t = Number(m?.totalMeters) || 0;

    if (!map.has(cableKey)) {
      map.set(cableKey, {
        cableName,
        byModuleMap: new Map(),
        horizontalMeters: 0,
        dropMeters: 0,
        totalMeters: 0,
      });
    }
    const entry = map.get(cableKey)!;
    entry.horizontalMeters = Number((entry.horizontalMeters + h).toFixed(1));
    entry.dropMeters = Number((entry.dropMeters + d).toFixed(1));
    entry.totalMeters = Number((entry.totalMeters + t).toFixed(1));

    if (!entry.byModuleMap.has(modId)) {
      entry.byModuleMap.set(modId, { horizontalMeters: 0, dropMeters: 0, totalMeters: 0 });
    }
    const modBucket = entry.byModuleMap.get(modId)!;
    modBucket.horizontalMeters = Number((modBucket.horizontalMeters + h).toFixed(1));
    modBucket.dropMeters = Number((modBucket.dropMeters + d).toFixed(1));
    modBucket.totalMeters = Number((modBucket.totalMeters + t).toFixed(1));
  });

  const items: ConductorTotalEntry[] = Array.from(map.values()).map((entry) => {
    const sortedMods = Array.from(entry.byModuleMap.keys()).sort(sortModuleIds);
    return {
      cableName: entry.cableName,
      modules: sortedMods,
      byModule: sortedMods.map((modId) => {
        const b = entry.byModuleMap.get(modId)!;
        return {
          moduleId: modId,
          horizontalMeters: b.horizontalMeters,
          dropMeters: b.dropMeters,
          totalMeters: b.totalMeters,
        };
      }),
      horizontalMeters: entry.horizontalMeters,
      dropMeters: entry.dropMeters,
      totalMeters: entry.totalMeters,
    };
  });

  const projectHorizontalTotal = Number(
    items.reduce((acc, it) => acc + it.horizontalMeters, 0).toFixed(1)
  );
  const projectDropTotal = Number(items.reduce((acc, it) => acc + it.dropMeters, 0).toFixed(1));
  const projectGrandTotal = Number(items.reduce((acc, it) => acc + it.totalMeters, 0).toFixed(1));

  return {
    items,
    projectHorizontalTotal,
    projectDropTotal,
    projectGrandTotal,
  };
};

export const computeWalkwayLines = (
  moduleBoundsMap: Record<string, ModuleBounds>
): { xs: number[]; ys: number[] } => {
  const xsSet = new Set<number>();
  const ysSet = new Set<number>();

  Object.values(moduleBoundsMap).forEach((b) => {
    if (!b || !b.hasCages) return;
    const cols = b.colIntervals || [];
    const rows = b.rowIntervals || [];

    if (cols.length > 0) {
      xsSet.add(Math.round((b.boxX + cols[0].start) / 2));
      for (let i = 0; i < cols.length - 1; i++) {
        xsSet.add(Math.round((cols[i].end + cols[i + 1].start) / 2));
      }
      xsSet.add(Math.round((cols[cols.length - 1].end + b.rightEdge) / 2));
    }

    if (rows.length > 0) {
      ysSet.add(Math.round((b.boxY + rows[0].start) / 2));
      for (let i = 0; i < rows.length - 1; i++) {
        ysSet.add(Math.round((rows[i].end + rows[i + 1].start) / 2));
      }
      ysSet.add(Math.round((rows[rows.length - 1].end + b.bottomEdge) / 2));
    }
  });

  return {
    xs: Array.from(xsSet),
    ys: Array.from(ysSet),
  };
};

export const computeTrunkCoords = (
  modules: ModuleConfig[],
  moduleBoundsMap: Record<string, ModuleBounds>
): { x1: number; y1: number; x2: number; y2: number; midX: number; midY: number } | null => {
  if (modules.length < 2) return null;
  const b1 = moduleBoundsMap[modules[0].id];
  const b2 = moduleBoundsMap[modules[1].id];
  if (!b1?.hasCages || !b2?.hasCages) return null;
  if (b2.leftEdge <= b1.rightEdge) return null;
  return {
    x1: b1.rightEdge,
    y1: b1.midY,
    x2: b2.leftEdge,
    y2: b2.midY,
    midX: (b1.rightEdge + b2.leftEdge) / 2,
    midY: (b1.midY + b2.midY) / 2,
  };
};

export const buildEquipmentSummary = (
  objsList: PlanObject[],
  modLookupMap: Map<string, string>,
  phaseConfigs: Record<string, PhaseConfigEntry>,
  cages: Cage[],
  modules: ModuleConfig[],
  moduleBoundsMap: Record<string, ModuleBounds>
): EquipmentSummaryEntry[] => {
  const map = new Map<
    string,
    Omit<EquipmentSummaryEntry, 'modulesLabel' | 'locationsLabel' | 'tagsLabel' | 'summaryStatus'>
  >();
  (objsList || []).forEach((o) => {
    const genericName = (
      o.genericName ||
      TYPE_GENERIC_LABELS[o.type] ||
      'Componente Eléctrico'
    ).trim();
    const brand = (o.brand || 'Sin Marca').trim();
    const specKey = (o.spec || '').trim();
    const noteText = String(o.description || '')
      .trim()
      .replace(/\s+/g, ' ');
    const noteKey = noteText.toLowerCase();
    const currentModId =
      modLookupMap?.get(o.id) ||
      getDirectCageModuleMatch(
        o.leaderTarget?.x ?? o.x,
        o.leaderTarget?.y ?? o.y,
        cages,
        modules,
        moduleBoundsMap
      ).moduleId;
    const key = `${genericName}__${brand}__${specKey}__${noteKey}__${currentModId}__${o.phase}__${Number(o.power) || 0}`;

    const rawPhase = String(o.phase || '').trim();
    const systemLabel =
      phaseConfigs[rawPhase]?.label ||
      (rawPhase ? rawPhase.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase()) : '');

    if (!map.has(key)) {
      map.set(key, {
        key,
        genericName,
        brand,
        spec: specKey,
        notesLabel: noteText,
        phase: o.phase,
        systemLabel,
        unitPower: Number(o.power) || 0,
        totalPower: 0,
        count: 0,
        tags: [],
        tableroItems: [],
        modules: new Set(),
        locations: new Map(),
        statuses: [],
      });
    }
    const entry = map.get(key)!;
    entry.count += 1;
    entry.totalPower += Number(o.power) || 0;
    entry.tags.push(o.tag);
    if (o.type === 'tablero' || o.type === 'enchufe_220v') {
      const phaseColor = phaseConfigs[o.phase]?.color || '#0284c7';
      const effectiveColor =
        o.customColor && String(o.customColor).trim()
          ? String(o.customColor).trim()
          : phaseColor;
      const statusColor = STATUS_CONFIG[o.status]?.color || '#10b981';
      const cleanTag = String(o.tag || '').trim();
      const itemEntry = {
        tag: cleanTag,
        symbolType: o.type as 'tablero' | 'enchufe_220v',
        effectiveColor,
        statusColor,
        rotation: Number(o.rotation) || 0,
        flipX: Boolean(o.flipX),
        flipY: Boolean(o.flipY),
      };
      if (o.type === 'tablero') {
        entry.tableroItems.push(itemEntry);
      } else {
        const hasValidTag =
          cleanTag !== '' && cleanTag !== '-' && cleanTag.toLowerCase() !== 'sin tag';
        const existingIdx = entry.tableroItems.findIndex(
          (item) => item.symbolType === 'enchufe_220v'
        );
        if (existingIdx === -1) {
          entry.tableroItems.push(itemEntry);
        } else if (
          hasValidTag &&
          (!entry.tableroItems[existingIdx].tag ||
            entry.tableroItems[existingIdx].tag === '-' ||
            entry.tableroItems[existingIdx].tag.toLowerCase() === 'sin tag')
        ) {
          entry.tableroItems[existingIdx] = itemEntry;
        }
      }
    }
    if (currentModId) entry.modules.add(currentModId);
    const locText = String(o.locationLabel || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (locText) {
      const locKey = locText.toLowerCase();
      if (!entry.locations.has(locKey)) {
        entry.locations.set(locKey, locText);
      }
    }
    entry.statuses.push(o.status);
  });

  return Array.from(map.values()).map((entry) => {
    const hasFault = entry.statuses.includes('falla');
    const hasMaint = entry.statuses.includes('mantencion');
    const summaryStatus = hasFault
      ? 'Con Falla / Alerta'
      : hasMaint
      ? 'En Mantención'
      : 'Operativo';
    return {
      ...entry,
      modulesLabel: Array.from(entry.modules).sort().join(', '),
      locationsLabel: Array.from(entry.locations.values()).join(', '),
      tagsLabel: entry.tags.join(', '),
      summaryStatus,
    };
  });
};

// ============================================================================
// CÁLCULO DE POTENCIA DE LUCES (PROYECTORES) Y ENCHUFES
// ============================================================================
export const isProjectorLightObject = (obj: PlanObject): boolean => {
  if (!obj) return false;
  if (obj.type === 'proyector_led') return true;
  if (obj.type === 'luminaria') {
    const text = `${obj.genericName || ''} ${obj.spec || ''}`.toLowerCase();
    return text.includes('proyector');
  }
  return false;
};

export const isSocketObject = (obj: PlanObject): boolean => {
  if (!obj) return false;
  return obj.type === 'enchufe_220v';
};

export const buildLightsAndSocketsPowerSummary = (
  objects: PlanObject[],
  cages: Cage[],
  modules: ModuleConfig[],
  moduleBoundsMap: Record<string, ModuleBounds> = {},
  objectModuleMap?: Map<string, string>
): LightsAndSocketsPowerSummary => {
  const moduleOrderMap = new Map((modules || []).map((m, idx) => [m.id, idx]));
  const sortModuleIds = (a: string, b: string) => {
    const orderA = moduleOrderMap.has(a) ? moduleOrderMap.get(a)! : 999;
    const orderB = moduleOrderMap.has(b) ? moduleOrderMap.get(b)! : 999;
    if (orderA !== orderB) return orderA - orderB;
    return String(a).localeCompare(String(b));
  };

  const buildCategory = (predicate: (o: PlanObject) => boolean) => {
    const modMap = new Map<string, { count: number; watts: number }>();
    let totalCount = 0;
    let totalWatts = 0;

    (objects || []).forEach((o) => {
      if (!predicate(o)) return;
      const w = Number(o.power) || Number(o.watts) || 0;
      const modId =
        objectModuleMap?.get(o.id) ||
        getDirectCageModuleMatch(
          o.leaderTarget?.x ?? o.x,
          o.leaderTarget?.y ?? o.y,
          cages,
          modules,
          moduleBoundsMap
        ).moduleId ||
        'Sin Módulo';

      totalCount += 1;
      totalWatts += w;

      const prev = modMap.get(modId) || { count: 0, watts: 0 };
      prev.count += 1;
      prev.watts += w;
      modMap.set(modId, prev);
    });

    const sortedModIds = Array.from(modMap.keys()).sort(sortModuleIds);
    return {
      count: totalCount,
      watts: Math.round(totalWatts),
      kw: (totalWatts / 1000).toFixed(2),
      byModule: sortedModIds.map((modId) => {
        const b = modMap.get(modId)!;
        return {
          moduleId: modId,
          count: b.count,
          watts: Math.round(b.watts),
          kw: (b.watts / 1000).toFixed(2),
        };
      }),
    };
  };

  return {
    lights: buildCategory(isProjectorLightObject),
    sockets: buildCategory(isSocketObject),
  };
};


