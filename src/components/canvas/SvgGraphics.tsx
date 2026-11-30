import React from 'react';
import {
  ArrowRight,
  Camera,
  Circle,
  Compass,
  Cpu,
  Diamond,
  Eye,
  Minus,
  Radio,
  Square,
  Triangle,
  Type,
  Zap,
} from 'lucide-react';
import {
  BASIC_32_COLORS,
  CONDUIT_PHASE_CONFIG,
  STATUS_CONFIG,
} from '../../config/constants';
import type { AnnotationItem, PhaseConfigEntry, PlanObject } from '../../types/plan';

interface PhaseLineSwatchProps {
  phase: string;
  color?: string;
  className?: string;
  viewBox?: string;
}

export const PhaseLineSwatch: React.FC<PhaseLineSwatchProps> = ({
  phase,
  color,
  className = 'w-8 h-2.5 shrink-0',
  viewBox = '0 0 44 10',
}) => {
  const pCfg = CONDUIT_PHASE_CONFIG[phase] || CONDUIT_PHASE_CONFIG.fase_r;
  const strokeColor = color || pCfg.color;
  const x2 = viewBox === '0 0 36 10' ? 34 : 42;
  return (
    <svg viewBox={viewBox} className={className} aria-hidden="true">
      <line
        x1="2"
        y1="5"
        x2={x2}
        y2="5"
        stroke={strokeColor}
        strokeWidth="3"
        strokeLinecap="round"
        strokeDasharray={pCfg.dashArray && pCfg.dashArray !== 'none' ? pCfg.dashArray : undefined}
      />
    </svg>
  );
};

interface TableroMiniIconProps {
  effectiveColor: string;
  statusColor: string;
  rotation?: number;
  flipX?: boolean;
  flipY?: boolean;
  darkMode: boolean;
}

export const TableroMiniIcon: React.FC<TableroMiniIconProps> = ({
  effectiveColor,
  statusColor,
  rotation = 0,
  flipX = false,
  flipY = false,
  darkMode,
}) => (
  <svg viewBox="-21 -21 42 42" className="w-5 h-5 shrink-0" aria-hidden="true">
    <g transform={`scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1}) rotate(${rotation || 0})`}>
      <circle
        r="17"
        fill={darkMode ? '#0f172a' : '#ffffff'}
        stroke={effectiveColor}
        strokeWidth="2.6"
      />
      <rect x="-7" y="-8" width="14" height="16" rx="2" fill={effectiveColor} />
      <polygon points="1,-5 -3,1 0,1 -1,5 4,-1 1,-1" fill="#ffffff" />
    </g>
    <circle
      cx="13"
      cy="-13"
      r="4.8"
      fill={statusColor}
      stroke={darkMode ? '#0f172a' : '#ffffff'}
      strokeWidth="1.6"
    />
  </svg>
);

export const EnchufeMiniIcon: React.FC<TableroMiniIconProps> = ({
  effectiveColor,
  statusColor,
  rotation = 0,
  flipX = false,
  flipY = false,
  darkMode,
}) => (
  <svg viewBox="-21 -21 42 42" className="w-5 h-5 shrink-0" aria-hidden="true">
    <g transform={`scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1}) rotate(${rotation || 0})`}>
      <circle
        r="17"
        fill={darkMode ? '#0f172a' : '#ffffff'}
        stroke={effectiveColor}
        strokeWidth="2.6"
      />
      <rect x="-8" y="-8" width="16" height="16" rx="4" fill={effectiveColor} />
      <circle cx="-3.5" cy="-1.5" r="1.6" fill="#ffffff" />
      <circle cx="3.5" cy="-1.5" r="1.6" fill="#ffffff" />
      <rect x="-1.2" y="2.5" width="2.4" height="3.2" rx="0.6" fill="#fde047" />
    </g>
    <circle
      cx="13"
      cy="-13"
      r="4.8"
      fill={statusColor}
      stroke={darkMode ? '#0f172a' : '#ffffff'}
      strokeWidth="1.6"
    />
  </svg>
);

interface Basic32ColorGridProps {
  selectedHex?: string;
  onSelectHex: (hex: string) => void;
}

