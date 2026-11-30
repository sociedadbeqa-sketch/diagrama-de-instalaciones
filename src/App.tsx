import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { User } from 'firebase/auth';
import { collection, deleteDoc, doc, onSnapshot, setDoc } from 'firebase/firestore';

import { appId, auth, db } from './config/firebase';
import {
  BASE_CAGE_METERS,
  BASE_CAGE_PX,
  BASIC_SHAPES_CATALOG,
  CENTRAL_WALKWAY_PX,
  CONDUIT_PHASE_CONFIG,
  CONDUIT_TYPE_OPTIONS,
  ICON_TO_TYPE_MAP,
  INITIAL_COMPANY_INFO,
  INITIAL_PHASE_CONFIG,
  OUTER_WALKWAY_PX,
  INNER_WALKWAY_PX,
  SYMBOL_CATALOG,
  SYMBOL_PREFIX_MAP,
  TYPE_GENERIC_LABELS,
} from './config/constants';
import {
  ensureProyectorInCatalog,
  generateCagesFromModules,
  generateInitialCages,
  INITIAL_CONDUITS,
  INITIAL_MODULES,
  INITIAL_OBJECTS,
} from './data/initialPlanData';
import type {
  ActiveTool,
  AnnotationItem,
  BasicShapeTemplate,
  BatchSymbolForm,
  CablePhaseSummary,
  Cage,
  CatalogFormState,
  CompanyInfo,
  Conduit,
  ConduitMetrics,
  ModuleConfig,
  NewProjectFormState,
  PhaseConfigEntry,
  PlanObject,
  Point2D,
  SelectedKind,
  SymbolTemplate,
} from './types/plan';
import {
  buildCableSummaryByModule,
  buildConductorTotalsSummary,
  buildEquipmentSummary,
  buildGoogleMapsLink,
  buildLightsAndSocketsPowerSummary,
  calculateConduitMetrics as calcConduitMetricsCore,
  computeModuleBoundsMap,
  computeTrunkCoords,
  computeWalkwayLines,
  detectConduitModuleIdFromPoints,
  detectModuleIdAtPoint,
  getDirectCageModuleMatch,
  getModuleHeaderDimensions,
  resolveAllObjectModuleCodes,
  resolveCageModuleCode,
  resolveConduitModuleId,
  slugifyCenterFileName,
  slugifyId,
  snapYToModuleRow,
} from './utils/geometryAndMetrics';
import {
  buildInventorySummaryCsvRows,
  buildMaintenanceCsvRows,
  buildTechnicalSheetPreviewHtml,
  downloadCsvFile,
  generateSvgStringForExport,
} from './utils/exportHelpers';
import { TopHeader } from './components/layout/TopHeader';
import { LeftSidebar } from './components/layout/LeftSidebar';
import { RightInspector } from './components/layout/RightInspector';
import { PlanCanvas } from './components/canvas/PlanCanvas';
import type { CloudBlueprintRecord } from './components/modals/CloudProjectsModal';

const AddSymbolModal = lazy(() =>
  import('./components/modals/AddSymbolModal').then((m) => ({ default: m.AddSymbolModal }))
);
const NewProjectModal = lazy(() =>
  import('./components/modals/NewProjectModal').then((m) => ({ default: m.NewProjectModal }))
);
const CloudProjectsModal = lazy(() =>
  import('./components/modals/CloudProjectsModal').then((m) => ({ default: m.CloudProjectsModal }))
);
const PreviewSheetModal = lazy(() =>
  import('./components/modals/PreviewSheetModal').then((m) => ({ default: m.PreviewSheetModal }))
);
const InventorySummaryModal = lazy(() =>
  import('./components/modals/InventorySummaryModal').then((m) => ({
    default: m.InventorySummaryModal,
  }))
);
const CompanyConfigModal = lazy(() =>
  import('./components/modals/CompanyConfigModal').then((m) => ({ default: m.CompanyConfigModal }))
);

interface HistorySnapshot {
  modules: ModuleConfig[];
  cages: Cage[];
  objects: PlanObject[];
  conduits: Conduit[];
  annotations: AnnotationItem[];
  phaseConfigs: Record<string, PhaseConfigEntry>;
  trunkLabel: string;
  showTrunkLabel: boolean;
}

type LastActionState =
  | {
      kind: 'draw_conduit';
      phase: string;
      conduitType: string;
      cableSpec: string;
      dropMeters: number;
    }
  | {
      kind: 'place_object';
      template: SymbolTemplate;
    }
  | {
      kind: 'place_shape';
      shapeTemplate: BasicShapeTemplate;
    }
  | {
      kind: 'draw_cage';
      sizeMeters: number;
    };

type ClipboardState =
  | { kind: 'object'; data: PlanObject }
  | { kind: 'cage'; data: Cage }
  | { kind: 'conduit'; data: Conduit }
  | { kind: 'annotation'; data: AnnotationItem };

