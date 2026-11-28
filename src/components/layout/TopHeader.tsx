import React from 'react';
import {
  Building2,
  CloudUpload,
  Expand,
  Eye,
  FolderOpen,
  FolderPlus,
  Image as ImageIcon,
  Layers,
  Lock,
  Magnet,
  Minimize,
  MonitorPlay,
  Moon,
  PlusCircle,
  Printer,
  Redo2,
  Sun,
  Undo2,
  Unlock,
  Upload,
} from 'lucide-react';
import type { CompanyInfo } from '../../types/plan';

interface TopHeaderProps {
  darkMode: boolean;
  companyInfo: CompanyInfo;
  onTriggerLogoUpload: () => void;
  onOpenCompanyModal: () => void;
  onOpenAddSymbolModal: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  lockCages: boolean;
  onToggleLockCages: () => void;
  onOpenNewProjectModal: () => void;
  savedBlueprintsCount: number;
  onOpenCloudModal: () => void;
  onSaveToCloud: () => void;
  isSavingCloud: boolean;
  cloudStatus: string;
  snapToWalkway: boolean;
  onToggleSnapToWalkway: () => void;
  showLabels: boolean;
  onToggleShowLabels: () => void;
  onToggleDarkMode: () => void;
  objectsCount: number;
  onOpenInventoryModal: () => void;
  onExportPNG: () => void;
  onOpenPreviewModal: () => void;
  onExportPDF: () => void;
  onTriggerJsonImport: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
}

