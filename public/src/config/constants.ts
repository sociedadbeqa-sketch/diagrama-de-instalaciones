import type {
  BasicShapeTemplate,
  CompanyInfo,
  ConduitPhaseConfigEntry,
  PhaseConfigEntry,
  SymbolTemplate,
} from '../types/plan';

// ============================================================================
// ESCALA BASE Y PASILLOS NORMATIVOS (JAULA = CUADRADO INTERIOR)
// ============================================================================
export const BASE_CAGE_PX = 112;
export const BASE_CAGE_METERS = 30;
export const OUTER_WALKWAY_METERS = 2;
export const INNER_WALKWAY_METERS = 2;
export const CENTRAL_WALKWAY_METERS = 3;
export const OUTER_WALKWAY_PX = 16;
export const INNER_WALKWAY_PX = 16;
export const CENTRAL_WALKWAY_PX = 24;
export const STANDARD_WALKWAY_WIDTH = INNER_WALKWAY_PX;

// ============================================================================
// TEXTOS NORMATIVOS Y NOTAS TÉCNICAS COMPARTIDAS (PREVIEW, RESUMEN Y PDF)
// ============================================================================
export const HOLGURA_FOOTNOTE_TEXT =
  'Corresponde al tramo de subida desde el pasillo hacia la caja de derivación/conexión instalada en cruz de San Andres.';

export const DEFAULT_TECHNICAL_NOTE =
  'Todas las cruces de San Andres cuentan con un tomacorriente de 220v industrial de 16A IP67.';

export const TYPE_GENERIC_LABELS: Record<string, string> = {
  luminaria: 'Luz Fotoperiodo',
  proyector_led: 'Proyector LED',
  enchufe_220v: 'Enchufe Industrial 220V',
  fotocelda: 'Fotocelda Crepuscular',
  tablero: 'Tablero Eléctrico IP66',
  energizador: 'Energizador / Telemetría',
  sensor: 'Sensor / Sonda Multiparámetro',
  camara: 'Cámara Submarina / PTZ',
  alimentador: 'Selector de Alimentación',
};

export const SYMBOL_PREFIX_MAP: Record<string, string> = {
  luminaria: 'FOT',
  proyector_led: 'PROY',
  enchufe_220v: 'ENCH',
  fotocelda: 'FC',
  tablero: 'TAB',
  energizador: 'ERG',
  sensor: 'SEN',
  camara: 'CAM',
  alimentador: 'ALI',
};

// Paleta de 32 colores básicos organizada en 4 filas x 8 columnas
export const BASIC_32_COLORS: string[] = [
  '#000000', '#334155', '#64748b', '#94a3b8', '#cbd5e1', '#ffffff', '#991b1b', '#dc2626',
  '#ef4444', '#f87171', '#c2410c', '#ea580c', '#f97316', '#f59e0b', '#eab308', '#fde047',
  '#4d7c0f', '#65a30d', '#15803d', '#16a34a', '#10b981', '#0d9488', '#0891b2', '#06b6d4',
  '#1e3a8a', '#1d4ed8', '#2563eb', '#3b82f6', '#4f46e5', '#7c3aed', '#a855f7', '#db2777',
];

export const BASIC_SHAPES_CATALOG: BasicShapeTemplate[] = [
  { shapeType: 'text', label: 'Cuadro de Texto' },
  { shapeType: 'arrow', label: 'Flecha' },
  { shapeType: 'rect', label: 'Cuadrado / Rectángulo' },
  { shapeType: 'circle', label: 'Círculo' },
  { shapeType: 'triangle', label: 'Triángulo' },
  { shapeType: 'diamond', label: 'Rombo' },
  { shapeType: 'line', label: 'Línea' },
];

export const INITIAL_COMPANY_INFO: CompanyInfo = {
  companyName: 'SERVICIOS BEQA SPA',
  projectName: 'Instalación Sistema Fotoperiodo e Infraestructura Eléctrica',
  projectDescription:
    'Distribución de luminarias sumergibles de fotoperiodo, proyectores LED, tableros IP66, tomas auxiliares 220V y telemetría en trenes de cultivo.',
  clientName: 'Salmones Austral S.A.',
  centerName: 'Centro de Engorda Navarro · Módulos 200 y 100',
  coordinates: '-41.784520, -73.124890',
  googleMapsUrl: 'https://www.google.com/maps/search/?api=1&query=-41.784520,-73.124890',
  code: 'SIEP-2026-01',
  responsibleName: 'Ing. Carlos Mendoza R.',
  responsibleRole: 'Jefe de Mantención Eléctrica & Fotoperiodo',
  responsibleLicense: 'SEC Clase A · Reg. 18.492',
  logoDataUrl: null,
  signatureDataUrl: null,
  technicalNote: DEFAULT_TECHNICAL_NOTE,
};