export const Basic32ColorGrid: React.FC<Basic32ColorGridProps> = ({
  selectedHex,
  onSelectHex,
}) => (
  <div className="grid grid-cols-8 gap-1 p-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/70">
    {BASIC_32_COLORS.map((hex) => {
      const isCurrent = (selectedHex || '').toLowerCase() === hex.toLowerCase();
      return (
        <button
          key={hex}
          type="button"
          onClick={() => onSelectHex(hex)}
          className={`w-5 h-5 rounded-md border transition-transform hover:scale-110 ${
            isCurrent
              ? 'ring-2 ring-sky-500 border-white scale-110'
              : 'border-slate-300 dark:border-slate-600'
          }`}
          style={{ backgroundColor: hex }}
          title={hex.toUpperCase()}
        />
      );
    })}
  </div>
);

export const ShapeIcon: React.FC<{ shapeType: string }> = ({ shapeType }) => {
  switch (shapeType) {
    case 'text':
      return <Type className="w-4 h-4 text-sky-600" />;
    case 'arrow':
      return <ArrowRight className="w-4 h-4 text-sky-600" />;
    case 'rect':
      return <Square className="w-4 h-4 text-sky-600" />;
    case 'circle':
      return <Circle className="w-4 h-4 text-sky-600" />;
    case 'triangle':
      return <Triangle className="w-4 h-4 text-sky-600" />;
    case 'diamond':
      return <Diamond className="w-4 h-4 text-sky-600" />;
    default:
      return <Minus className="w-4 h-4 text-sky-600" />;
  }
};

