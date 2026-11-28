import React from 'react';
import { Image as ImageIcon, MonitorPlay, Printer, X } from 'lucide-react';
import { HOLGURA_FOOTNOTE_TEXT } from '../../config/constants';
import type { CablePhaseSummary, CompanyInfo } from '../../types/plan';
import { PhaseLineSwatch } from '../canvas/SvgGraphics';

interface PreviewSheetModalProps {
  companyInfo: CompanyInfo;
  onChangeTechnicalNote: (val: string) => void;
  mapsHref: string;
  svgHtml: string;
  cagesCount: number;
  activeCagesCount: number;
  objectsCount: number;
  totalPowerKw: string;
  totalCableMeters: number;
  conduitsCount: number;
  cableSummaryByPhase: CablePhaseSummary[];
  onExportPNG: () => void;
  onExportPDF: () => void;
  onClose: () => void;
}

export const PreviewSheetModal: React.FC<PreviewSheetModalProps> = ({
  companyInfo,
  onChangeTechnicalNote,
  mapsHref,
  svgHtml,
  cagesCount,
  activeCagesCount,
  objectsCount,
  totalPowerKw,
  totalCableMeters,
  conduitsCount,
  cableSummaryByPhase,
  onExportPNG,
  onExportPDF,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-6xl max-h-[92vh] rounded-3xl bg-white text-slate-900 border border-slate-300 shadow-2xl overflow-hidden flex flex-col">
        <div className="px-6 py-3.5 bg-slate-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MonitorPlay className="w-5 h-5 text-sky-400" />
            <span className="text-sm font-extrabold">
              Vista Previa Lámina Técnica · {companyInfo.centerName}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onExportPNG}
              className="px-3 py-1.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1.5"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>Descargar PNG</span>
            </button>
            <button
              onClick={onExportPDF}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              onClick={onClose}
              className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-600 text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 bg-slate-100">
          <div className="max-w-5xl mx-auto bg-white border border-slate-300 rounded-2xl p-6 shadow-md space-y-4">
            <div className="flex items-center justify-between gap-4">
              {companyInfo.logoDataUrl ? (
                <img
                  src={companyInfo.logoDataUrl}
                  alt="Logo"
                  className="max-h-16 max-w-[220px] object-contain"
                />
              ) : (
                <div className="w-16" />
              )}
              <div className="flex-1 text-center text-sm font-extrabold uppercase tracking-wide text-slate-900">
                PLATAFORMA DE DISTRIBUCION EQUIPOS EN CENTROS DE CULTIVO
              </div>
              <div className="w-16" />
            </div>

            <div
              className="border border-slate-300 rounded-xl p-2 bg-white overflow-hidden"
              dangerouslySetInnerHTML={{
                __html: svgHtml,
              }}
            />

            <div className="grid grid-cols-1 md:grid-cols-3 border-2 border-slate-900 text-xs">
              <div className="p-2.5 border-b md:border-b-0 md:border-r border-slate-900">
                <span className="block text-[9px] font-extrabold uppercase text-slate-500">
                  Proyecto
                </span>
                <span className="font-extrabold">{companyInfo.projectName}</span>
              </div>
              <div className="p-2.5 border-b md:border-b-0 md:border-r border-slate-900">
                <span className="block text-[9px] font-extrabold uppercase text-slate-500">
                  Cliente
                </span>
                <span className="font-bold">{companyInfo.clientName}</span>
              </div>
              <div className="p-2.5">
                <span className="block text-[9px] font-extrabold uppercase text-slate-500">
                  Centro / Coordenadas
                </span>
                <span className="font-bold block">{companyInfo.centerName}</span>
                {companyInfo.coordinates && (
                  <a
                    href={mapsHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-600 font-bold hover:underline"
                  >
                    {companyInfo.coordinates}
                  </a>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Jaulas Totales
                </div>
                <div className="text-base font-extrabold">{cagesCount} Unidades</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Con Fotoperiodo
                </div>
                <div className="text-base font-extrabold text-amber-600">
                  {activeCagesCount} Jaulas
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Equipos Instalados
                </div>
                <div className="text-base font-extrabold">{objectsCount} Equipos</div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Carga Eléctrica
                </div>
                <div className="text-base font-extrabold text-emerald-600">
                  {totalPowerKw} kW
                </div>
              </div>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-bold uppercase text-slate-500">
                  Cableado Total
                </div>
                <div className="text-base font-extrabold text-rose-600">
                  {totalCableMeters} m
                </div>
              </div>
            </div>

            {conduitsCount > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                  Resumen de Canalizaciones por Módulo y Fase Eléctrica
                </div>
                <table className="w-full text-left border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[10px] uppercase">
                      <th className="py-1.5 px-2.5 border border-slate-700">Módulo</th>
                      <th className="py-1.5 px-2.5 border border-slate-700">Fase / Circuito</th>
                      <th className="py-1.5 px-2.5 border border-slate-700 text-center">Tramos</th>
                      <th className="py-1.5 px-2.5 border border-slate-700 text-right">Tramo Pasillo</th>
                      <th className="py-1.5 px-2.5 border border-slate-700 text-right">
                        Holgura<sup>1</sup>
                      </th>
                      <th className="py-1.5 px-2.5 border border-slate-700 text-right">Total Fase</th>
                    </tr>
                  </thead>
                  <tbody>
                    {cableSummaryByPhase.map((item) => (
                      <tr key={`prev-${item.moduleId}-${item.phase}`} className="border-b border-slate-200">
                        <td className="py-1.5 px-2.5 font-extrabold text-sky-700 border border-slate-200">
                          {item.moduleId}
                        </td>
                        <td className="py-1.5 px-2.5 border border-slate-200">
                          <div className="flex items-center gap-2">
                            <PhaseLineSwatch phase={item.phase} color={item.color} />
                            <span className="font-bold text-slate-900">{item.label}</span>
                          </div>
                        </td>
                        <td className="py-1.5 px-2.5 text-center font-bold border border-slate-200">
                          {item.count}
                        </td>
                        <td className="py-1.5 px-2.5 text-right border border-slate-200">
                          {item.horizontalMeters} m
                        </td>
                        <td className="py-1.5 px-2.5 text-right border border-slate-200">
                          {item.dropMeters} m
                        </td>
                        <td className="py-1.5 px-2.5 text-right font-extrabold border border-slate-200">
                          {item.totalMeters} m
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="text-[11px] text-slate-600">
                  <sup>1</sup> <strong>Holgura:</strong> {HOLGURA_FOOTNOTE_TEXT}
                </p>
              </div>
            )}

            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 border-l-4 border-l-amber-600 space-y-1">
              <label className="block text-[10px] font-extrabold uppercase tracking-wider text-amber-900">
                Nota Técnica (Editable)
              </label>
              <textarea
                rows={2}
                value={companyInfo.technicalNote ?? ''}
                onChange={(e) => onChangeTechnicalNote(e.target.value)}
                placeholder="Ingrese nota técnica de la lámina..."
                className="w-full px-2.5 py-1.5 rounded-lg text-xs text-slate-900 bg-white/90 border border-amber-200 focus:outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex items-end justify-between pt-4 border-t border-slate-200">
              <div className="text-sm font-extrabold text-slate-900">
                {companyInfo.companyName}
              </div>
              <div className="text-center border-t border-slate-400 pt-2 w-60 text-xs">
                {companyInfo.signatureDataUrl ? (
                  <img
                    src={companyInfo.signatureDataUrl}
                    alt="Firma"
                    className="max-h-12 mx-auto mb-1"
                  />
                ) : (
                  <div className="h-6" />
                )}
                <div className="font-extrabold">{companyInfo.responsibleName}</div>
                <div className="text-slate-600">{companyInfo.responsibleRole}</div>
                <div className="text-[10px] text-slate-400">
                  {companyInfo.responsibleLicense}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
