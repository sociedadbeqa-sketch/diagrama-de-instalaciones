import React from 'react';
import { Cloud, Save, Trash2, X } from 'lucide-react';
import { slugifyId } from '../../utils/geometryAndMetrics';

export interface CloudBlueprintRecord {
  id: string;
  title?: string;
  projectName?: string;
  clientName?: string;
  companyInfo?: {
    centerName?: string;
    projectName?: string;
    clientName?: string;
    [key: string]: unknown;
  };
  totalCages?: number;
  totalObjects?: number;
  cages?: unknown[];
  objects?: unknown[];
  updatedAt?: string;
  [key: string]: unknown;
}

interface CloudProjectsModalProps {
  darkMode: boolean;
  blueprintNameInput: string;
  setBlueprintNameInput: React.Dispatch<React.SetStateAction<string>>;
  onSaveNewToCloud: (slugId: string, title: string) => void;
  isSavingCloud: boolean;
  cloudSearchQuery: string;
  setCloudSearchQuery: React.Dispatch<React.SetStateAction<string>>;
  filteredBlueprints: CloudBlueprintRecord[];
  currentBlueprintId: string;
  onLoadFromCloud: (bp: CloudBlueprintRecord) => void;
  onDeleteFromCloud: (id: string, title: string) => void;
  onClose: () => void;
}

export const CloudProjectsModal: React.FC<CloudProjectsModalProps> = ({
  darkMode,
  blueprintNameInput,
  setBlueprintNameInput,
  onSaveNewToCloud,
  isSavingCloud,
  cloudSearchQuery,
  setCloudSearchQuery,
  filteredBlueprints,
  currentBlueprintId,
  onLoadFromCloud,
  onDeleteFromCloud,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[85vh] ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Cloud className="w-5 h-5 text-sky-500" />
            <div>
              <h3 className="text-base font-extrabold">Proyectos Guardados en la Nube</h3>
              <p className="text-[11px] text-slate-400">
                Búsqueda por centro, cliente o proyecto · Sincronización en tiempo real
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-200 dark:bg-slate-800 hover:bg-rose-500 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1">
          <div
            className={`p-3.5 rounded-2xl border space-y-2.5 ${
              darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-sky-50/70 border-sky-200'
            }`}
          >
            <div className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
              Guardar Proyecto Actual en la Nube
            </div>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="Nombre o identificador del proyecto..."
                value={blueprintNameInput}
                onChange={(e) => setBlueprintNameInput(e.target.value)}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
              <button
                onClick={() => {
                  const slugId = slugifyId(blueprintNameInput, `proyecto-${Date.now()}`);
                  onSaveNewToCloud(slugId, blueprintNameInput);
                }}
                disabled={isSavingCloud}
                className="px-4 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSavingCloud ? 'Guardando...' : 'Guardar en Nube'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Proyectos Disponibles ({filteredBlueprints.length})
              </span>
              <input
                type="text"
                placeholder="Filtrar por centro, cliente o proyecto..."
                value={cloudSearchQuery}
                onChange={(e) => setCloudSearchQuery(e.target.value)}
                className={`w-64 px-3 py-1.5 rounded-xl text-xs border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-300 text-slate-900'
                }`}
              />
            </div>

            {filteredBlueprints.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-400">
                No se encontraron proyectos con ese criterio de búsqueda.
              </div>
            ) : (
              <div className="space-y-2">
                {filteredBlueprints.map((bp) => {
                  const isCurrent = bp.id === currentBlueprintId;
                  return (
                    <div
                      key={bp.id}
                      className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        isCurrent
                          ? 'border-sky-500 bg-sky-500/10'
                          : darkMode
                          ? 'border-slate-800 bg-slate-800/50'
                          : 'border-slate-200 bg-slate-50/70'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-extrabold truncate">
                            {bp.companyInfo?.centerName || bp.title || bp.id}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-sky-600 text-white">
                              Activo
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                          Proyecto: {bp.projectName || bp.companyInfo?.projectName || '-'} · Cliente:{' '}
                          {bp.clientName || bp.companyInfo?.clientName || '-'}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {bp.totalCages || bp.cages?.length || 0} jaulas ·{' '}
                          {bp.totalObjects || bp.objects?.length || 0} equipos · Guardado:{' '}
                          {bp.updatedAt ? new Date(bp.updatedAt).toLocaleString('es-CL') : '-'}
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          onClick={() => onLoadFromCloud(bp)}
                          className="px-3.5 py-1.5 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white"
                        >
                          Abrir Proyecto
                        </button>
                        <button
                          onClick={() =>
                            onDeleteFromCloud(
                              bp.id,
                              bp.companyInfo?.centerName || bp.title || bp.id
                            )
                          }
                          className="p-2 rounded-xl bg-rose-500/15 text-rose-500 hover:bg-rose-500/25"
                          title="Eliminar de la nube"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