export const PalettePreviewIcon: React.FC<{ iconName: string; colorOverride?: string }> = ({
  iconName,
  colorOverride = '',
}) => {
  const strokeCol = colorOverride || '#f59e0b';
  const proyCol = colorOverride || '#1d4ed8';
  switch (iconName) {
    case 'submersible':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5">
          <g transform="translate(16, 16)">
            <circle cx="0" cy="1" r="13" fill={strokeCol} fillOpacity="0.2" />
            <line
              x1="0"
              y1="-14"
              x2="0"
              y2="-9"
              stroke={strokeCol}
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <rect x="-5.5" y="-9" width="11" height="3.5" rx="1.5" fill={strokeCol} />
            <rect
              x="-4.5"
              y="-5.5"
              width="9"
              height="14"
              rx="4"
              fill="#fef3c7"
              stroke={strokeCol}
              strokeWidth="1.8"
            />
            <rect x="-1.8" y="-3.5" width="3.6" height="9.5" rx="1.5" fill={strokeCol} />
            <line x1="-5" y1="0" x2="5" y2="0" stroke={strokeCol} strokeWidth="1.3" />
            <line x1="-5" y1="4.5" x2="5" y2="4.5" stroke={strokeCol} strokeWidth="1.3" />
            <path d="M -4,8.5 L 4,8.5 L 2.8,11.5 L -2.8,11.5 Z" fill={strokeCol} />
            <line
              x1="-8"
              y1="0"
              x2="-12"
              y2="-2"
              stroke={strokeCol}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <line
              x1="8"
              y1="0"
              x2="12"
              y2="-2"
              stroke={strokeCol}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>
        </svg>
      );
    case 'sun':
      return (
        <svg viewBox="0 0 32 32" className="w-5 h-5">
          <g transform="translate(13, 18) rotate(-42)">
            <polygon points="6,-8 22,-15 22,15 6,8" fill={proyCol} fillOpacity="0.25" />
            <line
              x1="8"
              y1="-4"
              x2="19"
              y2="-9"
              stroke={proyCol}
              strokeWidth="1.3"
              strokeDasharray="2 2"
            />
            <line
              x1="8"
              y1="0"
              x2="20"
              y2="0"
              stroke={proyCol}
              strokeWidth="1.3"
              strokeDasharray="2 2"
            />
            <line
              x1="8"
              y1="4"
              x2="19"
              y2="9"
              stroke={proyCol}
              strokeWidth="1.3"
              strokeDasharray="2 2"
            />
            <rect x="-11" y="-2" width="3.5" height="4" rx="1" fill={proyCol} />
            <path
              d="M -2,-10 L -8,-10 L -8,10 L -2,10"
              fill="none"
              stroke={proyCol}
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <rect
              x="-3"
              y="-8.5"
              width="9"
              height="17"
              rx="2"
              fill="#ffffff"
              stroke={proyCol}
              strokeWidth="1.8"
            />
            <circle cx="0" cy="-4" r="1" fill={proyCol} />
            <circle cx="3" cy="-4" r="1" fill={proyCol} />
            <circle cx="0" cy="0" r="1" fill={proyCol} />
            <circle cx="3" cy="0" r="1" fill={proyCol} />
            <circle cx="0" cy="4" r="1" fill={proyCol} />
            <circle cx="3" cy="4" r="1" fill={proyCol} />
          </g>
        </svg>
      );
    case 'plug':
      return <Zap className="w-4 h-4" style={{ color: colorOverride || '#2563eb' }} />;
    case 'eye':
      return <Eye className="w-4 h-4" style={{ color: colorOverride || '#f59e0b' }} />;
    case 'zap':
      return <Zap className="w-4 h-4" style={{ color: colorOverride || '#ef4444' }} />;
    case 'radio':
      return <Radio className="w-4 h-4" style={{ color: colorOverride || '#dc2626' }} />;
    case 'cpu':
      return <Cpu className="w-4 h-4" style={{ color: colorOverride || '#06b6d4' }} />;
    case 'camera':
      return <Camera className="w-4 h-4" style={{ color: colorOverride || '#06b6d4' }} />;
    case 'ponton':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6">
          <polygon
            points="1.5,9 22.5,9 30,13 30,19 22.5,23 1.5,23"
            fill="#8ea0b5"
            stroke={colorOverride || '#475569'}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <rect x="2" y="9.5" width="1.2" height="1.2" fill="#111827" />
          <rect x="2" y="21.3" width="1.2" height="1.2" fill="#111827" />
          <rect x="21" y="9.5" width="1.2" height="1.2" fill="#111827" />
          <rect x="21" y="21.3" width="1.2" height="1.2" fill="#111827" />
          <rect
            x="2.8"
            y="10.8"
            width="19.8"
            height="10.4"
            fill="#84cc16"
            stroke="#4d7c0f"
            strokeWidth="0.7"
          />
          <rect
            x="3.7"
            y="11.8"
            width="7.4"
            height="8.4"
            rx="1"
            fill="#2c3748"
            stroke="#1e293b"
            strokeWidth="0.7"
          />
          <rect x="9.3" y="12.6" width="1" height="2" rx="0.3" fill="#7dd3fc" />
          <rect x="9.3" y="17.4" width="1" height="2" rx="0.3" fill="#7dd3fc" />
          <rect x="13" y="12.1" width="3.4" height="3.4" rx="0.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.5" />
          <rect x="14.1" y="13.2" width="1.2" height="1.2" fill="#e0f2fe" />
          <rect x="17.6" y="12.1" width="3.4" height="3.4" rx="0.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.5" />
          <rect x="18.7" y="13.2" width="1.2" height="1.2" fill="#e0f2fe" />
          <rect x="13" y="16.5" width="3.4" height="3.4" rx="0.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.5" />
          <rect x="14.1" y="17.6" width="1.2" height="1.2" fill="#e0f2fe" />
          <rect x="17.6" y="16.5" width="3.4" height="3.4" rx="0.6" fill="#0ea5e9" stroke="#0369a1" strokeWidth="0.5" />
          <rect x="18.7" y="17.6" width="1.2" height="1.2" fill="#e0f2fe" />
          <rect x="28.8" y="14.3" width="2.2" height="3.4" fill="#dc2626" />
          <rect x="29.3" y="14.8" width="1.2" height="2.4" fill="#ef4444" />
        </svg>
      );
    default:
      return <Compass className="w-4 h-4" style={{ color: colorOverride || '#10b981' }} />;
  }
};