export const TopHeader: React.FC<TopHeaderProps> = ({
  darkMode,
  companyInfo,
  onTriggerLogoUpload,
  onOpenCompanyModal,
  onOpenAddSymbolModal,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  lockCages,
  onToggleLockCages,
  onOpenNewProjectModal,
  savedBlueprintsCount,
  onOpenCloudModal,
  onSaveToCloud,
  isSavingCloud,
  cloudStatus,
  snapToWalkway,
  onToggleSnapToWalkway,
  showLabels,
  onToggleShowLabels,
  onToggleDarkMode,
  objectsCount,
  onOpenInventoryModal,
  onExportPNG,
  onOpenPreviewModal,
  onExportPDF,
  onTriggerJsonImport,
  isFullscreen,
  onToggleFullscreen,
}) => {
  return (
    <header
      className={`z-30 border-b px-3 py-2 flex flex-wrap items-center justify-between gap-2 shadow-xs ${
        darkMode ? 'bg-slate-900 border-slate-800' : 'bg-white border-slate-200'
      }`}
    >
      {/* Izquierda: Identidad Empresa */}
      <div className="flex items-center gap-2.5 min-w-0">
        {companyInfo.logoDataUrl ? (
          <div
            onClick={onTriggerLogoUpload}
            title="Haz clic para cambiar logotipo"
            className="h-11 min-w-[110px] max-w-[190px] rounded-xl border border-slate-200/80 bg-white px-2 py-1 flex items-center justify-center cursor-pointer shadow-xs shrink-0"
          >
            <img
              src={companyInfo.logoDataUrl}
              alt="Logo Empresa"
              className="max-h-9 w-auto max-w-full object-contain"
            />
          </div>
        ) : (
          <div
            onClick={onTriggerLogoUpload}
            title="Haz clic para subir tu logotipo"
            className="h-11 px-3.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white font-extrabold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer shrink-0 transition-colors"
          >
            <Building2 className="w-4 h-4" />
            <span>BEQA</span>
          </div>
        )}

        <div className="min-w-0 hidden sm:block">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-extrabold truncate">{companyInfo.companyName}</span>
            <button
              onClick={onOpenCompanyModal}
              className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-sky-500/15 text-sky-600 dark:text-sky-400 hover:bg-sky-500/25 transition-colors"
            >
              Configurar
            </button>
          </div>
          <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate max-w-[200px]">
            {companyInfo.centerName}
          </p>
        </div>
      </div>

      {/* Centro: Título Principal Centrado */}
      <div className="flex-1 text-center px-2 min-w-[220px]">
        <h1 className="text-xs sm:text-sm md:text-base font-extrabold tracking-wide uppercase text-sky-700 dark:text-sky-400">
          PLATAFORMA DE DISTRIBUCION EQUIPOS EN CENTROS DE CULTIVO
        </h1>
      </div>

      {/* Derecha: Acciones Principales */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          onClick={onOpenAddSymbolModal}
          className="px-3 py-1.5 rounded-xl text-xs font-extrabold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1.5 shadow-xs transition-colors"
          title="Abrir menú para agregar uno o varios símbolos con la misma descripción"
        >
          <PlusCircle className="w-4 h-4" />
          <span>Agregar Símbolo</span>
        </button>

        <div className="flex items-center rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden">
          <button
            onClick={onUndo}
            disabled={!canUndo}
            className={`px-2 py-1.5 text-xs font-bold flex items-center gap-1 transition-colors disabled:opacity-40 ${
              darkMode
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Deshacer última acción (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onRedo}
            disabled={!canRedo}
            className={`px-2 py-1.5 text-xs font-bold border-l border-slate-200 dark:border-slate-700 flex items-center gap-1 transition-colors disabled:opacity-40 ${
              darkMode
                ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                : 'bg-white text-slate-700 hover:bg-slate-100'
            }`}
            title="Rehacer acción (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={onToggleLockCages}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-extrabold border flex items-center gap-1 transition-colors ${
            lockCages
              ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/40'
              : darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Fijar jaulas para no modificar su distribución al mover simbología"
        >
          {lockCages ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
          <span className="hidden xl:inline">{lockCages ? 'Jaulas Fijas' : 'Jaulas Libres'}</span>
        </button>

        <button
          onClick={onOpenNewProjectModal}
          className="px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 shadow-xs transition-colors"
          title="Nuevo Proyecto"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span className="hidden 2xl:inline">Nuevo</span>
        </button>

        <button
          onClick={onOpenCloudModal}
          className={`px-2.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition-colors ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-sky-300 hover:bg-slate-700'
              : 'bg-sky-50 border-sky-200 text-sky-800 hover:bg-sky-100'
          }`}
          title="Proyectos en la Nube"
        >
          <FolderOpen className="w-3.5 h-3.5 text-sky-500" />
          <span>({savedBlueprintsCount})</span>
        </button>

        <button
          onClick={onSaveToCloud}
          disabled={isSavingCloud}
          className="px-2.5 py-1.5 rounded-xl text-xs font-extrabold bg-amber-500 hover:bg-amber-600 text-slate-950 flex items-center gap-1 shadow-xs transition-colors disabled:opacity-60"
          title="Guardar en la Nube"
        >
          <CloudUpload className="w-3.5 h-3.5" />
          <span
            className={`w-2 h-2 rounded-full ${
              cloudStatus === 'connected'
                ? 'bg-emerald-700'
                : cloudStatus === 'connecting'
                ? 'bg-slate-700 animate-pulse'
                : 'bg-rose-700'
            }`}
          />
        </button>

        <button
          onClick={onToggleSnapToWalkway}
          className={`p-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition-colors ${
            snapToWalkway
              ? 'bg-blue-600 text-white border-blue-600'
              : darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Imán de pasillos"
        >
          <Magnet className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleShowLabels}
          className={`p-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 transition-colors ${
            showLabels
              ? 'bg-indigo-600 text-white border-indigo-600'
              : darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-300'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Mostrar/Ocultar etiquetas"
        >
          <Eye className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleDarkMode}
          className={`p-1.5 rounded-xl border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-amber-400'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Modo Oscuro / Claro"
        >
          {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
        </button>

        <button
          onClick={onOpenInventoryModal}
          className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-violet-600 hover:bg-violet-700 text-white flex items-center gap-1"
          title="Resumen e Inventario de Equipos"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>({objectsCount})</span>
        </button>

        <button
          onClick={onExportPNG}
          className="px-2 py-1.5 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white flex items-center gap-1"
          title="Exportar PNG"
        >
          <ImageIcon className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onOpenPreviewModal}
          className="px-2 py-1.5 rounded-xl text-xs font-bold bg-slate-700 hover:bg-slate-800 text-white flex items-center gap-1"
          title="Vista Previa Lámina Técnica"
        >
          <MonitorPlay className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onExportPDF}
          className="px-2.5 py-1.5 rounded-xl text-xs font-bold bg-sky-600 hover:bg-sky-700 text-white flex items-center gap-1"
          title="Exportar PDF"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>PDF</span>
        </button>

        <button
          onClick={onTriggerJsonImport}
          className={`p-1.5 rounded-xl text-xs font-bold border flex items-center gap-1 ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-200'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Cargar JSON"
        >
          <Upload className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={onToggleFullscreen}
          className={`p-1.5 rounded-xl border ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-200'
              : 'bg-white border-slate-200 text-slate-700'
          }`}
          title="Pantalla Completa"
        >
          {isFullscreen ? <Minimize className="w-3.5 h-3.5" /> : <Expand className="w-3.5 h-3.5" />}
        </button>
      </div>
    </header>
  );
};
