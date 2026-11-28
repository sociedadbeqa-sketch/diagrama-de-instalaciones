import React from 'react';
import {
  Edit3,
  Plus,
  PlusCircle,
  Route,
  Square,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BASIC_SHAPES_CATALOG,
  CONDUIT_PHASE_CONFIG,
} from '../../config/constants';
import type {
  ActiveTool,
  BasicShapeTemplate,
  CatalogFormState,
  PhaseConfigEntry,
  SymbolTemplate,
} from '../../types/plan';
import { Basic32ColorGrid, PalettePreviewIcon, ShapeIcon } from '../canvas/SvgGraphics';

interface LeftSidebarProps {
  darkMode: boolean;
  activeTool: ActiveTool;
  onToggleDrawConduit: () => void;
  conduitPhase: string;
  onChangeConduitPhase: (val: string) => void;
  conduitType: string;
  onChangeConduitType: (val: string) => void;
  conduitDropMeters: number;
  onChangeConduitDropMeters: (val: number) => void;
  activeConduitPhaseSummary: {
    moduleId: string;
    phaseKey: string;
    phaseLabel: string;
    shortCode: string;
    totalMeters: number;
  };
  conduitOrthoMode: boolean;
  onChangeConduitOrthoMode: (val: boolean) => void;
  onToggleDrawCage: () => void;
  newCageSizeMeters: number;
  onChangeNewCageSizeMeters: (val: number) => void;
  newCageLabelInput: string;
  onChangeNewCageLabelInput: (val: string) => void;
  placeShapeTemplate: BasicShapeTemplate;
  onSelectShapeToPlace: (shape: BasicShapeTemplate) => void;
  isEditingCatalog: boolean;
  onToggleCatalogEditor: () => void;
  catalogForm: CatalogFormState;
  setCatalogForm: React.Dispatch<React.SetStateAction<CatalogFormState>>;
  onSaveCatalogSymbol: (e: React.FormEvent) => void;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  symbolCatalog: SymbolTemplate[];
  placeTemplate: SymbolTemplate;
  onSelectSymbolToPlace: (item: SymbolTemplate) => void;
  onOpenAddSymbolModal: (preset?: SymbolTemplate | null) => void;
  onEditCatalogItem: (idx: number, e: React.MouseEvent) => void;
  onDeleteCatalogItem: (idx: number, e: React.MouseEvent) => void;
  onOpenCompanyModal: () => void;
  onTriggerLogoUpload: () => void;
  onTriggerSignatureUpload: () => void;
  searchQuery: string;
  onChangeSearchQuery: (val: string) => void;
  filterPhase: string;
  onChangeFilterPhase: (val: string) => void;
  filterStatus: string;
  onChangeFilterStatus: (val: string) => void;
}

