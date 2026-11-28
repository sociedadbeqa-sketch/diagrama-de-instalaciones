import React from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { CONDUIT_PHASE_CONFIG, HOLGURA_FOOTNOTE_TEXT } from '../../config/constants';
import type {
  CablePhaseSummary,
  Conduit,
  ConduitMetrics,
  EquipmentSummaryEntry,
  PhaseConfigEntry,
} from '../../types/plan';
import { PhaseLineSwatch, TableroMiniIcon } from '../canvas/SvgGraphics';

interface InventorySummaryModalProps {
  darkMode: boolean;
  objectsCount: number;
  totalCableMeters: number;
  summarizedEquipment: EquipmentSummaryEntry[];
  conduits: Conduit[];
  cableSummaryByPhase: CablePhaseSummary[];
  phaseConfigs: Record<string, PhaseConfigEntry>;
  calculateConduitMetrics: (c: Conduit) => ConduitMetrics;
  getConduitCurrentModuleId: (c: Conduit) => string;
  technicalNote: string;
  onChangeTechnicalNote: (val: string) => void;
  onExportInventorySummaryCSV: () => void;
  onExportMaintenanceCSV: () => void;
  onClose: () => void;
}

export const InventorySummaryModal: React.FC<InventorySummaryModalProps> = ({
  darkMode,
  objectsCount,
  totalCableMeters,
  summarizedEquipment,
  conduits,
  cableSummaryByPhase,
  phaseConfigs,
  calculateConduitMetrics,
  getConduitCurrentModuleId,
  technicalNote,
  onChangeTechnicalNote,
  onExportInventorySummaryCSV,
  onExportMaintenanceCSV,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-5xl max-h-[85vh] rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-extrabold">
              Resumen General de Equipos por Componente y Marca ({objectsCount} unidades) y
              Cableado ({totalCableMeters} m)
            </h3>
            <p className="text-xs text-slate-400">
              Agrupación automática por tipo genérico, marca y potencia unitaria
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={onExportInventorySummaryCSV}
              title="Descargar resumen agrupado de equipos y cableado en formato CSV"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Resumen CSV
            </button>
            <button
              onClick={onExportMaintenanceCSV}
              title="Descargar listado individual por TAG con ubicación y última inspección para reportes de mantención"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-500 text-white transition-colors"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Detalle Mantención CSV
            </button>
            <button
              onClick={onClose}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 transition-colors"
            >
              Cerrar
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto p-6 space-y-6">
          <div>
            <h4 className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400 mb-2">
              1. Resumen de Equipos Instalados (Agrupados por Componente Genérico y Marca)
            </h4>
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                  <th className="py-2 px-2 text-center">Cant.</th>
                  <th className="py-2 px-2">Componente Genérico</th>
                  <th className="py-2 px-2">Marca</th>
                  <th className="py-2 px-2">TAGs Agrupados</th>
                  <th className="py-2 px-2">Características Técnicas</th>
                  <th className="py-2 px-2">Sistema</th>
                  <th className="py-2 px-2 text-right">Pot. Unit.</th>
                  <th className="py-2 px-2 text-right">Pot. Total</th>
                  <th className="py-2 px-2">Estado</th>
                </tr>
              </thead>
              <tbody>
                {summarizedEquipment.map((g) => (
                  <tr
                    key={g.key}
                    className="border-b border-slate-100 dark:border-slate-800/70 hover:bg-slate-500/5"
                  >
                    <td className="py-2.5 px-2 text-center font-extrabold text-sky-600 dark:text-sky-400">
                      {g.count}
                    </td>
                    <td className="py-2.5 px-2 font-extrabold">{g.genericName}</td>
                    <td className="py-2.5 px-2 font-bold text-indigo-600 dark:text-indigo-400">
                      {g.brand}
                    </td>
                    <td className="py-2.5 px-2 text-[11px] text-slate-500 max-w-[200px]">
                      {g.tableroItems?.length > 0 ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {g.tableroItems.map((tb, idx) => (
                            <span
                              key={`${g.key}-tb-${idx}`}
                              className="inline-flex items-center gap-1.5 font-bold text-slate-800 dark:text-slate-100"
                            >
                              <TableroMiniIcon
                                effectiveColor={tb.effectiveColor}
                                statusColor={tb.statusColor}
                                rotation={tb.rotation}
                                flipX={tb.flipX}
                                flipY={tb.flipY}
                                darkMode={darkMode}
                              />
                              <span>{tb.tag || 'SIN INFORMACION'}</span>
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span className="block truncate">{g.tagsLabel}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <div>{g.spec || '-'}</div>
                      {g.notesLabel && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          <span className="font-semibold">Notas de mantención:</span> {g.notesLabel}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-2">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white"
                        style={{ backgroundColor: phaseConfigs[g.phase]?.color || '#0284c7' }}
                      >
                        {phaseConfigs[g.phase]?.label || g.phase}
                      </span>
                    </td>
                    <td className="py-2.5 px-2 text-right">{g.unitPower} W</td>
                    <td className="py-2.5 px-2 text-right font-extrabold">{g.totalPower} W</td>
                    <td className="py-2.5 px-2 font-bold">{g.summaryStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {conduits.length > 0 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-2">
                  2. Resumen de Cableado por Módulo y Fase Eléctrica (R / S / T)
                </h4>
                <table className="w-full text-left border-collapse text-xs mb-4">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-2 px-2">Módulo</th>
                      <th className="py-2 px-2">Fase / Circuito</th>
                      <th className="py-2 px-2 text-center">Tramos</th>
                      <th className="py-2 px-2 text-right">Tramo Pasillo</th>
                      <th className="py-2 px-2 text-right">
                        Holgura<sup>1</sup>
                      </th>
                      <th className="py-2 px-2 text-right">Total Fase</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cableSummaryByPhase.map((item) => (
                      <tr
                        key={`sum-${item.moduleId}-${item.phase}`}
                        className="border-b border-slate-100 dark:border-slate-800/70"
                      >
                        <td className="py-2 px-2 font-extrabold text-sky-600 dark:text-sky-400">
                          {item.moduleId}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-2">
                            <PhaseLineSwatch phase={item.phase} color={item.color} />
                            <span className="font-bold">{item.label}</span>
                          </div>
                        </td>
                        <td className="py-2 px-2 text-center font-bold">{item.count}</td>
                        <td className="py-2 px-2 text-right">{item.horizontalMeters} m</td>
                        <td className="py-2 px-2 text-right">{item.dropMeters} m</td>
                        <td className="py-2 px-2 text-right font-extrabold">
                          {item.totalMeters} m
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div>
                <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Detalle de Tramos Trazados
                </h4>
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700 text-slate-400 uppercase text-[10px]">
                      <th className="py-2 px-2">Módulo</th>
                      <th className="py-2 px-2">TAG Tramo</th>
                      <th className="py-2 px-2">Tipo de Canalización</th>
                      <th className="py-2 px-2">Fase / Circuito</th>
                      <th className="py-2 px-2">Conductor</th>
                      <th className="py-2 px-2 text-right">Tramo Pasillo</th>
                      <th className="py-2 px-2 text-right">
                        Holgura<sup>1</sup>
                      </th>
                      <th className="py-2 px-2 text-right">Total Cable</th>
                    </tr>
                  </thead>
                  <tbody>
                    {conduits.map((c) => {
                      const m = calculateConduitMetrics(c);
                      const pCfg = CONDUIT_PHASE_CONFIG[c.phase] || CONDUIT_PHASE_CONFIG.fase_r;
                      const modId = getConduitCurrentModuleId(c);
                      return (
                        <tr
                          key={c.id}
                          className="border-b border-slate-100 dark:border-slate-800/70"
                        >
                          <td className="py-2 px-2 font-extrabold text-sky-600 dark:text-sky-400">
                            {modId}
                          </td>
                          <td className="py-2 px-2 font-extrabold">{c.tag}</td>
                          <td className="py-2 px-2 font-semibold">
                            {c.conduitType || c.conduitSpec || 'Ducto HDPE 32mm PN10'}
                          </td>
                          <td className="py-2 px-2">
                            <div className="flex items-center gap-2">
                              <PhaseLineSwatch phase={c.phase} color={pCfg.color} />
                              <span className="font-bold">{pCfg.label}</span>
                            </div>
                          </td>
                          <td className="py-2 px-2">{c.cableSpec}</td>
                          <td className="py-2 px-2 text-right">{m.horizontalMeters} m</td>
                          <td className="py-2 px-2 text-right">{m.dropMeters} m</td>
                          <td className="py-2 px-2 text-right font-extrabold">
                            {m.totalMeters} m
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              <p className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                <sup>1</sup> <strong>Holgura:</strong> {HOLGURA_FOOTNOTE_TEXT}
              </p>
            </div>
          )}

          <div
            className={`p-3.5 rounded-2xl border border-l-4 space-y-1.5 ${
              darkMode
                ? 'bg-amber-950/20 border-amber-500/40 border-l-amber-500'
                : 'bg-amber-50 border-amber-300 border-l-amber-600'
            }`}
          >
            <label className="block text-[11px] font-extrabold uppercase tracking-wider text-amber-700 dark:text-amber-400">
              Cuadro de Nota Técnica (Editable)
            </label>
            <textarea
              rows={2}
              value={technicalNote}
              onChange={(e) => onChangeTechnicalNote(e.target.value)}
              placeholder="Ingrese nota técnica para incluir en vista previa, resumen y PDF..."
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-900/80 border-amber-500/30 text-white'
                  : 'bg-white border-amber-200 text-slate-900'
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
