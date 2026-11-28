import React from 'react';
import { X } from 'lucide-react';
import type { CompanyInfo } from '../../types/plan';
import { buildGoogleMapsLink } from '../../utils/geometryAndMetrics';

interface CompanyConfigModalProps {
  darkMode: boolean;
  companyInfo: CompanyInfo;
  setCompanyInfo: React.Dispatch<React.SetStateAction<CompanyInfo>>;
  onSyncBlueprintName: (name: string) => void;
  onSaveAndClose: () => void;
  onClose: () => void;
}

export const CompanyConfigModal: React.FC<CompanyConfigModalProps> = ({
  darkMode,
  companyInfo,
  setCompanyInfo,
  onSyncBlueprintName,
  onSaveAndClose,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-xl rounded-3xl border shadow-2xl p-6 space-y-4 max-h-[90vh] overflow-y-auto ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between">
          <h3 className="text-base font-extrabold">
            Configuración de Proyecto, Empresa y Coordenadas
          </h3>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl bg-slate-200 dark:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-bold mb-1">Nombre del Proyecto</label>
            <input
              type="text"
              value={companyInfo.projectName}
              onChange={(e) =>
                setCompanyInfo((prev) => ({ ...prev, projectName: e.target.value }))
              }
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Descripción del Proyecto</label>
            <textarea
              rows={2}
              value={companyInfo.projectDescription}
              onChange={(e) =>
                setCompanyInfo((prev) => ({ ...prev, projectDescription: e.target.value }))
              }
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1 text-amber-600 dark:text-amber-400">
              Cuadro de Nota Técnica (Lámina / Resumen / PDF)
            </label>
            <textarea
              rows={2}
              value={companyInfo.technicalNote ?? ''}
              onChange={(e) =>
                setCompanyInfo((prev) => ({ ...prev, technicalNote: e.target.value }))
              }
              placeholder="Ej. Todas las cruces de San Andres cuentan con un tomacorriente de 220v industrial de 16A IP67."
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-amber-500/40 text-white'
                  : 'bg-amber-50/70 border-amber-300 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Cliente</label>
              <input
                type="text"
                value={companyInfo.clientName}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, clientName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                Centro / Pontón (Nombre Archivo PDF/PNG)
              </label>
              <input
                type="text"
                value={companyInfo.centerName}
                onChange={(e) => {
                  const val = e.target.value;
                  setCompanyInfo((prev) => ({ ...prev, centerName: val }));
                  onSyncBlueprintName(val);
                }}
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
              <label className="block text-xs font-bold mb-1">
                Coordenadas Geográficas (Lat, Lon)
              </label>
              <input
                type="text"
                placeholder="-41.784520, -73.124890"
                value={companyInfo.coordinates}
                onChange={(e) => {
                  const val = e.target.value;
                  setCompanyInfo((prev) => ({
                    ...prev,
                    coordinates: val,
                    googleMapsUrl: buildGoogleMapsLink(val),
                  }));
                }}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">
                Enlace Directo Google Maps
              </label>
              <input
                type="url"
                placeholder="https://www.google.com/maps/..."
                value={companyInfo.googleMapsUrl}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, googleMapsUrl: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div>
              <label className="block text-xs font-bold mb-1">Empresa Instaladora</label>
              <input
                type="text"
                value={companyInfo.companyName}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, companyName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Profesional Responsable</label>
              <input
                type="text"
                value={companyInfo.responsibleName}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, responsibleName: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">Cargo</label>
              <input
                type="text"
                value={companyInfo.responsibleRole}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, responsibleRole: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Registro / Licencia SEC</label>
              <input
                type="text"
                value={companyInfo.responsibleLicense}
                onChange={(e) =>
                  setCompanyInfo((prev) => ({ ...prev, responsibleLicense: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            onClick={onSaveAndClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-sky-600 text-white"
          >
            Guardar Cambios
          </button>
        </div>
      </div>
    </div>
  );
};
