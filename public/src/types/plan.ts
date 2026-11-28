export interface Point2D {
  x: number;
  y: number;
}

export interface ModuleConfig {
  id: string;
  name: string;
  subtitle?: string;
  originX: number;
  originY: number;
  headerOffsetX?: number;
  headerOffsetY?: number;
  rows: number;
  cols: number;
  cageSize: number;
  cageSizeMeters: number;
  walkwayWidth: number;
  centralWalkwayWidth?: number;
  startNumber: number;
}

export interface Cage {
  id: string;
  number: number;
  label?: string;
  showLabel?: boolean;
  moduleId: string;
  row?: number;
  col?: number;
  x: number;
  y: number;
  size: number;
  sizeMeters: number;
  dimensions?: string;
  depth?: string;
  species?: string;
  biomassTons?: number;
  photoperiodActive: boolean;
  targetLux?: number;
  notes?: string;
}

export interface PlanObject {
  id: string;
  tag: string;
  genericName?: string;
  brand?: string;
  type: string;
  icon: string;
  phase: string;
  power: number;
  watts?: number;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  customColor?: string;
  amperage?: string;
  ipGrade?: string;
  luxThreshold?: string;
  controlledCircuit?: string;
  spec: string;
  status: string;
  x: number;
  y: number;
  moduleId: string;
  locationLabel?: string;
  description?: string;
  lastInspection?: string;
}

export interface Conduit {
  id: string;
  tag: string;
  phase: string;
  moduleId?: string;
  manualModule?: boolean;
  parentConduitId?: string | null;
  cableSpec: string;
  conduitType?: string;
  conduitSpec?: string;
  dropMeters?: number;
  points: Point2D[];
}

export interface AnnotationItem {
  id: string;
  shapeType: 'text' | 'arrow' | 'rect' | 'circle' | 'triangle' | 'diamond' | 'line' | string;
  text?: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
  strokeColor?: string;
  fillColor?: string;
  fillOpacity?: number;
  strokeWidth?: number;
  fontSize?: number;
  textColor?: string;
  rotation?: number;
}

export interface CompanyInfo {
  companyName: string;
  projectName: string;
  projectDescription: string;
  clientName: string;
  centerName: string;
  coordinates: string;
  googleMapsUrl: string;
  code: string;
  responsibleName: string;
  responsibleRole: string;
  responsibleLicense: string;
  logoDataUrl: string | null;
  signatureDataUrl: string | null;
  technicalNote: string;
}

export interface PhaseConfigEntry {
  label: string;
  color: string;
}

export interface ConduitPhaseConfigEntry {
  label: string;
  short: string;
  color: string;
  dashArray: string;
}

export interface SymbolTemplate {
  type: string;
  label: string;
  brand?: string;
  icon: string;
  phase: string;
  power: number;
  rotation?: number;
  customColor?: string;
  amperage?: string;
  ipGrade?: string;
  luxThreshold?: string;
  controlledCircuit?: string;
}

export interface BasicShapeTemplate {
  shapeType: string;
  label: string;
}

export interface AxisInterval {
  start: number;
  end: number;
  meters: number;
}

export interface AxisMeterSegment {
  pxStart: number;
  pxEnd: number;
  mStart: number;
  mEnd: number;
}

export interface ModuleBounds {
  hasCages: boolean;
  count: number;
  boxX: number;
  boxY: number;
  totalW: number;
  totalH: number;
  midY: number;
  rightEdge: number;
  leftEdge: number;
  bottomEdge: number;
  colIntervals: AxisInterval[];
  rowIntervals: AxisInterval[];
  xSegments: AxisMeterSegment[];
  ySegments: AxisMeterSegment[];
}

export interface ConduitMetrics {
  horizontalMeters: number;
  dropMeters: number;
  perSegmentDropMeters: number;
  segmentCount: number;
  totalMeters: number;
}

export interface CablePhaseSummary {
  moduleId: string;
  phase: string;
  label: string;
  short: string;
  color: string;
  count: number;
  horizontalMeters: number;
  dropMeters: number;
  totalMeters: number;
}

export interface ModuleCableSummary {
  moduleId: string;
  moduleName: string;
  totalMeters: number;
  phases: CablePhaseSummary[];
}

export interface TableroSummaryItem {
  tag: string;
  effectiveColor: string;
  statusColor: string;
  rotation: number;
  flipX: boolean;
  flipY: boolean;
}

export interface EquipmentSummaryEntry {
  key: string;
  genericName: string;
  brand: string;
  spec: string;
  notesLabel: string;
  phase: string;
  systemLabel: string;
  unitPower: number;
  totalPower: number;
  count: number;
  tags: string[];
  tableroItems: TableroSummaryItem[];
  modules: Set<string>;
  locations: Map<string, string>;
  statuses: string[];
  modulesLabel: string;
  locationsLabel: string;
  tagsLabel: string;
  summaryStatus: string;
}

export type ActiveTool = 'select' | 'place' | 'place_shape' | 'draw_cage' | 'draw_conduit';
export type SelectedKind = 'object' | 'cage' | 'module' | 'conduit' | 'annotation' | 'trunk' | null;

export interface BatchSymbolForm {
  symbolType: string;
  genericName: string;
  spec: string;
  phase: string;
  power: number;
  brand: string;
  quantity: number;
  rotation: number;
  customColor: string;
  targetModuleId: string;
  saveInPalette: boolean;
}

export interface CatalogFormState {
  editingIndex: number | null;
  label: string;
  brand: string;
  icon: string;
  phase: string;
  power: number;
  rotation: number;
  customColor: string;
}

export interface NewProjectFormState {
  projectName: string;
  projectDescription: string;
  clientName: string;
  centerName: string;
  coordinates: string;
  googleMapsUrl: string;
  clearExistingObjects: boolean;
  mod1Name: string;
  mod1Rows: number;
  mod1Cols: number;
  mod1StartNumber: number;
  mod1CageMeters: number;
  hasMod2: boolean;
  mod2Name: string;
  mod2Rows: number;
  mod2Cols: number;
  mod2StartNumber: number;
  mod2CageMeters: number;
}
