import React from 'react';
import { FolderPlus, X } from 'lucide-react';
import type { NewProjectFormState } from '../../types/plan';

interface NewProjectModalProps {
  darkMode: boolean;
  newProjectForm: NewProjectFormState;
  setNewProjectForm: React.Dispatch<React.SetStateAction<NewProjectFormState>>;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  darkMode,
  newProjectForm,
  setNewProjectForm,
  onSubmit,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-2xl rounded-3xl border shadow-2xl overflow-hidden flex flex-col max-h-[92vh] ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <FolderPlus className="w-5 h-5 text-emerald-500" />
            <div>
              <h3 className="text-base font-extrabold">Crear Nuevo Proyecto y Trenes de Jaulas</h3>
              <p className="text-[11px] text-slate-400">
                Define los datos del proyecto y la distribución de jaulas con separación estándar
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

        <form onSubmit={onSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">Nombre del Proyecto *</label>
              <input
                type="text"
                required
                placeholder="Ej. Instalación Fotoperiodo 2026"
                value={newProjectForm.projectName}
                onChange={(e) =>
                  setNewProjectForm((prev) => ({ ...prev, projectName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">Cliente *</label>
              <input
                type="text"
                required
                placeholder="Ej. Salmones Austral S.A."
                value={newProjectForm.clientName}
                onChange={(e) =>
                  setNewProjectForm((prev) => ({ ...prev, clientName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">Centro / Pontón *</label>
              <input
                type="text"
                required
                placeholder="Ej. Centro Navarro - Canal Chacao"
                value={newProjectForm.centerName}
                onChange={(e) =>
                  setNewProjectForm((prev) => ({ ...prev, centerName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">
                Coordenadas Geográficas (Lat, Lon)
              </label>
              <input
                type="text"
                placeholder="Ej. -41.784520, -73.124890"
                value={newProjectForm.coordinates}
                onChange={(e) =>
                  setNewProjectForm((prev) => ({ ...prev, coordinates: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              Descripción del Alcance Técnico
            </label>
            <textarea
              rows={2}
              placeholder="Detalle los sistemas eléctricos, luminarias o telemetría a instalar..."
              value={newProjectForm.projectDescription}
              onChange={(e) =>
                setNewProjectForm((prev) => ({ ...prev, projectDescription: e.target.value }))
              }
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div
            className={`p-3.5 rounded-2xl border space-y-3 ${
              darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-sky-50/70 border-sky-200'
            }`}
          >
            <div className="flex flex-col gap-1">
              <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                Distribución de Jaulas (Separación Estándar Automática)
              </span>
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                La medida de cada jaula corresponde al cuadrado interior. Pasillo central longitudinal: 3 m · Pasillos exteriores y entre jaulas: 2 m.
              </span>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                Tren / Módulo Principal
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold text-slate-500">Nombre Módulo</label>
                  <input
                    type="text"
                    value={newProjectForm.mod1Name}
                    onChange={(e) =>
                      setNewProjectForm((prev) => ({ ...prev, mod1Name: e.target.value }))
                    }
                    className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Filas</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={newProjectForm.mod1Rows}
                    onChange={(e) =>
                      setNewProjectForm((prev) => ({ ...prev, mod1Rows: Number(e.target.value) }))
                    }
                    className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Columnas</label>
                  <input
                    type="number"
                    min="1"
                    max="20"
                    value={newProjectForm.mod1Cols}
                    onChange={(e) =>
                      setNewProjectForm((prev) => ({ ...prev, mod1Cols: Number(e.target.value) }))
                    }
                    className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500">Medida (m)</label>
                  <input
                    type="number"
                    min="5"
                    max="150"
                    value={newProjectForm.mod1CageMeters}
                    onChange={(e) =>
                      setNewProjectForm((prev) => ({
                        ...prev,
                        mod1CageMeters: Number(e.target.value),
                      }))
                    }
                    className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-300 text-slate-900'
                    }`}
                  />
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-white/80 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-700 space-y-2">
              <label className="flex items-center gap-2 text-[11px] font-extrabold text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newProjectForm.hasMod2}
                  onChange={(e) =>
                    setNewProjectForm((prev) => ({ ...prev, hasMod2: e.target.checked }))
                  }
                  className="accent-sky-600"
                />
                <span>Incluir Segundo Tren / Módulo</span>
              </label>

              {newProjectForm.hasMod2 && (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-slate-500">Nombre Módulo</label>
                    <input
                      type="text"
                      value={newProjectForm.mod2Name}
                      onChange={(e) =>
                        setNewProjectForm((prev) => ({ ...prev, mod2Name: e.target.value }))
                      }
                      className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Filas</label>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      value={newProjectForm.mod2Rows}
                      onChange={(e) =>
                        setNewProjectForm((prev) => ({ ...prev, mod2Rows: Number(e.target.value) }))
                      }
                      className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Columnas</label>
                    <input
                      type="number"
                      min="1"
                      max="20"
                      value={newProjectForm.mod2Cols}
                      onChange={(e) =>
                        setNewProjectForm((prev) => ({ ...prev, mod2Cols: Number(e.target.value) }))
                      }
                      className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500">Medida (m)</label>
                    <input
                      type="number"
                      min="5"
                      max="150"
                      value={newProjectForm.mod2CageMeters}
                      onChange={(e) =>
                        setNewProjectForm((prev) => ({
                          ...prev,
                          mod2CageMeters: Number(e.target.value),
                        }))
                      }
                      className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                        darkMode
                          ? 'bg-slate-800 border-slate-700 text-white'
                          : 'bg-white border-slate-300 text-slate-900'
                      }`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={newProjectForm.clearExistingObjects}
              onChange={(e) =>
                setNewProjectForm((prev) => ({
                  ...prev,
                  clearExistingObjects: e.target.checked,
                }))
              }
              className="w-4 h-4 accent-emerald-600 rounded"
            />
            <span>Iniciar plano en blanco (limpiar equipos y canalizaciones anteriores)</span>
          </label>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-800"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 shadow-sm"
            >
              <FolderPlus className="w-4 h-4" />
              <span>Crear Proyecto</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
