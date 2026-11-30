import React from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  ClipboardPaste,
  Crosshair,
  ExternalLink,
  Grid,
  Lock,
  MapPin,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightOpen,
  Route,
  Sun,
  Trash2,
  Unlock,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  CONDUIT_PHASE_CONFIG,
  STATUS_CONFIG,
  TYPE_GENERIC_LABELS,
} from '../../config/constants';
import type {
  ActiveTool,
  AnnotationItem,
  BasicShapeTemplate,
  Cage,
  CompanyInfo,
  Conduit,
  ConduitMetrics,
  ModuleBounds,
  ModuleConfig,
  PhaseConfigEntry,
  PlanObject,
  Point2D,
  SelectedKind,
  SymbolTemplate,
} from '../../types/plan';
import { getModuleHeaderDimensions } from '../../utils/geometryAndMetrics';
import { AnnotationGraphic, SymbolGraphic } from './SvgGraphics';

interface PlanCanvasProps {
  svgRef: React.RefObject<SVGSVGElement | null>;
  darkMode: boolean;
  showLeftSidebar: boolean;
  onToggleLeftSidebar: () => void;
  showRightSidebar: boolean;
  onOpenRightSidebar: () => void;
  cages: Cage[];
  metricsSummary: {
    totalPower: number;
    totalPowerKw: string;
    suppliedPower?: number;
    suppliedPowerKw?: string;
    activeCages: number;
    alertCount: number;
  };
  totalCableMeters: number;
  hasClipboardItem: boolean;
  onPasteFromClipboard: () => void;
  activeTool: ActiveTool;
  onCancelTool: () => void;
  placeTemplate: SymbolTemplate;
  placeShapeTemplate: BasicShapeTemplate;
  newCageSizeMeters: number;
  conduitPhase: string;
  conduitBranchAnchor: {
    sourceConduitId: string;
    parentDir: { dx: number; dy: number } | null;
    moduleId: string;
  } | null;
  drawingPoints: Point2D[];
  conduitOrthoMode: boolean;
  onToggleConduitOrthoMode: () => void;
  onFinishDrawingConduit: () => void;
  onCancelConduitDrawing: () => void;
  isPanning: boolean;
  pan: Point2D;
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetView: () => void;
  onCanvasMouseDown: (e: React.MouseEvent<SVGSVGElement>) => void;
  onCanvasDoubleClick: (e: React.MouseEvent<SVGSVGElement>) => void;
  onCanvasMouseMove: (e: React.MouseEvent<SVGSVGElement>) => void;
  onCanvasMouseUp: () => void;
  onCanvasMouseLeave: () => void;
  onWheel: (e: React.WheelEvent<SVGSVGElement>) => void;
  onCanvasTouchStart: (e: React.TouchEvent<SVGSVGElement>) => void;
  onCanvasTouchMove: (e: React.TouchEvent<SVGSVGElement>) => void;
  onCanvasTouchEnd: () => void;
  modules: ModuleConfig[];
  moduleBoundsMap: Record<string, ModuleBounds>;
  selectedModuleId: string | null;
  selectedId: string | null;
  selectedKind: SelectedKind;
  onModuleHeaderMouseDown: (e: React.MouseEvent, mod: ModuleConfig, headerX: number, headerY: number) => void;
  onModuleHeaderDoubleClick: (e: React.MouseEvent, mod: ModuleConfig) => void;
  trunkCoords: { x1: number; y1: number; x2: number; y2: number; midX: number; midY: number } | null;
  showTrunkLabel: boolean;
  trunkLabel: string;
  onTrunkSelect: (openInspector: boolean) => void;
  lockCages: boolean;
  lockProjectors: boolean;
  onToggleLockProjectors: () => void;
  lockZoom: boolean;
  onToggleLockZoom: () => void;
  onCageMouseDown: (e: React.MouseEvent, cage: Cage) => void;
  onCageDoubleClick: (e: React.MouseEvent, cage: Cage) => void;
  conduits: Conduit[];
  getConduitCurrentModuleId: (conduit: Conduit) => string;
  calculateConduitMetrics: (conduit: Pick<Conduit, 'points' | 'dropMeters'>) => ConduitMetrics;
  onConduitClick: (e: React.MouseEvent, conduit: Conduit, openInspector: boolean) => void;
  onStartConduitFromNode: (conduit: Conduit, nodeIndex: number) => void;
  cursorSvgPos: Point2D | null;
  conduitDropMeters: number;
  annotations: AnnotationItem[];
  onAnnotationMouseDown: (e: React.MouseEvent, ann: AnnotationItem) => void;
  onAnnotationDoubleClick: (e: React.MouseEvent, ann: AnnotationItem) => void;
  filteredObjects: PlanObject[];
  showLabels: boolean;
  phaseConfigs: Record<string, PhaseConfigEntry>;
  onObjectMouseDown: (e: React.MouseEvent, obj: PlanObject) => void;
  onObjectDoubleClick: (e: React.MouseEvent, obj: PlanObject) => void;
  onObjectTouchStart: (e: React.TouchEvent, obj: PlanObject) => void;
  onHoverObject: (obj: PlanObject | null) => void;
  activeHoveredObj: PlanObject | null;
  draggingObjId: string | null;
  selectedObject: PlanObject | null;
  linkingObject: PlanObject | null;
  onStartPickLeader: (obj: PlanObject) => void;
  onClearLeader: (obj: PlanObject) => void;
  onToggleLeaderArrow: (obj: PlanObject) => void;
  onLeaderHandleMouseDown: (e: React.MouseEvent, obj: PlanObject) => void;
  onLeaderHandleTouchStart: (e: React.TouchEvent, obj: PlanObject) => void;
  companyInfo: CompanyInfo;
  mapsHref: string;
}