export const AnnotationGraphic: React.FC<{ ann: AnnotationItem; isSelected: boolean }> = ({
  ann,
  isSelected,
}) => {
  const w = Math.max(20, Number(ann.width) || 100);
  const h = Math.max(16, Number(ann.height) || 50);
  const halfW = w / 2;
  const halfH = h / 2;
  const rot = Number(ann.rotation) || 0;
  const stroke = ann.strokeColor || '#0284c7';
  const fill = ann.fillColor || '#ffffff';
  const fillOpacity = ann.fillOpacity ?? 0.35;
  const strokeWidth = Number(ann.strokeWidth) || 2.5;
  const fontSize = Number(ann.fontSize) || 12;
  const textColor = ann.textColor || '#0f172a';
  const lines = (ann.text || '').split('\n');

  return (
    <g transform={`rotate(${rot})`}>
      {isSelected && (
        <rect
          x={-halfW - 6}
          y={-halfH - 6}
          width={w + 12}
          height={h + 12}
          rx="6"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="1.8"
          strokeDasharray="4 3"
        />
      )}

      {ann.shapeType === 'text' && (
        <g>
          <rect
            x={-halfW}
            y={-halfH}
            width={w}
            height={h}
            rx="6"
            fill={fill}
            fillOpacity={fillOpacity}
            stroke={stroke}
            strokeWidth={strokeWidth}
          />
          {lines.map((line, idx) => {
            const offsetY = (idx - (lines.length - 1) / 2) * (fontSize + 4) + fontSize * 0.35;
            return (
              <text
                key={idx}
                x="0"
                y={offsetY}
                textAnchor="middle"
                fontSize={fontSize}
                fontWeight="700"
                fill={textColor}
              >
                {line}
              </text>
            );
          })}
        </g>
      )}

      {ann.shapeType === 'rect' && (
        <rect
          x={-halfW}
          y={-halfH}
          width={w}
          height={h}
          rx="4"
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {ann.shapeType === 'circle' && (
        <ellipse
          cx="0"
          cy="0"
          rx={halfW}
          ry={halfH}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
        />
      )}

      {ann.shapeType === 'triangle' && (
        <polygon
          points={`0,${-halfH} ${halfW},${halfH} ${-halfW},${halfH}`}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {ann.shapeType === 'diamond' && (
        <polygon
          points={`0,${-halfH} ${halfW},0 0,${halfH} ${-halfW},0`}
          fill={fill}
          fillOpacity={fillOpacity}
          stroke={stroke}
          strokeWidth={strokeWidth}
          strokeLinejoin="round"
        />
      )}

      {ann.shapeType === 'line' && (
        <g>
          <line x1={-halfW} y1="0" x2={halfW} y2="0" stroke="transparent" strokeWidth="14" />
          <line
            x1={-halfW}
            y1="0"
            x2={halfW}
            y2="0"
            stroke={stroke}
            strokeWidth={strokeWidth + 1}
            strokeLinecap="round"
          />
        </g>
      )}

      {ann.shapeType === 'arrow' && (
        <g>
          <rect x={-halfW} y={-12} width={w} height={24} fill="transparent" />
          <line
            x1={-halfW}
            y1="0"
            x2={halfW - 14}
            y2="0"
            stroke={stroke}
            strokeWidth={strokeWidth + 1.2}
            strokeLinecap="round"
          />
          <polygon points={`${halfW},0 ${halfW - 16},-9 ${halfW - 16},9`} fill={stroke} />
        </g>
      )}

      {ann.shapeType !== 'text' && ann.text && ann.text.trim() !== '' && (
        <text
          x="0"
          y={fontSize * 0.35}
          textAnchor="middle"
          fontSize={fontSize}
          fontWeight="800"
          fill={textColor}
        >
          {ann.text}
        </text>
      )}
    </g>
  );
};

interface SymbolGraphicProps {
  obj: PlanObject;
  isSelected: boolean;
  darkMode: boolean;
  showLabels: boolean;
  phaseConfigs: Record<string, PhaseConfigEntry>;
}

export const SymbolGraphic: React.FC<SymbolGraphicProps> = ({
  obj,
  isSelected,
  darkMode,
  showLabels,
  phaseConfigs,
}) => {
  const phaseColor = phaseConfigs[obj.phase]?.color || '#0284c7';
  const effectiveColor =
    obj.customColor && obj.customColor.trim() ? obj.customColor.trim() : phaseColor;
  const proyectorStroke =
    obj.customColor && obj.customColor.trim() ? obj.customColor.trim() : '#1d4ed8';
  const statusColor = STATUS_CONFIG[obj.status]?.color || '#10b981';
  const rot = Number(obj.rotation) || 0;
  const scaleX = obj.flipX ? -1 : 1;
  const scaleY = obj.flipY ? -1 : 1;

  return (
    <g>
      {isSelected && obj.type !== 'ponton' && (
        <circle
          data-pdf-selection-ring="true"
          r="24"
          fill="none"
          stroke="#0284c7"
          strokeWidth="2"
          strokeDasharray="4 3"
        />
      )}

      <g transform={`scale(${scaleX}, ${scaleY}) rotate(${rot})`}>
        {obj.type === 'luminaria' ? (
          <g>
            <circle
              cx="0"
              cy="2"
              r="22"
              fill={effectiveColor}
              fillOpacity="0.22"
              pointerEvents="none"
            />
            <path
              d="M -18,-4 Q -15,-7 -12,-4 Q -9,-1 -6,-4"
              fill="none"
              stroke="#0284c7"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <path
              d="M 6,-4 Q 9,-7 12,-4 Q 15,-1 18,-4"
              fill="none"
              stroke="#0284c7"
              strokeWidth="1.4"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1="-20"
              x2="0"
              y2="-14"
              stroke={effectiveColor}
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <rect x="-3.2" y="-15" width="6.4" height="4" rx="1.2" fill={effectiveColor} />
            <rect
              x="-6.5"
              y="-11.5"
              width="13"
              height="4.5"
              rx="1.8"
              fill={darkMode ? '#1e293b' : '#ffffff'}
              stroke={effectiveColor}
              strokeWidth="2"
            />
            <rect
              x="-5.5"
              y="-7"
              width="11"
              height="16.5"
              rx="4.5"
              fill="#fef3c7"
              stroke={effectiveColor}
              strokeWidth="2"
            />
            <rect x="-2.2" y="-4.5" width="4.4" height="11.5" rx="2" fill={effectiveColor} />
            <line x1="-6.5" y1="-2" x2="6.5" y2="-2" stroke={effectiveColor} strokeWidth="1.4" />
            <line x1="-6.5" y1="4" x2="6.5" y2="4" stroke={effectiveColor} strokeWidth="1.4" />
            <path d="M -5.5,9.5 L 5.5,9.5 L 3.8,13.5 L -3.8,13.5 Z" fill={effectiveColor} />
            <line
              x1="-10"
              y1="-1"
              x2="-15"
              y2="-3"
              stroke={effectiveColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="-10"
              y1="5"
              x2="-15"
              y2="8"
              stroke={effectiveColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="-1"
              x2="15"
              y2="-3"
              stroke={effectiveColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="10"
              y1="5"
              x2="15"
              y2="8"
              stroke={effectiveColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <line
              x1="0"
              y1="15.5"
              x2="0"
              y2="20"
              stroke={effectiveColor}
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </g>
        ) : obj.type === 'proyector_led' ? (
          <g>
            <polygon
              points="10,-12 46,-26 46,26 10,12"
              fill={proyectorStroke}
              fillOpacity="0.22"
              pointerEvents="none"
            />
            <line
              x1="13"
              y1="-8"
              x2="40"
              y2="-18"
              stroke={proyectorStroke}
              strokeWidth="1.5"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
            <line
              x1="14"
              y1="0"
              x2="43"
              y2="0"
              stroke={proyectorStroke}
              strokeWidth="1.5"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />
            <line
              x1="13"
              y1="8"
              x2="40"
              y2="18"
              stroke={proyectorStroke}
              strokeWidth="1.5"
              strokeDasharray="3 3"
              strokeLinecap="round"
            />

            <rect x="-16" y="-2.4" width="4.5" height="4.8" rx="1.5" fill={proyectorStroke} />

            <path
              d="M -3,-14.5 L -11.5,-14.5 L -11.5,14.5 L -3,14.5"
              fill="none"
              stroke={proyectorStroke}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            <rect
              x="-8.5"
              y="-11.5"
              width="4.5"
              height="23"
              rx="1.2"
              fill={darkMode ? '#1e293b' : '#ffffff'}
              stroke={proyectorStroke}
              strokeWidth="1.8"
            />
            <line x1="-8.5" y1="-7.5" x2="-4" y2="-7.5" stroke={proyectorStroke} strokeWidth="1.4" />
            <line x1="-8.5" y1="-3.8" x2="-4" y2="-3.8" stroke={proyectorStroke} strokeWidth="1.4" />
            <line x1="-8.5" y1="0" x2="-4" y2="0" stroke={proyectorStroke} strokeWidth="1.4" />
            <line x1="-8.5" y1="3.8" x2="-4" y2="3.8" stroke={proyectorStroke} strokeWidth="1.4" />
            <line x1="-8.5" y1="7.5" x2="-4" y2="7.5" stroke={proyectorStroke} strokeWidth="1.4" />

            <rect
              x="-4"
              y="-12.5"
              width="13.5"
              height="25"
              rx="3"
              fill={darkMode ? '#0f172a' : '#ffffff'}
              stroke={proyectorStroke}
              strokeWidth="2.2"
            />

            {[-7.5, -2.5, 2.5, 7.5].map((cy, rIdx) =>
              [-0.5, 2.8, 6.1].map((cx, cIdx) => (
                <circle key={`${rIdx}-${cIdx}`} cx={cx} cy={cy} r="1.05" fill={proyectorStroke} />
              ))
            )}
          </g>
        ) : obj.type === 'ponton' ? (
          <g>
            {isSelected && (
              <rect
                data-pdf-selection-ring="true"
                x="-46"
                y="-22"
                width="93"
                height="44"
                rx="5"
                fill="none"
                stroke="#0284c7"
                strokeWidth="2"
                strokeDasharray="4 3"
              />
            )}
            {/* Casco exterior del pontón */}
            <polygon
              points="-42,-18 29,-18 42,-7 42,7 29,18 -42,18"
              fill="#8ea0b5"
              stroke={obj.customColor && obj.customColor.trim() ? obj.customColor.trim() : '#475569'}
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            {/* Bitas de amarre en las 4 esquinas */}
            <rect x="-40.2" y="-16.2" width="2.4" height="2.4" fill="#111827" />
            <rect x="-40.2" y="13.8" width="2.4" height="2.4" fill="#111827" />
            <rect x="27.2" y="-16.2" width="2.4" height="2.4" fill="#111827" />
            <rect x="27.2" y="13.8" width="2.4" height="2.4" fill="#111827" />
            {/* Cubierta verde central */}
            <rect
              x="-38.5"
              y="-14.2"
              width="69"
              height="28.4"
              fill="#84cc16"
              stroke="#4d7c0f"
              strokeWidth="1.1"
            />
            {/* Caseta / Sala de control izquierda */}
            <rect
              x="-35.8"
              y="-11.6"
              width="24.2"
              height="23.2"
              rx="2.4"
              fill="#2c3748"
              stroke="#1e293b"
              strokeWidth="1.5"
            />
            <rect
              x="-31.6"
              y="-6.4"
              width="14.2"
              height="12.8"
              fill="#334155"
              stroke="#1e293b"
              strokeWidth="1.2"
            />
            <rect x="-15.4" y="-8.8" width="2.5" height="5.4" rx="0.6" fill="#7dd3fc" />
            <rect x="-15.4" y="3.4" width="2.5" height="5.4" rx="0.6" fill="#7dd3fc" />
            {/* 4 Silos / Escotillas azules */}
            {[
              { x: -2.2, y: -11.3 },
              { x: 12.6, y: -11.3 },
              { x: -2.2, y: 2.1 },
              { x: 12.6, y: 2.1 },
            ].map((silo, sIdx) => (
              <g key={sIdx}>
                <rect
                  x={silo.x}
                  y={silo.y}
                  width="9.2"
                  height="9.2"
                  rx="1.5"
                  fill="#0ea5e9"
                  stroke="#0369a1"
                  strokeWidth="1.1"
                />
                <rect
                  x={silo.x + 3.2}
                  y={silo.y + 3.2}
                  width="2.8"
                  height="2.8"
                  fill="#e0f2fe"
                />
              </g>
            ))}
            {/* Eje central longitudinal */}
            <line
              x1="-44"
              y1="0"
              x2="44"
              y2="0"
              stroke="#1e293b"
              strokeWidth="0.9"
              strokeDasharray="3 2.5"
              strokeOpacity="0.6"
            />
            {/* Terminal / Conector rojo en proa */}
            <rect x="39.2" y="-3.4" width="4.2" height="6.8" fill="#dc2626" />
            <rect x="40.2" y="-2.3" width="2.2" height="4.6" fill="#ef4444" />
          </g>
        ) : (
          <>
            <circle
              r="17"
              fill={darkMode ? '#0f172a' : '#ffffff'}
              stroke={effectiveColor}
              strokeWidth="2.6"
            />
            {obj.type === 'enchufe_220v' && (
              <g>
                <rect x="-8" y="-8" width="16" height="16" rx="4" fill={effectiveColor} />
                <circle cx="-3.5" cy="-1.5" r="1.6" fill="#ffffff" />
                <circle cx="3.5" cy="-1.5" r="1.6" fill="#ffffff" />
                <rect x="-1.2" y="2.5" width="2.4" height="3.2" rx="0.6" fill="#fde047" />
              </g>
            )}
            {obj.type === 'fotocelda' && (
              <g>
                <path
                  d="M -10,0 Q 0,-9 10,0 Q 0,9 -10,0 Z"
                  fill="#fef3c7"
                  stroke={effectiveColor}
                  strokeWidth="1.8"
                />
                <circle r="3.8" fill="#0f172a" />
                <circle cx="-1.2" cy="-1.2" r="1.1" fill="#ffffff" />
              </g>
            )}
            {obj.type === 'tablero' && (
              <g>
                <rect x="-7" y="-8" width="14" height="16" rx="2" fill={effectiveColor} />
                <polygon points="1,-5 -3,1 0,1 -1,5 4,-1 1,-1" fill="#ffffff" />
              </g>
            )}
            {obj.type === 'energizador' && (
              <g>
                <circle r="6" fill={effectiveColor} />
                <path
                  d="M -10,-6 A 12,12 0 0,1 -10,6 M 10,-6 A 12,12 0 0,0 10,6"
                  fill="none"
                  stroke={effectiveColor}
                  strokeWidth="1.8"
                />
              </g>
            )}
            {obj.type === 'sensor' && (
              <g>
                <circle r="6.5" fill={effectiveColor} />
                <circle r="2.5" fill="#ffffff" />
              </g>
            )}
            {obj.type === 'camara' && (
              <g>
                <rect x="-8" y="-5" width="11" height="10" rx="2" fill={effectiveColor} />
                <polygon points="3,-3 9,-6 9,6 3,3" fill={effectiveColor} opacity="0.8" />
              </g>
            )}
            {obj.type === 'alimentador' && (
              <g>
                <polygon points="0,-9 8,6 -8,6" fill={effectiveColor} />
                <circle r="2.2" fill="#ffffff" />
              </g>
            )}
          </>
        )}
      </g>

      <circle
        cx={obj.type === 'ponton' ? 32 : 13}
        cy={obj.type === 'ponton' ? -18 : -13}
        r="5"
        fill={statusColor}
        stroke={darkMode ? '#0f172a' : '#ffffff'}
        strokeWidth="1.8"
      />

      {showLabels && (
        <g data-pdf-label="true" transform={`translate(0, ${obj.type === 'ponton' ? 28 : 26})`}>
          <rect
            x="-34"
            y="-8"
            width="68"
            height="15"
            rx="4"
            fill={darkMode ? 'rgba(15,23,42,0.92)' : 'rgba(255,255,255,0.95)'}
            stroke={effectiveColor}
            strokeWidth="1"
          />
          <text
            textAnchor="middle"
            y="2.5"
            fontSize="8.5"
            fontWeight="800"
            fill={darkMode ? '#f8fafc' : '#0f172a'}
          >
            {obj.tag}
          </text>
        </g>
      )}
    </g>
  );
};
