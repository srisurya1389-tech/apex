import { BookOpen, Calculator, Flag, Lightbulb, Play, RotateCcw } from 'lucide-react';
import type { ReactNode } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { PolyPlotPoint } from '../../types/math';

export function fmtNum(val: number | string | null | undefined, digits = 4): string {
  if (val === null || val === undefined) return '—';
  if (typeof val === 'string') return val;
  if (Number.isNaN(val)) return 'NaN';
  return Number.isInteger(val) ? String(val) : Number(val.toFixed(digits)).toString();
}

export function formatPolyString(coeffs: number[]): string {
  const deg = coeffs.length - 1;
  const parts: string[] = [];
  coeffs.forEach((c, idx) => {
    if (Math.abs(c) < 1e-12) return;
    const p = deg - idx;
    const absC = fmtNum(Math.abs(c), 4);
    const sign = parts.length === 0 ? (c < 0 ? '-' : '') : c < 0 ? ' - ' : ' + ';
    if (p === 0) {
      parts.push(`${sign}${absC}`);
    } else if (p === 1) {
      parts.push(`${sign}${absC === '1' ? '' : absC}x`);
    } else {
      parts.push(`${sign}${absC === '1' ? '' : absC}x^${p}`);
    }
  });
  return parts.length > 0 ? parts.join('') : '0';
}

interface VectorRowInputProps {
  label: string;
  values: number[];
  onChange: (next: number[]) => void;
  prefix?: string;
}

export function VectorRowInput({ label, values, onChange, prefix = 'v' }: VectorRowInputProps) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#8b909c]">{label}</div>
      <div className="flex flex-wrap gap-2">
        {values.map((val, idx) => (
          <label key={idx} className="flex items-center gap-1.5 rounded-md border border-[#242938] bg-[#11131a] px-2 py-1">
            <span className="text-[10px] font-mono text-[#8b909c]">
              {prefix}
              <sub>{idx + 1}</sub>
            </span>
            <input
              type="number"
              step="any"
              value={Number.isFinite(val) ? val : 0}
              onChange={(e) => {
                const next = [...values];
                next[idx] = e.target.value === '' ? 0 : Number(e.target.value);
                onChange(next);
              }}
              className="w-16 bg-transparent text-xs font-mono text-white focus:outline-none"
            />
          </label>
        ))}
      </div>
    </div>
  );
}

interface MatrixGridInputProps {
  label: string;
  matrix: number[][];
  onChange: (next: number[][]) => void;
  rhsVector?: number[];
  onRhsChange?: (next: number[]) => void;
  compact?: boolean;
}