export const PlanCanvas: React.FC<PlanCanvasProps> = ({
  svgRef,
  darkMode,
  showLeftSidebar,
  onToggleLeftSidebar,
  showRightSidebar,
  onOpenRightSidebar,
  cages,
  metricsSummary,
  totalCableMeters,
  hasClipboardItem,
  onPasteFromClipboard,
  activeTool,
  onCancelTool,
  placeTemplate,
  placeShapeTemplate,
  newCageSizeMeters,
  conduitPhase,
  conduitBranchAnchor,
  drawingPoints,
  conduitOrthoMode,
  onToggleConduitOrthoMode,
  onFinishDrawingConduit,
  onCancelConduitDrawing,
  isPanning,
  pan,
  zoom,
  onZoomIn,
  onZoomOut,
  onResetView,
  onCanvasMouseDown,
  onCanvasDoubleClick,
  onCanvasMouseMove,
  onCanvasMouseUp,
  onCanvasMouseLeave,
  onWheel,
  onCanvasTouchStart,
  onCanvasTouchMove,
  onCanvasTouchEnd,
  modules,
  moduleBoundsMap,
  selectedModuleId,
  selectedId,
  selectedKind,
  onModuleHeaderMouseDown,
  onModuleHeaderDoubleClick,
  trunkCoords,
  showTrunkLabel,
  trunkLabel,
  onTrunkSelect,
  lockCages,
  lockProjectors,
  onToggleLockProjectors,
  lockZoom,
  onToggleLockZoom,
  onCageMouseDown,
  onCageDoubleClick,
  conduits,
  getConduitCurrentModuleId,
  calculateConduitMetrics,
  onConduitClick,
  onStartConduitFromNode,
  cursorSvgPos,
  conduitDropMeters,
  annotations,
  onAnnotationMouseDown,
  onAnnotationDoubleClick,
  filteredObjects,
  showLabels,
  phaseConfigs,
  onObjectMouseDown,
  onObjectDoubleClick,
  onObjectTouchStart,
  onHoverObject,
  activeHoveredObj,
  draggingObjId,
  selectedObject,
  linkingObject,
  onStartPickLeader,
  onClearLeader,
  onToggleLeaderArrow,
  onLeaderHandleMouseDown,
  onLeaderHandleTouchStart,
  companyInfo,
  mapsHref,
}) => {
  return (
    <main className="relative flex-1 overflow-hidden flex flex-col">
      {/* Botones flotantes superiores del lienzo */}
      <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2">
        <button
          onClick={onToggleLeftSidebar}
          className={`p-2 rounded-xl border shadow-sm ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-slate-200'
              : 'bg-white/95 border-slate-200 text-slate-700'
          }`}
          title="Mostrar/Ocultar Paleta Izquierda"
        >
          {showLeftSidebar ? (
            <PanelLeftClose className="w-4 h-4" />
          ) : (
            <PanelLeftOpen className="w-4 h-4" />
          )}
        </button>

        <div
          className={`px-3 py-1.5 rounded-xl border shadow-sm flex flex-wrap items-center gap-3 text-xs font-bold ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-slate-200'
              : 'bg-white/95 border-slate-200 text-slate-800'
          }`}
        >
          <span className="flex items-center gap-1 text-sky-500">
            <Grid className="w-3.5 h-3.5" /> {cages.length} Jaulas
          </span>
          <span className="flex items-center gap-1 text-amber-500">
            <Sun className="w-3.5 h-3.5" /> {metricsSummary.activeCages} con Fotoperiodo
          </span>
          <span
            className="flex items-center gap-1 text-indigo-500"
            title="Potencia suministrada por tableros eléctricos"
          >
            <Zap className="w-3.5 h-3.5" /> {metricsSummary.suppliedPowerKw ?? '0.00'} kW Sum.
          </span>
          <span
            className="flex items-center gap-1 text-emerald-500"
            title="Potencia total instalada de equipos (sin tableros)"
          >
            <Zap className="w-3.5 h-3.5" /> {metricsSummary.totalPowerKw} kW
          </span>
          <span className="flex items-center gap-1 text-rose-500">
            <Route className="w-3.5 h-3.5" /> {totalCableMeters} m Cable
          </span>
          {hasClipboardItem && (
            <button
              onClick={onPasteFromClipboard}
              className="px-2 py-0.5 rounded-md bg-sky-600 text-white text-[11px] font-extrabold flex items-center gap-1 hover:bg-sky-700"
              title="Pegar elemento del portapapeles (Ctrl+V)"
            >
              <ClipboardPaste className="w-3 h-3" />
              <span>Pegar</span>
            </button>
          )}
          {metricsSummary.alertCount > 0 && (
            <span className="flex items-center gap-1 text-rose-500">
              <AlertTriangle className="w-3.5 h-3.5" /> {metricsSummary.alertCount} Alerta(s)
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleLockProjectors}
          className={`px-2.5 py-1.5 rounded-xl border shadow-sm flex items-center gap-1.5 text-xs font-extrabold transition-colors ${
            lockProjectors
              ? 'bg-amber-500 text-slate-950 border-amber-400'
              : darkMode
              ? 'bg-slate-900/95 border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'bg-white/95 border-slate-200 text-slate-700 hover:bg-slate-50'
          }`}
          title={
            lockProjectors
              ? 'Proyectores LED fijados (clic para desbloquear movimiento)'
              : 'Fijar posición de los proyectores LED en el plano'
          }
        >
          {lockProjectors ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          <span>{lockProjectors ? 'Proyectores Fijos' : 'Fijar Proyectores'}</span>
        </button>

        {activeTool === 'place' && (
          <div className="px-3 py-1.5 rounded-xl bg-sky-600 text-white text-xs font-extrabold shadow-md flex items-center gap-2">
            <span>Haz clic en el plano para insertar: {placeTemplate?.label}</span>
            <button
              onClick={onCancelTool}
              className="px-1.5 py-0.5 bg-white/20 rounded-md hover:bg-white/30"
            >
              Cancelar
            </button>
          </div>
        )}

        {activeTool === 'place_shape' && (
          <div className="px-3 py-1.5 rounded-xl bg-indigo-600 text-white text-xs font-extrabold shadow-md flex items-center gap-2">
            <span>Haz clic en el plano para insertar: {placeShapeTemplate?.label}</span>
            <button
              onClick={onCancelTool}
              className="px-1.5 py-0.5 bg-white/20 rounded-md hover:bg-white/30"
            >
              Cancelar
            </button>
          </div>
        )}

        {activeTool === 'draw_cage' && (
          <div className="px-3 py-1.5 rounded-xl bg-amber-600 text-white text-xs font-extrabold shadow-md flex items-center gap-2">
            <span>
              Haz clic en el plano para insertar Jaula ({newCageSizeMeters}m × {newCageSizeMeters}m)
            </span>
            <button
              onClick={onCancelTool}
              className="px-1.5 py-0.5 bg-white/20 rounded-md hover:bg-white/30"
            >
              Cancelar
            </button>
          </div>
        )}

        {activeTool === 'draw_conduit' && (
          <div className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold shadow-md flex flex-wrap items-center gap-2">
            <span>
              Trazando {CONDUIT_PHASE_CONFIG[conduitPhase]?.label}
              {conduitBranchAnchor?.moduleId ? ` · ${conduitBranchAnchor.moduleId}` : ''} (
              {drawingPoints.length} ptos)
            </span>
            <button
              type="button"
              onClick={onToggleConduitOrthoMode}
              className={`px-2 py-0.5 rounded-md font-extrabold ${
                conduitOrthoMode
                  ? 'bg-sky-400 text-slate-950'
                  : 'bg-white/20 text-white hover:bg-white/30'
              }`}
              title="Alternar bloqueo perpendicular/ortogonal (90°)"
            >
              {conduitOrthoMode ? '90° Ortogonal ON' : 'Ángulo Libre'}
            </button>
            {drawingPoints.length >= 2 && (
              <button
                onClick={onFinishDrawingConduit}
                className="px-2 py-0.5 bg-emerald-500 text-slate-950 rounded-md hover:bg-emerald-400 font-extrabold"
              >
                Finalizar Tramo
              </button>
            )}
            <button
              onClick={onCancelConduitDrawing}
              className="px-1.5 py-0.5 bg-white/20 rounded-md hover:bg-white/30"
            >
              Cancelar
            </button>
          </div>
        )}

        {activeTool === 'pick_leader' && linkingObject && (
          <div className="px-3 py-1.5 rounded-xl bg-blue-600 text-white text-xs font-extrabold shadow-md flex items-center gap-2">
            <Crosshair className="w-3.5 h-3.5 shrink-0" />
            <span>Haz clic en el punto real donde va instalado {linkingObject.tag}</span>
            <button
              type="button"
              onClick={onCancelTool}
              className="px-1.5 py-0.5 bg-white/20 rounded-md hover:bg-white/30"
            >
              Cancelar
            </button>
          </div>
        )}

        {activeTool === 'select' &&
          selectedObject &&
          (selectedObject.type === 'enchufe_220v' || Boolean(selectedObject.leaderTarget)) && (
            <div
              className={`px-2.5 py-1 rounded-xl border shadow-sm flex items-center gap-1.5 text-xs font-extrabold ${
                darkMode
                  ? 'bg-slate-900/95 border-blue-700/80 text-slate-100'
                  : 'bg-white/95 border-blue-200 text-slate-800'
              }`}
            >
              <span className="text-[11px] text-blue-600 dark:text-blue-400 pr-1">
                {selectedObject.tag}
              </span>
              <button
                type="button"
                onClick={() => onStartPickLeader(selectedObject)}
                className="px-2 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-extrabold flex items-center gap-1 transition-colors"
                title="Haz clic en el plano para señalar el punto real de instalación"
              >
                <Crosshair className="w-3 h-3" />
                <span>
                  {selectedObject.leaderTarget ? 'Cambiar punto real' : 'Vincular punto real'}
                </span>
              </button>
              {selectedObject.leaderTarget && (
                <>
                  <button
                    type="button"
                    onClick={() => onToggleLeaderArrow(selectedObject)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                      darkMode
                        ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                        : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                    }`}
                    title="Alternar entre Flecha o Línea con punto"
                  >
                    <ArrowUpRight className="w-3 h-3" />
                    <span>{selectedObject.leaderArrow !== false ? 'Flecha' : 'Línea'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onClearLeader(selectedObject)}
                    className="p-1 rounded-lg text-rose-600 hover:bg-rose-500/15 transition-colors"
                    title="Quitar línea de vínculo"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          )}
      </div>

      {/* Botón flotante para abrir el inspector derecho */}
      {!showRightSidebar && (
        <button
          onClick={onOpenRightSidebar}
          className={`absolute top-3 right-3 z-20 px-3 py-2 rounded-xl border shadow-md text-xs font-extrabold flex items-center gap-1.5 ${
            darkMode
              ? 'bg-slate-900 border-slate-700 text-sky-400'
              : 'bg-white border-slate-200 text-sky-700'
          }`}
          title="Abrir panel inspector (también con doble clic sobre un objeto)"
        >
          <PanelRightOpen className="w-4 h-4" />
          <span>Inspector</span>
        </button>
      )}

      {/* SVG DEL PLANO */}
      <svg
        ref={svgRef}
        onMouseDown={onCanvasMouseDown}
        onDoubleClick={onCanvasDoubleClick}
        onMouseMove={onCanvasMouseMove}
        onMouseUp={onCanvasMouseUp}
        onMouseLeave={onCanvasMouseLeave}
        onWheel={onWheel}
        onTouchStart={onCanvasTouchStart}
        onTouchMove={onCanvasTouchMove}
        onTouchEnd={onCanvasTouchEnd}
        className={`w-full flex-1 touch-none ${
          activeTool !== 'select'
            ? 'cursor-crosshair'
            : isPanning
            ? 'cursor-grabbing'
            : 'cursor-grab'
        }`}
        style={{
          backgroundColor: darkMode ? '#020617' : '#e0f2fe',
        }}
      >
        <defs>
          <pattern id="seaGrid" width="32" height="32" patternUnits="userSpaceOnUse">
            <path
              d="M 32 0 L 0 0 0 32"
              fill="none"
              stroke={darkMode ? '#0f172a' : '#bae6fd'}
              strokeWidth="1"
            />
          </pattern>
          <radialGradient id="cageLightGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fde047" stopOpacity="0.65" />
            <stop offset="65%" stopColor="#f59e0b" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect id="sea-grid-bg" width="100%" height="100%" fill="url(#seaGrid)" />

        <g id="plan-viewport" transform={`translate(${pan.x}, ${pan.y}) scale(${zoom})`}>
          {/* Estructuras de Módulos y Pasillos */}
          {modules.map((mod) => {
            const bounds = moduleBoundsMap[mod.id];
            if (!bounds || !bounds.hasCages) return null;

            const { width: headerWidth, height: headerHeight } = getModuleHeaderDimensions(mod);
            const headerX = bounds.boxX + (Number(mod.headerOffsetX) || 0);
            const headerY = bounds.boxY - (headerHeight + 10) + (Number(mod.headerOffsetY) || 0);

            return (
              <g key={mod.id}>
                <g
                  transform={`translate(${headerX}, ${headerY})`}
                  onMouseDown={(e) => onModuleHeaderMouseDown(e, mod, headerX, headerY)}
                  onDoubleClick={(e) => onModuleHeaderDoubleClick(e, mod)}
                  className="cursor-move"
                >
                  <rect
                    width={headerWidth}
                    height={headerHeight}
                    rx="10"
                    fill={darkMode ? '#0f172a' : '#ffffff'}
                    stroke={
                      selectedModuleId === mod.id && selectedKind === 'module'
                        ? '#0284c7'
                        : '#94a3b8'
                    }
                    strokeWidth={
                      selectedModuleId === mod.id && selectedKind === 'module' ? '2.5' : '1.8'
                    }
                  />
                  <text
                    x="14"
                    y={mod.subtitle?.trim() ? '24' : '25'}
                    fontSize="18"
                    fontWeight="800"
                    fill={darkMode ? '#f8fafc' : '#0f172a'}
                  >
                    {mod.name}
                  </text>
                  {mod.subtitle?.trim() && (
                    <text
                      x="14"
                      y="48"
                      fontSize="18"
                      fontWeight="700"
                      fill={darkMode ? '#94a3b8' : '#475569'}
                    >
                      {mod.subtitle}
                    </text>
                  )}
                </g>

                <rect
                  x={bounds.boxX}
                  y={bounds.boxY}
                  width={bounds.totalW}
                  height={bounds.totalH}
                  rx="12"
                  fill={darkMode ? '#334155' : '#64748b'}
                  stroke={darkMode ? '#475569' : '#334155'}
                  strokeWidth="2.5"
                />
              </g>
            );
          })}

          {/* Línea Troncal Submarina Dinámica entre Módulos */}
          {trunkCoords && (
            <g data-pdf-layer="trunk">
              <line
                x1={trunkCoords.x1}
                y1={trunkCoords.y1}
                x2={trunkCoords.x2}
                y2={trunkCoords.y2}
                stroke="#0284c7"
                strokeWidth="4"
                strokeDasharray="10 6"
              />
              {showTrunkLabel && (() => {
                const trunkBadgeW = Math.max(156, (trunkLabel || '').length * 6.8 + 24);
                return (
                  <g
                    transform={`translate(${trunkCoords.midX}, ${trunkCoords.midY - 14})`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onTrunkSelect(false);
                    }}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onTrunkSelect(true);
                    }}
                    className="cursor-pointer"
                  >
                    <rect
                      x={-trunkBadgeW / 2}
                      y="-13"
                      width={trunkBadgeW}
                      height="22"
                      rx="8"
                      fill={darkMode ? '#0f172a' : '#ffffff'}
                      stroke="#0284c7"
                      strokeWidth="1.5"
                    />
                    <text
                      textAnchor="middle"
                      y="2"
                      fontSize="10.5"
                      fontWeight="800"
                      fill={darkMode ? '#38bdf8' : '#0369a1'}
                    >
                      {trunkLabel}
                    </text>
                  </g>
                );
              })()}
            </g>
          )}

          {/* Jaulas de Cultivo */}
          {cages.map((cage) => {
            const isSel = selectedKind === 'cage' && selectedId === cage.id;
            const displayText = cage.label !== undefined ? cage.label : String(cage.number);

            return (
              <g
                key={cage.id}
                transform={`translate(${cage.x}, ${cage.y})`}
                onMouseDown={(e) => onCageMouseDown(e, cage)}
                onDoubleClick={(e) => onCageDoubleClick(e, cage)}
                className={lockCages ? 'cursor-pointer' : 'cursor-move'}
              >
                <rect
                  width={cage.size}
                  height={cage.size}
                  rx="6"
                  fill={darkMode ? '#0c4a6e' : '#bae6fd'}
                  stroke={isSel ? '#f59e0b' : darkMode ? '#38bdf8' : '#0284c7'}
                  strokeWidth={isSel ? '3.5' : '1.8'}
                />

                {cage.photoperiodActive && (
                  <>
                    <circle
                      cx={cage.size / 2}
                      cy={cage.size / 2}
                      r={cage.size * 0.44}
                      fill="url(#cageLightGlow)"
                    />
                    <circle
                      cx={cage.size - 14}
                      cy="14"
                      r="5"
                      fill="#f59e0b"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                    />
                  </>
                )}

                {cage.showLabel !== false && displayText !== '' && (
                  <text
                    x={cage.size / 2}
                    y={cage.size / 2 + 5}
                    textAnchor="middle"
                    fontSize="16"
                    fontWeight="800"
                    fill={darkMode ? '#f0f9ff' : '#0f172a'}
                  >
                    {displayText}
                  </text>
                )}
              </g>
            );
          })}

          {/* Canalizaciones Eléctricas Diferenciadas por Fase */}
          {conduits.map((conduit) => {
            const pts = conduit.points || [];
            if (pts.length < 2) return null;
            const isSel = selectedKind === 'conduit' && selectedId === conduit.id;
            const pCfg = CONDUIT_PHASE_CONFIG[conduit.phase] || CONDUIT_PHASE_CONFIG.fase_r;
            const modId = getConduitCurrentModuleId(conduit);
            const metrics = calculateConduitMetrics(conduit);
            const pointsStr = pts.map((p) => `${p.x},${p.y}`).join(' ');
            const startPt = pts[0];
            const endPt = pts[pts.length - 1];

            let labelPt = pts[0];
            let maxSegLen = -1;
            for (let i = 0; i < pts.length - 1; i++) {
              const d = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
              if (d > maxSegLen) {
                maxSegLen = d;
                labelPt = {
                  x: (pts[i].x + pts[i + 1].x) / 2,
                  y: (pts[i].y + pts[i + 1].y) / 2,
                };
              }
            }

            return (
              <g
                key={conduit.id}
                data-pdf-layer="conduit"
                data-conduit-id={conduit.id}
                data-conduit-phase={conduit.phase || 'fase_r'}
                onClick={(e) => onConduitClick(e, conduit, false)}
                onDoubleClick={(e) => onConduitClick(e, conduit, true)}
                className="cursor-pointer"
              >
                <polyline points={pointsStr} fill="none" stroke="transparent" strokeWidth="14" />
                {isSel && (
                  <polyline
                    points={pointsStr}
                    fill="none"
                    stroke="#fde047"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity="0.8"
                  />
                )}
                <polyline
                  points={pointsStr}
                  fill="none"
                  stroke={pCfg.color}
                  strokeWidth={isSel ? '4.5' : '3.5'}
                  strokeDasharray={pCfg.dashArray === 'none' ? undefined : pCfg.dashArray}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {pts.slice(1, -1).map((pt, idx) => (
                  <circle
                    key={`mid-${idx}`}
                    cx={pt.x}
                    cy={pt.y}
                    r={isSel ? '4' : '3'}
                    fill={pCfg.color}
                    stroke="#ffffff"
                    strokeWidth="1.2"
                  />
                ))}

                {/* Nodo de inicio */}
                <g
                  transform={`translate(${startPt.x}, ${startPt.y})`}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    if (
                      activeTool === 'select' ||
                      (activeTool === 'draw_conduit' && drawingPoints.length === 0)
                    ) {
                      e.stopPropagation();
                      onStartConduitFromNode(conduit, 0);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="cursor-crosshair"
                >
                  <title>{`Nodo inicial (${modId} · ${pCfg.label}) — Clic para derivar tramo perpendicular`}</title>
                  <circle
                    r={isSel ? '5.5' : '4.2'}
                    fill="#ffffff"
                    stroke={pCfg.color}
                    strokeWidth="1.8"
                  />
                  <circle r="1.7" fill={pCfg.color} />
                </g>

                {/* Nodo terminal para derivar nuevo tramo perpendicular */}
                <g
                  transform={`translate(${endPt.x}, ${endPt.y})`}
                  onMouseDown={(e) => {
                    if (e.button !== 0) return;
                    if (
                      activeTool === 'select' ||
                      (activeTool === 'draw_conduit' && drawingPoints.length === 0)
                    ) {
                      e.stopPropagation();
                      onStartConduitFromNode(conduit, pts.length - 1);
                    }
                  }}
                  onClick={(e) => e.stopPropagation()}
                  className="cursor-crosshair"
                >
                  <title>{`Nodo final (${modId} · ${pCfg.label}) — Clic para trazar nuevo tramo perpendicular`}</title>
                  <circle
                    r={isSel ? '10' : '8.5'}
                    fill={pCfg.color}
                    fillOpacity="0.16"
                    stroke={pCfg.color}
                    strokeWidth="1.1"
                    strokeDasharray="2.5 2"
                  />
                  <circle
                    r={isSel ? '6.2' : '5.5'}
                    fill="#ffffff"
                    stroke={pCfg.color}
                    strokeWidth="2.1"
                  />
                  <path
                    d="M -2.4,0 L 2.4,0 M 0,-2.4 L 0,2.4"
                    stroke={pCfg.color}
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </g>

                {showLabels && (
                  <g data-pdf-label="true" transform={`translate(${labelPt.x}, ${labelPt.y - 12})`}>
                    <rect
                      x="-56"
                      y="-9"
                      width="112"
                      height="16"
                      rx="5"
                      fill={darkMode ? 'rgba(15,23,42,0.94)' : 'rgba(255,255,255,0.96)'}
                      stroke={pCfg.color}
                      strokeWidth="1.3"
                    />
                    <text
                      textAnchor="middle"
                      y="2"
                      fontSize="8.2"
                      fontWeight="800"
                      fill={pCfg.color}
                    >
                      {modId} · {pCfg.short} · {metrics.totalMeters}m
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Previsualización en vivo mientras se dibuja una canalización */}
          {activeTool === 'draw_conduit' && drawingPoints.length > 0 && (
            <g pointerEvents="none">
              {(() => {
                const pCfg = CONDUIT_PHASE_CONFIG[conduitPhase] || CONDUIT_PHASE_CONFIG.fase_r;
                const previewPts = cursorSvgPos ? [...drawingPoints, cursorSvgPos] : drawingPoints;
                const ptsStr = previewPts.map((p) => `${p.x},${p.y}`).join(' ');
                const tempMetrics = calculateConduitMetrics({
                  points: previewPts,
                  dropMeters: conduitDropMeters,
                });
                const lastPt = previewPts[previewPts.length - 1];

                return (
                  <>
                    <polyline
                      points={ptsStr}
                      fill="none"
                      stroke={pCfg.color}
                      strokeWidth="3.5"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {drawingPoints.map((pt, idx) => (
                      <circle
                        key={idx}
                        cx={pt.x}
                        cy={pt.y}
                        r="4.5"
                        fill={pCfg.color}
                        stroke="#ffffff"
                        strokeWidth="1.5"
                      />
                    ))}
                    {lastPt && (
                      <g transform={`translate(${lastPt.x + 14}, ${lastPt.y - 14})`}>
                        <rect
                          x="0"
                          y="-11"
                          width="92"
                          height="19"
                          rx="5"
                          fill="#0f172a"
                          stroke={pCfg.color}
                          strokeWidth="1.5"
                        />
                        <text
                          x="46"
                          y="1.5"
                          textAnchor="middle"
                          fontSize="9.5"
                          fontWeight="800"
                          fill="#ffffff"
                        >
                          {tempMetrics.totalMeters} m ({pCfg.short})
                        </text>
                      </g>
                    )}
                  </>
                );
              })()}
            </g>
          )}

          {/* Cuadros de Texto y Figuras Básicas */}
          {annotations.map((ann) => {
            const isSel = selectedKind === 'annotation' && selectedId === ann.id;
            return (
              <g
                key={ann.id}
                data-pdf-layer="annotation"
                transform={`translate(${ann.x}, ${ann.y})`}
                onMouseDown={(e) => onAnnotationMouseDown(e, ann)}
                onDoubleClick={(e) => onAnnotationDoubleClick(e, ann)}
                className="cursor-move"
              >
                <AnnotationGraphic ann={ann} isSelected={isSel} />
              </g>
            );
          })}

          {/* Líneas / Flechas de vínculo a punto real de instalación (ej. Enchufes fuera de módulo) */}
          <g data-pdf-layer="object-leaders">
            {filteredObjects.map((obj) => {
              const target = obj.leaderTarget;
              if (!target) return null;
              const ox = Number(obj.x) || 0;
              const oy = Number(obj.y) || 0;
              const tx = Number(target.x) || 0;
              const ty = Number(target.y) || 0;
              const dist = Math.hypot(tx - ox, ty - oy);
              if (dist < 4) return null;

              const ux = (tx - ox) / dist;
              const uy = (ty - oy) / dist;
              const startOffset = Math.min(18, dist * 0.4);
              const sx = ox + ux * startOffset;
              const sy = oy + uy * startOffset;

              const strokeColor =
                (obj.customColor && obj.customColor.trim()) ||
                phaseConfigs[obj.phase]?.color ||
                '#2563eb';
              const isArrow = obj.leaderArrow !== false;
              const isDashed = obj.leaderStyle === 'dashed';
              const arrowLen = Math.min(11, dist * 0.45);
              const arrowHalfW = 4.6;
              const lineEndX = isArrow ? tx - ux * (arrowLen * 0.85) : tx;
              const lineEndY = isArrow ? ty - uy * (arrowLen * 0.85) : ty;
              const baseX = tx - ux * arrowLen;
              const baseY = ty - uy * arrowLen;
              const p1x = baseX + -uy * arrowHalfW;
              const p1y = baseY + ux * arrowHalfW;
              const p2x = baseX - -uy * arrowHalfW;
              const p2y = baseY - ux * arrowHalfW;
              const isSel = selectedKind === 'object' && selectedId === obj.id;

              return (
                <g key={`leader-${obj.id}`}>
                  <line
                    x1={sx}
                    y1={sy}
                    x2={lineEndX}
                    y2={lineEndY}
                    stroke={darkMode ? '#0f172a' : '#ffffff'}
                    strokeWidth="4.2"
                    strokeLinecap="round"
                    opacity="0.72"
                    pointerEvents="none"
                  />
                  <line
                    x1={sx}
                    y1={sy}
                    x2={lineEndX}
                    y2={lineEndY}
                    stroke={strokeColor}
                    strokeWidth="2.2"
                    strokeDasharray={isDashed ? '6 4' : undefined}
                    strokeLinecap="round"
                    pointerEvents="none"
                  />
                  {isArrow ? (
                    <polygon
                      points={`${tx},${ty} ${p1x},${p1y} ${p2x},${p2y}`}
                      fill={strokeColor}
                      stroke={darkMode ? '#0f172a' : '#ffffff'}
                      strokeWidth="0.9"
                      strokeLinejoin="round"
                      pointerEvents="none"
                    />
                  ) : (
                    <circle
                      cx={tx}
                      cy={ty}
                      r="4.2"
                      fill={strokeColor}
                      stroke={darkMode ? '#0f172a' : '#ffffff'}
                      strokeWidth="1.5"
                      pointerEvents="none"
                    />
                  )}
                  {isSel && activeTool === 'select' && (
                    <g
                      transform={`translate(${tx}, ${ty})`}
                      onMouseDown={(e) => onLeaderHandleMouseDown(e, obj)}
                      onTouchStart={(e) => onLeaderHandleTouchStart(e, obj)}
                      className="cursor-move"
                    >
                      <title>Arrastra para mover el punto real de instalación</title>
                      <circle r="15" fill="transparent" />
                      <circle
                        r="8.5"
                        fill="rgba(245, 158, 11, 0.18)"
                        stroke="#f59e0b"
                        strokeWidth="1.8"
                        strokeDasharray="3 2"
                      />
                    </g>
                  )}
                </g>
              );
            })}

            {/* Previsualización en vivo mientras se señala el punto real */}
            {activeTool === 'pick_leader' &&
              linkingObject &&
              cursorSvgPos &&
              (() => {
                const ox = Number(linkingObject.x) || 0;
                const oy = Number(linkingObject.y) || 0;
                const tx = Number(cursorSvgPos.x) || 0;
                const ty = Number(cursorSvgPos.y) || 0;
                const dist = Math.hypot(tx - ox, ty - oy);
                if (dist < 4) return null;
                const ux = (tx - ox) / dist;
                const uy = (ty - oy) / dist;
                const sx = ox + ux * Math.min(18, dist * 0.4);
                const sy = oy + uy * Math.min(18, dist * 0.4);
                const arrowLen = Math.min(11, dist * 0.45);
                const arrowHalfW = 4.6;
                const baseX = tx - ux * arrowLen;
                const baseY = ty - uy * arrowLen;
                const p1x = baseX + -uy * arrowHalfW;
                const p1y = baseY + ux * arrowHalfW;
                const p2x = baseX - -uy * arrowHalfW;
                const p2y = baseY - ux * arrowHalfW;
                const col =
                  (linkingObject.customColor && linkingObject.customColor.trim()) ||
                  phaseConfigs[linkingObject.phase]?.color ||
                  '#2563eb';
                return (
                  <g pointerEvents="none">
                    <line
                      x1={sx}
                      y1={sy}
                      x2={tx - ux * (arrowLen * 0.85)}
                      y2={ty - uy * (arrowLen * 0.85)}
                      stroke={col}
                      strokeWidth="2.4"
                      strokeDasharray="6 4"
                      strokeLinecap="round"
                    />
                    <polygon points={`${tx},${ty} ${p1x},${p1y} ${p2x},${p2y}`} fill={col} />
                    <circle
                      cx={tx}
                      cy={ty}
                      r="7"
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth="1.6"
                      strokeDasharray="3 2"
                    />
                  </g>
                );
              })()}
          </g>

          {/* Equipos Eléctricos y Luminarias */}
          {filteredObjects.map((obj) => {
            const isSel = selectedKind === 'object' && selectedId === obj.id;
            return (
              <g
                key={obj.id}
                data-pdf-layer="object"
                data-obj-id={obj.id}
                data-obj-type={obj.type}
                data-obj-brand={String(obj.brand || '').trim() || 'Sin Marca'}
                transform={`translate(${obj.x}, ${obj.y})`}
                onMouseDown={(e) => onObjectMouseDown(e, obj)}
                onDoubleClick={(e) => onObjectDoubleClick(e, obj)}
                onTouchStart={(e) => onObjectTouchStart(e, obj)}
                onMouseEnter={() => onHoverObject(obj)}
                onMouseLeave={() => onHoverObject(null)}
                className={
                  lockProjectors && obj.type === 'proyector_led' ? 'cursor-pointer' : 'cursor-move'
                }
              >
                <SymbolGraphic
                  obj={obj}
                  isSelected={isSel}
                  darkMode={darkMode}
                  showLabels={showLabels}
                  phaseConfigs={phaseConfigs}
                />
              </g>
            );
          })}
        </g>
      </svg>

      {/* Controles inferiores de Zoom */}
      <div className="absolute bottom-24 left-3 z-20 flex items-center gap-1.5">
        <div
          className={`px-2 py-1 rounded-xl border shadow-sm flex items-center gap-1 text-xs font-bold ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-slate-200'
              : 'bg-white/95 border-slate-200 text-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={onZoomOut}
            disabled={lockZoom}
            className={`p-1 ${lockZoom ? 'opacity-40 cursor-not-allowed' : 'hover:text-sky-500'}`}
            title={lockZoom ? 'Zoom bloqueado' : 'Alejar'}
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="px-1.5">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={onZoomIn}
            disabled={lockZoom}
            className={`p-1 ${lockZoom ? 'opacity-40 cursor-not-allowed' : 'hover:text-sky-500'}`}
            title={lockZoom ? 'Zoom bloqueado' : 'Acercar'}
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onResetView}
            className="p-1 hover:text-sky-500 border-l border-slate-200 dark:border-slate-700 pl-1.5"
            title={lockZoom ? 'Centrar Plano (mantiene zoom fijo)' : 'Centrar Plano'}
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onToggleLockZoom}
            className={`ml-1 px-2 py-1 rounded-lg flex items-center gap-1 text-[11px] font-extrabold transition-colors ${
              lockZoom
                ? 'bg-amber-500 text-slate-950'
                : darkMode
                ? 'bg-slate-800 text-slate-300 hover:text-sky-400'
                : 'bg-slate-100 text-slate-700 hover:text-sky-600'
            }`}
            title={
              lockZoom
                ? 'Zoom fijado (clic para desbloquear)'
                : 'Fijar / bloquear el zoom del plano'
            }
          >
            {lockZoom ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            <span>{lockZoom ? 'Zoom Fijo' : 'Fijar Zoom'}</span>
          </button>
        </div>
      </div>

      {/* Tooltip Flotante al pasar cursor sobre equipo */}
      {activeHoveredObj && !draggingObjId && (
        <div
          className={`fixed bottom-24 right-4 z-30 pointer-events-none p-3 rounded-2xl border shadow-xl max-w-xs ${
            darkMode
              ? 'bg-slate-900/95 border-slate-700 text-white'
              : 'bg-white/95 border-slate-200 text-slate-900'
          }`}
        >
          <div className="flex items-center justify-between gap-3 mb-1">
            <span className="text-xs font-extrabold text-sky-500">{activeHoveredObj.tag}</span>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500/15">
              {STATUS_CONFIG[activeHoveredObj.status]?.label}
            </span>
          </div>
          <div className="text-[11px] font-extrabold text-slate-700 dark:text-slate-200">
            {activeHoveredObj.genericName || TYPE_GENERIC_LABELS[activeHoveredObj.type]} ·{' '}
            <span className="text-indigo-500">{activeHoveredObj.brand || 'Genérico'}</span>
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400">
            {activeHoveredObj.spec}
          </div>
          <div className="text-[10px] text-slate-400 mt-1">
            {activeHoveredObj.locationLabel} · {activeHoveredObj.power}W
          </div>
        </div>
      )}

      {/* CUADRO INFERIOR DE INFORMACIÓN DEL PROYECTO (VIÑETA TÉCNICA) */}
      <div
        className={`z-20 border-t-2 px-4 py-2.5 shadow-md ${
          darkMode
            ? 'bg-slate-900 border-slate-700 text-slate-100'
            : 'bg-white border-slate-900 text-slate-900'
        }`}
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-center text-xs">
          <div className="lg:col-span-2 border-l-4 border-sky-600 pl-2.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Proyecto
            </div>
            <div className="font-extrabold truncate">
              {companyInfo.projectName || 'Sin nombre de proyecto'}
            </div>
            {companyInfo.projectDescription && (
              <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {companyInfo.projectDescription}
              </div>
            )}
          </div>

          <div className="border-l border-slate-200 dark:border-slate-700 pl-2.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Cliente
            </div>
            <div className="font-bold truncate">{companyInfo.clientName || 'No especificado'}</div>
          </div>

          <div className="border-l border-slate-200 dark:border-slate-700 pl-2.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Centro / Ubicación
            </div>
            <div className="font-bold truncate">{companyInfo.centerName || 'No especificado'}</div>
          </div>

          <div className="border-l border-slate-200 dark:border-slate-700 pl-2.5 min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              Coordenadas / Mapa
            </div>
            {companyInfo.coordinates ? (
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 truncate"
                title="Abrir ubicación en Google Maps"
              >
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{companyInfo.coordinates}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ) : (
              <span className="text-slate-400">Sin coordenadas</span>
            )}
          </div>
        </div>
      </div>
    </main>
  );
};