export default function App({ authUser }: { authUser: User }) {
  useEffect(() => {
    if (!document.getElementById('inter-font-injected')) {
      const link = document.createElement('link');
      link.id = 'inter-font-injected';
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap';
      document.head.appendChild(link);
    }
    document.body.style.fontFamily = "'Inter', system-ui, -apple-system, sans-serif";
    document.body.style.margin = '0';
  }, []);

  // ============================================================================
  // ESTADO PRINCIPAL DEL PLANO Y CONFIGURACIÓN
  // ============================================================================
  const [darkMode, setDarkMode] = useState(false);
  const [modules, setModules] = useState<ModuleConfig[]>(INITIAL_MODULES);
  const [cages, setCages] = useState<Cage[]>(generateInitialCages);
  const [objects, setObjects] = useState<PlanObject[]>(INITIAL_OBJECTS);
  const [conduits, setConduits] = useState<Conduit[]>(INITIAL_CONDUITS);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [phaseConfigs, setPhaseConfigs] = useState<Record<string, PhaseConfigEntry>>(INITIAL_PHASE_CONFIG);
  const [symbolCatalog, setSymbolCatalog] = useState<SymbolTemplate[]>(() => {
    try {
      const raw = localStorage.getItem('beqa_symbol_catalog_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return ensureProyectorInCatalog(parsed);
        }
      }
    } catch {
      // Ignore storage errors
    }
    return SYMBOL_CATALOG;
  });
  const [savedSymbolPresets, setSavedSymbolPresets] = useState<
    Record<string, Partial<BatchSymbolForm>>
  >(() => {
    try {
      const raw = localStorage.getItem('beqa_symbol_presets_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // Ignore storage errors
    }
    return {};
  });
  const [lastUsedSymbolType, setLastUsedSymbolType] = useState<string>(() => {
    try {
      return localStorage.getItem('beqa_last_symbol_type_v1') || 'luminaria';
    } catch {
      return 'luminaria';
    }
  });
  const [isEditingCatalog, setIsEditingCatalog] = useState(false);
  const [catalogForm, setCatalogForm] = useState<CatalogFormState>({
    editingIndex: null,
    label: '',
    spec: '',
    description: '',
    brand: '',
    icon: 'submersible',
    phase: 'fotoperiodo',
    power: 1000,
    rotation: 0,
    customColor: '',
  });

  const [lastAction, setLastAction] = useState<LastActionState | null>(null);

  const [showAddSymbolModal, setShowAddSymbolModal] = useState(false);
  const [batchSymbolForm, setBatchSymbolForm] = useState<BatchSymbolForm>({
    symbolType: 'luminaria',
    genericName: 'Luz Fotoperiodo',
    spec: 'Luz Fotoperiodo Sumergible 1000W 5000K',
    description: '',
    phase: 'fotoperiodo',
    power: 1000,
    brand: 'Aqualed',
    quantity: 4,
    rotation: 0,
    customColor: '',
    targetModuleId: 'MOD-200',
    saveInPalette: false,
  });

  useEffect(() => {
    try {
      localStorage.setItem('beqa_symbol_catalog_v1', JSON.stringify(symbolCatalog));
    } catch {
      // Ignore storage errors
    }
  }, [symbolCatalog]);

  useEffect(() => {
    try {
      localStorage.setItem('beqa_symbol_presets_v1', JSON.stringify(savedSymbolPresets));
    } catch {
      // Ignore storage errors
    }
  }, [savedSymbolPresets]);

  useEffect(() => {
    try {
      localStorage.setItem('beqa_last_symbol_type_v1', lastUsedSymbolType);
    } catch {
      // Ignore storage errors
    }
  }, [lastUsedSymbolType]);

  const [circuitEditorMode, setCircuitEditorMode] = useState<'create' | 'edit' | null>(null);
  const [circuitForm, setCircuitForm] = useState({
    key: '',
    label: '',
    color: '#7c3aed',
  });

  const [companyInfo, setCompanyInfo] = useState<CompanyInfo>(INITIAL_COMPANY_INFO);
  const [trunkLabel, setTrunkLabel] = useState('Plansa Módulo a Módulo 224m');
  const [showTrunkLabel, setShowTrunkLabel] = useState(true);
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const [lockCages, setLockCages] = useState(true);
  const [lockProjectors, setLockProjectors] = useState(false);
  const [lockZoom, setLockZoom] = useState(false);

  const [pastHistory, setPastHistory] = useState<HistorySnapshot[]>([]);
  const [futureHistory, setFutureHistory] = useState<HistorySnapshot[]>([]);

  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectForm, setNewProjectForm] = useState<NewProjectFormState>({
    projectName: '',
    projectDescription: '',
    clientName: '',
    centerName: '',
    coordinates: '',
    googleMapsUrl: '',
    clearExistingObjects: true,
    mod1Name: 'MÓDULO 200',
    mod1Rows: 2,
    mod1Cols: 6,
    mod1StartNumber: 201,
    mod1CageMeters: 30,
    hasMod2: true,
    mod2Name: 'MÓDULO 100',
    mod2Rows: 2,
    mod2Cols: 5,
    mod2StartNumber: 101,
    mod2CageMeters: 30,
  });

  // Vista (Pan & Zoom) y Herramientas
  const [zoom, setZoom] = useState(0.84);
  const [pan, setPan] = useState<Point2D>({ x: 24, y: 14 });
  const [snapToWalkway, setSnapToWalkway] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [activeTool, setActiveTool] = useState<ActiveTool>('select');
  const [placeTemplate, setPlaceTemplate] = useState<SymbolTemplate>(SYMBOL_CATALOG[0]);
  const [placeShapeTemplate, setPlaceShapeTemplate] = useState<BasicShapeTemplate>(BASIC_SHAPES_CATALOG[0]);
  const [selectedId, setSelectedId] = useState<string | null>('OBJ-02');
  const [selectedKind, setSelectedKind] = useState<SelectedKind>('object');

  // Canalizaciones
  const [conduitPhase, setConduitPhase] = useState('fase_r');
  const [conduitType, setConduitType] = useState('Ducto HDPE 32mm PN10');
  const [conduitCableSpec, setConduitCableSpec] = useState('Cable Submarino H07RN-F 3G4 mm²');
  const [conduitDropMeters, setConduitDropMeters] = useState(3);
  const [conduitOrthoMode, setConduitOrthoMode] = useState(true);
  const [conduitBranchAnchor, setConduitBranchAnchor] = useState<{
    sourceConduitId: string;
    parentDir: { dx: number; dy: number } | null;
    moduleId: string;
  } | null>(null);
  const [drawingPoints, setDrawingPoints] = useState<Point2D[]>([]);
  const [cursorSvgPos, setCursorSvgPos] = useState<Point2D | null>(null);

  // Nueva jaula
  const [newCageSizeMeters, setNewCageSizeMeters] = useState(30);
  const [newCageLabelInput, setNewCageLabelInput] = useState('');

  // Filtros
  const [filterPhase, setFilterPhase] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all');
  const [filterModule] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Modales y notificaciones
  const [showInventoryModal, setShowInventoryModal] = useState(false);
  const [showCompanyModal, setShowCompanyModal] = useState(false);
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [cloudModalSaveAsNew, setCloudModalSaveAsNew] = useState(false);
  const [toast, setToast] = useState<{ message: string; type: string } | null>(null);

  // Firebase
  const [fbUser, setFbUser] = useState<User | null>(null);
  const [cloudStatus, setCloudStatus] = useState(db ? 'connecting' : 'offline');
  const [savedBlueprints, setSavedBlueprints] = useState<CloudBlueprintRecord[]>([]);
  const [cloudSearchQuery, setCloudSearchQuery] = useState('');
  const [currentBlueprintId, setCurrentBlueprintId] = useState('plano-principal-engorda');
  const [blueprintNameInput, setBlueprintNameInput] = useState(INITIAL_COMPANY_INFO.centerName);
  const [isSavingCloud, setIsSavingCloud] = useState(false);

  // Paneles, Pantalla completa y Vista previa
  const [showLeftSidebar, setShowLeftSidebar] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );
  const [showRightSidebar, setShowRightSidebar] = useState(false);
  const [autoHideRightPanel, setAutoHideRightPanel] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Arrastre y portapapeles
  const [draggingObjId, setDraggingObjId] = useState<string | null>(null);
  const [draggingLeaderObjId, setDraggingLeaderObjId] = useState<string | null>(null);
  const [linkingObjectId, setLinkingObjectId] = useState<string | null>(null);
  const [draggingCageId, setDraggingCageId] = useState<string | null>(null);
  const [draggingModuleId, setDraggingModuleId] = useState<string | null>(null);
  const [draggingAnnotationId, setDraggingAnnotationId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<Point2D>({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [panStart, setPanStart] = useState<Point2D>({ x: 0, y: 0 });
  const [hoveredObj, setHoveredObj] = useState<PlanObject | null>(null);
  const [clipboardItem, setClipboardItem] = useState<ClipboardState | null>(null);

  const pinchRef = useRef({ active: false, initialDist: 0, initialZoom: 0.84 });
  const svgRef = useRef<SVGSVGElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const signatureInputRef = useRef<HTMLInputElement | null>(null);
  const appContainerRef = useRef<HTMLDivElement | null>(null);

  const notify = (message: string, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3400);
  };

  // ============================================================================
  // HISTORIAL DESHACER / REHACER
  // ============================================================================
  const cloneStateSnapshot = (): HistorySnapshot => ({
    modules: JSON.parse(JSON.stringify(modules)),
    cages: JSON.parse(JSON.stringify(cages)),
    objects: JSON.parse(JSON.stringify(objects)),
    conduits: JSON.parse(JSON.stringify(conduits)),
    annotations: JSON.parse(JSON.stringify(annotations)),
    phaseConfigs: JSON.parse(JSON.stringify(phaseConfigs)),
    trunkLabel,
    showTrunkLabel,
  });

  const pushHistory = () => {
    const snap = cloneStateSnapshot();
    setPastHistory((prev) => [...prev.slice(-39), snap]);
    setFutureHistory([]);
  };

  const handleUndo = () => {
    if (pastHistory.length === 0) {
      notify('No hay acciones anteriores para deshacer', 'info');
      return;
    }
    const previous = pastHistory[pastHistory.length - 1];
    const currentSnap = cloneStateSnapshot();
    setFutureHistory((prev) => [...prev, currentSnap]);
    setPastHistory((prev) => prev.slice(0, -1));

    setHoveredObj(null);
    setModules(previous.modules);
    setCages(previous.cages);
    setObjects(previous.objects);
    setConduits(previous.conduits);
    if (Array.isArray(previous.annotations)) setAnnotations(previous.annotations);
    if (previous.phaseConfigs) setPhaseConfigs(previous.phaseConfigs);
    setTrunkLabel(previous.trunkLabel);
    setShowTrunkLabel(previous.showTrunkLabel);
    notify('Última acción deshecha (Ctrl+Z)', 'info');
  };

  const handleRedo = () => {
    if (futureHistory.length === 0) {
      notify('No hay acciones para rehacer', 'info');
      return;
    }
    const next = futureHistory[futureHistory.length - 1];
    const currentSnap = cloneStateSnapshot();
    setPastHistory((prev) => [...prev, currentSnap]);
    setFutureHistory((prev) => prev.slice(0, -1));

    setHoveredObj(null);
    setModules(next.modules);
    setCages(next.cages);
    setObjects(next.objects);
    setConduits(next.conduits);
    if (Array.isArray(next.annotations)) setAnnotations(next.annotations);
    if (next.phaseConfigs) setPhaseConfigs(next.phaseConfigs);
    setTrunkLabel(next.trunkLabel);
    setShowTrunkLabel(next.showTrunkLabel);
    notify('Acción rehacha (Ctrl+Y)', 'info');
  };

  // ============================================================================
  // MÉTRICAS GEOMÉTRICAS Y RESÚMENES DERIVADOS
  // ============================================================================
  const activeHoveredObj = useMemo(() => {
    if (!hoveredObj) return null;
    return objects.find((o) => o.id === hoveredObj.id) || null;
  }, [hoveredObj, objects]);

  const moduleBoundsMap = useMemo(() => computeModuleBoundsMap(modules, cages), [modules, cages]);

  const objectModuleMap = useMemo(
    () => resolveAllObjectModuleCodes(objects, cages, modules, moduleBoundsMap),
    [objects, cages, modules, moduleBoundsMap]
  );

  const getObjectCurrentModuleId = (obj: PlanObject | null | undefined): string => {
    if (!obj) return modules[0]?.id || 'MOD-200';
    return (
      objectModuleMap.get(obj.id) ||
      getDirectCageModuleMatch(
        obj.leaderTarget?.x ?? obj.x,
        obj.leaderTarget?.y ?? obj.y,
        cages,
        modules,
        moduleBoundsMap
      ).moduleId
    );
  };

  const detectModuleId = (x: number, y?: number): string =>
    detectModuleIdAtPoint(x, y, cages, modules, objects, moduleBoundsMap);

  const calculateConduitMetrics = (conduit: Pick<Conduit, 'points' | 'dropMeters'>): ConduitMetrics =>
    calcConduitMetricsCore(conduit, moduleBoundsMap, cages);

  const conduitModuleMap = useMemo(() => {
    const map = new Map<string, string>();
    conduits.forEach((c) => {
      map.set(c.id, resolveConduitModuleId(c, cages, modules, moduleBoundsMap));
    });
    return map;
  }, [conduits, cages, modules, moduleBoundsMap]);

  const getConduitCurrentModuleId = (conduit: Conduit | null | undefined): string => {
    if (!conduit) return modules[0]?.id || 'MOD-200';
    return (
      conduitModuleMap.get(conduit.id) ||
      resolveConduitModuleId(conduit, cages, modules, moduleBoundsMap)
    );
  };

  const cableSummaryByModule = useMemo(
    () => buildCableSummaryByModule(conduits, modules, cages, conduitModuleMap, moduleBoundsMap),
    [conduits, modules, cages, conduitModuleMap, moduleBoundsMap]
  );

  const cableSummaryByPhase = useMemo<CablePhaseSummary[]>(() => {
    const flat: CablePhaseSummary[] = [];
    cableSummaryByModule.forEach((modGroup) => {
      modGroup.phases.forEach((p) => {
        if (p.phase === 'fase_r' || p.phase === 'fase_s' || p.phase === 'fase_t' || p.count > 0) {
          flat.push(p);
        }
      });
    });
    return flat;
  }, [cableSummaryByModule]);

  const totalCableMeters = useMemo(
    () =>
      Number(
        cableSummaryByModule.reduce((acc, item) => acc + item.totalMeters, 0).toFixed(1)
      ),
    [cableSummaryByModule]
  );

  const walkwayLines = useMemo(() => computeWalkwayLines(moduleBoundsMap), [moduleBoundsMap]);
  const trunkCoords = useMemo(
    () => computeTrunkCoords(modules, moduleBoundsMap),
    [modules, moduleBoundsMap]
  );

  const summarizedEquipment = useMemo(
    () =>
      buildEquipmentSummary(objects, objectModuleMap, phaseConfigs, cages, modules, moduleBoundsMap),
    [objects, objectModuleMap, phaseConfigs, cages, modules, moduleBoundsMap]
  );

  const filteredObjects = useMemo(() => {
    return objects.filter((obj) => {
      if (filterPhase !== 'all' && obj.phase !== filterPhase) return false;
      if (filterStatus !== 'all' && obj.status !== filterStatus) return false;
      if (filterModule !== 'all' && getObjectCurrentModuleId(obj) !== filterModule) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchTag = obj.tag.toLowerCase().includes(q);
        const matchSpec = obj.spec.toLowerCase().includes(q);
        const matchBrand = (obj.brand || '').toLowerCase().includes(q);
        const matchLoc = (obj.locationLabel || '').toLowerCase().includes(q);
        if (!matchTag && !matchSpec && !matchBrand && !matchLoc) return false;
      }
      return true;
    });
  }, [objects, filterPhase, filterStatus, filterModule, searchQuery, objectModuleMap]);

  const metrics = useMemo(() => {
    const totalPower = objects.reduce(
      (sum, o) => (o.type === 'tablero' ? sum : sum + (Number(o.power) || 0)),
      0
    );
    const suppliedPower = objects.reduce(
      (sum, o) => (o.type === 'tablero' ? sum + (Number(o.power) || 0) : sum),
      0
    );
    const activeCages = cages.filter((c) => c.photoperiodActive).length;
    const alertCount = objects.filter((o) => o.status !== 'operativo').length;
    return {
      totalPower,
      totalPowerKw: (totalPower / 1000).toFixed(2),
      suppliedPower,
      suppliedPowerKw: (suppliedPower / 1000).toFixed(2),
      activeCages,
      alertCount,
    };
  }, [objects, cages]);

  const conductorTotals = useMemo(
    () =>
      buildConductorTotalsSummary(
        conduits,
        modules,
        calculateConduitMetrics,
        getConduitCurrentModuleId
      ),
    [conduits, modules, moduleBoundsMap, cages, conduitModuleMap]
  );

  const lightsAndSocketsPower = useMemo(
    () =>
      buildLightsAndSocketsPowerSummary(
        objects,
        cages,
        modules,
        moduleBoundsMap,
        objectModuleMap
      ),
    [objects, cages, modules, moduleBoundsMap, objectModuleMap]
  );

  const selectedObject = useMemo(
    () => (selectedKind === 'object' ? objects.find((o) => o.id === selectedId) || null : null),
    [objects, selectedId, selectedKind]
  );
  const selectedCage = useMemo(
    () => (selectedKind === 'cage' ? cages.find((c) => c.id === selectedId) || null : null),
    [cages, selectedId, selectedKind]
  );
  const selectedModule = useMemo(
    () => (selectedKind === 'module' ? modules.find((m) => m.id === selectedModuleId) || null : null),
    [modules, selectedModuleId, selectedKind]
  );
  const selectedConduit = useMemo(
    () => (selectedKind === 'conduit' ? conduits.find((c) => c.id === selectedId) || null : null),
    [conduits, selectedId, selectedKind]
  );
  const selectedAnnotation = useMemo(
    () =>
      selectedKind === 'annotation'
        ? annotations.find((a) => a.id === selectedId) || null
        : null,
    [annotations, selectedId, selectedKind]
  );
  const linkingObject = useMemo(
    () => (linkingObjectId ? objects.find((o) => o.id === linkingObjectId) || null : null),
    [objects, linkingObjectId]
  );

  const activeConduitPhaseSummary = useMemo(() => {
    const phaseKey = CONDUIT_PHASE_CONFIG[conduitPhase] ? conduitPhase : 'fase_r';
    const phaseCfg = CONDUIT_PHASE_CONFIG[phaseKey] || CONDUIT_PHASE_CONFIG.fase_r;

    let moduleId = '';
    if (activeTool === 'draw_conduit' && drawingPoints.length > 0) {
      moduleId =
        conduitBranchAnchor?.moduleId ||
        detectConduitModuleIdFromPoints(drawingPoints, cages, modules, moduleBoundsMap);
    } else if (selectedConduit) {
      moduleId = getConduitCurrentModuleId(selectedConduit);
    } else if (selectedObject) {
      moduleId = getObjectCurrentModuleId(selectedObject);
    } else if (selectedCage?.moduleId) {
      moduleId = selectedCage.moduleId;
    } else if (selectedModule?.id) {
      moduleId = selectedModule.id;
    } else {
      const latestPhaseConduit = [...conduits]
        .reverse()
        .find((c) => (CONDUIT_PHASE_CONFIG[c.phase] ? c.phase : 'fase_r') === phaseKey);
      if (latestPhaseConduit) {
        moduleId = getConduitCurrentModuleId(latestPhaseConduit);
      } else {
        moduleId = cableSummaryByModule[0]?.moduleId || modules[0]?.id || 'MOD-100';
      }
    }

    const modBucket = cableSummaryByModule.find((m) => m.moduleId === moduleId);
    const phaseBucket = modBucket?.phases?.find((p) => p.phase === phaseKey);
    let totalMeters = Number(phaseBucket?.totalMeters || 0);

    if (activeTool === 'draw_conduit' && drawingPoints.length >= 2) {
      const liveMetrics = calculateConduitMetrics({
        points: drawingPoints,
        dropMeters: Number(conduitDropMeters) || 0,
      });
      totalMeters = Number((totalMeters + (Number(liveMetrics?.totalMeters) || 0)).toFixed(1));
    }

    const shortCode = String(phaseCfg.short || phaseKey).split(' ')[0] || 'R';
    return {
      moduleId,
      phaseKey,
      phaseLabel: phaseCfg.label || phaseKey,
      shortCode,
      totalMeters: Number(totalMeters.toFixed(1)),
    };
  }, [
    conduitPhase,
    activeTool,
    drawingPoints,
    conduitBranchAnchor,
    cages,
    modules,
    moduleBoundsMap,
    selectedConduit,
    selectedObject,
    selectedCage,
    selectedModule,
    conduits,
    cableSummaryByModule,
    conduitDropMeters,
    conduitModuleMap,
    objectModuleMap,
  ]);

  const filteredBlueprints = useMemo(() => {
    const q = cloudSearchQuery.trim().toLowerCase();
    if (!q) return savedBlueprints;
    return savedBlueprints.filter(
      (bp) =>
        (bp.title || '').toLowerCase().includes(q) ||
        (bp.projectName || '').toLowerCase().includes(q) ||
        (bp.clientName || '').toLowerCase().includes(q) ||
        (bp.companyInfo?.centerName || '').toLowerCase().includes(q) ||
        String(bp.companyName || '').toLowerCase().includes(q) ||
        (bp.id || '').toLowerCase().includes(q)
    );
  }, [savedBlueprints, cloudSearchQuery]);

  // ============================================================================
  // FIREBASE AUTH & CLOUD FIRESTORE SYNC
  // ============================================================================
  // La sesión la gestiona AccessGate (Google o correo y contraseña, solo usuarios autorizados).
  useEffect(() => {
    if (!auth) {
      setCloudStatus('offline');
      return;
    }
    setFbUser(authUser);
    setCloudStatus('connected');
  }, [authUser]);

  useEffect(() => {
    if (!db || !fbUser) return;
    const planosRef = collection(db, 'artifacts', appId, 'public', 'data', 'planos_centro_engorda');
    const unsub = onSnapshot(
      planosRef,
      (snapshot) => {
        const list: CloudBlueprintRecord[] = [];
        snapshot.forEach((docSnap) => {
          list.push({ id: docSnap.id, ...docSnap.data() } as CloudBlueprintRecord);
        });
        list.sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
        setSavedBlueprints(list);
        setCloudStatus('connected');
      },
      (error) => {
        console.error('Error escuchando planos en Firestore:', error);
        setCloudStatus('error');
      }
    );
    return () => unsub();
  }, [fbUser]);

  const handleSaveToCloud = async (
    customId: string | null = null,
    customTitle: string | null = null,
    overrideData: {
      companyInfo?: CompanyInfo;
      objects?: PlanObject[];
      conduits?: Conduit[];
      annotations?: AnnotationItem[];
      cages?: Cage[];
      modules?: ModuleConfig[];
      phaseConfigs?: Record<string, PhaseConfigEntry>;
      symbolCatalog?: SymbolTemplate[];
    } | null = null
  ) => {
    if (!db || !fbUser) {
      notify('Base de datos en la nube no disponible en este entorno', 'warn');
      return;
    }
    setIsSavingCloud(true);
    try {
      const infoToUse = overrideData?.companyInfo || companyInfo;
      const rawObjects = overrideData?.objects || objects;
      const rawCages = overrideData?.cages || cages;
      const modulesToUse = overrideData?.modules || modules;
      const cagesToUse = rawCages.map((c) => ({
        ...c,
        moduleId: resolveCageModuleCode(c, modulesToUse),
      }));
      const boundsToUse = computeModuleBoundsMap(modulesToUse, cagesToUse);
      const resolvedModMap = resolveAllObjectModuleCodes(
        rawObjects,
        cagesToUse,
        modulesToUse,
        boundsToUse
      );
      const objectsToUse = rawObjects.map((o) => ({
        ...o,
        moduleId:
          resolvedModMap.get(o.id) ||
          getDirectCageModuleMatch(
            o.leaderTarget?.x ?? o.x,
            o.leaderTarget?.y ?? o.y,
            cagesToUse,
            modulesToUse,
            boundsToUse
          ).moduleId,
      }));
      const rawConduits = overrideData?.conduits || conduits;
      const conduitsToUse = rawConduits.map((c) => ({
        ...c,
        moduleId:
          c.manualModule && c.moduleId
            ? c.moduleId
            : resolveConduitModuleId(c, cagesToUse, modulesToUse, boundsToUse),
      }));

      if (!overrideData) {
        setCages(cagesToUse);
        setObjects(objectsToUse);
        setConduits(conduitsToUse);
      }

      const annotationsToUse = overrideData?.annotations || annotations;
      const catalogToUse = overrideData?.symbolCatalog || symbolCatalog;
      const phasesToUse = overrideData?.phaseConfigs || phaseConfigs;

      const targetId = (customId || currentBlueprintId || `plano-${Date.now()}`)
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-_]/g, '-');
      const targetTitle = (
        customTitle ||
        infoToUse.centerName ||
        infoToUse.projectName ||
        blueprintNameInput ||
        'Plano Centro de Engorda'
      ).trim();

      const infoPayload: CompanyInfo = customTitle
        ? { ...infoToUse, centerName: targetTitle }
        : infoToUse;

      const docRef = doc(db, 'artifacts', appId, 'public', 'data', 'planos_centro_engorda', targetId);
      const payload = {
        title: targetTitle,
        projectName: infoPayload.projectName || targetTitle,
        clientName: infoPayload.clientName || '',
        centerName: infoPayload.centerName || targetTitle,
        coordinates: infoPayload.coordinates || '',
        updatedAt: new Date().toISOString(),
        updatedBy: infoPayload.responsibleName || 'Usuario Técnico',
        companyName: infoPayload.companyName || 'SERVICIOS BEQA SPA',
        totalObjects: objectsToUse.length,
        totalCages: cagesToUse.length,
        modules: modulesToUse,
        cages: cagesToUse,
        objects: objectsToUse,
        conduits: conduitsToUse,
        annotations: annotationsToUse,
        phaseConfigs: phasesToUse,
        symbolCatalog: catalogToUse,
        trunkLabel,
        showTrunkLabel,
        companyInfo: infoPayload,
      };
      const cleanPayload = JSON.parse(JSON.stringify(payload));
      await setDoc(docRef, cleanPayload);
      if (!overrideData && customTitle) {
        setCompanyInfo((prev) => ({ ...prev, centerName: targetTitle }));
      }
      setCurrentBlueprintId(targetId);
      setBlueprintNameInput(targetTitle);
      notify(`Proyecto "${targetTitle}" guardado en la nube correctamente`, 'success');
    } catch (err) {
      console.error('Error guardando en Firestore:', err);
      notify('Error al guardar en la nube. Verifica permisos de Firestore.', 'warn');
    } finally {
      setIsSavingCloud(false);
    }
  };

  const handleLoadFromCloud = (bp: CloudBlueprintRecord) => {
    if (!bp) return;
    pushHistory();
    setHoveredObj(null);
    if (Array.isArray(bp.modules)) setModules(bp.modules as ModuleConfig[]);
    if (Array.isArray(bp.cages)) setCages(bp.cages as Cage[]);
    if (Array.isArray(bp.objects)) setObjects(bp.objects as PlanObject[]);
    if (Array.isArray(bp.conduits)) setConduits(bp.conduits as Conduit[]);
    if (Array.isArray(bp.annotations)) setAnnotations(bp.annotations as AnnotationItem[]);
    else setAnnotations([]);
    if (bp.phaseConfigs && typeof bp.phaseConfigs === 'object') {
      setPhaseConfigs((prev) => ({ ...prev, ...(bp.phaseConfigs as Record<string, PhaseConfigEntry>) }));
    }
    if (Array.isArray(bp.symbolCatalog) && bp.symbolCatalog.length > 0) {
      const normalizedCatalog = ensureProyectorInCatalog(bp.symbolCatalog as SymbolTemplate[]);
      setSymbolCatalog(normalizedCatalog);
      setPlaceTemplate(normalizedCatalog[0]);
    }
    if (typeof bp.trunkLabel === 'string') setTrunkLabel(bp.trunkLabel);
    if (typeof bp.showTrunkLabel === 'boolean') setShowTrunkLabel(bp.showTrunkLabel);
    if (bp.companyInfo) {
      const incomingInfo = bp.companyInfo as Partial<CompanyInfo>;
      setCompanyInfo((prev) => ({
        ...INITIAL_COMPANY_INFO,
        ...prev,
        ...incomingInfo,
        technicalNote:
          incomingInfo.technicalNote !== undefined
            ? incomingInfo.technicalNote
            : INITIAL_COMPANY_INFO.technicalNote,
      }));
    }
    setCurrentBlueprintId(bp.id);
    setBlueprintNameInput(bp.companyInfo?.centerName || bp.title || bp.id);
    setSelectedId(null);
    setSelectedKind(null);
    setShowCloudModal(false);
    notify(`Proyecto "${bp.title || bp.id}" cargado desde la nube`, 'success');
  };

  const handleDeleteFromCloud = async (bpId: string, bpTitle: string) => {
    if (!db || !fbUser) return;
    try {
      await deleteDoc(doc(db, 'artifacts', appId, 'public', 'data', 'planos_centro_engorda', bpId));
      notify(`Proyecto "${bpTitle}" eliminado de la nube`, 'info');
    } catch (err) {
      console.error('Error eliminando plano:', err);
      notify('No se pudo eliminar el proyecto de la nube', 'warn');
    }
  };

  // ============================================================================
  // PANTALLA COMPLETA
  // ============================================================================
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        if (appContainerRef.current?.requestFullscreen) {
          await appContainerRef.current.requestFullscreen();
        } else {
          setIsFullscreen(true);
        }
      } else {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        }
        setIsFullscreen(false);
      }
    } catch {
      setIsFullscreen((prev) => !prev);
    }
  };

  // ============================================================================
  // MODAL AGREGAR SÍMBOLOS Y CATÁLOGO
  // ============================================================================
  const buildDefaultSymbolSpec = (
    symType: string,
    label: string,
    power: number,
    amperage?: string,
    ipGrade?: string,
    luxThreshold?: string,
    controlledCircuit?: string,
    modShort = '200'
  ) =>
    symType === 'luminaria'
      ? `Luz Fotoperiodo Sumergible ${power || 1000}W 5000K`
      : symType === 'proyector_led'
      ? `Proyector LED Exterior IP66 ${power || 400}W`
      : symType === 'enchufe_220v'
      ? `Toma Industrial CEE 220V ${amperage || '16A'} 2P+T ${ipGrade || 'IP67'}`
      : symType === 'fotocelda'
      ? `Fotocelda Crepuscular ${luxThreshold || '15 Lux'} (${controlledCircuit || `Módulo ${modShort}`})`
      : symType === 'ponton'
      ? 'Pontón Flotante'
      : `${label} (${power}W)`;

  const openAddSymbolModal = (presetItem: SymbolTemplate | null = null) => {
    const defaultMod = modules[0]?.id || 'MOD-200';
    if (presetItem) {
      const symType = presetItem.type || 'luminaria';
      const saved = savedSymbolPresets[symType] || {};
      const defaultSpec = buildDefaultSymbolSpec(
        symType,
        presetItem.label,
        Number(presetItem.power) || 0,
        presetItem.amperage,
        presetItem.ipGrade,
        presetItem.luxThreshold,
        presetItem.controlledCircuit
      );

      setBatchSymbolForm({
        symbolType: symType,
        genericName:
          presetItem.genericName ||
          saved.genericName ||
          TYPE_GENERIC_LABELS[symType] ||
          presetItem.label ||
          'Componente Eléctrico',
        spec: presetItem.spec || saved.spec || defaultSpec,
        description: presetItem.description ?? saved.description ?? '',
        phase: presetItem.phase || saved.phase || 'fotoperiodo',
        power: presetItem.power !== undefined ? Number(presetItem.power) : Number(saved.power) || 0,
        brand: presetItem.brand || saved.brand || 'Genérico',
        quantity: saved.quantity || 4,
        rotation:
          presetItem.rotation ??
          saved.rotation ??
          (symType === 'proyector_led' ? 180 : 0),
        customColor: presetItem.customColor ?? saved.customColor ?? '',
        targetModuleId:
          saved.targetModuleId && modules.some((m) => m.id === saved.targetModuleId)
            ? saved.targetModuleId
            : defaultMod,
        saveInPalette: saved.saveInPalette ?? false,
      });
      setShowAddSymbolModal(true);
      return;
    }

    const activeType = lastUsedSymbolType || 'luminaria';
    const baseItem = symbolCatalog.find((s) => s.type === activeType) || symbolCatalog[0];
    const symType = baseItem?.type || activeType;
    const saved = savedSymbolPresets[symType] || {};
    const defaultSpec = buildDefaultSymbolSpec(
      symType,
      baseItem?.label || TYPE_GENERIC_LABELS[symType] || 'Equipo',
      Number(saved.power ?? baseItem?.power ?? 0)
    );

    setBatchSymbolForm({
      symbolType: symType,
      genericName:
        saved.genericName ||
        baseItem?.genericName ||
        TYPE_GENERIC_LABELS[symType] ||
        baseItem?.label ||
        'Componente Eléctrico',
      spec: saved.spec || baseItem?.spec || defaultSpec,
      description: saved.description ?? baseItem?.description ?? '',
      phase: saved.phase || baseItem?.phase || 'fotoperiodo',
      power:
        saved.power !== undefined
          ? Number(saved.power)
          : Number(baseItem?.power) || 0,
      brand: saved.brand || baseItem?.brand || 'Aqualed',
      quantity: saved.quantity || 4,
      rotation:
        saved.rotation ??
        baseItem?.rotation ??
        (symType === 'proyector_led' ? 180 : 0),
      customColor: saved.customColor ?? baseItem?.customColor ?? '',
      targetModuleId:
        saved.targetModuleId && modules.some((m) => m.id === saved.targetModuleId)
          ? saved.targetModuleId
          : defaultMod,
      saveInPalette: saved.saveInPalette ?? false,
    });
    setShowAddSymbolModal(true);
  };

  const handleBatchSymbolTypeChange = (newType: string) => {
    const saved = savedSymbolPresets[newType];
    const templateMatch = symbolCatalog.find((s) => s.type === newType) || symbolCatalog[0];
    const genericLabel =
      saved?.genericName ||
      templateMatch?.genericName ||
      TYPE_GENERIC_LABELS[newType] ||
      templateMatch?.label ||
      'Componente Eléctrico';
    const resolvedPower =
      saved?.power !== undefined
        ? Number(saved.power)
        : Number(templateMatch?.power ?? 0);
    const defaultSpec = buildDefaultSymbolSpec(
      newType,
      genericLabel,
      resolvedPower,
      templateMatch?.amperage,
      templateMatch?.ipGrade,
      templateMatch?.luxThreshold,
      templateMatch?.controlledCircuit
    );

    setBatchSymbolForm((prev) => ({
      ...prev,
      symbolType: newType,
      genericName: genericLabel,
      spec: saved?.spec || templateMatch?.spec || defaultSpec,
      description: saved?.description ?? templateMatch?.description ?? '',
      phase: saved?.phase || templateMatch?.phase || prev.phase,
      power: resolvedPower,
      brand: saved?.brand || templateMatch?.brand || prev.brand,
      rotation:
        saved?.rotation ??
        templateMatch?.rotation ??
        (newType === 'proyector_led' ? 180 : 0),
      customColor: saved?.customColor ?? templateMatch?.customColor ?? '',
      targetModuleId:
        saved?.targetModuleId && modules.some((m) => m.id === saved.targetModuleId)
          ? saved.targetModuleId
          : prev.targetModuleId,
      quantity: saved?.quantity ?? prev.quantity,
    }));
  };

  const handleInsertBatchSymbols = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.min(200, Math.max(1, Math.floor(Number(batchSymbolForm.quantity) || 1)));
    const symType = batchSymbolForm.symbolType || 'luminaria';
    const templateMatch = symbolCatalog.find((s) => s.type === symType) || symbolCatalog[0];
    const iconName =
      symType === 'luminaria'
        ? 'submersible'
        : symType === 'proyector_led'
        ? 'sun'
        : symType === 'ponton'
        ? 'ponton'
        : templateMatch?.icon || 'zap';

    const prefix = SYMBOL_PREFIX_MAP[symType] || symType.slice(0, 3).toUpperCase();
    const targetMod = modules.find((m) => m.id === batchSymbolForm.targetModuleId) || modules[0];
    const modId = targetMod?.id || 'MOD-200';
    const modShort = modId.replace(/[^0-9]/g, '') || '200';
    const existingCount = objects.filter((o) => o.type === symType).length;

    const modCages = cages.filter((c) => c.moduleId === modId);
    let startX = 180;
    let startY = 284;
    let stepX = 64;
    const stepY = 56;
    let maxCols = 8;

    if (modCages.length > 0) {
      const minX = Math.min(...modCages.map((c) => c.x));
      const minY = Math.min(...modCages.map((c) => c.y));
      const cageSize = Number(modCages[0].size) || BASE_CAGE_PX;
      startX = minX + Math.round(cageSize / 2);
      startY = minY + cageSize + Math.round(CENTRAL_WALKWAY_PX / 2);
      stepX = cageSize + INNER_WALKWAY_PX;
      maxCols = Math.max(1, new Set(modCages.map((c) => c.x)).size);
    }

    pushHistory();

    const cleanSpec =
      batchSymbolForm.spec.trim() ||
      `${batchSymbolForm.genericName || TYPE_GENERIC_LABELS[symType] || 'Equipo'} (${Number(batchSymbolForm.power) || 0}W)`;
    const cleanBrand = batchSymbolForm.brand.trim() || 'Genérico';
    const cleanGeneric =
      batchSymbolForm.genericName.trim() ||
      TYPE_GENERIC_LABELS[symType] ||
      'Componente Eléctrico';
    const cleanNotes = (batchSymbolForm.description || '').trim();
    const finalDescription = cleanNotes || `${cleanSpec} · Marca: ${cleanBrand}.`;

    const newItems: PlanObject[] = [];
    for (let i = 0; i < qty; i++) {
      const seq = existingCount + i + 1;
      const col = i % maxCols;
      const row = Math.floor(i / maxCols);
      const posX = Math.round(startX + col * stepX);
      const posY = Math.round(startY + row * stepY);

      newItems.push({
        id: `OBJ-${Date.now()}-${i}-${Math.floor(Math.random() * 1000)}`,
        tag: `${prefix}-${modShort}-${String(seq).padStart(2, '0')}`,
        genericName: cleanGeneric,
        brand: cleanBrand,
        type: symType,
        icon: iconName,
        phase: batchSymbolForm.phase,
        power: Number(batchSymbolForm.power) || 0,
        rotation: Number(batchSymbolForm.rotation) || 0,
        flipX: false,
        flipY: false,
        customColor: batchSymbolForm.customColor || '',
        ...(symType === 'enchufe_220v' ? { amperage: '16A', ipGrade: 'IP67' } : {}),
        ...(symType === 'fotocelda'
          ? { luxThreshold: '15 Lux', controlledCircuit: `Contactor Módulo ${modShort}` }
          : {}),
        spec: cleanSpec,
        status: 'operativo',
        x: posX,
        y: posY,
        moduleId: modId,
        locationLabel: `Pasillo ${targetMod?.name || modId}`,
        description: finalDescription,
        lastInspection: new Date().toISOString().slice(0, 10),
      });
    }

    setObjects((prev) => [...prev, ...newItems]);

    const savedSnapshot: Partial<BatchSymbolForm> = {
      symbolType: symType,
      genericName: cleanGeneric,
      spec: cleanSpec,
      description: cleanNotes,
      phase: batchSymbolForm.phase,
      power: Number(batchSymbolForm.power) || 0,
      brand: cleanBrand,
      quantity: qty,
      rotation: Number(batchSymbolForm.rotation) || 0,
      customColor: batchSymbolForm.customColor || '',
      targetModuleId: modId,
      saveInPalette: batchSymbolForm.saveInPalette,
    };
    setSavedSymbolPresets((prev) => ({
      ...prev,
      [symType]: savedSnapshot,
    }));
    setLastUsedSymbolType(symType);

    const createdTemplate: SymbolTemplate = {
      type: symType,
      label: cleanSpec || cleanGeneric,
      genericName: cleanGeneric,
      spec: cleanSpec,
      description: cleanNotes,
      brand: cleanBrand,
      icon: iconName,
      phase: batchSymbolForm.phase,
      power: Number(batchSymbolForm.power) || 0,
      rotation: Number(batchSymbolForm.rotation) || 0,
      customColor: batchSymbolForm.customColor || '',
    };
    setPlaceTemplate(createdTemplate);
    setLastAction({ kind: 'place_object', template: createdTemplate });

    if (batchSymbolForm.saveInPalette) {
      setSymbolCatalog((prev) => {
        const existingIdx = prev.findIndex(
          (item) =>
            item.type === createdTemplate.type &&
            item.label.toLowerCase() === createdTemplate.label.toLowerCase()
        );
        if (existingIdx >= 0) {
          return prev.map((item, idx) => (idx === existingIdx ? createdTemplate : item));
        }
        return [...prev, createdTemplate];
      });
    }

    if (newItems.length > 0) {
      setSelectedId(newItems[0].id);
      setSelectedKind('object');
    }

    setShowAddSymbolModal(false);
    notify(
      qty === 1
        ? `1 símbolo "${newItems[0].tag}" insertado (Enter para repetir)`
        : `${qty} símbolos "${cleanGeneric}" (${cleanBrand}) insertados (Enter para agregar más)`,
      'success'
    );
  };

  const handleSaveCircuitType = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = circuitForm.label.trim();
    if (!cleanName) {
      notify('Ingresa un nombre para el tipo de circuito', 'warn');
      return;
    }

    pushHistory();

    if (circuitEditorMode === 'edit' && circuitForm.key && phaseConfigs[circuitForm.key]) {
      setPhaseConfigs((prev) => ({
        ...prev,
        [circuitForm.key]: {
          label: cleanName,
          color: circuitForm.color || prev[circuitForm.key].color,
        },
      }));
      notify(`Circuito "${cleanName}" actualizado`, 'success');
    } else {
      const slug = cleanName
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      const newKey = phaseConfigs[slug]
        ? `${slug}_${Date.now().toString().slice(-4)}`
        : slug || `circuito_${Date.now()}`;

      setPhaseConfigs((prev) => ({
        ...prev,
        [newKey]: {
          label: cleanName,
          color: circuitForm.color || '#7c3aed',
        },
      }));

      if (selectedObject) {
        updateSelectedObject('phase', newKey);
      } else if (isEditingCatalog) {
        setCatalogForm((prev) => ({ ...prev, phase: newKey }));
      }
      notify(`Nuevo circuito "${cleanName}" creado`, 'success');
    }

    setCircuitEditorMode(null);
  };

  const handleSaveCatalogSymbol = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanLabel = catalogForm.label.trim();
    if (!cleanLabel) {
      notify('Ingresa un nombre para el símbolo', 'warn');
      return;
    }

    const mappedType = ICON_TO_TYPE_MAP[catalogForm.icon] || 'tablero';
    const cleanBrand = (catalogForm.brand || '').trim() || 'Genérico';
    const cleanSpec = (catalogForm.spec || '').trim();
    const cleanDesc = (catalogForm.description || '').trim();
    const newItem: SymbolTemplate = {
      type: mappedType,
      label: cleanLabel,
      genericName: TYPE_GENERIC_LABELS[mappedType] || cleanLabel,
      spec: cleanSpec || cleanLabel,
      description: cleanDesc,
      brand: cleanBrand,
      icon: catalogForm.icon,
      phase: catalogForm.phase,
      power: Number(catalogForm.power) || 0,
      rotation: Number(catalogForm.rotation) || 0,
      customColor: catalogForm.customColor || '',
      ...(mappedType === 'enchufe_220v' ? { amperage: '16A', ipGrade: 'IP67' } : {}),
      ...(mappedType === 'fotocelda' ? { luxThreshold: '15 Lux' } : {}),
    };

    setSavedSymbolPresets((prev) => ({
      ...prev,
      [mappedType]: {
        symbolType: mappedType,
        genericName: newItem.genericName,
        spec: newItem.spec,
        description: newItem.description,
        brand: cleanBrand,
        phase: newItem.phase,
        power: newItem.power,
        rotation: newItem.rotation,
        customColor: newItem.customColor,
      },
    }));

    if (catalogForm.editingIndex !== null && symbolCatalog[catalogForm.editingIndex]) {
      const updated = symbolCatalog.map((item, idx) =>
        idx === catalogForm.editingIndex ? newItem : item
      );
      setSymbolCatalog(updated);
      setPlaceTemplate(newItem);
      notify(`Símbolo "${cleanLabel}" actualizado en la paleta`, 'success');
    } else {
      const updated = [...symbolCatalog, newItem];
      setSymbolCatalog(updated);
      setPlaceTemplate(newItem);
      setActiveTool('place');
      notify(`Nuevo símbolo "${cleanLabel}" agregado a la paleta`, 'success');
    }

    setCatalogForm({
      editingIndex: null,
      label: '',
      spec: '',
      description: '',
      brand: '',
      icon: 'submersible',
      phase: 'fotoperiodo',
      power: 1000,
      rotation: 0,
      customColor: '',
    });
    setIsEditingCatalog(false);
  };

  const handleEditCatalogItem = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    const item = symbolCatalog[idx];
    if (!item) return;
    setCatalogForm({
      editingIndex: idx,
      label: item.label,
      spec: item.spec || '',
      description: item.description || '',
      brand: item.brand || '',
      icon: item.icon || (item.type === 'luminaria' ? 'submersible' : 'zap'),
      phase: item.phase || 'control',
      power: Number(item.power) || 0,
      rotation: Number(item.rotation) || 0,
      customColor: item.customColor || '',
    });
    setIsEditingCatalog(true);
  };

  const handleDeleteCatalogItem = (idx: number, e: React.MouseEvent) => {
    e.stopPropagation();
    if (symbolCatalog.length <= 1) {
      notify('Debe quedar al menos un símbolo en la paleta', 'warn');
      return;
    }
    const removed = symbolCatalog[idx];
    const updated = symbolCatalog.filter((_, i) => i !== idx);
    setSymbolCatalog(updated);
    if (placeTemplate?.label === removed?.label) {
      setPlaceTemplate(updated[0]);
    }
    notify(`Símbolo "${removed?.label}" eliminado de la paleta`, 'info');
  };

  // ============================================================================
  // NUEVO PROYECTO (CON PASILLOS NORMATIVOS 3m CENTRAL / 2m EXT-INT)
  // ============================================================================
  const handleCreateNewProject = async (e: React.FormEvent) => {
    e.preventDefault();
    const pName = newProjectForm.projectName.trim();
    const cName = newProjectForm.centerName.trim();
    const client = newProjectForm.clientName.trim();

    if (!pName || !cName) {
      notify('Ingresa al menos el nombre del proyecto y el nombre del centro', 'warn');
      return;
    }

    pushHistory();
    setHoveredObj(null);

    const coords = newProjectForm.coordinates.trim();
    const mapsLink = buildGoogleMapsLink(coords, newProjectForm.googleMapsUrl);
    const newCode = `PRJ-${new Date().getFullYear()}-${String(Math.floor(100 + Math.random() * 899))}`;

    const updatedInfo: CompanyInfo = {
      ...companyInfo,
      projectName: pName,
      projectDescription: newProjectForm.projectDescription.trim(),
      clientName: client || 'Cliente No Especificado',
      centerName: cName,
      coordinates: coords,
      googleMapsUrl: mapsLink,
      code: newCode,
      technicalNote: companyInfo.technicalNote ?? INITIAL_COMPANY_INFO.technicalNote,
    };

    const m1Rows = Math.max(1, Number(newProjectForm.mod1Rows) || 2);
    const m1Cols = Math.max(1, Number(newProjectForm.mod1Cols) || 5);
    const m1Start = Number(newProjectForm.mod1StartNumber) || 201;
    const m1Meters = Math.max(5, Number(newProjectForm.mod1CageMeters) || 30);
    const m1SizePx = Math.round((m1Meters / BASE_CAGE_METERS) * BASE_CAGE_PX);
    const walkway = INNER_WALKWAY_PX;
    const m1TotalCount = m1Rows * m1Cols;
    const m1BaseLabel = newProjectForm.mod1Name.trim() || 'MÓDULO 200';

    const generatedModules: ModuleConfig[] = [
      {
        id: 'MOD-200',
        name: `${m1BaseLabel} (${m1TotalCount} jaulas)`,
        subtitle: `Tren 1 - ${m1TotalCount} Jaulas (${m1Start} - ${m1Start + m1TotalCount - 1}) · ${m1Meters}m×${m1Meters}m`,
        originX: 120,
        originY: 160,
        headerOffsetX: 0,
        headerOffsetY: 0,
        rows: m1Rows,
        cols: m1Cols,
        cageSize: m1SizePx,
        cageSizeMeters: m1Meters,
        walkwayWidth: walkway,
        centralWalkwayWidth: CENTRAL_WALKWAY_PX,
        startNumber: m1Start,
      },
    ];

    if (newProjectForm.hasMod2) {
      const m2Rows = Math.max(1, Number(newProjectForm.mod2Rows) || 2);
      const m2Cols = Math.max(1, Number(newProjectForm.mod2Cols) || 5);
      const m2Start = Number(newProjectForm.mod2StartNumber) || 101;
      const m2Meters = Math.max(5, Number(newProjectForm.mod2CageMeters) || 30);
      const m2SizePx = Math.round((m2Meters / BASE_CAGE_METERS) * BASE_CAGE_PX);
      const m2TotalCount = m2Rows * m2Cols;
      const m2BaseLabel = newProjectForm.mod2Name.trim() || 'MÓDULO 100';

      const m1WidthPx =
        m1Cols * m1SizePx + Math.max(0, m1Cols - 1) * walkway + OUTER_WALKWAY_PX * 2;
      const m2OriginX = 120 + m1WidthPx + 200;

      generatedModules.push({
        id: 'MOD-100',
        name: `${m2BaseLabel} (${m2TotalCount} jaulas)`,
        subtitle: `Tren 2 - ${m2TotalCount} Jaulas (${m2Start} - ${m2Start + m2TotalCount - 1}) · ${m2Meters}m×${m2Meters}m`,
        originX: m2OriginX,
        originY: 160,
        headerOffsetX: 0,
        headerOffsetY: 0,
        rows: m2Rows,
        cols: m2Cols,
        cageSize: m2SizePx,
        cageSizeMeters: m2Meters,
        walkwayWidth: walkway,
        centralWalkwayWidth: CENTRAL_WALKWAY_PX,
        startNumber: m2Start,
      });
    }

    const nextCages = generateCagesFromModules(generatedModules);
    const nextObjects = newProjectForm.clearExistingObjects ? [] : objects;
    const nextConduits = newProjectForm.clearExistingObjects ? [] : conduits;
    const nextAnnotations = newProjectForm.clearExistingObjects ? [] : annotations;

    setCompanyInfo(updatedInfo);
    setModules(generatedModules);
    setCages(nextCages);
    if (newProjectForm.clearExistingObjects) {
      setObjects([]);
      setConduits([]);
      setAnnotations([]);
    }
    setSelectedId(null);
    setSelectedKind(null);

    const slugId = slugifyId(`${cName}-${pName}`, 'proyecto');
    setCurrentBlueprintId(slugId);
    setBlueprintNameInput(cName);
    setShowNewProjectModal(false);

    notify(
      `Proyecto "${pName}" creado con ${nextCages.length} jaulas configuradas`,
      'success'
    );

    if (db && fbUser) {
      await handleSaveToCloud(slugId, cName, {
        companyInfo: updatedInfo,
        objects: nextObjects,
        conduits: nextConduits,
        annotations: nextAnnotations,
        cages: nextCages,
        modules: generatedModules,
        phaseConfigs,
        symbolCatalog,
      });
    }
  };

  // ============================================================================
  // HERRAMIENTAS DE TRAZADO DE CANALIZACIONES (SNAP + ORTOGONAL + DERIVACIÓN 90°)
  // ============================================================================
  const applySnap = (rawX: number, rawY: number): Point2D => {
    if (!snapToWalkway) return { x: Math.round(rawX), y: Math.round(rawY) };
    const threshold = 22;
    let snappedX = rawX;
    let snappedY = rawY;

    let minDx = threshold;
    walkwayLines.xs.forEach((wx) => {
      const d = Math.abs(rawX - wx);
      if (d < minDx) {
        minDx = d;
        snappedX = wx;
      }
    });

    let minDy = threshold;
    walkwayLines.ys.forEach((wy) => {
      const d = Math.abs(rawY - wy);
      if (d < minDy) {
        minDy = d;
        snappedY = wy;
      }
    });

    return { x: Math.round(snappedX), y: Math.round(snappedY) };
  };

  const snapSingleAxisToWalkway = (val: number, axisList: number[]): number => {
    if (!snapToWalkway || !axisList || axisList.length === 0) return Math.round(val);
    let bestVal = val;
    let minD = 22;
    axisList.forEach((wVal) => {
      const d = Math.abs(val - wVal);
      if (d < minD) {
        minD = d;
        bestVal = wVal;
      }
    });
    return Math.round(bestVal);
  };

  const findNearestConduitNode = (
    rawX: number,
    rawY: number,
    threshold = 16
  ): { x: number; y: number; conduit: Conduit; nodeIndex: number } | null => {
    let nearest: { x: number; y: number; conduit: Conduit; nodeIndex: number } | null = null;
    let minD = threshold;
    conduits.forEach((c) => {
      const pts = c.points || [];
      pts.forEach((pt, idx) => {
        const d = Math.hypot(rawX - pt.x, rawY - pt.y);
        if (d < minD) {
          minD = d;
          nearest = { x: pt.x, y: pt.y, conduit: c, nodeIndex: idx };
        }
      });
    });
    return nearest;
  };

  const getConduitDrawPoint = (
    rawX: number,
    rawY: number,
    currentPts = drawingPoints,
    branchAnchor = conduitBranchAnchor
  ): Point2D => {
    if (!currentPts || currentPts.length === 0) {
      const nodeHit = findNearestConduitNode(rawX, rawY, 16);
      if (nodeHit) return { x: nodeHit.x, y: nodeHit.y };
      return applySnap(rawX, rawY);
    }

    const anchorPt = currentPts[currentPts.length - 1];
    if (!conduitOrthoMode) {
      const nodeHit = findNearestConduitNode(rawX, rawY, 14);
      if (nodeHit) return { x: nodeHit.x, y: nodeHit.y };
      return applySnap(rawX, rawY);
    }

    if (currentPts.length === 1 && branchAnchor?.parentDir) {
      const { dx, dy } = branchAnchor.parentDir;
      const len = Math.hypot(dx, dy);
      if (len > 1) {
        if (Math.abs(dx) >= Math.abs(dy) && Math.abs(dy) <= 4) {
          return {
            x: anchorPt.x,
            y: snapSingleAxisToWalkway(rawY, walkwayLines.ys),
          };
        }
        if (Math.abs(dy) > Math.abs(dx) && Math.abs(dx) <= 4) {
          return {
            x: snapSingleAxisToWalkway(rawX, walkwayLines.xs),
            y: anchorPt.y,
          };
        }
        const perpX = -dy / len;
        const perpY = dx / len;
        const proj = (rawX - anchorPt.x) * perpX + (rawY - anchorPt.y) * perpY;
        return {
          x: Math.round(anchorPt.x + proj * perpX),
          y: Math.round(anchorPt.y + proj * perpY),
        };
      }
    }

    const absDx = Math.abs(rawX - anchorPt.x);
    const absDy = Math.abs(rawY - anchorPt.y);
    if (absDx >= absDy) {
      return {
        x: snapSingleAxisToWalkway(rawX, walkwayLines.xs),
        y: anchorPt.y,
      };
    }
    return {
      x: anchorPt.x,
      y: snapSingleAxisToWalkway(rawY, walkwayLines.ys),
    };
  };

  const startConduitFromNode = (conduit: Conduit, nodeIndex: number) => {
    const pts = conduit?.points || [];
    if (pts.length === 0) return;
    const clampedIdx = Math.max(0, Math.min(pts.length - 1, nodeIndex));
    const anchorPt = pts[clampedIdx];

    let prevPt: Point2D | null = null;
    if (clampedIdx === pts.length - 1 && pts.length >= 2) {
      prevPt = pts[pts.length - 2];
    } else if (clampedIdx === 0 && pts.length >= 2) {
      prevPt = pts[1];
    } else if (clampedIdx > 0) {
      prevPt = pts[clampedIdx - 1];
    }

    const parentDir = prevPt
      ? { dx: anchorPt.x - prevPt.x, dy: anchorPt.y - prevPt.y }
      : null;

    const modId = getConduitCurrentModuleId(conduit);
    const phaseKey = CONDUIT_PHASE_CONFIG[conduit.phase] ? conduit.phase : 'fase_r';
    const typeVal =
      String(conduit.conduitType || conduit.conduitSpec || '').trim() || 'Ducto HDPE 32mm PN10';
    const cableVal = String(conduit.cableSpec || '').trim() || 'Cable Submarino H07RN-F 3G4 mm²';

    setConduitPhase(phaseKey);
    setConduitType(typeVal);
    setConduitCableSpec(cableVal);
    setConduitOrthoMode(true);
    setConduitBranchAnchor({
      sourceConduitId: conduit.id,
      parentDir,
      moduleId: modId,
    });
    setDrawingPoints([{ x: anchorPt.x, y: anchorPt.y }]);
    setCursorSvgPos({ x: anchorPt.x, y: anchorPt.y });
    setActiveTool('draw_conduit');
    setSelectedId(conduit.id);
    setSelectedKind('conduit');
    notify(
      `Trazando tramo perpendicular desde nodo (${modId} · ${CONDUIT_PHASE_CONFIG[phaseKey]?.label || phaseKey}). Haz clic y doble clic o Enter para finalizar.`,
      'info'
    );
  };

  const finishDrawingConduit = (ptsOverride: Point2D[] | null = null) => {
    const rawPts = ptsOverride || drawingPoints;
    const pts: Point2D[] = [];
    for (const pt of rawPts) {
      if (
        pts.length === 0 ||
        Math.hypot(pt.x - pts[pts.length - 1].x, pt.y - pts[pts.length - 1].y) > 1
      ) {
        pts.push(pt);
      }
    }
    if (pts.length < 2) {
      setDrawingPoints([]);
      setCursorSvgPos(null);
      setConduitBranchAnchor(null);
      setActiveTool('select');
      return;
    }

    pushHistory();

    const phaseCfg = CONDUIT_PHASE_CONFIG[conduitPhase] || CONDUIT_PHASE_CONFIG.fase_r;
    const nextNum = conduits.length + 1;
    const resolvedConduitType = String(conduitType || '').trim() || 'Ducto HDPE 32mm PN10';
    const resolvedModId =
      conduitBranchAnchor?.moduleId ||
      detectConduitModuleIdFromPoints(pts, cages, modules, moduleBoundsMap);
    const modDigits = String(resolvedModId).replace(/[^0-9]/g, '') || resolvedModId;

    const newConduit: Conduit = {
      id: `CAN-${Date.now()}`,
      tag: `CAN-${modDigits}-${phaseCfg.short.replace(/[^A-Z0-9]/g, '')}-${String(nextNum).padStart(2, '0')}`,
      phase: conduitPhase,
      moduleId: resolvedModId,
      manualModule: false,
      parentConduitId: conduitBranchAnchor?.sourceConduitId || null,
      cableSpec: conduitCableSpec || 'Cable Submarino H07RN-F 3G4 mm²',
      conduitType: resolvedConduitType,
      conduitSpec: resolvedConduitType,
      dropMeters: Number(conduitDropMeters) || 0,
      points: pts,
    };

    const metricsRes = calculateConduitMetrics(newConduit);
    setConduits((prev) => [...prev, newConduit]);
    setLastAction({
      kind: 'draw_conduit',
      phase: conduitPhase,
      conduitType: resolvedConduitType,
      cableSpec: conduitCableSpec,
      dropMeters: conduitDropMeters,
    });
    setDrawingPoints([]);
    setCursorSvgPos(null);
    setConduitBranchAnchor(null);
    setActiveTool('select');
    setSelectedId(newConduit.id);
    setSelectedKind('conduit');
    notify(
      `Canalización "${newConduit.tag}" (${resolvedModId} · ${phaseCfg.label}) creada: ${metricsRes.totalMeters} m · Nodo final listo para derivar a 90°`,
      'success'
    );
  };

  // ============================================================================
  // COPIAR, CORTAR, PEGAR, DUPLICAR Y REPETIR
  // ============================================================================
  const deleteObject = (id: string, silent = false) => {
    pushHistory();
    setObjects((prev) => prev.filter((o) => o.id !== id));
    setHoveredObj((prev) => (prev?.id === id ? null : prev));
    if (selectedId === id) {
      setSelectedId(null);
      setSelectedKind(null);
    }
    if (!silent) notify('Equipo eliminado del plano', 'warn');
  };

  const deleteAnnotation = (id: string, silent = false) => {
    pushHistory();
    setAnnotations((prev) => prev.filter((a) => a.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setSelectedKind(null);
    }
    if (!silent) notify('Elemento gráfico eliminado del plano', 'warn');
  };

  const deleteConduit = (id: string, silent = false) => {
    pushHistory();
    setConduits((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setSelectedKind(null);
    }
    if (!silent) notify('Canalización eliminada del plano', 'warn');
  };

  const deleteCage = (id: string, silent = false) => {
    pushHistory();
    setCages((prev) => prev.filter((c) => c.id !== id));
    if (selectedId === id) {
      setSelectedId(null);
      setSelectedKind(null);
    }
    if (!silent) notify('Jaula eliminada · Zona gris autoajustada', 'warn');
  };

  const copySelectedToClipboard = () => {
    if (selectedObject) {
      setClipboardItem({ kind: 'object', data: { ...selectedObject } });
      notify(`Equipo "${selectedObject.tag}" copiado (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedCage) {
      setClipboardItem({ kind: 'cage', data: { ...selectedCage } });
      notify(`Jaula "${selectedCage.label || selectedCage.number}" copiada (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedConduit) {
      setClipboardItem({
        kind: 'conduit',
        data: { ...selectedConduit, points: selectedConduit.points.map((p) => ({ ...p })) },
      });
      notify(`Canalización "${selectedConduit.tag}" copiada (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedAnnotation) {
      setClipboardItem({ kind: 'annotation', data: { ...selectedAnnotation } });
      notify('Figura / texto copiado (Ctrl+V para pegar)', 'info');
      return true;
    }
    return false;
  };

  const cutSelectedToClipboard = () => {
    if (selectedObject) {
      setClipboardItem({ kind: 'object', data: { ...selectedObject } });
      deleteObject(selectedObject.id, true);
      notify(`Equipo "${selectedObject.tag}" cortado (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedCage) {
      setClipboardItem({ kind: 'cage', data: { ...selectedCage } });
      deleteCage(selectedCage.id, true);
      notify(`Jaula "${selectedCage.label || selectedCage.number}" cortada (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedConduit) {
      setClipboardItem({
        kind: 'conduit',
        data: { ...selectedConduit, points: selectedConduit.points.map((p) => ({ ...p })) },
      });
      deleteConduit(selectedConduit.id, true);
      notify(`Canalización "${selectedConduit.tag}" cortada (Ctrl+V para pegar)`, 'info');
      return true;
    }
    if (selectedAnnotation) {
      setClipboardItem({ kind: 'annotation', data: { ...selectedAnnotation } });
      deleteAnnotation(selectedAnnotation.id, true);
      notify('Figura / texto cortado (Ctrl+V para pegar)', 'info');
      return true;
    }
    return false;
  };

  const duplicateObject = (sourceObj: PlanObject, offsetX = 32, offsetY = 32) => {
    if (!sourceObj) return;
    pushHistory();
    const newX = Math.round(sourceObj.x + offsetX);
    const newY = Math.round(sourceObj.y + offsetY);
    const modId = detectModuleId(newX, newY);
    const count = objects.filter((o) => o.type === sourceObj.type).length + 1;
    const baseTag = sourceObj.tag.replace(/-\d+$/, '');
    const newTag = `${baseTag}-${String(count).padStart(2, '0')}`;

    const clonedObj: PlanObject = {
      ...sourceObj,
      id: `OBJ-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tag: newTag,
      x: newX,
      y: newY,
      moduleId: modId,
      leaderTarget: null,
      locationLabel: sourceObj.locationLabel || '',
    };

    setObjects((prev) => [...prev, clonedObj]);
    setSelectedId(clonedObj.id);
    setSelectedKind('object');
    notify(`Equipo pegado como "${clonedObj.tag}"`, 'success');
  };

  const duplicateCage = (sourceCage: Cage, offsetX: number | null = null, offsetY = 0) => {
    if (!sourceCage) return;
    pushHistory();
    const stepX =
      offsetX !== null
        ? offsetX
        : (Number(sourceCage.size) || BASE_CAGE_PX) + INNER_WALKWAY_PX;
    const newX = Math.round(sourceCage.x + stepX);
    const newY = Math.round(sourceCage.y + offsetY);
    const targetModId = sourceCage.moduleId || detectModuleId(newX);

    const maxNum = cages.reduce((mx, c) => Math.max(mx, Number(c.number) || 0), 100);
    const nextNum = maxNum + 1;
    const newLabel = String(nextNum);

    const clonedCage: Cage = {
      ...sourceCage,
      id: `JAULA-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      number: nextNum,
      label: newLabel,
      showLabel: true,
      moduleId: targetModId,
      x: newX,
      y: newY,
    };

    setCages((prev) => [...prev, clonedCage]);
    setSelectedId(clonedCage.id);
    setSelectedKind('cage');
    notify(`Jaula pegada como "${newLabel}" con separación estándar`, 'success');
  };

  const duplicateConduit = (sourceConduit: Conduit, offsetX = 24, offsetY = 24) => {
    if (!sourceConduit) return;
    pushHistory();
    const clonedConduit: Conduit = {
      ...sourceConduit,
      id: `CAN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tag: `${sourceConduit.tag}-CP`,
      points: (sourceConduit.points || []).map((p) => ({
        x: Math.round(p.x + offsetX),
        y: Math.round(p.y + offsetY),
      })),
    };
    setConduits((prev) => [...prev, clonedConduit]);
    setSelectedId(clonedConduit.id);
    setSelectedKind('conduit');
    notify(`Canalización pegada como "${clonedConduit.tag}"`, 'success');
  };

  const duplicateAnnotation = (sourceAnn: AnnotationItem, offsetX = 28, offsetY = 28) => {
    if (!sourceAnn) return;
    pushHistory();
    const cloned: AnnotationItem = {
      ...sourceAnn,
      id: `ANN-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      x: Math.round(sourceAnn.x + offsetX),
      y: Math.round(sourceAnn.y + offsetY),
    };
    setAnnotations((prev) => [...prev, cloned]);
    setSelectedId(cloned.id);
    setSelectedKind('annotation');
    notify('Elemento gráfico pegado en el plano', 'success');
  };

  const pasteFromClipboard = () => {
    if (!clipboardItem) return;
    if (clipboardItem.kind === 'object') {
      duplicateObject(clipboardItem.data, 36, 36);
      setClipboardItem((prev) =>
        prev && prev.kind === 'object'
          ? { ...prev, data: { ...prev.data, x: prev.data.x + 36, y: prev.data.y + 36 } }
          : null
      );
    } else if (clipboardItem.kind === 'cage') {
      const step = (Number(clipboardItem.data.size) || BASE_CAGE_PX) + INNER_WALKWAY_PX;
      duplicateCage(clipboardItem.data, step, 0);
      setClipboardItem((prev) =>
        prev && prev.kind === 'cage'
          ? { ...prev, data: { ...prev.data, x: prev.data.x + step } }
          : null
      );
    } else if (clipboardItem.kind === 'conduit') {
      duplicateConduit(clipboardItem.data, 24, 24);
      setClipboardItem((prev) =>
        prev && prev.kind === 'conduit'
          ? {
              ...prev,
              data: {
                ...prev.data,
                points: prev.data.points.map((p) => ({ x: p.x + 24, y: p.y + 24 })),
              },
            }
          : null
      );
    } else if (clipboardItem.kind === 'annotation') {
      duplicateAnnotation(clipboardItem.data, 28, 28);
      setClipboardItem((prev) =>
        prev && prev.kind === 'annotation'
          ? { ...prev, data: { ...prev.data, x: prev.data.x + 28, y: prev.data.y + 28 } }
          : null
      );
    }
  };

  const repeatLastAction = () => {
    if (!lastAction) {
      notify('Aún no hay una acción previa de dibujo o inserción para repetir', 'info');
      return;
    }

    if (lastAction.kind === 'draw_conduit') {
      const targetPhase = lastAction.phase || conduitPhase;
      setConduitPhase(targetPhase);
      if (lastAction.conduitType) setConduitType(lastAction.conduitType);
      if (lastAction.cableSpec) setConduitCableSpec(lastAction.cableSpec);
      if (lastAction.dropMeters !== undefined) setConduitDropMeters(lastAction.dropMeters);
      setConduitBranchAnchor(null);
      setDrawingPoints([]);
      setCursorSvgPos(null);
      setActiveTool('draw_conduit');
      notify(
        `Repitiendo canalización (${CONDUIT_PHASE_CONFIG[targetPhase]?.label || targetPhase}): Haz clic en el plano`,
        'info'
      );
      return;
    }

    if (lastAction.kind === 'place_object') {
      setPlaceTemplate(lastAction.template);
      setActiveTool('place');
      notify(
        `Repitiendo inserción: Haz clic en el plano para ubicar "${lastAction.template.label}"`,
        'info'
      );
      return;
    }

    if (lastAction.kind === 'place_shape') {
      setPlaceShapeTemplate(lastAction.shapeTemplate);
      setActiveTool('place_shape');
      notify(
        `Repitiendo figura: Haz clic en el plano para insertar "${lastAction.shapeTemplate.label}"`,
        'info'
      );
      return;
    }

    if (lastAction.kind === 'draw_cage') {
      setActiveTool('draw_cage');
      notify(
        `Repitiendo inserción de jaula (${newCageSizeMeters}m × ${newCageSizeMeters}m): Haz clic en el plano`,
        'info'
      );
    }
  };

  // ============================================================================
  // ATAJOS DE TECLADO
  // ============================================================================
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const targetEl = e.target as HTMLElement | null;
      const tag = targetEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (
        showAddSymbolModal ||
        showNewProjectModal ||
        showCompanyModal ||
        showCloudModal ||
        showInventoryModal
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }

      if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'z')
      ) {
        e.preventDefault();
        handleRedo();
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        const step = e.shiftKey ? 1 : 4;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;

        if (selectedObject) {
          e.preventDefault();
          if (lockProjectors && selectedObject.type === 'proyector_led') {
            notify('Los proyectores están fijados. Desbloquéalos si deseas moverlos.', 'warn');
            return;
          }
          if (!e.repeat) pushHistory();
          setObjects((prev) =>
            prev.map((o) => {
              if (o.id !== selectedObject.id) return o;
              const nextX = o.x + dx;
              const nextY = o.y + dy;
              return { ...o, x: nextX, y: nextY, moduleId: detectModuleId(nextX, nextY) };
            })
          );
          return;
        }

        if (selectedAnnotation) {
          e.preventDefault();
          if (!e.repeat) pushHistory();
          setAnnotations((prev) =>
            prev.map((a) =>
              a.id === selectedAnnotation.id ? { ...a, x: a.x + dx, y: a.y + dy } : a
            )
          );
          return;
        }

        if (selectedConduit) {
          e.preventDefault();
          if (!e.repeat) pushHistory();
          setConduits((prev) =>
            prev.map((c) =>
              c.id === selectedConduit.id
                ? {
                    ...c,
                    points: c.points.map((p) => ({ x: p.x + dx, y: p.y + dy })),
                  }
                : c
            )
          );
          return;
        }

        if (selectedModule) {
          e.preventDefault();
          if (!e.repeat) pushHistory();
          setModules((prev) =>
            prev.map((m) =>
              m.id === selectedModule.id
                ? {
                    ...m,
                    headerOffsetX: (m.headerOffsetX || 0) + dx,
                    headerOffsetY: (m.headerOffsetY || 0) + dy,
                  }
                : m
            )
          );
          return;
        }

        if (selectedCage) {
          e.preventDefault();
          if (lockCages) {
            notify('Las jaulas están fijadas. Desbloquéalas si deseas desplazarlas.', 'warn');
            return;
          }
          if (!e.repeat) pushHistory();
          setCages((prev) =>
            prev.map((c) =>
              c.id === selectedCage.id ? { ...c, x: c.x + dx, y: c.y + dy } : c
            )
          );
          return;
        }
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        if (activeTool === 'draw_conduit' && drawingPoints.length >= 2) {
          finishDrawingConduit();
        } else if (activeTool === 'select') {
          repeatLastAction();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (copySelectedToClipboard()) {
          e.preventDefault();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        if (cutSelectedToClipboard()) {
          e.preventDefault();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardItem) {
          e.preventDefault();
          pasteFromClipboard();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedObject) {
          e.preventDefault();
          duplicateObject(selectedObject, 36, 36);
        } else if (selectedCage) {
          e.preventDefault();
          duplicateCage(selectedCage);
        } else if (selectedConduit) {
          e.preventDefault();
          duplicateConduit(selectedConduit);
        } else if (selectedAnnotation) {
          e.preventDefault();
          duplicateAnnotation(selectedAnnotation);
        }
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedObject) {
          e.preventDefault();
          deleteObject(selectedObject.id);
        } else if (selectedCage) {
          e.preventDefault();
          deleteCage(selectedCage.id);
        } else if (selectedConduit) {
          e.preventDefault();
          deleteConduit(selectedConduit.id);
        } else if (selectedAnnotation) {
          e.preventDefault();
          deleteAnnotation(selectedAnnotation.id);
        }
        return;
      }

      if (e.key === 'Escape') {
        if (activeTool === 'draw_conduit') {
          setDrawingPoints([]);
          setCursorSvgPos(null);
          setConduitBranchAnchor(null);
          setActiveTool('select');
          notify('Trazo de canalización cancelado', 'info');
        } else if (activeTool === 'pick_leader') {
          setLinkingObjectId(null);
          setCursorSvgPos(null);
          setActiveTool('select');
          notify('Vinculación de punto real cancelada', 'info');
        } else if (activeTool !== 'select') {
          setActiveTool('select');
        } else if (showPreviewModal) {
          setShowPreviewModal(false);
        } else if (isFullscreen) {
          toggleFullscreen();
        } else {
          setSelectedId(null);
          setSelectedKind(null);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    selectedObject,
    selectedCage,
    selectedConduit,
    selectedModule,
    selectedAnnotation,
    lockCages,
    clipboardItem,
    objects,
    cages,
    conduits,
    annotations,
    modules,
    pastHistory,
    futureHistory,
    showPreviewModal,
    showAddSymbolModal,
    showNewProjectModal,
    showCompanyModal,
    showCloudModal,
    showInventoryModal,
    isFullscreen,
    activeTool,
    drawingPoints,
    lastAction,
    conduitPhase,
    conduitType,
    conduitCableSpec,
    conduitDropMeters,
    conduitOrthoMode,
    newCageSizeMeters,
  ]);

  // ============================================================================
  // INTERACCIÓN CON LIENZO SVG (COLOCAR, ARRASTRAR, PAN, ZOOM, TOUCH)
  // ============================================================================
  const clientToSvgCoords = (clientX: number, clientY: number): Point2D => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const x = (clientX - rect.left - pan.x) / zoom;
    const y = (clientY - rect.top - pan.y) / zoom;
    return { x, y };
  };

  const placeSymbolAtCoords = (rawX: number, rawY: number) => {
    pushHistory();
    const snapped = applySnap(rawX, rawY);
    const modId = detectModuleId(snapped.x, snapped.y);
    const modShort = modId === 'MOD-200' ? '200' : '100';
    const prefix = SYMBOL_PREFIX_MAP[placeTemplate.type] || placeTemplate.type.slice(0, 3).toUpperCase();
    const count = objects.filter((o) => o.type === placeTemplate.type).length + 1;
    const saved = savedSymbolPresets[placeTemplate.type] || {};
    const resolvedPower =
      placeTemplate.power !== undefined ? Number(placeTemplate.power) : Number(saved.power ?? 0);
    const defaultSpec = buildDefaultSymbolSpec(
      placeTemplate.type,
      placeTemplate.label,
      resolvedPower,
      placeTemplate.amperage,
      placeTemplate.ipGrade,
      placeTemplate.luxThreshold,
      placeTemplate.controlledCircuit,
      modShort
    );

    const resolvedSpec = placeTemplate.spec || saved.spec || defaultSpec;
    const resolvedBrand = placeTemplate.brand || saved.brand || 'Genérico';
    const resolvedPhase = placeTemplate.phase || saved.phase || 'control';
    const resolvedRotation =
      placeTemplate.rotation ?? saved.rotation ?? (placeTemplate.type === 'proyector_led' ? 180 : 0);
    const resolvedColor = placeTemplate.customColor ?? saved.customColor ?? '';
    const resolvedDescription =
      placeTemplate.description || saved.description || `${resolvedSpec} incorporado en pasillo.`;

    const genericName =
      placeTemplate.genericName ||
      saved.genericName ||
      TYPE_GENERIC_LABELS[placeTemplate.type] ||
      placeTemplate.label ||
      'Componente Eléctrico';

    const newObj: PlanObject = {
      id: `OBJ-${Date.now()}`,
      tag: `${prefix}-${modShort}-${String(count).padStart(2, '0')}`,
      genericName,
      brand: resolvedBrand,
      type: placeTemplate.type,
      icon:
        placeTemplate.type === 'luminaria'
          ? 'submersible'
          : placeTemplate.type === 'proyector_led'
          ? 'sun'
          : placeTemplate.type === 'ponton'
          ? 'ponton'
          : placeTemplate.icon,
      phase: resolvedPhase,
      power: resolvedPower,
      rotation: resolvedRotation,
      flipX: false,
      flipY: false,
      customColor: resolvedColor,
      amperage: placeTemplate.amperage || '16A',
      ipGrade: placeTemplate.ipGrade || 'IP67',
      luxThreshold: placeTemplate.luxThreshold || '15 Lux',
      controlledCircuit: placeTemplate.controlledCircuit || `Contactor Módulo ${modShort}`,
      spec: resolvedSpec,
      status: 'operativo',
      x: snapped.x,
      y: snapped.y,
      moduleId: modId,
      locationLabel: `Pasillo ${modId}`,
      description: resolvedDescription,
      lastInspection: new Date().toISOString().slice(0, 10),
    };
    setObjects((prev) => [...prev, newObj]);
    setLastAction({ kind: 'place_object', template: { ...placeTemplate } });
    setSelectedId(newObj.id);
    setSelectedKind('object');
    setActiveTool('select');
    notify(`Equipo "${newObj.tag}" añadido · Presiona Enter para insertar otro igual`, 'success');
  };

  const placeAnnotationAtCoords = (rawX: number, rawY: number) => {
    pushHistory();
    const shapeType = placeShapeTemplate?.shapeType || 'text';
    const isText = shapeType === 'text';
    const isArrowOrLine = shapeType === 'arrow' || shapeType === 'line';

    const newAnnotation: AnnotationItem = {
      id: `ANN-${Date.now()}`,
      shapeType,
      text: isText ? 'Nota / Texto Técnico' : '',
      x: Math.round(rawX),
      y: Math.round(rawY),
      width: isText ? 170 : isArrowOrLine ? 110 : 76,
      height: isText ? 42 : isArrowOrLine ? 24 : 76,
      strokeColor: '#0284c7',
      fillColor: isText ? '#ffffff' : '#bae6fd',
      fillOpacity: isText ? 0.95 : 0.35,
      strokeWidth: 2.5,
      fontSize: 12,
      textColor: '#0f172a',
      rotation: 0,
    };

    setAnnotations((prev) => [...prev, newAnnotation]);
    setLastAction({ kind: 'place_shape', shapeTemplate: { ...placeShapeTemplate } });
    setSelectedId(newAnnotation.id);
    setSelectedKind('annotation');
    setActiveTool('select');
    if (isText) {
      setShowRightSidebar(true);
    }
    notify(
      `${placeShapeTemplate?.label || 'Elemento'} insertado · Presiona Enter para repetir`,
      'success'
    );
  };

  const placeCageAtCoords = (rawX: number, rawY: number) => {
    pushHistory();
    const meters = Math.max(5, Number(newCageSizeMeters) || 30);
    const visualPx = Math.round((meters / BASE_CAGE_METERS) * BASE_CAGE_PX);
    const nextNum =
      cages.reduce((maxN, c) => Math.max(maxN, Number(c.number) || 0), 100) + 1;
    const customLabel = newCageLabelInput.trim() || String(nextNum);
    const modId = detectModuleId(rawX, rawY);
    const targetMod = modules.find((m) => m.id === modId) || modules[0];

    const stepX = visualPx + INNER_WALKWAY_PX;
    const baseOriginX = targetMod ? targetMod.originX : 120;
    const baseOriginY = targetMod ? targetMod.originY : 160;
    const modRows = Math.max(2, Number(targetMod?.rows) || 2);
    const colIndex = Math.max(0, Math.round((rawX - baseOriginX) / stepX));
    const snappedRow = snapYToModuleRow(rawY, baseOriginY, modRows, visualPx);

    const newCage: Cage = {
      id: `JAULA-${Date.now()}`,
      number: nextNum,
      label: customLabel,
      showLabel: true,
      moduleId: modId,
      row: snappedRow.rowIndex,
      col: colIndex,
      x: baseOriginX + colIndex * stepX,
      y: snappedRow.y,
      size: visualPx,
      sizeMeters: meters,
      dimensions: `${meters}m x ${meters}m`,
      depth: '22m',
      species: 'Salmón del Atlántico (Salmo salar)',
      biomassTons: 150,
      photoperiodActive: true,
      targetLux: 180,
      notes: `Jaula ${customLabel} (${meters}m x ${meters}m) con separación estándar de pasillo.`,
    };

    setCages((prev) => [...prev, newCage]);
    setLastAction({ kind: 'draw_cage', sizeMeters: meters });
    setSelectedId(newCage.id);
    setSelectedKind('cage');
    setActiveTool('select');
    notify(
      `Jaula "${customLabel}" insertada · Presiona Enter para insertar otra jaula`,
      'success'
    );
  };

  const startPickLeader = (obj: PlanObject) => {
    setLinkingObjectId(obj.id);
    setSelectedId(obj.id);
    setSelectedKind('object');
    setCursorSvgPos(obj.leaderTarget || { x: obj.x, y: obj.y });
    setActiveTool('pick_leader');
    if (autoHideRightPanel) {
      setShowRightSidebar(false);
    }
    notify(`Haz clic en el plano en el punto real donde va instalado "${obj.tag}"`, 'info');
  };

  const applyLeaderTargetAtCoords = (objId: string, rawX: number, rawY: number) => {
    const targetPt = { x: Math.round(rawX), y: Math.round(rawY) };
    const modId = detectModuleId(targetPt.x, targetPt.y);
    pushHistory();
    let tagLabel = '';
    setObjects((prev) =>
      prev.map((obj) => {
        if (obj.id !== objId) return obj;
        tagLabel = obj.tag;
        return {
          ...obj,
          leaderTarget: targetPt,
          leaderArrow: obj.leaderArrow !== false,
          leaderStyle: obj.leaderStyle || 'solid',
          moduleId: modId,
        };
      })
    );
    setLinkingObjectId(null);
    setCursorSvgPos(null);
    setActiveTool('select');
    setSelectedId(objId);
    setSelectedKind('object');
    notify(
      tagLabel
        ? `"${tagLabel}" vinculado a su punto real de instalación`
        : 'Punto real de instalación vinculado',
      'success'
    );
  };

  const handleCanvasMouseDown = (e: React.MouseEvent<SVGSVGElement>) => {
    if (e.button !== 0) return;
    const coords = clientToSvgCoords(e.clientX, e.clientY);

    if (activeTool === 'pick_leader' && linkingObjectId) {
      applyLeaderTargetAtCoords(linkingObjectId, coords.x, coords.y);
      return;
    }
    if (activeTool === 'place') {
      placeSymbolAtCoords(coords.x, coords.y);
      return;
    }
    if (activeTool === 'place_shape') {
      placeAnnotationAtCoords(coords.x, coords.y);
      return;
    }
    if (activeTool === 'draw_cage') {
      placeCageAtCoords(coords.x, coords.y);
      return;
    }
    if (activeTool === 'draw_conduit') {
      if (drawingPoints.length === 0) {
        const nodeHit = findNearestConduitNode(coords.x, coords.y, 16);
        if (nodeHit) {
          startConduitFromNode(nodeHit.conduit, nodeHit.nodeIndex);
          return;
        }
      }
      const nextPt = getConduitDrawPoint(coords.x, coords.y, drawingPoints, conduitBranchAnchor);
      setDrawingPoints((prev) => {
        if (
          prev.length > 0 &&
          Math.hypot(nextPt.x - prev[prev.length - 1].x, nextPt.y - prev[prev.length - 1].y) <= 1
        ) {
          return prev;
        }
        return [...prev, nextPt];
      });
      setCursorSvgPos(nextPt);
      return;
    }

    setIsPanning(true);
    setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y });
    setSelectedId(null);
    setSelectedKind(null);
    if (autoHideRightPanel) {
      setShowRightSidebar(false);
    }
  };

  const handleCanvasDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (activeTool === 'draw_conduit' && drawingPoints.length >= 2) {
      e.preventDefault();
      finishDrawingConduit();
    }
  };

  const handleCanvasMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const coords = clientToSvgCoords(e.clientX, e.clientY);

    if (activeTool === 'pick_leader' && linkingObjectId) {
      setCursorSvgPos({ x: Math.round(coords.x), y: Math.round(coords.y) });
      return;
    }

    if (activeTool === 'draw_conduit') {
      const nextPt = getConduitDrawPoint(coords.x, coords.y, drawingPoints, conduitBranchAnchor);
      setCursorSvgPos(nextPt);
      return;
    }

    if (draggingLeaderObjId) {
      const nextPt = { x: Math.round(coords.x), y: Math.round(coords.y) };
      const modId = detectModuleId(nextPt.x, nextPt.y);
      setObjects((prev) =>
        prev.map((obj) =>
          obj.id === draggingLeaderObjId
            ? { ...obj, leaderTarget: nextPt, moduleId: modId }
            : obj
        )
      );
      return;
    }

    if (draggingObjId) {
      const snapped = applySnap(coords.x, coords.y);
      setObjects((prev) =>
        prev.map((obj) => {
          if (obj.id !== draggingObjId) return obj;
          const modId = obj.leaderTarget
            ? detectModuleId(obj.leaderTarget.x, obj.leaderTarget.y)
            : detectModuleId(snapped.x, snapped.y);
          return { ...obj, x: snapped.x, y: snapped.y, moduleId: modId };
        })
      );
      return;
    }

    if (draggingAnnotationId) {
      const nextX = Math.round(coords.x - dragOffset.x);
      const nextY = Math.round(coords.y - dragOffset.y);
      setAnnotations((prev) =>
        prev.map((ann) =>
          ann.id === draggingAnnotationId ? { ...ann, x: nextX, y: nextY } : ann
        )
      );
      return;
    }

    if (draggingModuleId) {
      const bounds = moduleBoundsMap[draggingModuleId];
      const baseX = bounds ? bounds.boxX : 120;
      const baseY = bounds ? bounds.boxY - 54 : 106;
      const nextOffsetX = Math.round(coords.x - dragOffset.x - baseX);
      const nextOffsetY = Math.round(coords.y - dragOffset.y - baseY);
      setModules((prev) =>
        prev.map((m) =>
          m.id === draggingModuleId
            ? { ...m, headerOffsetX: nextOffsetX, headerOffsetY: nextOffsetY }
            : m
        )
      );
      return;
    }

    if (draggingCageId && !lockCages) {
      const targetCage = cages.find((c) => c.id === draggingCageId);
      const cageSizePx = Number(targetCage?.size) || BASE_CAGE_PX;
      const stepX = cageSizePx + INNER_WALKWAY_PX;
      const targetMod = modules.find((m) => m.id === targetCage?.moduleId) || modules[0];
      const baseOriginX = targetMod ? targetMod.originX : 120;
      const baseOriginY = targetMod ? targetMod.originY : 160;
      const modRows = Math.max(2, Number(targetMod?.rows) || 2);
      const rawNextX = coords.x - dragOffset.x;
      const rawNextY = coords.y - dragOffset.y;
      const snappedCol = Math.round((rawNextX - baseOriginX) / stepX);
      const snappedRow = snapYToModuleRow(rawNextY, baseOriginY, modRows, cageSizePx);
      const nextX = baseOriginX + snappedCol * stepX;
      const nextY = snappedRow.y;

      setCages((prev) =>
        prev.map((c) => (c.id === draggingCageId ? { ...c, x: nextX, y: nextY } : c))
      );
      return;
    }

    if (isPanning) {
      setPan({
        x: e.clientX - panStart.x,
        y: e.clientY - panStart.y,
      });
    }
  };

  const handleCanvasMouseUp = () => {
    setDraggingObjId(null);
    setDraggingLeaderObjId(null);
    setDraggingCageId(null);
    setDraggingModuleId(null);
    setDraggingAnnotationId(null);
    setIsPanning(false);
  };

  const handleCanvasMouseLeave = () => {
    handleCanvasMouseUp();
    setHoveredObj(null);
  };

  const handleWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    if (lockZoom) return;
    const factor = e.deltaY < 0 ? 1.08 : 0.92;
    setZoom((z) => Math.min(2.5, Math.max(0.4, Number((z * factor).toFixed(2)))));
  };

  const handleCanvasTouchStart = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      pinchRef.current = { active: true, initialDist: dist, initialZoom: zoom };
      setIsPanning(false);
      setDraggingObjId(null);
      setDraggingLeaderObjId(null);
      setDraggingCageId(null);
      setDraggingModuleId(null);
      setDraggingAnnotationId(null);
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      const coords = clientToSvgCoords(touch.clientX, touch.clientY);

      if (activeTool === 'pick_leader' && linkingObjectId) {
        applyLeaderTargetAtCoords(linkingObjectId, coords.x, coords.y);
        return;
      }
      if (activeTool === 'place') {
        placeSymbolAtCoords(coords.x, coords.y);
        return;
      }
      if (activeTool === 'place_shape') {
        placeAnnotationAtCoords(coords.x, coords.y);
        return;
      }
      if (activeTool === 'draw_cage') {
        placeCageAtCoords(coords.x, coords.y);
        return;
      }
      if (activeTool === 'draw_conduit') {
        if (drawingPoints.length === 0) {
          const nodeHit = findNearestConduitNode(coords.x, coords.y, 18);
          if (nodeHit) {
            startConduitFromNode(nodeHit.conduit, nodeHit.nodeIndex);
            return;
          }
        }
        const nextPt = getConduitDrawPoint(coords.x, coords.y, drawingPoints, conduitBranchAnchor);
        setDrawingPoints((prev) => {
          if (
            prev.length > 0 &&
            Math.hypot(nextPt.x - prev[prev.length - 1].x, nextPt.y - prev[prev.length - 1].y) <= 1
          ) {
            return prev;
          }
          return [...prev, nextPt];
        });
        setCursorSvgPos(nextPt);
        return;
      }

      setIsPanning(true);
      setPanStart({ x: touch.clientX - pan.x, y: touch.clientY - pan.y });
      setSelectedId(null);
      setSelectedKind(null);
      if (autoHideRightPanel) {
        setShowRightSidebar(false);
      }
    }
  };

  const handleCanvasTouchMove = (e: React.TouchEvent<SVGSVGElement>) => {
    if (e.touches.length === 2 && pinchRef.current.active) {
      e.preventDefault();
      if (lockZoom) return;
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);
      const scaleRatio = dist / (pinchRef.current.initialDist || 1);
      const nextZoom = Math.min(
        2.5,
        Math.max(0.35, Number((pinchRef.current.initialZoom * scaleRatio).toFixed(2)))
      );
      setZoom(nextZoom);
      return;
    }

    if (e.touches.length === 1) {
      const touch = e.touches[0];
      if (draggingLeaderObjId) {
        e.preventDefault();
        const coords = clientToSvgCoords(touch.clientX, touch.clientY);
        const nextPt = { x: Math.round(coords.x), y: Math.round(coords.y) };
        const modId = detectModuleId(nextPt.x, nextPt.y);
        setObjects((prev) =>
          prev.map((obj) =>
            obj.id === draggingLeaderObjId
              ? { ...obj, leaderTarget: nextPt, moduleId: modId }
              : obj
          )
        );
        return;
      }

      if (draggingObjId) {
        e.preventDefault();
        const coords = clientToSvgCoords(touch.clientX, touch.clientY);
        const snapped = applySnap(coords.x, coords.y);
        setObjects((prev) =>
          prev.map((obj) => {
            if (obj.id !== draggingObjId) return obj;
            const modId = obj.leaderTarget
              ? detectModuleId(obj.leaderTarget.x, obj.leaderTarget.y)
              : detectModuleId(snapped.x, snapped.y);
            return { ...obj, x: snapped.x, y: snapped.y, moduleId: modId };
          })
        );
        return;
      }

      if (isPanning) {
        setPan({
          x: touch.clientX - panStart.x,
          y: touch.clientY - panStart.y,
        });
      }
    }
  };

  const handleCanvasTouchEnd = () => {
    pinchRef.current.active = false;
    setDraggingObjId(null);
    setDraggingLeaderObjId(null);
    setDraggingCageId(null);
    setDraggingModuleId(null);
    setDraggingAnnotationId(null);
    setIsPanning(false);
  };

  // ============================================================================
  // ACTUALIZADORES DE INSPECTOR
  // ============================================================================
  const updateSelectedObject = (field: keyof PlanObject, value: unknown) => {
    if (!selectedObject) return;
    pushHistory();
    setObjects((prev) =>
      prev.map((obj) => (obj.id === selectedObject.id ? { ...obj, [field]: value } : obj))
    );
  };

  const updateSelectedAnnotation = (field: keyof AnnotationItem, value: unknown) => {
    if (!selectedAnnotation) return;
    pushHistory();
    setAnnotations((prev) =>
      prev.map((ann) => (ann.id === selectedAnnotation.id ? { ...ann, [field]: value } : ann))
    );
  };

  const updateSelectedCage = (field: keyof Cage, value: unknown) => {
    if (!selectedCage) return;
    pushHistory();
    setCages((prev) =>
      prev.map((c) => {
        if (c.id !== selectedCage.id) return c;
        if (field === 'sizeMeters') {
          const meters = Math.max(5, Number(value) || 30);
          const visualPx = Math.round((meters / BASE_CAGE_METERS) * BASE_CAGE_PX);
          return {
            ...c,
            sizeMeters: meters,
            size: visualPx,
            dimensions: `${meters}m x ${meters}m`,
          };
        }
        return { ...c, [field]: value };
      })
    );
  };

  const updateSelectedModule = (field: keyof ModuleConfig, value: unknown) => {
    if (!selectedModule) return;
    pushHistory();
    setModules((prev) =>
      prev.map((m) => (m.id === selectedModule.id ? { ...m, [field]: value } : m))
    );
  };

  const centerModuleHeaderOverCages = (modId: string) => {
    const bounds = moduleBoundsMap[modId];
    const targetMod = modules.find((m) => m.id === modId);
    if (!bounds || !bounds.hasCages || !targetMod) return;
    pushHistory();
    const { width: headerWidth } = getModuleHeaderDimensions(targetMod);
    const centeredOffsetX = Math.round((bounds.totalW - headerWidth) / 2);
    setModules((prev) =>
      prev.map((m) =>
        m.id === modId ? { ...m, headerOffsetX: centeredOffsetX, headerOffsetY: 0 } : m
      )
    );
    notify('Encabezado centrado respecto a las jaulas del módulo', 'success');
  };

  const updateSelectedConduit = (field: string, value: unknown) => {
    if (!selectedConduit) return;
    pushHistory();
    setConduits((prev) =>
      prev.map((c) => {
        if (c.id !== selectedConduit.id) return c;
        if (field === 'conduitType') {
          const valStr = String(value ?? '');
          return { ...c, conduitType: valStr, conduitSpec: valStr };
        }
        if (field === 'moduleId') {
          const valStr = String(value ?? 'auto');
          if (valStr === 'auto') {
            return {
              ...c,
              manualModule: false,
              moduleId: detectConduitModuleIdFromPoints(c.points, cages, modules, moduleBoundsMap),
            };
          }
          return { ...c, manualModule: true, moduleId: valStr };
        }
        return { ...c, [field]: value };
      })
    );
  };

  // ============================================================================
  // IMPORTACIÓN / EXPORTACIÓN (JSON, IMÁGENES, PNG, CSV, PDF CON CAPAS OCG)
  // ============================================================================
  const handleImageUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    targetField: 'logoDataUrl' | 'signatureDataUrl'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCompanyInfo((prev) => ({
        ...prev,
        [targetField]: typeof reader.result === 'string' ? reader.result : null,
      }));
      notify(
        targetField === 'logoDataUrl'
          ? 'Logotipo de empresa cargado'
          : 'Firma digital cargada para exportación PDF',
        'success'
      );
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleExportPNG = () => {
    const svgString = generateSvgStringForExport(
      svgRef.current,
      moduleBoundsMap,
      annotations,
      false,
      objects
    );
    if (!svgString) return;

    const svgBlob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 2400;
      canvas.height = 680;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      }
      URL.revokeObjectURL(url);

      const pngUrl = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = pngUrl;
      const fileSlug = slugifyCenterFileName(companyInfo, 'plano_centro');
      a.download = `${fileSlug}.png`;
      a.click();
      notify(`Imagen "${fileSlug}.png" descargada`, 'success');
    };
    img.src = url;
  };

  const handleExportInventorySummaryCSV = () => {
    if (summarizedEquipment.length === 0 && conduits.length === 0) {
      notify('No hay equipos ni canalizaciones para exportar', 'warn');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const rows = buildInventorySummaryCsvRows({
      companyInfo,
      objectsCount: objects.length,
      totalCableMeters,
      summarizedEquipment,
      conduits,
      cableSummaryByPhase,
      lightsAndSocketsPower,
      phaseConfigs,
      calculateConduitMetrics,
      getConduitModuleId: getConduitCurrentModuleId,
    });
    const filename = `${slugifyCenterFileName(companyInfo, 'centro_engorda')}_inventario_resumen_${today}.csv`;
    downloadCsvFile(filename, rows);
    notify(`Inventario exportado a "${filename}"`, 'success');
  };

  const handleExportMaintenanceCSV = () => {
    if (objects.length === 0) {
      notify('No hay equipos registrados para exportar', 'warn');
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    const rows = buildMaintenanceCsvRows({
      objects,
      phaseConfigs,
      getObjectModuleId: getObjectCurrentModuleId,
    });
    const filename = `${slugifyCenterFileName(companyInfo, 'centro_engorda')}_reporte_mantencion_${today}.csv`;
    downloadCsvFile(filename, rows);
    notify(`Reporte de mantención exportado a "${filename}"`, 'success');
  };

  const handleExportPDF = async () => {
    try {
      const svgEl = svgRef.current;
      if (!svgEl) return;

      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        notify(
          'Activa las ventanas emergentes (pop-ups) en tu navegador para abrir la vista previa PDF',
          'warn'
        );
        return;
      }

      const safeObjects = Array.isArray(objects) ? objects : [];
      const safeConduits = Array.isArray(conduits) ? conduits : [];
      const safeCages = Array.isArray(cages) ? cages : [];
      const safeAnnotations = Array.isArray(annotations) ? annotations : [];
      const safeModules = Array.isArray(modules) ? modules : [];

      const mapsLink = buildGoogleMapsLink(companyInfo.coordinates, companyInfo.googleMapsUrl);
      const freshModuleMap = resolveAllObjectModuleCodes(
        safeObjects,
        safeCages,
        safeModules,
        moduleBoundsMap
      );
      const safeSummary = buildEquipmentSummary(
        safeObjects,
        freshModuleMap,
        phaseConfigs,
        safeCages,
        safeModules,
        moduleBoundsMap
      );
      const freshLightsAndSocketsPower = buildLightsAndSocketsPowerSummary(
        safeObjects,
        safeCages,
        safeModules,
        moduleBoundsMap,
        freshModuleMap
      );
      const fileName = `${slugifyCenterFileName(companyInfo, 'plano_centro')}.pdf`;

      const htmlDoc = buildTechnicalSheetPreviewHtml({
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
        lightsAndSocketsPower: freshLightsAndSocketsPower,
        phaseConfigs,
        calculateConduitMetrics,
        resolveConduitModuleId: (c, cagesList, modsList) =>
          resolveConduitModuleId(c, cagesList, modsList, moduleBoundsMap),
      });

      printWindow.document.open();
      printWindow.document.write(htmlDoc);
      printWindow.document.close();

      let isPdfReady = false;
      let pendingAutoDownload = false;
      const downloadLink = printWindow.document.getElementById('btn-export-layered-pdf');
      const statusEl = printWindow.document.getElementById('pdf-layers-status');

      if (downloadLink) {
        downloadLink.onclick = (ev) => {
          if (!isPdfReady) {
            ev.preventDefault();
            pendingAutoDownload = true;
            if (statusEl) {
              statusEl.textContent =
                'Generando archivo PDF con capas, la descarga comenzará automáticamente al terminar...';
            }
            return false;
          }
          if (statusEl) {
            statusEl.textContent = `Descargando ${fileName} (capas activas incluidas)...`;
          }
          return true;
        };
      }

      let pdfBytes: Uint8Array;
      try {
        const { buildPdfWithLayersBytes } = await import('./utils/pdfLayerExporter');
        pdfBytes = await buildPdfWithLayersBytes({
          svgElement: svgEl,
          darkMode,
          fileName,
          companyInfo: {
            ...companyInfo,
            logoDataUrl: companyInfo.logoDataUrl || undefined,
            signatureDataUrl: companyInfo.signatureDataUrl || undefined,
          },
          mapsLink,
          cages: safeCages,
          objects: safeObjects,
          conduits: safeConduits,
          annotations: safeAnnotations,
          modules: safeModules,
          moduleBoundsMap,
          summarizedEquipment: safeSummary,
          lightsAndSocketsPower: freshLightsAndSocketsPower,
          phaseConfigs,
          conduitPhaseConfig: CONDUIT_PHASE_CONFIG,
          typeGenericLabels: TYPE_GENERIC_LABELS,
          calculateConduitMetrics,
          resolveConduitModuleId: (c, cagesList, modsList) =>
            resolveConduitModuleId(c, cagesList, modsList, moduleBoundsMap),
        });
      } catch (pdfErr: any) {
        if (!printWindow.closed) {
          if (statusEl) {
            statusEl.textContent = `Error al generar PDF: ${pdfErr?.message || 'Intenta nuevamente'}`;
          }
          if (downloadLink) {
            downloadLink.textContent = 'Error al preparar PDF';
          }
        }
        throw pdfErr;
      }

      if (!printWindow.closed) {
        const WinUint8 = (printWindow as unknown as { Uint8Array?: typeof Uint8Array }).Uint8Array || Uint8Array;
        const WinBlob = (printWindow as unknown as { Blob?: typeof Blob }).Blob || Blob;
        const WinURL = (printWindow as unknown as { URL?: typeof URL }).URL || URL;
        const pdfBlob = new WinBlob([new WinUint8(pdfBytes)], { type: 'application/pdf' });
        const blobUrl = WinURL.createObjectURL(pdfBlob);

        isPdfReady = true;
        if (statusEl) {
          statusEl.textContent =
            'PDF con capas listo (equipos y cableados R/S/T activables; plano base y tablas fijos).';
        }
        if (downloadLink) {
          downloadLink.setAttribute('href', blobUrl);
          downloadLink.setAttribute('download', fileName);
          downloadLink.removeAttribute('aria-disabled');
          downloadLink.classList.remove('is-loading');
          downloadLink.textContent = 'Exportar PDF (con Capas)';
          if (pendingAutoDownload) {
            downloadLink.click();
          }
        }
        printWindow.addEventListener('pagehide', () => {
          try {
            WinURL.revokeObjectURL(blobUrl);
          } catch {
            // ignore
          }
        });
      }
    } catch (err: any) {
      console.error('Error al generar PDF:', err);
      notify(`Error al generar PDF: ${err?.message || 'Revisa la consola'}`, 'warn');
    }
  };

  const mapsHref = buildGoogleMapsLink(companyInfo.coordinates, companyInfo.googleMapsUrl);

  return (
    <div
      ref={appContainerRef}
      className={`h-screen w-screen overflow-hidden flex flex-col select-none ${
        darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'
      }`}
    >
      {/* Inputs ocultos globales y lista compartida de tipos de canalización */}
      <input
        ref={logoInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'logoDataUrl')}
      />
      <input
        ref={signatureInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => handleImageUpload(e, 'signatureDataUrl')}
      />
      <datalist id="conduit-type-options">
        {CONDUIT_TYPE_OPTIONS.map((opt) => (
          <option key={opt} value={opt} />
        ))}
      </datalist>

      {/* BARRA SUPERIOR */}
      <TopHeader
        darkMode={darkMode}
        companyInfo={companyInfo}
        onTriggerLogoUpload={() => logoInputRef.current?.click()}
        onOpenCompanyModal={() => setShowCompanyModal(true)}
        onOpenAddSymbolModal={() => openAddSymbolModal()}
        canUndo={pastHistory.length > 0}
        canRedo={futureHistory.length > 0}
        onUndo={handleUndo}
        onRedo={handleRedo}
        lockCages={lockCages}
        onToggleLockCages={() =>
          setLockCages((v) => {
            const next = !v;
            notify(
              next
                ? 'Jaulas fijadas: su distribución queda protegida al mover equipos'
                : 'Jaulas desbloqueadas: puedes reposicionarlas en la retícula',
              'info'
            );
            return next;
          })
        }
        onOpenNewProjectModal={() => setShowNewProjectModal(true)}
        savedBlueprintsCount={savedBlueprints.length}
        onOpenCloudModal={() => {
          setCloudModalSaveAsNew(false);
          setShowCloudModal(true);
        }}
        onSaveToCloud={() => handleSaveToCloud()}
        onOpenSaveAsNewModal={() => {
          const baseName = (companyInfo.centerName || blueprintNameInput || 'Plano').trim();
          const suggested = /\s+v\d+$/i.test(baseName)
            ? baseName.replace(/\s+v(\d+)$/i, (_, n) => ` v${Number(n) + 1}`)
            : `${baseName} v2`;
          setBlueprintNameInput(suggested);
          setCloudModalSaveAsNew(true);
          setShowCloudModal(true);
        }}
        isSavingCloud={isSavingCloud}
        cloudStatus={cloudStatus}
        snapToWalkway={snapToWalkway}
        onToggleSnapToWalkway={() => setSnapToWalkway((v) => !v)}
        showLabels={showLabels}
        onToggleShowLabels={() => setShowLabels((v) => !v)}
        onToggleDarkMode={() => setDarkMode((v) => !v)}
        objectsCount={objects.length}
        onOpenInventoryModal={() => setShowInventoryModal(true)}
        onExportPNG={handleExportPNG}
        onOpenPreviewModal={() => setShowPreviewModal(true)}
        onExportPDF={handleExportPDF}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
      />

      {/* ÁREA DE TRABAJO CENTRAL */}
      <div className="flex-1 flex overflow-hidden relative">
        {showLeftSidebar && (
          <LeftSidebar
            darkMode={darkMode}
            activeTool={activeTool}
            onToggleDrawConduit={() => {
              if (activeTool === 'draw_conduit') {
                setDrawingPoints([]);
                setCursorSvgPos(null);
                setConduitBranchAnchor(null);
                setActiveTool('select');
              } else {
                setDrawingPoints([]);
                setConduitBranchAnchor(null);
                setActiveTool('draw_conduit');
                notify(
                  'Modo Trazo de Canalización: Haz clic en puntos del pasillo y doble clic para finalizar',
                  'info'
                );
              }
            }}
            conduitPhase={conduitPhase}
            onChangeConduitPhase={setConduitPhase}
            conduitType={conduitType}
            onChangeConduitType={setConduitType}
            conduitDropMeters={conduitDropMeters}
            onChangeConduitDropMeters={setConduitDropMeters}
            activeConduitPhaseSummary={activeConduitPhaseSummary}
            conduitOrthoMode={conduitOrthoMode}
            onChangeConduitOrthoMode={setConduitOrthoMode}
            onToggleDrawCage={() => {
              setDrawingPoints([]);
              setActiveTool((t) => (t === 'draw_cage' ? 'select' : 'draw_cage'));
              if (activeTool !== 'draw_cage') {
                notify(
                  `Modo Jaula (${newCageSizeMeters}m × ${newCageSizeMeters}m): Haz clic para ubicarla`,
                  'info'
                );
              }
            }}
            newCageSizeMeters={newCageSizeMeters}
            onChangeNewCageSizeMeters={setNewCageSizeMeters}
            newCageLabelInput={newCageLabelInput}
            onChangeNewCageLabelInput={setNewCageLabelInput}
            placeShapeTemplate={placeShapeTemplate}
            onSelectShapeToPlace={(shape) => {
              setPlaceShapeTemplate(shape);
              setActiveTool('place_shape');
              notify(`Haz clic en el plano para insertar "${shape.label}"`, 'info');
            }}
            isEditingCatalog={isEditingCatalog}
            onToggleCatalogEditor={() => {
              setIsEditingCatalog((v) => !v);
              setCatalogForm({
                editingIndex: null,
                label: '',
                brand: '',
                icon: 'submersible',
                phase: 'fotoperiodo',
                power: 1000,
                rotation: 0,
                customColor: '',
              });
            }}
            catalogForm={catalogForm}
            setCatalogForm={setCatalogForm}
            onSaveCatalogSymbol={handleSaveCatalogSymbol}
            phaseConfigs={phaseConfigs}
            symbolCatalog={symbolCatalog}
            placeTemplate={placeTemplate}
            onSelectSymbolToPlace={(item) => {
              setPlaceTemplate(item);
              setActiveTool('place');
              notify(`Haz clic en el plano para ubicar "${item.label}"`, 'info');
            }}
            onOpenAddSymbolModal={(preset) => openAddSymbolModal(preset)}
            onEditCatalogItem={handleEditCatalogItem}
            onDeleteCatalogItem={handleDeleteCatalogItem}
            onOpenCompanyModal={() => setShowCompanyModal(true)}
            onTriggerLogoUpload={() => logoInputRef.current?.click()}
            onTriggerSignatureUpload={() => signatureInputRef.current?.click()}
            searchQuery={searchQuery}
            onChangeSearchQuery={setSearchQuery}
            filterPhase={filterPhase}
            onChangeFilterPhase={setFilterPhase}
            filterStatus={filterStatus}
            onChangeFilterStatus={setFilterStatus}
          />
        )}

        <PlanCanvas
          svgRef={svgRef}
          darkMode={darkMode}
          showLeftSidebar={showLeftSidebar}
          onToggleLeftSidebar={() => setShowLeftSidebar((v) => !v)}
          showRightSidebar={showRightSidebar}
          onOpenRightSidebar={() => setShowRightSidebar(true)}
          cages={cages}
          metricsSummary={metrics}
          totalCableMeters={totalCableMeters}
          hasClipboardItem={Boolean(clipboardItem)}
          onPasteFromClipboard={pasteFromClipboard}
          activeTool={activeTool}
          onCancelTool={() => {
            setLinkingObjectId(null);
            setCursorSvgPos(null);
            setActiveTool('select');
          }}
          placeTemplate={placeTemplate}
          placeShapeTemplate={placeShapeTemplate}
          newCageSizeMeters={newCageSizeMeters}
          conduitPhase={conduitPhase}
          conduitBranchAnchor={conduitBranchAnchor}
          drawingPoints={drawingPoints}
          conduitOrthoMode={conduitOrthoMode}
          onToggleConduitOrthoMode={() => setConduitOrthoMode((v) => !v)}
          onFinishDrawingConduit={() => finishDrawingConduit()}
          onCancelConduitDrawing={() => {
            setDrawingPoints([]);
            setCursorSvgPos(null);
            setConduitBranchAnchor(null);
            setActiveTool('select');
          }}
          isPanning={isPanning}
          pan={pan}
          zoom={zoom}
          onZoomIn={() => {
            if (!lockZoom) setZoom((z) => Math.min(2.5, Number((z + 0.1).toFixed(2))));
          }}
          onZoomOut={() => {
            if (!lockZoom) setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))));
          }}
          onResetView={() => {
            if (!lockZoom) setZoom(0.84);
            setPan({ x: 24, y: 14 });
          }}
          onCanvasMouseDown={handleCanvasMouseDown}
          onCanvasDoubleClick={handleCanvasDoubleClick}
          onCanvasMouseMove={handleCanvasMouseMove}
          onCanvasMouseUp={handleCanvasMouseUp}
          onCanvasMouseLeave={handleCanvasMouseLeave}
          onWheel={handleWheel}
          onCanvasTouchStart={handleCanvasTouchStart}
          onCanvasTouchMove={handleCanvasTouchMove}
          onCanvasTouchEnd={handleCanvasTouchEnd}
          modules={modules}
          moduleBoundsMap={moduleBoundsMap}
          selectedModuleId={selectedModuleId}
          selectedId={selectedId}
          selectedKind={selectedKind}
          onModuleHeaderMouseDown={(e, mod, headerX, headerY) => {
            if (activeTool !== 'select' || e.button !== 0) return;
            e.stopPropagation();
            pushHistory();
            const coords = clientToSvgCoords(e.clientX, e.clientY);
            setSelectedModuleId(mod.id);
            setSelectedId(mod.id);
            setSelectedKind('module');
            setDraggingModuleId(mod.id);
            setDragOffset({ x: coords.x - headerX, y: coords.y - headerY });
          }}
          onModuleHeaderDoubleClick={(e, mod) => {
            e.stopPropagation();
            setSelectedModuleId(mod.id);
            setSelectedId(mod.id);
            setSelectedKind('module');
            setShowRightSidebar(true);
          }}
          trunkCoords={trunkCoords}
          showTrunkLabel={showTrunkLabel}
          trunkLabel={trunkLabel}
          onTrunkSelect={(openInspector) => {
            setSelectedId('TRUNK');
            setSelectedKind('trunk');
            if (openInspector) setShowRightSidebar(true);
          }}
          lockCages={lockCages}
          lockProjectors={lockProjectors}
          onToggleLockProjectors={() =>
            setLockProjectors((prev) => {
              const next = !prev;
              notify(
                next
                  ? 'Proyectores LED fijados (bloqueados contra movimiento)'
                  : 'Proyectores LED desbloqueados (se pueden mover)',
                'info'
              );
              return next;
            })
          }
          lockZoom={lockZoom}
          onToggleLockZoom={() =>
            setLockZoom((prev) => {
              const next = !prev;
              notify(next ? 'Zoom del plano fijado' : 'Zoom del plano desbloqueado', 'info');
              return next;
            })
          }
          onCageMouseDown={(e, cage) => {
            if (activeTool !== 'select' || e.button !== 0) return;
            e.stopPropagation();
            setSelectedId(cage.id);
            setSelectedKind('cage');
            if (!lockCages) {
              pushHistory();
              const coords = clientToSvgCoords(e.clientX, e.clientY);
              setDraggingCageId(cage.id);
              setDragOffset({ x: coords.x - cage.x, y: coords.y - cage.y });
            }
          }}
          onCageDoubleClick={(e, cage) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            setSelectedId(cage.id);
            setSelectedKind('cage');
            setShowRightSidebar(true);
          }}
          conduits={conduits}
          getConduitCurrentModuleId={getConduitCurrentModuleId}
          calculateConduitMetrics={calculateConduitMetrics}
          onConduitClick={(e, conduit, openInspector) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            setSelectedId(conduit.id);
            setSelectedKind('conduit');
            if (openInspector) setShowRightSidebar(true);
          }}
          onStartConduitFromNode={startConduitFromNode}
          cursorSvgPos={cursorSvgPos}
          conduitDropMeters={conduitDropMeters}
          annotations={annotations}
          onAnnotationMouseDown={(e, ann) => {
            if (activeTool !== 'select' || e.button !== 0) return;
            e.stopPropagation();
            pushHistory();
            const coords = clientToSvgCoords(e.clientX, e.clientY);
            setSelectedId(ann.id);
            setSelectedKind('annotation');
            setDraggingAnnotationId(ann.id);
            setDragOffset({ x: coords.x - ann.x, y: coords.y - ann.y });
          }}
          onAnnotationDoubleClick={(e, ann) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            setSelectedId(ann.id);
            setSelectedKind('annotation');
            setShowRightSidebar(true);
          }}
          filteredObjects={filteredObjects}
          showLabels={showLabels}
          phaseConfigs={phaseConfigs}
          onObjectMouseDown={(e, obj) => {
            if (activeTool !== 'select' || e.button !== 0) return;
            e.stopPropagation();
            setSelectedId(obj.id);
            setSelectedKind('object');
            if (lockProjectors && obj.type === 'proyector_led') {
              return;
            }
            pushHistory();
            setDraggingObjId(obj.id);
          }}
          onObjectDoubleClick={(e, obj) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            setSelectedId(obj.id);
            setSelectedKind('object');
            setShowRightSidebar(true);
          }}
          onObjectTouchStart={(e, obj) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            setSelectedId(obj.id);
            setSelectedKind('object');
            if (lockProjectors && obj.type === 'proyector_led') {
              return;
            }
            pushHistory();
            setDraggingObjId(obj.id);
          }}
          onHoverObject={setHoveredObj}
          activeHoveredObj={activeHoveredObj}
          draggingObjId={draggingObjId}
          selectedObject={selectedObject}
          linkingObject={linkingObject}
          onStartPickLeader={startPickLeader}
          onClearLeader={(obj) => {
            pushHistory();
            setObjects((prev) =>
              prev.map((o) =>
                o.id === obj.id
                  ? { ...o, leaderTarget: null, moduleId: detectModuleId(o.x, o.y) }
                  : o
              )
            );
            notify(`Vínculo eliminado de "${obj.tag}"`, 'info');
          }}
          onToggleLeaderArrow={(obj) => {
            pushHistory();
            setObjects((prev) =>
              prev.map((o) =>
                o.id === obj.id ? { ...o, leaderArrow: o.leaderArrow === false } : o
              )
            );
          }}
          onLeaderHandleMouseDown={(e, obj) => {
            if (activeTool !== 'select' || e.button !== 0) return;
            e.stopPropagation();
            pushHistory();
            setSelectedId(obj.id);
            setSelectedKind('object');
            setDraggingLeaderObjId(obj.id);
          }}
          onLeaderHandleTouchStart={(e, obj) => {
            if (activeTool !== 'select') return;
            e.stopPropagation();
            pushHistory();
            setSelectedId(obj.id);
            setSelectedKind('object');
            setDraggingLeaderObjId(obj.id);
          }}
          companyInfo={companyInfo}
          mapsHref={mapsHref}
        />

        {showRightSidebar && (
          <RightInspector
            darkMode={darkMode}
            autoHideRightPanel={autoHideRightPanel}
            onToggleAutoHide={() => setAutoHideRightPanel((v) => !v)}
            onClose={() => setShowRightSidebar(false)}
            selectedAnnotation={selectedAnnotation}
            selectedObject={selectedObject}
            selectedConduit={selectedConduit}
            selectedCage={selectedCage}
            selectedModule={selectedModule}
            onCopySelected={copySelectedToClipboard}
            onCutSelected={cutSelectedToClipboard}
            onDeleteAnnotation={(id) => deleteAnnotation(id)}
            onUpdateAnnotation={updateSelectedAnnotation}
            getObjectCurrentModuleId={getObjectCurrentModuleId}
            onDeleteObject={(id) => deleteObject(id)}
            onUpdateObject={updateSelectedObject}
            onStartPickLeader={startPickLeader}
            phaseConfigs={phaseConfigs}
            circuitEditorMode={circuitEditorMode}
            setCircuitEditorMode={setCircuitEditorMode}
            circuitForm={circuitForm}
            setCircuitForm={setCircuitForm}
            onSaveCircuitType={handleSaveCircuitType}
            calculateConduitMetrics={calculateConduitMetrics}
            getConduitCurrentModuleId={getConduitCurrentModuleId}
            onStartConduitFromNode={startConduitFromNode}
            modules={modules}
            onDeleteConduit={(id) => deleteConduit(id)}
            onUpdateConduit={updateSelectedConduit}
            onDeleteCage={(id) => deleteCage(id)}
            onUpdateCage={updateSelectedCage}
            onUpdateModule={updateSelectedModule}
            onCenterModuleHeader={centerModuleHeaderOverCages}
            totalCableMeters={totalCableMeters}
            cableSummaryByModule={cableSummaryByModule}
            trunkLabel={trunkLabel}
            onChangeTrunkLabel={setTrunkLabel}
            showTrunkLabel={showTrunkLabel}
            onChangeShowTrunkLabel={setShowTrunkLabel}
            companyInfo={companyInfo}
            onChangeTechnicalNote={(val) =>
              setCompanyInfo((prev) => ({ ...prev, technicalNote: val }))
            }
          />
        )}
      </div>

      {/* NOTIFICACIÓN TOAST */}
      {toast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 text-white text-xs font-bold shadow-xl flex items-center gap-2 border border-slate-700">
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast.message}</span>
        </div>
      )}

      {/* MODALES (CARGA DIFERIDA) */}
      <Suspense
        fallback={
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 backdrop-blur-[1px]">
            <div className="px-4 py-2 rounded-xl bg-white text-slate-700 text-xs font-semibold shadow-lg border border-slate-200">
              Cargando módulo...
            </div>
          </div>
        }
      >
        {showAddSymbolModal && (
          <AddSymbolModal
            darkMode={darkMode}
            batchSymbolForm={batchSymbolForm}
            setBatchSymbolForm={setBatchSymbolForm}
            phaseConfigs={phaseConfigs}
            modules={modules}
            onTypeChange={handleBatchSymbolTypeChange}
            onSubmit={handleInsertBatchSymbols}
            onClose={() => setShowAddSymbolModal(false)}
          />
        )}

        {showNewProjectModal && (
          <NewProjectModal
            darkMode={darkMode}
            newProjectForm={newProjectForm}
            setNewProjectForm={setNewProjectForm}
            onSubmit={handleCreateNewProject}
            onClose={() => setShowNewProjectModal(false)}
          />
        )}

        {showCloudModal && (
          <CloudProjectsModal
            darkMode={darkMode}
            blueprintNameInput={blueprintNameInput}
            setBlueprintNameInput={setBlueprintNameInput}
            onSaveNewToCloud={async (slugId, title) => {
              await handleSaveToCloud(slugId, title);
              setCloudModalSaveAsNew(false);
              setShowCloudModal(false);
            }}
            isSavingCloud={isSavingCloud}
            cloudSearchQuery={cloudSearchQuery}
            setCloudSearchQuery={setCloudSearchQuery}
            filteredBlueprints={filteredBlueprints}
            existingBlueprintIds={savedBlueprints.map((b) => b.id)}
            currentBlueprintId={currentBlueprintId}
            saveAsNewOnly={cloudModalSaveAsNew}
            onLoadFromCloud={handleLoadFromCloud}
            onDeleteFromCloud={handleDeleteFromCloud}
            onClose={() => {
              setShowCloudModal(false);
              setCloudModalSaveAsNew(false);
            }}
          />
        )}

        {showPreviewModal && (
          <PreviewSheetModal
            companyInfo={companyInfo}
            onChangeTechnicalNote={(val) =>
              setCompanyInfo((prev) => ({ ...prev, technicalNote: val }))
            }
            mapsHref={mapsHref}
            svgHtml={
              generateSvgStringForExport(svgRef.current, moduleBoundsMap, annotations, true, objects) || ''
            }
            cagesCount={cages.length}
            activeCagesCount={metrics.activeCages}
            objectsCount={objects.length}
            suppliedPowerKw={metrics.suppliedPowerKw}
            totalPowerKw={metrics.totalPowerKw}
            totalCableMeters={totalCableMeters}
            conduitsCount={conduits.length}
            summarizedEquipment={summarizedEquipment}
            phaseConfigs={phaseConfigs}
            cableSummaryByPhase={cableSummaryByPhase}
            conductorTotals={conductorTotals}
            lightsAndSocketsPower={lightsAndSocketsPower}
            onExportPNG={handleExportPNG}
            onExportPDF={handleExportPDF}
            onClose={() => setShowPreviewModal(false)}
          />
        )}

        {showInventoryModal && (
          <InventorySummaryModal
            darkMode={darkMode}
            objectsCount={objects.length}
            totalCableMeters={totalCableMeters}
            summarizedEquipment={summarizedEquipment}
            conduits={conduits}
            cableSummaryByPhase={cableSummaryByPhase}
            conductorTotals={conductorTotals}
            lightsAndSocketsPower={lightsAndSocketsPower}
            phaseConfigs={phaseConfigs}
            calculateConduitMetrics={calculateConduitMetrics}
            getConduitCurrentModuleId={getConduitCurrentModuleId}
            technicalNote={companyInfo.technicalNote ?? ''}
            onChangeTechnicalNote={(val) =>
              setCompanyInfo((prev) => ({ ...prev, technicalNote: val }))
            }
            onExportInventorySummaryCSV={handleExportInventorySummaryCSV}
            onExportMaintenanceCSV={handleExportMaintenanceCSV}
            onClose={() => setShowInventoryModal(false)}
          />
        )}

        {showCompanyModal && (
          <CompanyConfigModal
            darkMode={darkMode}
            companyInfo={companyInfo}
            setCompanyInfo={setCompanyInfo}
            onSyncBlueprintName={setBlueprintNameInput}
            onSaveAndClose={() => {
              setShowCompanyModal(false);
              notify('Información de proyecto y empresa actualizada', 'success');
            }}
            onClose={() => setShowCompanyModal(false)}
          />
        )}
      </Suspense>
    </div>
  );
}