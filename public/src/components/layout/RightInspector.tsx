import React from 'react';
import {
  AlignCenterHorizontal,
  Copy,
  FlipHorizontal2,
  FlipVertical2,
  Info,
  Palette,
  Plus,
  Scissors,
  Sliders,
  Trash2,
  X,
} from 'lucide-react';
import {
  BASE_CAGE_METERS,
  BASIC_SHAPES_CATALOG,
  CONDUIT_PHASE_CONFIG,
  TYPE_GENERIC_LABELS,
} from '../../config/constants';
import type {
  AnnotationItem,
  Cage,
  CompanyInfo,
  Conduit,
  ConduitMetrics,
  ModuleCableSummary,
  ModuleConfig,
  PhaseConfigEntry,
  PlanObject,
} from '../../types/plan';
import { Basic32ColorGrid, PhaseLineSwatch } from '../canvas/SvgGraphics';

interface RightInspectorProps {
  darkMode: boolean;
  autoHideRightPanel: boolean;
  onToggleAutoHide: () => void;
  onClose: () => void;
  selectedAnnotation: AnnotationItem | null;
  selectedObject: PlanObject | null;
  selectedConduit: Conduit | null;
  selectedCage: Cage | null;
  selectedModule: ModuleConfig | null;
  onCopySelected: () => void;
  onCutSelected: () => void;
  onDeleteAnnotation: (id: string) => void;
  onUpdateAnnotation: (field: keyof AnnotationItem, value: unknown) => void;
  getObjectCurrentModuleId: (obj: PlanObject) => string;
  onDeleteObject: (id: string) => void;
  onUpdateObject: (field: keyof PlanObject, value: unknown) => void;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  circuitEditorMode: 'create' | 'edit' | null;
  setCircuitEditorMode: React.Dispatch<React.SetStateAction<'create' | 'edit' | null>>;
  circuitForm: { key: string; label: string; color: string };
  setCircuitForm: React.Dispatch<React.SetStateAction<{ key: string; label: string; color: string }>>;
  onSaveCircuitType: (e: React.FormEvent) => void;
  calculateConduitMetrics: (c: Conduit) => ConduitMetrics;
  getConduitCurrentModuleId: (c: Conduit) => string;
  onStartConduitFromNode: (c: Conduit, nodeIndex: number) => void;
  modules: ModuleConfig[];
  onDeleteConduit: (id: string) => void;
  onUpdateConduit: (field: string, value: unknown) => void;
  onDeleteCage: (id: string) => void;
  onUpdateCage: (field: keyof Cage, value: unknown) => void;
  onUpdateModule: (field: keyof ModuleConfig, value: unknown) => void;
  onCenterModuleHeader: (modId: string) => void;
  totalCableMeters: number;
  cableSummaryByModule: ModuleCableSummary[];
  trunkLabel: string;
  onChangeTrunkLabel: (val: string) => void;
  showTrunkLabel: boolean;
  onChangeShowTrunkLabel: (val: boolean) => void;
  companyInfo: CompanyInfo;
  onChangeTechnicalNote: (val: string) => void;
}