export function MatrixGridInput({
  label,
  matrix,
  onChange,
  rhsVector,
  onRhsChange,
  compact = false,
}: MatrixGridInputProps) {
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#8b909c]">{label}</div>
      <div className="inline-block rounded-lg border border-[#242938] bg-[#11131a] p-2.5 overflow-x-auto max-w-full">
        <div className="space-y-1.5">
          {matrix.map((row, rIdx) => (
            <div key={rIdx} className="flex items-center gap-1.5">
              {row.map((cell, cIdx) => (
                <input
                  key={cIdx}
                  type="number"
                  step="any"
                  aria-label={`${label} row ${rIdx + 1} col ${cIdx + 1}`}
                  value={Number.isFinite(cell) ? cell : 0}
                  onChange={(e) => {
                    const next = matrix.map((r) => [...r]);
                    next[rIdx][cIdx] = e.target.value === '' ? 0 : Number(e.target.value);
                    onChange(next);
                  }}
                  className={`${compact ? 'w-14' : 'w-16'} rounded border border-[#282e40] bg-[#0b0d12] px-2 py-1 text-center font-mono text-xs text-white focus:border-[#e10600] focus:outline-none`}
                />
              ))}
              {rhsVector && onRhsChange && (
                <>
                  <span className="px-1 font-mono text-xs text-[#e10600]">|</span>
                  <input
                    type="number"
                    step="any"
                    aria-label={`${label} rhs row ${rIdx + 1}`}
                    value={Number.isFinite(rhsVector[rIdx]) ? rhsVector[rIdx] : 0}
                    onChange={(e) => {
                      const next = [...rhsVector];
                      next[rIdx] = e.target.value === '' ? 0 : Number(e.target.value);
                      onRhsChange(next);
                    }}
                    className="w-16 rounded border border-[#282e40] bg-[#161922] px-2 py-1 text-center font-mono text-xs text-amber-200 focus:border-[#e10600] focus:outline-none"
                  />
                </>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface CoeffRowInputProps {
  label?: string;
  coeffs: number[];
  onChange: (next: number[]) => void;
}

export function CoeffRowInput({ label = 'Coefficients (highest power to constant)', coeffs, onChange }: CoeffRowInputProps) {
  const deg = coeffs.length - 1;
  return (
    <div className="space-y-1.5">
      <div className="text-[11px] font-medium text-[#8b909c]">{label}</div>
      <div className="flex flex-wrap gap-2">
        {coeffs.map((val, idx) => {
          const power = deg - idx;
          const powerLabel = power === 0 ? 'const' : power === 1 ? 'x' : `x^${power}`;
          return (
            <label key={idx} className="flex items-center gap-1.5 rounded-md border border-[#242938] bg-[#11131a] px-2 py-1">
              <span className="text-[10px] font-mono text-[#8b909c]">{powerLabel}</span>
              <input
                type="number"
                step="any"
                value={Number.isFinite(val) ? val : 0}
                onChange={(e) => {
                  const next = [...coeffs];
                  next[idx] = e.target.value === '' ? 0 : Number(e.target.value);
                  onChange(next);
                }}
                className="w-16 bg-transparent text-xs font-mono text-white focus:outline-none"
              />
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function MatrixDisplay({
  title,
  matrix,
  heatmap = false,
}: {
  title: string;
  matrix: Array<Array<number | string>>;
  heatmap?: boolean;
}) {
  const flatNums = matrix.flat().map((v) => (typeof v === 'number' ? Math.abs(v) : 0));
  const maxAbs = Math.max(...flatNums, 1);

  return (
    <div className="rounded-lg border border-[#232838] bg-[#0b0d12] p-2.5 overflow-x-auto">
      <div className="text-[11px] font-medium text-[#8b909c] mb-1.5">{title}</div>
      <table className="border-collapse font-mono text-[11px]">
        <tbody>
          {matrix.map((row, ri) => (
            <tr key={ri}>
              {row.map((val, ci) => {
                const intensity = heatmap && typeof val === 'number' ? Math.min(0.45, (Math.abs(val) / maxAbs) * 0.45) : 0;
                const bg =
                  heatmap && typeof val === 'number'
                    ? val >= 0
                      ? `rgba(225, 6, 0, ${intensity})`
                      : `rgba(56, 189, 248, ${intensity})`
                    : undefined;
                return (
                  <td
                    key={ci}
                    style={bg ? { backgroundColor: bg } : undefined}
                    className="border border-[#1f2330] px-2 py-1 text-right text-gray-200 whitespace-nowrap"
                  >
                    {fmtNum(val, 3)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function ResultStat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className="rounded-lg border border-[#232838] bg-[#0b0d12] px-3 py-2">
      <div className="text-[10px] uppercase tracking-wider text-[#8b909c]">{label}</div>
      <div className={`mt-0.5 font-mono text-sm font-semibold ${accent ? 'text-[#e10600]' : 'text-white'} break-all`}>
        {value}
      </div>
    </div>
  );
}

export interface PlotVectorItem {
  label: string;
  vec: [number, number];
  color: string;
  dashed?: boolean;
}

export function Vector2DPlot({ vectors, title }: { vectors: PlotVectorItem[]; title: string }) {
  const valid = vectors.filter((item) => Number.isFinite(item.vec[0]) && Number.isFinite(item.vec[1]));
  if (valid.length === 0) return null;

  const maxCoord = Math.max(
    1,
    ...valid.flatMap((v) => [Math.abs(v.vec[0]), Math.abs(v.vec[1])]),
  );
  const scale = maxCoord * 1.25;
  const size = 240;
  const half = size / 2;
  const toSvg = (x: number, y: number): [number, number] => [
    half + (x / scale) * (half - 24),
    half - (y / scale) * (half - 24),
  ];

  return (
    <div className="rounded-lg border border-[#232838] bg-[#0b0d12] p-3">
      <div className="text-[11px] font-medium text-[#8b909c] mb-2">{title}</div>
      <div className="flex flex-col sm:flex-row items-center gap-4">
        <svg viewBox={`0 0 ${size} ${size}`} className="w-56 h-56 shrink-0 rounded bg-[#080a0f] border border-[#1a1e2b]">
          <defs>
            {valid.map((item, idx) => (
              <marker
                key={idx}
                id={`arrow-${title.replace(/\W+/g, '')}-${idx}`}
                markerWidth="7"
                markerHeight="7"
                refX="5"
                refY="3.5"
                orient="auto"
              >
                <polygon points="0 0, 7 3.5, 0 7" fill={item.color} />
              </marker>
            ))}
          </defs>
          {/* Grid & Axes */}
          <line x1={12} y1={half} x2={size - 12} y2={half} stroke="#2a3142" strokeWidth="1" />
          <line x1={half} y1={12} x2={half} y2={size - 12} stroke="#2a3142" strokeWidth="1" />
          <circle cx={half} cy={half} r={2.5} fill="#8b909c" />

          {valid.map((item, idx) => {
            const [x2, y2] = toSvg(item.vec[0], item.vec[1]);
            return (
              <g key={idx}>
                <line
                  x1={half}
                  y1={half}
                  x2={x2}
                  y2={y2}
                  stroke={item.color}
                  strokeWidth={2}
                  strokeDasharray={item.dashed ? '4 3' : undefined}
                  markerEnd={`url(#arrow-${title.replace(/\W+/g, '')}-${idx})`}
                />
                <text
                  x={x2 + (item.vec[0] >= 0 ? 5 : -5)}
                  y={y2 + (item.vec[1] >= 0 ? -5 : 12)}
                  fill={item.color}
                  fontSize="10"
                  fontFamily="monospace"
                  textAnchor={item.vec[0] >= 0 ? 'start' : 'end'}
                >
                  {item.label}
                </text>
              </g>
            );
          })}
        </svg>

        <div className="space-y-1.5 text-xs">
          {valid.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2 font-mono text-gray-300">
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
              <span className="text-white">{item.label}:</span>
              <span className="text-[#8b909c]">
                ({fmtNum(item.vec[0], 3)}, {fmtNum(item.vec[1], 3)})
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PolynomialCurveChart({
  title,
  points,
  hasTransformed = false,
  boundValue,
  primaryLabel = 'P(x)',
  secondaryLabel = 'Q(x) transformed',
}: {
  title: string;
  points: PolyPlotPoint[];
  hasTransformed?: boolean;
  boundValue?: number;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  if (!points || points.length === 0) return null;
  return (
    <div className="rounded-lg border border-[#232838] bg-[#0b0d12] p-3">
      <div className="text-[11px] font-medium text-[#8b909c] mb-2">{title}</div>
      <div className="h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={points} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
            <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
            <XAxis dataKey="x" type="number" domain={['dataMin', 'dataMax']} stroke="#8b909c" tick={{ fontSize: 10 }} />
            <YAxis stroke="#8b909c" tick={{ fontSize: 10 }} />
            <Tooltip
              contentStyle={{ backgroundColor: '#11131a', borderColor: '#2a3142', fontSize: 11 }}
              labelFormatter={(val) => `x = ${val}`}
            />
            <Legend wrapperStyle={{ fontSize: 11 }} />
            <ReferenceLine y={0} stroke="#4b5563" strokeDasharray="4 4" />
            {boundValue !== undefined && boundValue > 0 && (
              <>
                <ReferenceLine x={Number(boundValue.toFixed(2))} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: '+B', fill: '#f59e0b', fontSize: 10 }} />
                <ReferenceLine x={Number((-boundValue).toFixed(2))} stroke="#f59e0b" strokeDasharray="3 3" label={{ value: '-B', fill: '#f59e0b', fontSize: 10 }} />
              </>
            )}
            <Line type="monotone" dataKey="y" name={primaryLabel} stroke="#e10600" strokeWidth={2} dot={false} />
            {hasTransformed && (
              <Line
                type="monotone"
                dataKey="y_transformed"
                name={secondaryLabel}
                stroke="#38bdf8"
                strokeWidth={2}
                strokeDasharray="5 3"
                dot={false}
              />
            )}
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

interface ModuleSectionShellProps {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  definition: string;
  formula: string;
  f1ExampleTitle: string;
  f1ExampleText: string;
  onLoadF1Example: () => void;
  onReset: () => void;
  onCalculate: () => void;
  loading: boolean;
  error: string | null;
  steps?: string[];
  explanation?: string;
  inputsNode: ReactNode;
  resultNode: ReactNode;
  visualNode?: ReactNode;
}

export function ModuleSectionShell({
  id,
  number,
  title,
  subtitle,
  definition,
  formula,
  f1ExampleTitle,
  f1ExampleText,
  onLoadF1Example,
  onReset,
  onCalculate,
  loading,
  error,
  steps,
  explanation,
  inputsNode,
  resultNode,
  visualNode,
}: ModuleSectionShellProps) {
  return (
    <section
      id={id}
      className="scroll-mt-4 rounded-xl border border-[#1f2330] bg-[#11131a] p-4 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#1f2330] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center rounded bg-[#e10600]/20 border border-[#e10600]/40 px-2 py-0.5 font-mono text-[11px] font-semibold text-[#e10600]">
              MODULE {number}
            </span>
            <h2 className="text-base font-semibold text-white">{title}</h2>
          </div>
          <p className="mt-1 text-xs text-[#8b909c]">{subtitle}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onLoadF1Example}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-medium text-amber-300 hover:bg-amber-500/20"
          >
            <Flag className="h-3.5 w-3.5" />
            <span>Load F1 Example</span>
          </button>
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 rounded-lg border border-[#242938] bg-[#0d0f15] px-2.5 py-1.5 text-[11px] text-[#8b909c] hover:text-white"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset</span>
          </button>
          <button
            type="button"
            onClick={onCalculate}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#e10600] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#c50500] disabled:opacity-50"
          >
            <Play className="h-3.5 w-3.5" />
            <span>{loading ? 'Calculating...' : 'Calculate'}</span>
          </button>
        </div>
      </div>

      {/* Definition, Formula & F1 Example */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-400">
            <BookOpen className="h-3.5 w-3.5" />
            <span>Definition</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-300">{definition}</p>
        </div>
        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[#e10600]">Formula</div>
          <div className="mt-1.5 rounded bg-[#11131a] border border-[#232838] px-2.5 py-2 font-mono text-xs text-gray-100 whitespace-pre-wrap">
            {formula}
          </div>
        </div>
        <div className="rounded-lg border border-amber-500/20 bg-amber-500/5 p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-amber-300">
            <Flag className="h-3.5 w-3.5" />
            <span>F1 Example — {f1ExampleTitle}</span>
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-300">{f1ExampleText}</p>
        </div>
      </div>

      {/* Inputs & Final Result */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8b909c]">Interactive Inputs</div>
          {inputsNode}
        </div>

        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-4 space-y-3">
          <div className="text-xs font-semibold uppercase tracking-wider text-[#8b909c]">Final Result</div>
          {error ? (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-300">
              {error}
            </div>
          ) : (
            resultNode
          )}
        </div>
      </div>

      {/* Visualisation */}
      {visualNode && <div>{visualNode}</div>}

      {/* Step-by-Step Solution & Plain-English Explanation */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-lg border border-[#1f2330] bg-[#0d0f15] p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-white mb-2">
            <Calculator className="h-3.5 w-3.5 text-sky-400" />
            <span>Step-by-Step Solution</span>
          </div>
          {steps && steps.length > 0 ? (
            <ol className="space-y-1.5 font-mono text-[11px] text-gray-300">
              {steps.map((step, i) => (
                <li key={i} className="leading-relaxed">
                  <span className="text-[#8b909c] mr-1.5">{i + 1}.</span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-xs text-[#8b909c]">Click Calculate to view the derivation steps.</p>
          )}
        </div>

        <div className="rounded-lg border border-emerald-500/20 bg-emerald-500/5 p-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300 mb-2">
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Plain-English Explanation</span>
          </div>
          <p className="text-xs leading-relaxed text-gray-200">
            {explanation || 'Click Calculate to generate a plain-English interpretation of the result.'}
          </p>
        </div>
      </div>
    </section>
  );
}
