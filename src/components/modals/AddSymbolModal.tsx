import React from 'react';
import { PlusCircle, X } from 'lucide-react';
import type { BatchSymbolForm, ModuleConfig, PhaseConfigEntry } from '../../types/plan';
import { Basic32ColorGrid } from '../canvas/SvgGraphics';

interface AddSymbolModalProps {
  darkMode: boolean;
  batchSymbolForm: BatchSymbolForm;
  setBatchSymbolForm: React.Dispatch<React.SetStateAction<BatchSymbolForm>>;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  modules: ModuleConfig[];
  onTypeChange: (newType: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
}

export const AddSymbolModal: React.FC<AddSymbolModalProps> = ({
  darkMode,
  batchSymbolForm,
  setBatchSymbolForm,
  phaseConfigs,
  modules,
  onTypeChange,
  onSubmit,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div
        className={`w-full max-w-lg rounded-3xl border shadow-2xl overflow-hidden flex flex-col ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-white'
            : 'bg-white border-slate-200 text-slate-900'
        }`}
      >
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <PlusCircle className="w-5 h-5 text-sky-500" />
            <div>
              <h3 className="text-base font-extrabold">Agregar Símbolo al Plano</h3>
              <p className="text-[11px] text-slate-400">
                Define tipo, descripción, circuito, potencia, marca y cantidad de unidades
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

        <form onSubmit={onSubmit} className="p-6 space-y-4 overflow-y-auto max-h-[82vh]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">Tipo de Símbolo *</label>
              <select
                value={batchSymbolForm.symbolType}
                onChange={(e) => onTypeChange(e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                <option value="luminaria">Luz Fotoperiodo (Sumergible)</option>
                <option value="proyector_led">Proyector LED</option>
                <option value="enchufe_220v">Enchufe Industrial 220V</option>
                <option value="fotocelda">Fotocelda Crepuscular</option>
                <option value="tablero">Tablero Eléctrico IP66</option>
                <option value="energizador">Energizador / Telemetría</option>
                <option value="sensor">Sensor / Sonda Multiparámetro</option>
                <option value="camara">Cámara Submarina / PTZ</option>
                <option value="alimentador">Selector de Alimentación</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">
                Cantidad de Unidades *
              </label>
              <input
                type="number"
                min="1"
                max="200"
                required
                value={batchSymbolForm.quantity}
                onChange={(e) =>
                  setBatchSymbolForm((prev) => ({
                    ...prev,
                    quantity: Number(e.target.value),
                  }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-extrabold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-emerald-400'
                    : 'bg-emerald-50/70 border-emerald-300 text-emerald-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-extrabold mb-1">
              Descripción Técnica (se aplicará a las {batchSymbolForm.quantity || 1} unidades) *
            </label>
            <input
              type="text"
              required
              placeholder="Ej. Luz Fotoperiodo Sumergible 1000W 5000K"
              value={batchSymbolForm.spec}
              onChange={(e) =>
                setBatchSymbolForm((prev) => ({ ...prev, spec: e.target.value }))
              }
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-extrabold mb-1">Marca del Equipo *</label>
              <input
                type="text"
                required
                placeholder="Ej. Aqualed, Philips, Schneider..."
                value={batchSymbolForm.brand}
                onChange={(e) =>
                  setBatchSymbolForm((prev) => ({ ...prev, brand: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-sky-300'
                    : 'bg-slate-50 border-slate-200 text-sky-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">Potencia Unitaria (W) *</label>
              <input
                type="number"
                min="0"
                required
                value={batchSymbolForm.power}
                onChange={(e) =>
                  setBatchSymbolForm((prev) => ({ ...prev, power: Number(e.target.value) }))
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
              <label className="block text-xs font-extrabold mb-1">Tipo de Circuito *</label>
              <select
                value={batchSymbolForm.phase}
                onChange={(e) =>
                  setBatchSymbolForm((prev) => ({ ...prev, phase: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                {Object.entries(phaseConfigs).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-extrabold mb-1">Módulo de Destino</label>
              <select
                value={batchSymbolForm.targetModuleId}
                onChange={(e) =>
                  setBatchSymbolForm((prev) => ({ ...prev, targetModuleId: e.target.value }))
                }
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              >
                {modules.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name} ({m.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-extrabold">Color del Símbolo (Opcional)</label>
              {batchSymbolForm.customColor && (
                <button
                  type="button"
                  onClick={() => setBatchSymbolForm((prev) => ({ ...prev, customColor: '' }))}
                  className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Usar color del circuito
                </button>
              )}
            </div>
            <Basic32ColorGrid
              selectedHex={batchSymbolForm.customColor || phaseConfigs[batchSymbolForm.phase]?.color}
              onSelectHex={(hex) => setBatchSymbolForm((prev) => ({ ...prev, customColor: hex }))}
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={batchSymbolForm.saveInPalette}
              onChange={(e) =>
                setBatchSymbolForm((prev) => ({ ...prev, saveInPalette: e.target.checked }))
              }
              className="w-4 h-4 accent-sky-600 rounded"
            />
            <span>Guardar también como plantilla rápida en la paleta lateral</span>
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
              className="px-5 py-2 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 shadow-sm"
            >
              <PlusCircle className="w-4 h-4" />
              <span>
                Insertar {batchSymbolForm.quantity || 1}{' '}
                {(batchSymbolForm.quantity || 1) === 1 ? 'Símbolo' : 'Símbolos'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