export const RightInspector: React.FC<RightInspectorProps> = ({
  darkMode,
  autoHideRightPanel,
  onToggleAutoHide,
  onClose,
  selectedAnnotation,
  selectedObject,
  selectedConduit,
  selectedCage,
  selectedModule,
  onCopySelected,
  onCutSelected,
  onDeleteAnnotation,
  onUpdateAnnotation,
  getObjectCurrentModuleId,
  onDeleteObject,
  onUpdateObject,
  phaseConfigs,
  circuitEditorMode,
  setCircuitEditorMode,
  circuitForm,
  setCircuitForm,
  onSaveCircuitType,
  calculateConduitMetrics,
  getConduitCurrentModuleId,
  onStartConduitFromNode,
  modules,
  onDeleteConduit,
  onUpdateConduit,
  onDeleteCage,
  onUpdateCage,
  onUpdateModule,
  onCenterModuleHeader,
  totalCableMeters,
  cableSummaryByModule,
  trunkLabel,
  onChangeTrunkLabel,
  showTrunkLabel,
  onChangeShowTrunkLabel,
  companyInfo,
  onChangeTechnicalNote,
}) => {
  return (
    <aside
      className={`fixed top-14 right-0 bottom-0 w-80 sm:w-96 z-50 border-l-2 shadow-2xl overflow-y-auto p-4 space-y-4 ${
        darkMode
          ? 'bg-slate-900 border-slate-700 text-slate-100'
          : 'bg-white border-slate-300 text-slate-900'
      }`}
    >
      <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-sky-500" />
          <span className="text-xs font-extrabold uppercase tracking-wider">Panel Inspector</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleAutoHide}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
              autoHideRightPanel
                ? 'bg-sky-600 text-white'
                : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
            }`}
          >
            Auto-ocultar: {autoHideRightPanel ? 'ON' : 'OFF'}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-800"
            title="Cerrar panel"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* EDITOR DE CUADRO DE TEXTO O FIGURA BÁSICA */}
      {selectedAnnotation ? (
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-indigo-500">
                Elemento Gráfico / Anotación
              </span>
              <h2 className="text-lg font-extrabold">
                {BASIC_SHAPES_CATALOG.find((s) => s.shapeType === selectedAnnotation.shapeType)
                  ?.label || 'Figura'}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onCopySelected}
                className="p-2 rounded-xl bg-slate-500/15 text-slate-600 dark:text-slate-300 hover:bg-slate-500/25"
                title="Copiar (Ctrl+C)"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onCutSelected}
                className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25"
                title="Cortar (Ctrl+X)"
              >
                <Scissors className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDeleteAnnotation(selectedAnnotation.id)}
                className="p-2 rounded-xl bg-rose-500/15 text-rose-600 hover:bg-rose-500/25"
                title="Eliminar (Supr)"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              {selectedAnnotation.shapeType === 'text'
                ? 'Contenido del Cuadro de Texto'
                : 'Etiqueta / Texto Interior (Opcional)'}
            </label>
            <textarea
              rows={selectedAnnotation.shapeType === 'text' ? 3 : 1}
              placeholder="Escribe el texto aquí..."
              value={selectedAnnotation.text || ''}
              onChange={(e) => onUpdateAnnotation('text', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[10px] font-bold mb-1">Ancho (px)</label>
              <input
                type="number"
                min="20"
                max="800"
                value={selectedAnnotation.width || 100}
                onChange={(e) => onUpdateAnnotation('width', Number(e.target.value))}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1">Alto (px)</label>
              <input
                type="number"
                min="16"
                max="800"
                value={selectedAnnotation.height || 50}
                onChange={(e) => onUpdateAnnotation('height', Number(e.target.value))}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold mb-1">Letra (px)</label>
              <input
                type="number"
                min="8"
                max="48"
                value={selectedAnnotation.fontSize || 12}
                onChange={(e) => onUpdateAnnotation('fontSize', Number(e.target.value))}
                className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Color de Borde / Flecha / Línea (32 colores)
            </label>
            <Basic32ColorGrid
              selectedHex={selectedAnnotation.strokeColor}
              onSelectHex={(hex) => onUpdateAnnotation('strokeColor', hex)}
            />
          </div>

          {selectedAnnotation.shapeType !== 'arrow' && selectedAnnotation.shapeType !== 'line' && (
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold">Color de Fondo / Relleno</label>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAnnotation(
                      'fillOpacity',
                      selectedAnnotation.fillOpacity === 0 ? 0.35 : 0
                    )
                  }
                  className="text-[10px] font-extrabold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  {selectedAnnotation.fillOpacity === 0
                    ? 'Activar relleno'
                    : 'Sin relleno (transparente)'}
                </button>
              </div>
              <Basic32ColorGrid
                selectedHex={selectedAnnotation.fillColor}
                onSelectHex={(hex) => {
                  onUpdateAnnotation('fillColor', hex);
                  if (selectedAnnotation.fillOpacity === 0) {
                    onUpdateAnnotation('fillOpacity', 0.45);
                  }
                }}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold mb-1">Color del Texto</label>
            <Basic32ColorGrid
              selectedHex={selectedAnnotation.textColor}
              onSelectHex={(hex) => onUpdateAnnotation('textColor', hex)}
            />
          </div>

          <div>
            <div className="flex items-center justify-between text-xs font-bold mb-1">
              <span>Rotación (°)</span>
              <span className="text-sky-500 font-extrabold">
                {selectedAnnotation.rotation || 0}°
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={selectedAnnotation.rotation || 0}
              onChange={(e) => onUpdateAnnotation('rotation', Number(e.target.value))}
              className="w-full accent-sky-600"
            />
          </div>
        </div>
      ) : selectedObject ? (
        /* EDITOR DE EQUIPO SELECCIONADO */
        <div className="space-y-3.5">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-sky-500">
                Equipo / Luminaria Seleccionada · {getObjectCurrentModuleId(selectedObject)}
              </span>
              <h2 className="text-lg font-extrabold">{selectedObject.tag}</h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onCopySelected}
                className="p-2 rounded-xl bg-slate-500/15 text-slate-600 dark:text-slate-300 hover:bg-slate-500/25"
                title="Copiar (Ctrl+C)"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onCutSelected}
                className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25"
                title="Cortar (Ctrl+X)"
              >
                <Scissors className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDeleteObject(selectedObject.id)}
                className="p-2 rounded-xl bg-rose-500/15 text-rose-600 hover:bg-rose-500/25"
                title="Eliminar equipo (Supr)"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Identificador (TAG)</label>
              <input
                type="text"
                value={selectedObject.tag}
                onChange={(e) => onUpdateObject('tag', e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Marca del Equipo</label>
              <input
                type="text"
                placeholder="Ej. Aqualed, Philips..."
                value={selectedObject.brand || ''}
                onChange={(e) => onUpdateObject('brand', e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-sky-300'
                    : 'bg-slate-50 border-slate-200 text-sky-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Nombre Genérico (Agrupación PDF)</label>
            <input
              type="text"
              value={
                selectedObject.genericName || TYPE_GENERIC_LABELS[selectedObject.type] || ''
              }
              onChange={(e) => onUpdateObject('genericName', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          {/* Paleta de 32 colores básicos e inversión horizontal/vertical */}
          <div
            className={`p-3 rounded-xl border space-y-2.5 ${
              darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Palette className="w-3.5 h-3.5 text-sky-500" />
                <span>Color (32 Básicos) y Simetría</span>
              </span>
              {selectedObject.customColor && (
                <button
                  type="button"
                  onClick={() => onUpdateObject('customColor', '')}
                  className="text-[10px] font-bold text-sky-600 dark:text-sky-400 hover:underline"
                >
                  Usar color circuito
                </button>
              )}
            </div>

            <Basic32ColorGrid
              selectedHex={
                selectedObject.customColor || phaseConfigs[selectedObject.phase]?.color
              }
              onSelectHex={(hex) => onUpdateObject('customColor', hex)}
            />

            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => onUpdateObject('flipX', !selectedObject.flipX)}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold border flex items-center justify-center gap-1.5 transition-colors ${
                  selectedObject.flipX
                    ? 'bg-sky-600 text-white border-sky-600'
                    : darkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <FlipHorizontal2 className="w-3.5 h-3.5" />
                <span>Invertir Horizontal</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateObject('flipY', !selectedObject.flipY)}
                className={`py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold border flex items-center justify-center gap-1.5 transition-colors ${
                  selectedObject.flipY
                    ? 'bg-sky-600 text-white border-sky-600'
                    : darkMode
                    ? 'bg-slate-900 border-slate-700 text-slate-300'
                    : 'bg-white border-slate-300 text-slate-700'
                }`}
              >
                <FlipVertical2 className="w-3.5 h-3.5" />
                <span>Invertir Vertical</span>
              </button>
            </div>
          </div>

          {/* Orientación y Rotación del Símbolo */}
          <div
            className={`p-3 rounded-xl border space-y-2 ${
              darkMode ? 'bg-slate-800/70 border-slate-700' : 'bg-sky-50/60 border-sky-200'
            }`}
          >
            <div className="flex items-center justify-between text-xs font-bold">
              <span>Orientación / Giro del Símbolo</span>
              <span className="text-sky-600 dark:text-sky-400 font-extrabold">
                {selectedObject.rotation || 0}°
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="360"
              step="1"
              value={selectedObject.rotation || 0}
              onChange={(e) => onUpdateObject('rotation', Number(e.target.value))}
              className="w-full accent-sky-600"
            />
            <div className="grid grid-cols-4 gap-1.5 pt-1">
              {[
                { deg: 0, label: '0° Der' },
                { deg: 90, label: '90° Abajo' },
                { deg: 180, label: '180° Izq' },
                { deg: 270, label: '270° Arriba' },
              ].map((preset) => (
                <button
                  key={preset.deg}
                  type="button"
                  onClick={() => onUpdateObject('rotation', preset.deg)}
                  className={`py-1 rounded-lg text-[10px] font-extrabold border transition-colors ${
                    (selectedObject.rotation || 0) === preset.deg
                      ? 'bg-sky-600 text-white border-sky-600'
                      : darkMode
                      ? 'bg-slate-900 border-slate-700 text-slate-300'
                      : 'bg-white border-slate-200 text-slate-700'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Especificación Técnica</label>
            <input
              type="text"
              value={selectedObject.spec}
              onChange={(e) => onUpdateObject('spec', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Potencia (W)</label>
              <input
                type="number"
                value={selectedObject.power}
                onChange={(e) => onUpdateObject('power', Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Estado Operativo</label>
              <select
                value={selectedObject.status}
                onChange={(e) => onUpdateObject('status', e.target.value)}
                className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-white border-slate-200 text-slate-900'
                }`}
              >
                <option value="operativo">Operativo</option>
                <option value="mantencion">En Mantención</option>
                <option value="falla">Falla / Alerta</option>
              </select>
            </div>
          </div>

          {/* Tipo de Circuito / Fase */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold">Tipo de Circuito / Fase</label>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setCircuitEditorMode('create');
                    setCircuitForm({ key: '', label: '', color: '#7c3aed' });
                  }}
                  className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/25"
                >
                  + Nuevo Circuito
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const currKey = selectedObject.phase;
                    const currCfg = phaseConfigs[currKey] || {
                      label: currKey,
                      color: '#0284c7',
                    };
                    setCircuitEditorMode('edit');
                    setCircuitForm({
                      key: currKey,
                      label: currCfg.label,
                      color: currCfg.color,
                    });
                  }}
                  className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-sky-500/15 text-sky-700 dark:text-sky-300 hover:bg-sky-500/25"
                >
                  Editar Circuito
                </button>
              </div>
            </div>

            <select
              value={selectedObject.phase}
              onChange={(e) => onUpdateObject('phase', e.target.value)}
              className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {Object.entries(phaseConfigs).map(([k, v]) => (
                <option key={k} value={k}>
                  {v.label}
                </option>
              ))}
            </select>

            {circuitEditorMode && (
              <form
                onSubmit={onSaveCircuitType}
                className={`p-2.5 rounded-xl border space-y-2 ${
                  darkMode ? 'bg-slate-800 border-slate-700' : 'bg-indigo-50/70 border-indigo-200'
                }`}
              >
                <div className="text-[10px] font-extrabold uppercase text-indigo-600 dark:text-indigo-400">
                  {circuitEditorMode === 'edit'
                    ? 'Modificar Tipo de Circuito'
                    : 'Crear Nuevo Tipo de Circuito'}
                </div>
                <input
                  type="text"
                  required
                  placeholder="Ej. Circuito Auxiliar Pontón"
                  value={circuitForm.label}
                  onChange={(e) =>
                    setCircuitForm((prev) => ({ ...prev, label: e.target.value }))
                  }
                  className={`w-full px-2.5 py-1.5 rounded-lg text-xs font-bold border ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-white'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-1">
                    Color del Circuito (32 colores)
                  </label>
                  <Basic32ColorGrid
                    selectedHex={circuitForm.color}
                    onSelectHex={(hex) => setCircuitForm((prev) => ({ ...prev, color: hex }))}
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="submit"
                    className="flex-1 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold"
                  >
                    Guardar Circuito
                  </button>
                  <button
                    type="button"
                    onClick={() => setCircuitEditorMode(null)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-bold"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Ubicación en Pasillo</label>
            <input
              type="text"
              value={selectedObject.locationLabel || ''}
              onChange={(e) => onUpdateObject('locationLabel', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Notas de Mantención</label>
            <textarea
              rows={3}
              value={selectedObject.description || ''}
              onChange={(e) => onUpdateObject('description', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>
        </div>
      ) : selectedConduit ? (
        /* EDITOR DE CANALIZACIÓN ELÉCTRICA SELECCIONADA */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-rose-500">
                Canalización por Fase
              </span>
              <h2 className="text-lg font-extrabold">{selectedConduit.tag}</h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onCopySelected}
                className="p-2 rounded-xl bg-slate-500/15 text-slate-600 dark:text-slate-300 hover:bg-slate-500/25"
                title="Copiar (Ctrl+C)"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onCutSelected}
                className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25"
                title="Cortar (Ctrl+X)"
              >
                <Scissors className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDeleteConduit(selectedConduit.id)}
                className="p-2 rounded-xl bg-rose-500/15 text-rose-600 hover:bg-rose-500/25"
                title="Eliminar tramo (Supr)"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {(() => {
            const m = calculateConduitMetrics(selectedConduit);
            const resolvedModId = getConduitCurrentModuleId(selectedConduit);
            return (
              <>
                <div
                  className={`p-3 rounded-xl border grid grid-cols-3 gap-2 text-center ${
                    darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-sky-50 border-sky-200'
                  }`}
                >
                  <div>
                    <div className="text-[10px] font-bold text-slate-400">Pasillo</div>
                    <div className="text-xs font-extrabold">{m.horizontalMeters} m</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-slate-400">
                      Holgura ({m.segmentCount} tr.)
                    </div>
                    <div className="text-xs font-extrabold">{m.dropMeters} m</div>
                  </div>
                  <div>
                    <div className="text-[10px] font-bold text-sky-600">Total Cable</div>
                    <div className="text-sm font-extrabold text-sky-600 dark:text-sky-400">
                      {m.totalMeters} m
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onStartConduitFromNode(
                      selectedConduit,
                      Math.max(0, (selectedConduit.points?.length || 1) - 1)
                    )
                  }
                  className="w-full py-2 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Trazar Tramo Perpendicular desde Nodo Final</span>
                </button>

                <div>
                  <label className="block text-xs font-bold mb-1">Módulo Asignado</label>
                  <select
                    value={selectedConduit.manualModule ? selectedConduit.moduleId : 'auto'}
                    onChange={(e) => onUpdateConduit('moduleId', e.target.value)}
                    className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-white'
                        : 'bg-white border-slate-200 text-slate-900'
                    }`}
                  >
                    <option value="auto">Automático ({resolvedModId})</option>
                    {modules.map((mod) => (
                      <option key={mod.id} value={mod.id}>
                        {mod.id} — {mod.name}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            );
          })()}

          <div>
            <label className="block text-xs font-bold mb-1">TAG de Canalización</label>
            <input
              type="text"
              value={selectedConduit.tag}
              onChange={(e) => onUpdateConduit('tag', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Fase Eléctrica</label>
            <select
              value={selectedConduit.phase}
              onChange={(e) => onUpdateConduit('phase', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-white border-slate-200 text-slate-900'
              }`}
            >
              {Object.entries(CONDUIT_PHASE_CONFIG).map(([key, cfg]) => (
                <option key={key} value={key}>
                  {cfg.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Holgura de Conexionado por Tramo (metros)
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={selectedConduit.dropMeters ?? 0}
              onChange={(e) => onUpdateConduit('dropMeters', Number(e.target.value))}
              className={`w-full px-3 py-2 rounded-xl text-xs font-extrabold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            {(() => {
              const segInfo = calculateConduitMetrics(selectedConduit);
              return (
                <p className="text-[11px] text-slate-400 mt-1">
                  {segInfo.segmentCount} tramo(s) en polilínea × {segInfo.perSegmentDropMeters} m ={' '}
                  <strong className="text-sky-500">{segInfo.dropMeters} m</strong> de holgura total
                </p>
              );
            })()}
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Tipo de Canalización</label>
            <input
              type="text"
              list="conduit-type-options"
              value={selectedConduit.conduitType ?? selectedConduit.conduitSpec ?? ''}
              onChange={(e) => onUpdateConduit('conduitType', e.target.value)}
              placeholder="Ej. Ducto HDPE 32mm PN10, Conduit PVC, Bandeja..."
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Tipo de Conductor / Cable</label>
            <input
              type="text"
              value={selectedConduit.cableSpec || ''}
              onChange={(e) => onUpdateConduit('cableSpec', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>
        </div>
      ) : selectedCage ? (
        /* EDITOR DE JAULA SELECCIONADA */
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[10px] font-extrabold uppercase text-sky-500">
                Unidad de Cultivo ({selectedCage.moduleId})
              </span>
              <h2 className="text-lg font-extrabold">
                Jaula {selectedCage.label || selectedCage.number}
              </h2>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={onCopySelected}
                className="p-2 rounded-xl bg-slate-500/15 text-slate-600 dark:text-slate-300 hover:bg-slate-500/25"
                title="Copiar Jaula (Ctrl+C)"
              >
                <Copy className="w-4 h-4" />
              </button>
              <button
                onClick={onCutSelected}
                className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 hover:bg-amber-500/25"
                title="Cortar Jaula (Ctrl+X)"
              >
                <Scissors className="w-4 h-4" />
              </button>
              <button
                onClick={() => onDeleteCage(selectedCage.id)}
                className="p-2 rounded-xl bg-rose-500/15 text-rose-600 hover:bg-rose-500/25"
                title="Eliminar Jaula (Supr)"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Número o Texto sobre la Jaula</label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Ej. 201, A1, Vacía..."
                value={
                  selectedCage.label !== undefined
                    ? selectedCage.label
                    : String(selectedCage.number)
                }
                onChange={(e) => onUpdateCage('label', e.target.value)}
                className={`flex-1 px-3 py-2 rounded-xl text-xs font-extrabold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <button
                type="button"
                onClick={() => onUpdateCage('label', '')}
                className="px-2.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-600 hover:bg-rose-500/25"
              >
                Borrar Texto
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-bold mb-1">Tamaño Interior Jaula (m)</label>
              <input
                type="number"
                min="5"
                max="150"
                value={selectedCage.sizeMeters || BASE_CAGE_METERS}
                onChange={(e) => onUpdateCage('sizeMeters', Number(e.target.value))}
                className={`w-full px-3 py-2 rounded-xl text-xs font-extrabold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
              <p className="text-[10px] text-slate-400 mt-1">
                Cuadrado interior (+ pasillo central 3 m y pasillos ext./entre jaulas 2 m).
              </p>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Profundidad Red</label>
              <input
                type="text"
                value={selectedCage.depth || ''}
                onChange={(e) => onUpdateCage('depth', e.target.value)}
                className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-slate-50 border-slate-200 text-slate-900'
                }`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Especie Cultivada</label>
            <input
              type="text"
              value={selectedCage.species || ''}
              onChange={(e) => onUpdateCage('species', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div
            className={`p-3 rounded-xl border flex items-center justify-between ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-amber-50 border-amber-200'
            }`}
          >
            <div>
              <div className="text-xs font-extrabold">Sistema Fotoperiodo</div>
              <div className="text-[11px] text-slate-500">Iluminación artificial sumergida</div>
            </div>
            <input
              type="checkbox"
              checked={selectedCage.photoperiodActive}
              onChange={(e) => onUpdateCage('photoperiodActive', e.target.checked)}
              className="w-5 h-5 accent-amber-500 rounded cursor-pointer"
            />
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">Observaciones de Jaula</label>
            <textarea
              rows={3}
              value={selectedCage.notes || ''}
              onChange={(e) => onUpdateCage('notes', e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>
        </div>
      ) : selectedModule ? (
        /* EDITOR COMPLETO DEL TEXTO SOBRE LAS JAULAS (MÓDULO) */
        <div className="space-y-4">
          <div>
            <span className="text-[10px] font-extrabold uppercase text-sky-500">
              Encabezado sobre Jaulas ({selectedModule.id})
            </span>
            <h2 className="text-lg font-extrabold">{selectedModule.name}</h2>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Texto Completo del Título Principal
            </label>
            <input
              type="text"
              value={selectedModule.name}
              onChange={(e) => onUpdateModule('name', e.target.value)}
              placeholder="Ej. MÓDULO 200 (12 jaulas) - Sector Norte"
              className={`w-full px-3 py-2 rounded-xl text-xs font-extrabold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            <p className="text-[10px] text-slate-400 mt-1">
              Puedes escribir o borrar libremente todo el texto que aparece sobre el grupo de jaulas.
            </p>
          </div>

          <div>
            <label className="block text-xs font-bold mb-1">
              Subtítulo / Descripción Secundaria (Opcional)
            </label>
            <input
              type="text"
              value={selectedModule.subtitle || ''}
              onChange={(e) => onUpdateModule('subtitle', e.target.value)}
              placeholder="Deja vacío si solo deseas mostrar el título principal"
              className={`w-full px-3 py-2 rounded-xl text-xs border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
          </div>

          <div className="pt-1">
            <button
              type="button"
              onClick={() => onCenterModuleHeader(selectedModule.id)}
              className="w-full py-2 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-1.5"
            >
              <AlignCenterHorizontal className="w-4 h-4" />
              <span>Centrar Encabezado sobre Jaulas</span>
            </button>
          </div>
        </div>
      ) : (
        /* RESUMEN GENERAL Y CUBICACIÓN DE CABLEADO POR FASE */
        <div className="space-y-4">
          <div
            className={`p-3.5 rounded-xl border ${
              darkMode ? 'bg-slate-800/80 border-slate-700' : 'bg-sky-50 border-sky-200'
            }`}
          >
            <div className="flex items-center gap-2 text-xs font-extrabold text-sky-600 dark:text-sky-400 mb-1">
              <Info className="w-4 h-4" />
              <span>Inspector de Propiedades</span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Haz clic en cualquier equipo, canalización, figura o jaula para seleccionarlo y editar
              sus propiedades o colores. Presiona <strong>Enter</strong> en el plano para repetir la
              última acción de dibujo o inserción.
            </p>
          </div>

          <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Cubicación de Cable por Módulo y Fase
              </span>
              <span className="text-xs font-extrabold text-sky-600 dark:text-sky-400">
                Total: {totalCableMeters} m
              </span>
            </div>

            <div className="space-y-2.5">
              {cableSummaryByModule.map((modGroup) => (
                <div
                  key={modGroup.moduleId}
                  className={`p-2 rounded-xl border space-y-1.5 ${
                    darkMode
                      ? 'bg-slate-800/40 border-slate-700/80'
                      : 'bg-slate-50/90 border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between px-1">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-sky-600 dark:text-sky-400">
                      {modGroup.moduleId}
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-600 dark:text-slate-300">
                      {modGroup.totalMeters} m
                    </span>
                  </div>
                  <div className="space-y-1">
                    {modGroup.phases
                      .filter(
                        (item) =>
                          item.phase === 'fase_r' ||
                          item.phase === 'fase_s' ||
                          item.phase === 'fase_t' ||
                          item.count > 0
                      )
                      .map((item) => (
                        <div
                          key={`${modGroup.moduleId}-${item.phase}`}
                          className={`p-1.5 rounded-lg border flex items-center justify-between text-xs ${
                            darkMode
                              ? 'bg-slate-900/70 border-slate-700'
                              : 'bg-white border-slate-200'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <PhaseLineSwatch
                              phase={item.phase}
                              color={item.color}
                              viewBox="0 0 36 10"
                              className="w-6 h-2.5 shrink-0"
                            />
                            <div>
                              <div className="font-bold text-[11px]">{item.label}</div>
                              <div className="text-[10px] text-slate-400">
                                {item.count} tramo(s) · Pasillo {item.horizontalMeters}m + Bajada{' '}
                                {item.dropMeters}m
                              </div>
                            </div>
                          </div>
                          <span className="font-extrabold text-[11px]">{item.totalMeters} m</span>
                        </div>
                      ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
              Texto de Troncal Submarina
            </span>
            <input
              type="text"
              value={trunkLabel}
              onChange={(e) => onChangeTrunkLabel(e.target.value)}
              className={`w-full px-3 py-2 rounded-xl text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-800 border-slate-700 text-white'
                  : 'bg-slate-50 border-slate-200 text-slate-900'
              }`}
            />
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={showTrunkLabel}
                onChange={(e) => onChangeShowTrunkLabel(e.target.checked)}
                className="accent-sky-600"
              />
              <span>Mostrar etiqueta sobre línea troncal</span>
            </label>
          </div>

          <div className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800">
            <label className="text-[11px] font-extrabold uppercase tracking-wider text-amber-600 dark:text-amber-400 block">
              Cuadro de Nota Técnica (Editable)
            </label>
            <textarea
              rows={3}
              value={companyInfo.technicalNote ?? ''}
              onChange={(e) => onChangeTechnicalNote(e.target.value)}
              placeholder="Ingrese nota técnica para vista previa, resumen y PDF..."
              className={`w-full px-3 py-2 rounded-xl text-xs border leading-relaxed ${
                darkMode
                  ? 'bg-slate-800 border-amber-500/40 text-white'
                  : 'bg-amber-50/70 border-amber-300 text-slate-900'
              }`}
            />
          </div>
        </div>
      )}
    </aside>
  );
};