export const INITIAL_PHASE_CONFIG: Record<string, PhaseConfigEntry> = {
  fotoperiodo: { label: 'Fotoperiodo LED', color: '#f59e0b' },
  luces_perimetrales: { label: 'Luces Perimetrales', color: '#eab308' },
  cerco_electrico: { label: 'Cerco Eléctrico', color: '#dc2626' },
  fuerza_aux: { label: 'Fuerza 220V Auxiliar', color: '#2563eb' },
  control: { label: 'Fuerza y Control', color: '#ef4444' },
  monitoreo: { label: 'Sensores / Cámaras', color: '#06b6d4' },
  alimentacion: { label: 'Alimentación', color: '#10b981' },
};

export const CONDUIT_PHASE_CONFIG: Record<string, ConduitPhaseConfigEntry> = {
  fase_r: {
    label: 'Fase R (L1)',
    short: 'R / L1',
    color: '#dc2626',
    dashArray: 'none',
  },
  fase_s: {
    label: 'Fase S (L2)',
    short: 'S / L2',
    color: '#2563eb',
    dashArray: '10 5',
  },
  fase_t: {
    label: 'Fase T (L3)',
    short: 'T / L3',
    color: '#16a34a',
    dashArray: '4 4',
  },
  trifasico: {
    label: 'Trifásico (3F+N+T)',
    short: '3F+N+T',
    color: '#9333ea',
    dashArray: '14 4 3 4',
  },
  control: {
    label: 'Control / Fotoperiodo',
    short: 'CTRL',
    color: '#f59e0b',
    dashArray: '7 4',
  },
};

export const CONDUIT_TYPE_OPTIONS: string[] = [
  'Ducto HDPE 32mm PN10',
  'Ducto HDPE 25mm PN10',
  'Conduit PVC',
  'Conduit EMT Galvanizado',
  'Tubería Flexible Corrugada',
  'Bandeja Portaconductores',
  'Tendido Submarino Directo',
];

export const STATUS_CONFIG: Record<string, { label: string; color: string; dot: string }> = {
  operativo: { label: 'Operativo', color: '#10b981', dot: 'bg-emerald-500' },
  mantencion: { label: 'En Mantención', color: '#f59e0b', dot: 'bg-amber-500' },
  falla: { label: 'Falla / Alerta', color: '#ef4444', dot: 'bg-rose-500' },
};

export const PROYECTOR_LED_TEMPLATE: SymbolTemplate = {
  type: 'proyector_led',
  label: 'Proyector LED',
  brand: 'Signify / Philips',
  icon: 'sun',
  phase: 'luces_perimetrales',
  power: 400,
  rotation: 180,
  customColor: '',
};

export const SYMBOL_CATALOG: SymbolTemplate[] = [
  {
    type: 'luminaria',
    label: 'Luz Fotoperiodo',
    brand: 'Aqualed',
    icon: 'submersible',
    phase: 'fotoperiodo',
    power: 1000,
    rotation: 0,
    customColor: '',
  },
  PROYECTOR_LED_TEMPLATE,
  {
    type: 'enchufe_220v',
    label: 'Enchufe Industrial 220V',
    brand: 'Mennekes',
    icon: 'plug',
    phase: 'fuerza_aux',
    power: 3520,
    rotation: 0,
    amperage: '16A',
    ipGrade: 'IP67',
    customColor: '',
  },
  {
    type: 'fotocelda',
    label: 'Fotocelda Crepuscular',
    brand: 'Finder',
    icon: 'eye',
    phase: 'fotoperiodo',
    power: 15,
    rotation: 0,
    luxThreshold: '15 Lux',
    controlledCircuit: 'Contactor Fotoperiodo',
    customColor: '',
  },
  {
    type: 'tablero',
    label: 'Tablero Eléctrico IP66',
    brand: 'Schneider Electric',
    icon: 'zap',
    phase: 'control',
    power: 1200,
    rotation: 0,
    customColor: '',
  },
  {
    type: 'energizador',
    label: 'Energizador / Cerco Eléctrico',
    brand: 'JVA',
    icon: 'radio',
    phase: 'cerco_electrico',
    power: 450,
    rotation: 0,
    customColor: '',
  },
  {
    type: 'sensor',
    label: 'Sensor / Sonda Multiparámetro',
    brand: 'OxyGuard',
    icon: 'cpu',
    phase: 'monitoreo',
    power: 60,
    rotation: 0,
    customColor: '',
  },
  {
    type: 'camara',
    label: 'Cámara Submarina / PTZ',
    brand: 'Hikvision',
    icon: 'camera',
    phase: 'monitoreo',
    power: 85,
    rotation: 0,
    customColor: '',
  },
  {
    type: 'alimentador',
    label: 'Selector de Alimentación',
    brand: 'AKVA Group',
    icon: 'compass',
    phase: 'alimentacion',
    power: 350,
    rotation: 0,
    customColor: '',
  },
];

export const ICON_TO_TYPE_MAP: Record<string, string> = {
  submersible: 'luminaria',
  sun: 'proyector_led',
  plug: 'enchufe_220v',
  eye: 'fotocelda',
  zap: 'tablero',
  radio: 'energizador',
  cpu: 'sensor',
  camera: 'camara',
  compass: 'alimentador',
};