export const LeftSidebar: React.FC<LeftSidebarProps> = ({
  darkMode,
  activeTool,
  onToggleDrawConduit,
  conduitPhase,
  onChangeConduitPhase,
  conduitType,
  onChangeConduitType,
  conduitDropMeters,
  onChangeConduitDropMeters,
  activeConduitPhaseSummary,
  conduitOrthoMode,
  onChangeConduitOrthoMode,
  onToggleDrawCage,
  newCageSizeMeters,
  onChangeNewCageSizeMeters,
  newCageLabelInput,
  onChangeNewCageLabelInput,
  placeShapeTemplate,
  onSelectShapeToPlace,
  isEditingCatalog,
  onToggleCatalogEditor,
  catalogForm,
  setCatalogForm,
  onSaveCatalogSymbol,
  phaseConfigs,
  symbolCatalog,
  placeTemplate,
  onSelectSymbolToPlace,
  onOpenAddSymbolModal,
  onEditCatalogItem,
  onDeleteCatalogItem,
  onOpenCompanyModal,
  onTriggerLogoUpload,
  onTriggerSignatureUpload,
  searchQuery,
  onChangeSearchQuery,
  filterPhase,
  onChangeFilterPhase,
  filterStatus,
  onChangeFilterStatus,
}) => {
  return (
    <aside
      className={`w-72 shrink-0 border-r overflow-y-auto p-3.5 space-y-4 z-20 ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}
    >
      <div>
        <button
          type="button"
          onClick={() => onOpenAddSymbolModal()}
          className="w-full py-2.5 px-3 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-extrabold flex items-center justify-center gap-2 shadow-sm transition-colors"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Agregar Símbolo (Por Cantidad)</span>
        </button>
      </div>

      {/* HERRAMIENTAS DE DIBUJO: CANALIZACIÓN POR FASE Y JAULAS ESTÁNDAR */}
      <div className="space-y-2.5 pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
          Herramientas de Trazado
        </span>

        <div
          className={`p-2.5 rounded-xl border space-y-2 ${
            activeTool === 'draw_conduit'
              ? 'border-rose-500 bg-rose-500/10'
              : darkMode
              ? 'border-slate-800 bg-slate-800/50'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-1.5">
              <Route className="w-3.5 h-3.5 text-rose-500" />
              <span>Canalización por Fase</span>
            </span>
            <button
              type="button"
              onClick={onToggleDrawConduit}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                activeTool === 'draw_conduit'
                  ? 'bg-rose-600 text-white'
                  : 'bg-sky-600 hover:bg-sky-700 text-white'
              }`}
            >
              {activeTool === 'draw_conduit' ? 'Cancelar' : 'Dibujar'}
            </button>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              Fase Eléctrica del Tramo
            </label>
            <select
              value={conduitPhase}
              onChange={(e) => onChangeConduitPhase(e.target.value)}
              className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-900 border-slate-700 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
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
            <label className="block text-[10px] font-bold text-slate-500 mb-1">
              Tipo de Canalización
            </label>
            <input
              type="text"
              list="conduit-type-options"
              value={conduitType}
              onChange={(e) => onChangeConduitType(e.target.value)}
              placeholder="Ej. Ducto HDPE 32mm PN10"
              className={`w-full px-2 py-1.5 rounded-lg text-xs font-bold border ${
                darkMode
                  ? 'bg-slate-900 border-slate-700 text-white'
                  : 'bg-white border-slate-300 text-slate-900'
              }`}
            />
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label
                className="block text-[10px] font-bold text-slate-500 mb-0.5"
                title="Metros de holgura por cada tramo (clic a clic) de la polilínea"
              >
                Holgura / Tramo (m)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={conduitDropMeters}
                onChange={(e) => onChangeConduitDropMeters(Number(e.target.value))}
                className={`w-full px-2 py-1 rounded-lg text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div className="flex flex-col justify-end">
              <span
                className="block text-[10px] font-bold text-slate-500 mb-0.5 truncate"
                title={`Total ${activeConduitPhaseSummary.phaseLabel} en ${activeConduitPhaseSummary.moduleId}`}
              >
                {activeConduitPhaseSummary.moduleId} · Fase {activeConduitPhaseSummary.shortCode}
              </span>
              <div
                className="px-2 py-1 rounded-lg bg-slate-200/70 dark:bg-slate-900 text-[10px] font-extrabold flex items-center justify-between gap-1"
                title={`Total ${activeConduitPhaseSummary.phaseLabel} en ${activeConduitPhaseSummary.moduleId}`}
              >
                <span>Total:</span>
                <span className="text-sky-600 dark:text-sky-400 shrink-0">
                  {activeConduitPhaseSummary.totalMeters} m
                </span>
              </div>
            </div>
          </div>

          <label className="flex items-center gap-1.5 text-[10px] font-bold text-slate-500 cursor-pointer">
            <input
              type="checkbox"
              checked={conduitOrthoMode}
              onChange={(e) => onChangeConduitOrthoMode(e.target.checked)}
              className="rounded accent-sky-600"
            />
            <span>Trazo perpendicular / ortogonal (90°)</span>
          </label>
        </div>

        <div
          className={`p-2.5 rounded-xl border space-y-2 ${
            activeTool === 'draw_cage'
              ? 'border-amber-500 bg-amber-500/10'
              : darkMode
              ? 'border-slate-800 bg-slate-800/50'
              : 'border-slate-200 bg-slate-50'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-extrabold flex items-center gap-1.5">
              <Square className="w-3.5 h-3.5 text-amber-500" />
              <span>Jaula (Separación Estándar)</span>
            </span>
            <button
              type="button"
              onClick={onToggleDrawCage}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold transition-colors ${
                activeTool === 'draw_cage'
                  ? 'bg-amber-600 text-white'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white'
              }`}
            >
              {activeTool === 'draw_cage' ? 'Cancelar' : 'Insertar'}
            </button>
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                Tamaño Jaula (m)
              </label>
              <input
                type="number"
                min="5"
                max="150"
                value={newCageSizeMeters}
                onChange={(e) => onChangeNewCageSizeMeters(Number(e.target.value))}
                className={`w-full px-2 py-1 rounded-lg text-xs font-extrabold border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                N° / Etiqueta
              </label>
              <input
                type="text"
                placeholder="Auto"
                value={newCageLabelInput}
                onChange={(e) => onChangeNewCageLabelInput(e.target.value)}
                className={`w-full px-2 py-1 rounded-lg text-xs font-bold border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* CUADROS DE TEXTO Y FIGURAS BÁSICAS */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
          Cuadro de Texto y Figuras
        </span>
        <div className="grid grid-cols-2 gap-1.5">
          {BASIC_SHAPES_CATALOG.map((shape) => {
            const isActiveShape =
              activeTool === 'place_shape' && placeShapeTemplate?.shapeType === shape.shapeType;
            return (
              <button
                key={shape.shapeType}
                type="button"
                onClick={() => onSelectShapeToPlace(shape)}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-xl border text-left text-xs font-bold transition-all ${
                  isActiveShape
                    ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500'
                    : darkMode
                    ? 'border-slate-800 bg-slate-800/60 hover:border-slate-700'
                    : 'border-slate-200 bg-slate-50 hover:border-sky-400'
                }`}
              >
                <ShapeIcon shapeType={shape.shapeType} />
                <span className="truncate">{shape.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* PALETA DE SIMBOLOGÍA */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Paleta de Simbología (1 clic)
          </span>
          <button
            onClick={onToggleCatalogEditor}
            className="px-2 py-0.5 rounded-lg text-[11px] font-extrabold bg-slate-200 dark:bg-slate-800 hover:bg-sky-600 hover:text-white flex items-center gap-1 transition-colors"
          >
            <Plus className="w-3 h-3" />
            <span>{isEditingCatalog ? 'Cerrar' : 'Plantilla'}</span>
          </button>
        </div>

        {isEditingCatalog && (
          <form
            onSubmit={onSaveCatalogSymbol}
            className={`p-3 rounded-xl border space-y-2.5 ${
              darkMode ? 'bg-slate-800 border-slate-700' : 'bg-sky-50/70 border-sky-200'
            }`}
          >
            <div className="text-[11px] font-extrabold text-sky-600 dark:text-sky-400 uppercase">
              {catalogForm.editingIndex !== null
                ? 'Editar Plantilla de Paleta'
                : 'Nueva Plantilla en Paleta'}
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                Nombre / Descripción
              </label>
              <input
                type="text"
                required
                placeholder="Ej. Proyector LED 500W"
                value={catalogForm.label}
                onChange={(e) => setCatalogForm((prev) => ({ ...prev, label: e.target.value }))}
                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                Marca por Defecto
              </label>
              <input
                type="text"
                placeholder="Ej. Aqualed, Philips, Schneider..."
                value={catalogForm.brand}
                onChange={(e) => setCatalogForm((prev) => ({ ...prev, brand: e.target.value }))}
                className={`w-full px-2.5 py-1.5 text-xs rounded-lg border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Ícono Gráfico
                </label>
                <select
                  value={catalogForm.icon}
                  onChange={(e) => setCatalogForm((prev) => ({ ...prev, icon: e.target.value }))}
                  className={`w-full px-2 py-1.5 text-xs rounded-lg border ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-white'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                >
                  <option value="submersible">Luz Fotoperiodo (Sumergible)</option>
                  <option value="sun">Proyector LED</option>
                  <option value="plug">Enchufe 220V</option>
                  <option value="eye">Fotocelda</option>
                  <option value="zap">Tablero IP66</option>
                  <option value="radio">Energizador / Cerco</option>
                  <option value="cpu">Sensor / Sonda</option>
                  <option value="camera">Cámara PTZ</option>
                  <option value="compass">Alimentador</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                  Potencia (W)
                </label>
                <input
                  type="number"
                  min="0"
                  value={catalogForm.power}
                  onChange={(e) =>
                    setCatalogForm((prev) => ({ ...prev, power: Number(e.target.value) }))
                  }
                  className={`w-full px-2 py-1.5 text-xs rounded-lg border ${
                    darkMode
                      ? 'bg-slate-900 border-slate-700 text-white'
                      : 'bg-white border-slate-300 text-slate-900'
                  }`}
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                Sistema / Circuito
              </label>
              <select
                value={catalogForm.phase}
                onChange={(e) => setCatalogForm((prev) => ({ ...prev, phase: e.target.value }))}
                className={`w-full px-2 py-1.5 text-xs rounded-lg border ${
                  darkMode
                    ? 'bg-slate-900 border-slate-700 text-white'
                    : 'bg-white border-slate-300 text-slate-900'
                }`}
              >
                {Object.entries(phaseConfigs).map(([key, val]) => (
                  <option key={key} value={key}>
                    {val.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-slate-500 mb-1">
                Color Básico (32 colores)
              </label>
              <Basic32ColorGrid
                selectedHex={catalogForm.customColor}
                onSelectHex={(hex) => setCatalogForm((prev) => ({ ...prev, customColor: hex }))}
              />
            </div>

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                className="flex-1 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
              >
                {catalogForm.editingIndex !== null ? 'Guardar Cambios' : 'Añadir a Paleta'}
              </button>
              <button
                type="button"
                onClick={onToggleCatalogEditor}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 text-xs font-bold"
              >
                Cancelar
              </button>
            </div>
          </form>
        )}

        {/* Lista de Elementos de la Paleta */}
        <div className="space-y-1.5">
          {symbolCatalog.map((item, idx) => {
            const isActivePlace = activeTool === 'place' && placeTemplate?.label === item.label;
            const itemColor = item.customColor || phaseConfigs[item.phase]?.color || '';
            const previewIcon =
              item.type === 'luminaria'
                ? 'submersible'
                : item.type === 'proyector_led'
                ? 'sun'
                : item.icon;
            return (
              <div
                key={`${item.label}-${idx}`}
                onClick={() => onSelectSymbolToPlace(item)}
                className={`group flex items-center justify-between p-2 rounded-xl border cursor-pointer transition-all ${
                  isActivePlace
                    ? 'border-sky-500 bg-sky-500/15 ring-1 ring-sky-500'
                    : darkMode
                    ? 'border-slate-800 bg-slate-800/50 hover:border-slate-700'
                    : 'border-slate-200 bg-white hover:border-sky-400'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center shrink-0">
                    <PalettePreviewIcon iconName={previewIcon} colorOverride={itemColor} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">{item.label}</div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {phaseConfigs[item.phase]?.label || item.phase} · {item.power}W
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenAddSymbolModal(item);
                    }}
                    title="Insertar varias unidades de este equipo"
                    className="px-1.5 py-0.5 rounded-md text-[10px] font-extrabold bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-600 hover:text-white"
                  >
                    +N
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onEditCatalogItem(idx, e)}
                    title="Editar símbolo"
                    className="p-1 rounded-md text-slate-400 hover:text-sky-500 hover:bg-sky-500/10"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => onDeleteCatalogItem(idx, e)}
                    title="Eliminar símbolo"
                    className="p-1 rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Identidad y Firma PDF */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
            Identidad y Firma PDF
          </span>
          <button
            onClick={onOpenCompanyModal}
            className="text-xs font-bold text-sky-600 dark:text-sky-400 hover:underline"
          >
            Editar
          </button>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={onTriggerLogoUpload}
            className={`p-2 rounded-xl border border-dashed text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
              darkMode
                ? 'border-slate-700 hover:border-sky-500 bg-slate-800/60'
                : 'border-slate-300 hover:border-sky-500 bg-slate-50'
            }`}
          >
            <Upload className="w-4 h-4 text-sky-500" />
            <span>Insertar Logo</span>
          </button>
          <button
            onClick={onTriggerSignatureUpload}
            className={`p-2 rounded-xl border border-dashed text-xs font-semibold flex flex-col items-center justify-center gap-1 transition-colors ${
              darkMode
                ? 'border-slate-700 hover:border-emerald-500 bg-slate-800/60'
                : 'border-slate-300 hover:border-emerald-500 bg-slate-50'
            }`}
          >
            <Edit3 className="w-4 h-4 text-emerald-500" />
            <span>Insertar Firma</span>
          </button>
        </div>
      </div>

      {/* Filtros de Capas y Búsqueda */}
      <div className="space-y-2 pt-2 border-t border-slate-200 dark:border-slate-800">
        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 block">
          Filtros de Capas
        </span>

        <input
          type="text"
          placeholder="Buscar TAG, marca o equipo..."
          value={searchQuery}
          onChange={(e) => onChangeSearchQuery(e.target.value)}
          className={`w-full px-3 py-1.5 rounded-xl text-xs border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-white'
              : 'bg-slate-50 border-slate-200 text-slate-900'
          }`}
        />

        <select
          value={filterPhase}
          onChange={(e) => onChangeFilterPhase(e.target.value)}
          className={`w-full px-2.5 py-1.5 rounded-xl text-xs border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-white'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <option value="all">Todos los Circuitos / Fases</option>
          {Object.entries(phaseConfigs).map(([k, v]) => (
            <option key={k} value={k}>
              {v.label}
            </option>
          ))}
        </select>

        <select
          value={filterStatus}
          onChange={(e) => onChangeFilterStatus(e.target.value)}
          className={`w-full px-2.5 py-1.5 rounded-xl text-xs border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-white'
              : 'bg-white border-slate-200 text-slate-900'
          }`}
        >
          <option value="all">Todos los Estados Operativos</option>
          <option value="operativo">Operativo</option>
          <option value="mantencion">En Mantención</option>
          <option value="falla">Falla / Alerta</option>
        </select>
      </div>
    </aside>
  );
};
