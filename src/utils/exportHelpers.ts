import {
  CONDUIT_PHASE_CONFIG,
  HOLGURA_FOOTNOTE_TEXT,
  STATUS_CONFIG,
  TYPE_GENERIC_LABELS,
} from '../config/constants';
import type {
  AnnotationItem,
  CablePhaseSummary,
  Cage,
  CompanyInfo,
  Conduit,
  ConduitMetrics,
  EquipmentSummaryEntry,
  LightsAndSocketsPowerSummary,
  ModuleBounds,
  ModuleConfig,
  PhaseConfigEntry,
  PlanObject,
} from '../types/plan';
import { buildLightsAndSocketsPowerSummary } from './geometryAndMetrics';

// ============================================================================
// EXPORTACIÓN CSV (RESUMEN GENERAL Y DETALLE DE MANTENCIÓN)
// ============================================================================
export const escapeCsvCell = (value: unknown): string => {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r;]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

export const downloadCsvFile = (filename: string, rows: Array<Array<unknown>>): void => {
  const csvContent =
    '\uFEFF' + rows.map((row) => row.map(escapeCsvCell).join(',')).join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

export const buildInventorySummaryCsvRows = (params: {
  companyInfo: CompanyInfo;
  objectsCount: number;
  totalCableMeters: number;
  summarizedEquipment: EquipmentSummaryEntry[];
  conduits: Conduit[];
  cableSummaryByPhase: CablePhaseSummary[];
  lightsAndSocketsPower?: LightsAndSocketsPowerSummary;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  calculateConduitMetrics: (c: Conduit) => ConduitMetrics;
  getConduitModuleId: (c: Conduit) => string;
}): Array<Array<unknown>> => {
  const {
    companyInfo,
    objectsCount,
    totalCableMeters,
    summarizedEquipment,
    conduits,
    cableSummaryByPhase,
    lightsAndSocketsPower,
    phaseConfigs,
    calculateConduitMetrics,
    getConduitModuleId,
  } = params;

  const today = new Date().toISOString().slice(0, 10);
  const suppliedWatts = summarizedEquipment.reduce(
    (sum, g) =>
      g.tableroItems?.some((tb) => tb.symbolType === 'tablero')
        ? sum + (Number(g.totalPower) || 0)
        : sum,
    0
  );
  const totalWatts = summarizedEquipment.reduce(
    (sum, g) =>
      g.tableroItems?.some((tb) => tb.symbolType === 'tablero')
        ? sum
        : sum + (Number(g.totalPower) || 0),
    0
  );
  const rows: Array<Array<unknown>> = [
    ['REPORTE DE INVENTARIO GENERAL DE EQUIPOS Y CABLEADO'],
    ['Proyecto', companyInfo.projectName || 'Sin nombre'],
    ['Centro / Pontón', companyInfo.centerName || 'Sin especificar'],
    ['Cliente', companyInfo.clientName || 'Sin especificar'],
    ['Fecha de exportación', today],
    ['Total Equipos (unidades)', objectsCount],
    ['Potencia Suministrada Tableros (W)', suppliedWatts],
    ['Potencia Instalada Total (W)', totalWatts],
    ...(lightsAndSocketsPower
      ? [
          [
            'Potencia Luces / Proyectores (W)',
            `${lightsAndSocketsPower.lights.watts} W (${lightsAndSocketsPower.lights.kw} kW · ${lightsAndSocketsPower.lights.count} unid.)`,
          ],
          [
            'Potencia Enchufes (Estimada) (W)',
            `${lightsAndSocketsPower.sockets.watts} W (${lightsAndSocketsPower.sockets.kw} kW · ${lightsAndSocketsPower.sockets.count} unid.)`,
          ],
        ]
      : []),
    ['Total Cableado (m)', totalCableMeters],
    [],
    ['1. RESUMEN DE EQUIPOS INSTALADOS (AGRUPADOS POR COMPONENTE GENÉRICO Y MARCA)'],
    [
      'Cant.',
      'Componente Genérico',
      'Marca',
      'TAGs Agrupados',
      'Características Técnicas',
      'Sistema',
      'Pot. Unit. (W)',
      'Pot. Total (W)',
      'Estado',
      'Módulos',
      'Ubicación',
    ],
    ...summarizedEquipment.map((g) => [
      g.count,
      g.genericName,
      g.brand,
      g.tagsLabel,
      g.notesLabel
        ? g.spec
          ? `${g.spec} | Notas de mantención: ${g.notesLabel}`
          : `Notas de mantención: ${g.notesLabel}`
        : g.spec,
      phaseConfigs[g.phase]?.label || g.phase,
      g.unitPower,
      g.totalPower,
      g.summaryStatus,
      g.modulesLabel || '-',
      g.locationsLabel || '-',
    ]),
  ];

  if (conduits.length > 0) {
    rows.push(
      [],
      ['2. CUBICACIÓN DE CABLEADO POR FASE Y MÓDULO'],
      [
        'Módulo',
        'TAG Tramo',
        'Tipo de Canalización',
        'Fase',
        'Conductor',
        'Tramo Pasillo (m)',
        'Bajada/Holgura (m)',
        'Total Cable (m)',
      ],
      ...conduits.map((c) => {
        const m = calculateConduitMetrics(c);
        const pCfg = CONDUIT_PHASE_CONFIG[c.phase] || CONDUIT_PHASE_CONFIG.fase_r;
        const typeLabel = c.conduitType || c.conduitSpec || 'Ducto HDPE 32mm PN10';
        const modId = getConduitModuleId(c);
        return [
          modId,
          c.tag,
          typeLabel,
          pCfg.label,
          c.cableSpec,
          m.horizontalMeters,
          m.dropMeters,
          m.totalMeters,
        ];
      }),
      [],
      ['RESUMEN TOTAL POR MÓDULO Y FASE'],
      ['Módulo', 'Fase', 'Tramos', 'Tramo Pasillo (m)', 'Bajada/Holgura (m)', 'Total Fase (m)'],
      ...cableSummaryByPhase.map((item) => [
        item.moduleId,
        item.label,
        item.count,
        item.horizontalMeters,
        item.dropMeters,
        item.totalMeters,
      ])
    );

    const csvCableModMap = new Map<
      string,
      { cableName: string; moduleId: string; horizontalMeters: number; dropMeters: number; totalMeters: number }
    >();
    conduits.forEach((c) => {
      const modId = getConduitModuleId(c) || 'Sin Módulo';
      const cableName = String(c.cableSpec || '').trim().replace(/\s+/g, ' ') || 'Sin Especificar';
      const k = `${cableName.toLowerCase()}__${modId}`;
      const m = calculateConduitMetrics(c);
      if (!csvCableModMap.has(k)) {
        csvCableModMap.set(k, {
          cableName,
          moduleId: modId,
          horizontalMeters: 0,
          dropMeters: 0,
          totalMeters: 0,
        });
      }
      const b = csvCableModMap.get(k)!;
      b.horizontalMeters = Number((b.horizontalMeters + (Number(m.horizontalMeters) || 0)).toFixed(1));
      b.dropMeters = Number((b.dropMeters + (Number(m.dropMeters) || 0)).toFixed(1));
      b.totalMeters = Number((b.totalMeters + (Number(m.totalMeters) || 0)).toFixed(1));
    });
    rows.push(
      [],
      ['TOTAL DE CABLE ELÉCTRICO POR CABLE Y MÓDULO'],
      ['Conductor / Cable', 'Módulo', 'Tramo Pasillo (m)', 'Bajada/Holgura (m)', 'Total Cable (m)'],
      ...Array.from(csvCableModMap.values()).map((it) => [
        it.cableName,
        it.moduleId,
        it.horizontalMeters,
        it.dropMeters,
        it.totalMeters,
      ])
    );
  }

  return rows;
};

export const buildMaintenanceCsvRows = (params: {
  objects: PlanObject[];
  phaseConfigs: Record<string, PhaseConfigEntry>;
  getObjectModuleId: (obj: PlanObject) => string;
}): Array<Array<unknown>> => {
  const { objects, phaseConfigs, getObjectModuleId } = params;
  return [
    [
      'TAG',
      'Componente Genérico',
      'Marca',
      'Características Técnicas',
      'Sistema',
      'Potencia (W)',
      'Estado',
      'Módulo',
      'Ubicación',
      'Última Inspección',
      'Observaciones',
    ],
    ...objects.map((o) => {
      const genericName = (
        o.genericName ||
        TYPE_GENERIC_LABELS[o.type] ||
        'Componente Eléctrico'
      ).trim();
      const statusLabel = STATUS_CONFIG[o.status]?.label || o.status || 'Operativo';
      const currentModuleId = getObjectModuleId(o);
      return [
        o.tag || '',
        genericName,
        o.brand || 'Sin Marca',
        o.spec || '',
        phaseConfigs[o.phase]?.label || o.phase || '',
        Number(o.power) || 0,
        statusLabel,
        currentModuleId,
        o.locationLabel || '',
        o.lastInspection || '',
        o.description || '',
      ];
    }),
  ];
};

// ============================================================================
// PREPARACIÓN DE SVG PARA EXPORTACIÓN PNG / VISTA PREVIA / PDF
// ============================================================================
export const generateSvgStringForExport = (
  svgEl: SVGSVGElement | null,
  moduleBoundsMap: Record<string, ModuleBounds>,
  annotations: AnnotationItem[],
  removeGrid = true,
  objects: PlanObject[] = []
): string | null => {
  if (!svgEl) return null;

  let minX = 40;
  let minY = 65;
  let maxX = 1860;
  let maxY = 535;

  const activeBounds = Object.values(moduleBoundsMap).filter((b) => b.hasCages);
  if (activeBounds.length > 0) {
    minX = Math.min(...activeBounds.map((b) => b.boxX)) - 60;
    minY = Math.min(...activeBounds.map((b) => b.boxY - 90)) - 20;
    maxX = Math.max(...activeBounds.map((b) => b.boxX + b.totalW)) + 60;
    maxY = Math.max(...activeBounds.map((b) => b.boxY + b.totalH)) + 60;
  }

  if (annotations.length > 0) {
    const annMinX = Math.min(...annotations.map((a) => a.x - (a.width || 100)));
    const annMinY = Math.min(...annotations.map((a) => a.y - (a.height || 60)));
    const annMaxX = Math.max(...annotations.map((a) => a.x + (a.width || 100)));
    const annMaxY = Math.max(...annotations.map((a) => a.y + (a.height || 60)));
    minX = Math.min(minX, annMinX - 30);
    minY = Math.min(minY, annMinY - 30);
    maxX = Math.max(maxX, annMaxX + 30);
    maxY = Math.max(maxY, annMaxY + 30);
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

  const exportWidth = Math.max(800, Math.round(maxX - minX));
  const exportHeight = Math.max(380, Math.round(maxY - minY));

  const clone = svgEl.cloneNode(true) as SVGSVGElement;
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('viewBox', `${minX} ${minY} ${exportWidth} ${exportHeight}`);
  clone.setAttribute('width', String(exportWidth));
  clone.setAttribute('height', String(exportHeight));

  const gridRect = clone.querySelector('#sea-grid-bg');
  if (gridRect && removeGrid) {
    gridRect.remove();
  }

  const viewportG = clone.querySelector('#plan-viewport');
  if (viewportG) {
    viewportG.setAttribute('transform', 'translate(0, 0) scale(1)');
  }

  const bgRect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bgRect.setAttribute('x', String(minX));
  bgRect.setAttribute('y', String(minY));
  bgRect.setAttribute('width', String(exportWidth));
  bgRect.setAttribute('height', String(exportHeight));
  bgRect.setAttribute('fill', removeGrid ? '#ffffff' : '#f0f9ff');
  clone.insertBefore(bgRect, clone.firstChild);

  return new XMLSerializer().serializeToString(clone);
};

// ============================================================================
// CONSTRUCTOR HTML DE LÁMINA TÉCNICA IMPRIMIBLE (VENTANA PDF)
// ============================================================================
const escapePdfHtml = (val: unknown): string =>
  String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const buildTechnicalSheetPreviewHtml = (params: {
  svgEl: SVGSVGElement;
  darkMode: boolean;
  companyInfo: CompanyInfo;
  mapsLink: string;
  safeCages: Cage[];
  safeObjects: PlanObject[];
  safeConduits: Conduit[];
  safeAnnotations: AnnotationItem[];
  safeModules: ModuleConfig[];
  moduleBoundsMap: Record<string, ModuleBounds>;
  safeSummary: EquipmentSummaryEntry[];
  lightsAndSocketsPower?: LightsAndSocketsPowerSummary;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  calculateConduitMetrics: (c: Conduit) => ConduitMetrics;
  resolveConduitModuleId: (c: Conduit, cagesList: Cage[], modsList: ModuleConfig[]) => string;
}): string => {
  const {
    svgEl,
    darkMode,
    companyInfo,
    mapsLink,
    safeCages,
    safeObjects,
    safeConduits,
    safeAnnotations,
    safeModules,
    moduleBoundsMap,
    safeSummary,
    lightsAndSocketsPower: lightsAndSocketsPowerParam,
    phaseConfigs,
    calculateConduitMetrics,
    resolveConduitModuleId,
  } = params;

  let minX = 40;
  let minY = 65;
  let maxX = 1860;
  let maxY = 535;
  const activeBounds = Object.values(moduleBoundsMap || {}).filter((b) => b && b.hasCages);
  if (activeBounds.length > 0) {
    minX = Math.min(...activeBounds.map((b) => b.boxX)) - 60;
    minY = Math.min(...activeBounds.map((b) => b.boxY - 90)) - 20;
    maxX = Math.max(...activeBounds.map((b) => b.boxX + b.totalW)) + 60;
    maxY = Math.max(...activeBounds.map((b) => b.boxY + b.totalH)) + 60;
  }
  if (safeAnnotations.length > 0) {
    minX = Math.min(minX, ...safeAnnotations.map((a) => a.x - (a.width || 100) - 30));
    minY = Math.min(minY, ...safeAnnotations.map((a) => a.y - (a.height || 60) - 30));
    maxX = Math.max(maxX, ...safeAnnotations.map((a) => a.x + (a.width || 100) + 30));
    maxY = Math.max(maxY, ...safeAnnotations.map((a) => a.y + (a.height || 60) + 30));
  }
  if (safeObjects.length > 0) {
    safeObjects.forEach((o) => {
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
  safeConduits.forEach((c) => {
    (c.points || []).forEach((pt) => {
      minX = Math.min(minX, Number(pt.x || 0) - 70);
      minY = Math.min(minY, Number(pt.y || 0) - 45);
      maxX = Math.max(maxX, Number(pt.x || 0) + 70);
      maxY = Math.max(maxY, Number(pt.y || 0) + 45);
    });
  });
  const exportWidth = Math.max(800, Math.round(maxX - minX));
  const exportHeight = Math.max(380, Math.round(maxY - minY));

  const clonedSvg = svgEl.cloneNode(true) as SVGSVGElement;
  const gridRect = clonedSvg.querySelector('#sea-grid-bg');
  if (gridRect) gridRect.remove();
  const innerG = clonedSvg.querySelector('#plan-viewport') || clonedSvg.querySelector('g');
  if (innerG) innerG.setAttribute('transform', 'translate(0, 0) scale(1)');
  clonedSvg.setAttribute('viewBox', `${minX} ${minY} ${exportWidth} ${exportHeight}`);
  clonedSvg.removeAttribute('width');
  clonedSvg.removeAttribute('height');

  const svgString = new XMLSerializer().serializeToString(clonedSvg);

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
  const resolvedLightsSockets =
    lightsAndSocketsPowerParam ||
    buildLightsAndSocketsPowerSummary(safeObjects, safeCages, safeModules, moduleBoundsMap);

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

  const checklistItemsHtml =
    installedSystems.length > 0
      ? installedSystems
          .map(
            (sys) => `
            <span style="display:inline-flex;align-items:center;gap:4px;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700;">
              <span style="font-weight:900;color:#059669;">✓</span> ${escapePdfHtml(sys)}
            </span>`
          )
          .join(' ')
      : '<span style="font-size:10.5px;color:#64748b;font-weight:600;">Sin sistemas registrados</span>';

  const rowsHtml = safeSummary
    .map((g) => {
      const rawTags = Array.isArray(g.tags)
        ? g.tags.filter((t) => t && String(t).trim() !== '' && String(t).trim() !== '-').join(', ')
        : String(g.tagsLabel || '').trim();
      const hasValidTags = rawTags !== '' && rawTags !== '-' && rawTags.toLowerCase() !== 'sin tag';
      const displayTags = hasValidTags ? rawTags : 'SIN INFORMACION';
      const brandLabel = String(g.brand || '').trim() || 'Sin Marca';
      const specText = String(g.spec || '').trim();
      const notesText = String(g.notesLabel || '').trim();
      const specHtml = `${specText ? escapePdfHtml(specText) : '-'}${
        notesText
          ? `<div style="font-size:9.5px;color:#475569;margin-top:2px;line-height:1.3;"><strong>Notas de mantención:</strong> ${escapePdfHtml(notesText)}</div>`
          : ''
      }`;

      const rawSystem = String(g.phase || '').trim();
      const systemLabel = String(
        g.systemLabel ||
          phaseConfigs[rawSystem]?.label ||
          (rawSystem
            ? rawSystem.replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
            : '')
      ).trim();
      const hasValidSystem = systemLabel !== '' && systemLabel !== '-';
      const systemDisplay = hasValidSystem ? systemLabel : 'SIN INFORMACION';

      const locationText = String(g.locationsLabel || '').trim();
      const hasValidLocation = locationText !== '' && locationText !== '-';
      const displayLocation = hasValidLocation ? locationText : 'SIN INFORMACION';

      const tableroItems = Array.isArray(g.tableroItems) ? g.tableroItems : [];
      const tagsCellHtml =
        tableroItems.length > 0
          ? `<div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;">
              ${tableroItems
                .map((tb) => {
                  const tbTag =
                    tb.tag && tb.tag !== '-' && tb.tag.toLowerCase() !== 'sin tag'
                      ? tb.tag
                      : 'SIN INFORMACION';
                  const tbTagMuted = tbTag === 'SIN INFORMACION';
                  const sx = tb.flipX ? -1 : 1;
                  const sy = tb.flipY ? -1 : 1;
                  const rot = Number(tb.rotation) || 0;
                  const col = escapePdfHtml(tb.effectiveColor || '#ef4444');
                  const sCol = escapePdfHtml(tb.statusColor || '#10b981');
                  const innerIconSvg =
                    tb.symbolType === 'enchufe_220v'
                      ? `<rect x="-8" y="-8" width="16" height="16" rx="4" fill="${col}" />
                         <circle cx="-3.5" cy="-1.5" r="1.6" fill="#ffffff" />
                         <circle cx="3.5" cy="-1.5" r="1.6" fill="#ffffff" />
                         <rect x="-1.2" y="2.5" width="2.4" height="3.2" rx="0.6" fill="#fde047" />`
                      : `<rect x="-7" y="-8" width="14" height="16" rx="2" fill="${col}" />
                         <polygon points="1,-5 -3,1 0,1 -1,5 4,-1 1,-1" fill="#ffffff" />`;
                  const svgIcon = `<svg viewBox="-21 -21 42 42" width="22" height="22" style="flex-shrink:0;display:block;" aria-hidden="true">
                    <g transform="scale(${sx}, ${sy}) rotate(${rot})">
                      <circle r="17" fill="#ffffff" stroke="${col}" stroke-width="2.6" />
                      ${innerIconSvg}
                    </g>
                    <circle cx="13" cy="-13" r="4.8" fill="${sCol}" stroke="#ffffff" stroke-width="1.6" />
                  </svg>`;
                  return `<span style="display:inline-flex;align-items:center;gap:5px;">
                    ${svgIcon}
                    <span style="font-weight:700;${tbTagMuted ? 'color:#64748b;font-style:italic;' : ''}">${escapePdfHtml(tbTag)}</span>
                  </span>`;
                })
                .join('')}
            </div>`
          : escapePdfHtml(displayTags);

      return `
      <tr>
        <td style="text-align:center; font-weight:800;">${g.count}</td>
        <td style="font-weight:700; color:#3730a3;">${escapePdfHtml(brandLabel)}</td>
        <td style="font-weight:700; ${tableroItems.length === 0 && !hasValidTags ? 'color:#64748b;font-style:italic;' : ''}">${tagsCellHtml}</td>
        <td>${escapePdfHtml(g.modulesLabel || '-')}</td>
        <td style="${!hasValidLocation ? 'color:#64748b;font-style:italic;' : ''}">${escapePdfHtml(displayLocation)}</td>
        <td>${specHtml}</td>
        <td style="${!hasValidSystem ? 'color:#64748b;font-style:italic;' : 'font-weight:600;'}">${escapePdfHtml(systemDisplay)}</td>
        <td style="text-align:right;">${g.unitPower || 0} W</td>
        <td style="text-align:right; font-weight:700;">${g.totalPower || 0} W</td>
        <td>${escapePdfHtml(g.summaryStatus || '-')}</td>
      </tr>`;
    })
    .join('');

  const conduitPhaseGroupsMap = new Map<string, any>();
  const moduleOrderMap = new Map(safeModules.map((m, idx) => [m.id, idx]));
  const phaseOrderMap = new Map(Object.keys(CONDUIT_PHASE_CONFIG).map((k, idx) => [k, idx]));

  safeConduits.forEach((c) => {
    const conduitModId = resolveConduitModuleId(c, safeCages, safeModules);
    const phaseKey = CONDUIT_PHASE_CONFIG[c.phase] ? c.phase : 'fase_r';
    const phaseInfo = CONDUIT_PHASE_CONFIG[phaseKey] || { label: c.phase || phaseKey };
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

  const conduitRowsHtml = sortedConduitGroups
    .map((grp) => {
      const dashAttr =
        grp.phaseDash && grp.phaseDash !== 'none'
          ? ` stroke-dasharray="${escapePdfHtml(grp.phaseDash)}"`
          : '';
      const lineSwatch = `<svg viewBox="0 0 44 10" width="34" height="10" style="flex-shrink:0;display:block;" aria-hidden="true"><line x1="2" y1="5" x2="42" y2="5" stroke="${escapePdfHtml(grp.phaseColor)}" stroke-width="3" stroke-linecap="round"${dashAttr} /></svg>`;
      return `
      <tr>
        <td style="font-weight:700;">${escapePdfHtml(grp.moduleId)}</td>
        <td style="font-weight:700;">${escapePdfHtml(grp.conduitTypeLabel)}</td>
        <td><div style="display:flex;align-items:center;gap:6px;">${lineSwatch}<span style="font-weight:700;">${escapePdfHtml(grp.phaseLabel)}</span></div></td>
        <td>${escapePdfHtml(grp.cableSpecLabel)}</td>
        <td style="text-align:center;">${grp.dropMeters} m</td>
        <td style="text-align:right; font-weight:800;">${grp.totalMeters} m</td>
      </tr>`;
    })
    .join('');

  const conductorTotalsMap = new Map<
    string,
    {
      cableName: string;
      modules: Set<string>;
      byModule: Map<string, { horizontalMeters: number; dropMeters: number; totalMeters: number }>;
      horizontalMeters: number;
      dropMeters: number;
      totalMeters: number;
    }
  >();
  safeConduits.forEach((c) => {
    const conduitModId = resolveConduitModuleId(c, safeCages, safeModules) || 'Sin Módulo';
    const cableName =
      String(c.cableSpec || '')
        .trim()
        .replace(/\s+/g, ' ') || 'Sin Especificar';
    const cableKey = cableName.toLowerCase();
    const metrics = calculateConduitMetrics(c);
    const h = Number(metrics?.horizontalMeters) || 0;
    const d = Number(metrics?.dropMeters) || 0;
    const t = Number(metrics?.totalMeters) || 0;

    if (!conductorTotalsMap.has(cableKey)) {
      conductorTotalsMap.set(cableKey, {
        cableName,
        modules: new Set(),
        byModule: new Map(),
        horizontalMeters: 0,
        dropMeters: 0,
        totalMeters: 0,
      });
    }
    const entry = conductorTotalsMap.get(cableKey)!;
    entry.modules.add(conduitModId);
    entry.horizontalMeters = Number((entry.horizontalMeters + h).toFixed(1));
    entry.dropMeters = Number((entry.dropMeters + d).toFixed(1));
    entry.totalMeters = Number((entry.totalMeters + t).toFixed(1));

    if (!entry.byModule.has(conduitModId)) {
      entry.byModule.set(conduitModId, { horizontalMeters: 0, dropMeters: 0, totalMeters: 0 });
    }
    const modEntry = entry.byModule.get(conduitModId)!;
    modEntry.horizontalMeters = Number((modEntry.horizontalMeters + h).toFixed(1));
    modEntry.dropMeters = Number((modEntry.dropMeters + d).toFixed(1));
    modEntry.totalMeters = Number((modEntry.totalMeters + t).toFixed(1));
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

  const sortModIds = (a: string, b: string) => {
    const orderA = moduleOrderMap.has(a) ? moduleOrderMap.get(a)! : 999;
    const orderB = moduleOrderMap.has(b) ? moduleOrderMap.get(b)! : 999;
    if (orderA !== orderB) return orderA - orderB;
    return String(a).localeCompare(String(b));
  };

  const conductorTotalsRowsHtml = conductorTotalsList
    .map((item) => {
      const sortedMods = Array.from(item.modules).sort(sortModIds);
      const perModuleRows = sortedMods
        .map((modId) => {
          const modMetrics = item.byModule.get(modId)!;
          return `
      <tr>
        <td style="font-weight:700;">${escapePdfHtml(item.cableName)}</td>
        <td style="font-weight:700;color:#0369a1;">${escapePdfHtml(modId)}</td>
        <td style="text-align:right;">${modMetrics.horizontalMeters} m</td>
        <td style="text-align:right;">${modMetrics.dropMeters} m</td>
        <td style="text-align:right; font-weight:800;">${modMetrics.totalMeters} m</td>
      </tr>`;
        })
        .join('');

      const subtotalRow =
        sortedMods.length > 1
          ? `
      <tr style="background:#f8fafc;">
        <td style="font-weight:800;color:#1e293b;">Subtotal ${escapePdfHtml(item.cableName)}</td>
        <td style="font-weight:700;color:#475569;">${escapePdfHtml(sortedMods.join(', '))}</td>
        <td style="text-align:right;font-weight:700;">${item.horizontalMeters} m</td>
        <td style="text-align:right;font-weight:700;">${item.dropMeters} m</td>
        <td style="text-align:right;font-weight:800;color:#0f172a;">${item.totalMeters} m</td>
      </tr>`
          : '';

      return `${perModuleRows}${subtotalRow}`;
    })
    .join('');

  return `
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>${escapePdfHtml(companyInfo.centerName || 'Vista Previa PDF')}</title>
      <style>
        @page { margin: 8mm; }
        * { box-sizing: border-box; }
        body {
          font-family: 'Segoe UI', Arial, sans-serif;
          color: #0f172a;
          margin: 0;
          background: #e2e8f0;
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
        .preview-toolbar {
          position: sticky;
          top: 0;
          z-index: 50;
          background: #0f172a;
          color: #ffffff;
          padding: 10px 18px;
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          box-shadow: 0 2px 10px rgba(15, 23, 42, 0.25);
        }
        .toolbar-info { display: flex; flex-direction: column; gap: 2px; }
        .toolbar-title { font-size: 13px; font-weight: 800; }
        .toolbar-sub { font-size: 11px; color: #94a3b8; }
        .toolbar-actions { display: flex; align-items: center; gap: 8px; }
        .btn-action {
          border: none;
          border-radius: 8px;
          padding: 8px 14px;
          font-size: 12px;
          font-weight: 800;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          text-decoration: none;
        }
        .btn-export-pdf { background: #0284c7; color: #ffffff; }
        .btn-export-pdf:hover:not(.is-loading) { background: #0369a1; }
        .btn-export-pdf.is-loading { opacity: 0.72; cursor: wait; }
        .btn-print { background: #334155; color: #ffffff; }
        .btn-print:hover { background: #475569; }
        .sheet-wrap {
          max-width: 1120px;
          margin: 14px auto;
          background: #ffffff;
          padding: 14px 18px;
          border-radius: 8px;
          box-shadow: 0 4px 20px rgba(15, 23, 42, 0.12);
        }
        .sheet-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
          padding: 10px 14px;
          margin-bottom: 10px;
          background: linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%);
          border: 1px solid #cbd5e1;
          border-left: 5px solid #0284c7;
          border-bottom: 2.5px solid #0f172a;
          border-radius: 6px;
        }
        .header-logo-wrap { display: flex; align-items: center; flex-shrink: 0; }
        .logo { max-height: 46px; max-width: 170px; object-fit: contain; }
        .beqa-badge {
          display: inline-flex;
          align-items: center;
          gap: 9px;
          background: #0f172a;
          color: #ffffff;
          padding: 7px 13px;
          border-radius: 6px;
          border: 1.5px solid #0284c7;
        }
        .beqa-icon {
          width: 26px;
          height: 26px;
          border-radius: 4px;
          background: #0284c7;
          display: flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .beqa-wordmark { display: flex; flex-direction: column; line-height: 1.05; }
        .beqa-brand { font-size: 16px; font-weight: 900; letter-spacing: 1px; color: #ffffff; }
        .beqa-sub { font-size: 7.5px; font-weight: 800; letter-spacing: 0.9px; color: #38bdf8; text-transform: uppercase; }
        .header-title-wrap { flex: 1; text-align: center; min-width: 0; }
        .header-eyebrow { font-size: 9px; font-weight: 800; letter-spacing: 1.2px; text-transform: uppercase; color: #0284c7; margin-bottom: 2px; }
        .header-main-title { font-size: 20px; font-weight: 900; letter-spacing: 0.6px; color: #0f172a; text-transform: uppercase; line-height: 1.1; }
        .header-subtitle { font-size: 10.5px; font-weight: 600; color: #475569; margin-top: 2px; }
        .header-meta {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 5px;
          padding: 6px 10px;
          font-size: 9.5px;
          line-height: 1.45;
          min-width: 165px;
          flex-shrink: 0;
        }
        .meta-row { display: flex; justify-content: space-between; gap: 10px; }
        .meta-lbl { font-weight: 800; color: #64748b; text-transform: uppercase; font-size: 8.5px; }
        .meta-val { font-weight: 800; color: #0f172a; }
        .plan-box {
          border: 1.5px solid #94a3b8;
          border-radius: 8px;
          padding: 6px;
          background: ${darkMode ? '#020617' : '#f8fafc'};
          margin-bottom: 10px;
        }
        .plan-box svg { width: 100%; height: auto; max-height: 360px; display: block; }
        .title-block { width: 100%; border-collapse: collapse; margin-bottom: 10px; font-size: 10.5px; }
        .title-block td { border: 1.5px solid #0f172a; padding: 5px 8px; }
        .tb-label { font-size: 8.5px; font-weight: 800; text-transform: uppercase; color: #475569; display: block; }
        .tb-val { font-size: 11.5px; font-weight: 700; color: #0f172a; }
        .kpis { display: grid; grid-template-columns: 1fr 1.8fr 1fr 1fr 1fr; gap: 8px; margin-bottom: 8px; }
        .kpis-power { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 10px; }
        .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; background: #f1f5f9; }
        .kpi-lights { background: #fffbeb; border-color: #fcd34d; }
        .kpi-sockets { background: #f0f9ff; border-color: #7dd3fc; }
        .kpi-label { font-size: 9px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 3px; }
        .kpi-val { font-size: 13px; font-weight: 800; color: #0f172a; }
        .kpi-sub { font-size: 10px; font-weight: 600; color: #475569; margin-left: 6px; }
        .kpi-mods { font-size: 9.5px; font-weight: 600; color: #475569; margin-top: 2px; }
        .checklist-wrap { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 2px; }
        table.inv { width: 100%; border-collapse: collapse; font-size: 10.5px; margin-bottom: 12px; }
        table.inv th, table.inv td { border: 1px solid #cbd5e1; padding: 5px 7px; text-align: left; }
        table.inv th { background: #0f172a; color: #ffffff; font-weight: 700; }
        table.inv tfoot td { background: #f1f5f9; font-weight: 800; border-top: 2px solid #0f172a; }
        .section-subtitle { font-size: 10.5px; font-weight: 800; text-transform: uppercase; color: #0f172a; margin: 10px 0 4px 0; letter-spacing: 0.3px; }
        .holgura-footnote { font-size: 9.5px; color: #475569; margin: -4px 0 10px 0; line-height: 1.4; }
        .holgura-footnote sup { font-weight: 800; color: #0f172a; }
        .note-box {
          background: #fffbeb;
          border: 1px solid #f59e0b;
          border-left: 4px solid #d97706;
          border-radius: 6px;
          padding: 8px 12px;
          margin: 8px 0 4px 0;
          font-size: 10.5px;
          color: #0f172a;
          line-height: 1.45;
        }
        .note-box-title {
          font-size: 9px;
          font-weight: 900;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          color: #92400e;
          margin-bottom: 2px;
        }
        .note-box-body {
          white-space: pre-wrap;
          word-break: break-word;
        }
        .footer-bottom { margin-top: 18px; border-top: 1.5px solid #cbd5e1; padding-top: 48px; display: flex; flex-direction: column; align-items: flex-end; gap: 18px; }
        .company-footer { width: 100%; text-align: center; font-size: 13px; font-weight: 800; color: #0f172a; letter-spacing: 0.4px; margin-top: 6px; }
        .sign-box { width: 250px; text-align: center; border-top: 1px solid #334155; padding-top: 6px; font-size: 10.5px; }
        .sign-img { max-height: 46px; margin: -42px auto 4px auto; display: block; }
        @media print {
          body { background: #ffffff; margin: 0; }
          .preview-toolbar { display: none !important; }
          .sheet-wrap { max-width: none; margin: 0; padding: 0; box-shadow: none; border-radius: 0; }
        }
      </style>
    </head>
    <body>
      <div class="preview-toolbar">
        <div class="toolbar-info">
          <span class="toolbar-title">Vista Previa Lámina Técnica · ${escapePdfHtml(companyInfo.centerName || companyInfo.projectName || 'Plano')}</span>
          <span class="toolbar-sub" id="pdf-layers-status">Preparando archivo PDF automático con capas activas...</span>
        </div>
        <div class="toolbar-actions">
          <a href="#preparando" id="btn-export-layered-pdf" class="btn-action btn-export-pdf is-loading" aria-disabled="true">
            Preparando PDF...
          </a>
          <button type="button" class="btn-action btn-print" onclick="window.print()">
            Imprimir
          </button>
        </div>
      </div>

      <div class="sheet-wrap">
        <div class="sheet-header">
          <div class="header-logo-wrap">
            ${
              companyInfo.logoDataUrl
                ? `<img src="${companyInfo.logoDataUrl}" class="logo" alt="Logo BEQA" />`
                : `<div class="beqa-badge">
                    <div class="beqa-icon">
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="#ffffff" stroke="none"></polygon>
                      </svg>
                    </div>
                    <div class="beqa-wordmark">
                      <span class="beqa-brand">BEQA</span>
                      <span class="beqa-sub">Servicios SpA</span>
                    </div>
                  </div>`
            }
          </div>
          <div class="header-title-wrap">
            <div class="header-eyebrow">Lámina Técnica de Infraestructura Eléctrica</div>
            <div class="header-main-title">Distribución de Equipos</div>
          </div>
          <div class="header-meta">
            <div class="meta-row"><span class="meta-lbl">Código</span><span class="meta-val">${escapePdfHtml(companyInfo.code || 'SIEP-2026-01')}</span></div>
            <div class="meta-row"><span class="meta-lbl">Fecha</span><span class="meta-val">${escapePdfHtml(new Date().toLocaleDateString('es-CL'))}</span></div>
          </div>
        </div>

        <div class="plan-box">${svgString}</div>

        <table class="title-block">
          <tr>
            <td style="width:36%;"><span class="tb-label">Proyecto</span><span class="tb-val">${escapePdfHtml(companyInfo.projectName || '-')}</span></td>
            <td style="width:32%;"><span class="tb-label">Cliente / Mandante</span><span class="tb-val">${escapePdfHtml(companyInfo.clientName || '-')}</span></td>
            <td style="width:32%;"><span class="tb-label">Centro / Pontón</span><span class="tb-val">${escapePdfHtml(companyInfo.centerName || '-')}</span></td>
          </tr>
          <tr>
            <td colspan="2"><span class="tb-label">Descripción del Alcance</span><span>${escapePdfHtml(companyInfo.projectDescription || '-')}</span></td>
            <td><span class="tb-label">Coordenadas Geográficas</span><a href="${escapePdfHtml(mapsLink)}" target="_blank" style="color:#0284c7;font-weight:700;">${escapePdfHtml(companyInfo.coordinates || 'Sin coordenadas')}</a></td>
          </tr>
        </table>

        <div class="kpis">
          <div class="kpi"><div class="kpi-label">Jaulas Totales</div><div class="kpi-val">${safeCages.length} (${escapePdfHtml(safeCages[0]?.dimensions || '30m x 30m')})</div></div>
          <div class="kpi">
            <div class="kpi-label">Checklist Sistemas Instalados</div>
            <div class="checklist-wrap">${checklistItemsHtml}</div>
          </div>
          <div class="kpi"><div class="kpi-label">Potencia Suministrada</div><div class="kpi-val">${(computedSuppliedWatts / 1000).toFixed(2)} kW</div></div>
          <div class="kpi"><div class="kpi-label">Potencia Total</div><div class="kpi-val">${(computedTotalWatts / 1000).toFixed(2)} kW</div></div>
          <div class="kpi"><div class="kpi-label">Cable Canalizado</div><div class="kpi-val">${computedGrandTotalMeters} m</div></div>
        </div>

        <div class="kpis-power">
          <div class="kpi kpi-lights">
            <div class="kpi-label" style="color:#92400e;">Potencia Luces (Proyectores)</div>
            <div class="kpi-val">${resolvedLightsSockets.lights.kw} kW<span class="kpi-sub">(${resolvedLightsSockets.lights.watts} W · ${resolvedLightsSockets.lights.count} unid.)</span></div>
            ${
              resolvedLightsSockets.lights.byModule.length > 1
                ? `<div class="kpi-mods">${escapePdfHtml(
                    resolvedLightsSockets.lights.byModule
                      .map((m) => `${m.moduleId}: ${m.kw} kW (${m.count})`)
                      .join(' · ')
                  )}</div>`
                : ''
            }
          </div>
          <div class="kpi kpi-sockets">
            <div class="kpi-label" style="color:#075985;">Potencia Enchufes (Estimada)</div>
            <div class="kpi-val">${resolvedLightsSockets.sockets.kw} kW<span class="kpi-sub">(${resolvedLightsSockets.sockets.watts} W · ${resolvedLightsSockets.sockets.count} unid.)</span></div>
            ${
              resolvedLightsSockets.sockets.byModule.length > 1
                ? `<div class="kpi-mods">${escapePdfHtml(
                    resolvedLightsSockets.sockets.byModule
                      .map((m) => `${m.moduleId}: ${m.kw} kW (${m.count})`)
                      .join(' · ')
                  )}</div>`
                : ''
            }
          </div>
        </div>

        ${
          safeSummary.length > 0
            ? `<table class="inv">
                <thead>
                  <tr>
                    <th style="text-align:center;">Cant.</th>
                    <th>Marca</th>
                    <th>TAGs Agrupados</th>
                    <th>Módulo</th>
                    <th>Ubicación</th>
                    <th>Especificación Técnica</th>
                    <th>Sistema</th>
                    <th style="text-align:right;">Pot. Unit.</th>
                    <th style="text-align:right;">Pot. Total</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>${rowsHtml}</tbody>
              </table>`
            : ''
        }

        ${
          safeConduits.length > 0
            ? `<table class="inv">
                <thead>
                  <tr>
                    <th>Módulo</th>
                    <th>Tipo de Canalización</th>
                    <th>Fase / Circuito</th>
                    <th>Conductor / Cable</th>
                    <th style="text-align:center;">Holgura<sup>1</sup></th>
                    <th style="text-align:right;">Longitud Calculada</th>
                  </tr>
                </thead>
                <tbody>${conduitRowsHtml}</tbody>
              </table>
              <div class="section-subtitle">Total de Cable Eléctrico Utilizado en el Proyecto (Por Cable y Módulo)</div>
              <table class="inv">
                <thead>
                  <tr>
                    <th>Conductor / Cable</th>
                    <th>Módulo(s)</th>
                    <th style="text-align:right;">Tramo Pasillo</th>
                    <th style="text-align:right;">Holgura<sup>1</sup></th>
                    <th style="text-align:right;">Total Cable Utilizado</th>
                  </tr>
                </thead>
                <tbody>${conductorTotalsRowsHtml}</tbody>
                <tfoot>
                  <tr>
                    <td colspan="2">TOTAL CABLE ELÉCTRICO DEL PROYECTO</td>
                    <td style="text-align:right;">${projectCableHorizontalTotal} m</td>
                    <td style="text-align:right;">${projectCableDropTotal} m</td>
                    <td style="text-align:right;">${projectCableGrandTotal} m</td>
                  </tr>
                </tfoot>
              </table>
              <div class="holgura-footnote"><sup>1</sup> <strong>Holgura:</strong> ${escapePdfHtml(HOLGURA_FOOTNOTE_TEXT)}</div>`
            : ''
        }

        ${
          String(companyInfo.technicalNote || '').trim()
            ? `<div class="note-box">
                <div class="note-box-title">Nota Técnica</div>
                <div class="note-box-body">${escapePdfHtml(String(companyInfo.technicalNote).replace(/\r\n/g, '\n').trim())}</div>
              </div>`
            : ''
        }

        <div class="footer-bottom">
          <div class="sign-box">
            ${companyInfo.signatureDataUrl ? `<img src="${companyInfo.signatureDataUrl}" class="sign-img" />` : ''}
            <strong>${escapePdfHtml(companyInfo.responsibleName || 'Responsable Técnico')}</strong><br/>
            <span>${escapePdfHtml(companyInfo.responsibleRole || '')}</span>
          </div>
          <div class="company-footer">${escapePdfHtml(companyInfo.companyName || 'SERVICIOS BEQA SPA')}</div>
        </div>
      </div>
    </body>
    </html>
  `;
};
