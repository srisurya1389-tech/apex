import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../services/api';
import { useToast } from '../Toast';
import type {
  LinearSystemResult,
  LinearTransformResult,
  MatricesResult,
  VectorSpacesResult,
  VectorsResult,
} from '../../types/math';
import {
  MatrixDisplay,
  MatrixGridInput,
  ModuleSectionShell,
  ResultStat,
  Vector2DPlot,
  VectorRowInput,
  fmtNum,
  type PlotVectorItem,
} from './MathShared';

function resizeVector(vec: number[], nextDim: number): number[] {
  return Array.from({ length: nextDim }, (_, i) => (i < vec.length ? vec[i] : 0));
}

function resizeMatrix(mat: number[][], rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (r < mat.length && c < mat[r].length ? mat[r][c] : r === c ? 1 : 0)),
  );
}

// ---------------------------------------------------------------------------
// Module 1: Scalars and Vectors
// ---------------------------------------------------------------------------
export function VectorsSection() {
  const { notify } = useToast();
  const [dim, setDim] = useState(2);
  const [scalar, setScalar] = useState(1.5);
  const [a, setA] = useState<number[]>([300, 20]);
  const [b, setB] = useState<number[]>([285, -15]);
  const [res, setRes] = useState<VectorsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { a: number[]; b: number[]; scalar: number }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<VectorsResult>('math/vectors', payload ?? { a, b, scalar });
      setRes(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void calculate({ a: [300, 20], b: [285, -15], scalar: 1.5 });
  }, []);

  const loadF1 = () => {
    const nextA = [310, -25];
    const nextB = [295, 10];
    setDim(2);
    setScalar(1.2);
    setA(nextA);
    setB(nextB);
    void calculate({ a: nextA, b: nextB, scalar: 1.2 });
    notify('Loaded F1 velocity-vs-wind vector example', 'success');
  };

  const reset = () => {
    setDim(2);
    setScalar(1.5);
    setA([300, 20]);
    setB([285, -15]);
    void calculate({ a: [300, 20], b: [285, -15], scalar: 1.5 });
  };

  const plotVecs: PlotVectorItem[] =
    res && a.length === 2 && b.length === 2
      ? [
          { label: 'a', vec: [a[0], a[1]], color: '#E10600' },
          { label: 'b', vec: [b[0], b[1]], color: '#22d3ee' },
          { label: 'a + b', vec: [res.sum[0], res.sum[1]], color: '#10b981' },
          ...(res.projection_a_on_b
            ? [{ label: 'proj_b(a)', vec: [res.projection_a_on_b[0], res.projection_a_on_b[1]] as [number, number], color: '#f59e0b', dashed: true }]
            : []),
        ]
      : [];

  return (
    <ModuleSectionShell
      id="module-1"
      number="01"
      title="Scalars & Vectors"
      subtitle="Magnitude, scaling, dot & cross products, angle between vectors, and orthogonal projection"
      definition="A scalar is a single real number (like track temperature or mass), while a vector has both magnitude and direction in n-dimensional space."
      formula="||a|| = sqrt(sum a_i^2)  |  a·b = ||a|| ||b|| cos(theta)  |  proj_b(a) = ((a·b)/||b||^2) b"
      f1ExampleTitle="Car Velocity vs. Track Headwind"
      f1ExampleText="Vector a = [310, -25] km/h models longitudinal + lateral car velocity into Copse corner, while b = [295, 10] represents target racing-line direction. Dot product & projection measure useful forward speed along the apex line."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Dimension</span>
              <select
                value={dim}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setDim(d);
                  setA(resizeVector(a, d));
                  setB(resizeVector(b, d));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value={2}>2D (R²)</option>
                <option value={3}>3D (R³)</option>
                <option value={4}>4D (R⁴)</option>
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Scalar s</span>
              <input
                type="number"
                step="any"
                value={scalar}
                onChange={(e) => setScalar(e.target.value === '' ? 1 : Number(e.target.value))}
                className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
              />
            </label>
          </div>
          <VectorRowInput label="Vector a" values={a} onChange={setA} prefix="a" />
          <VectorRowInput label="Vector b" values={b} onChange={setB} prefix="b" />
        </div>
      }
      resultNode={
        res ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <ResultStat label="||a||" value={fmtNum(res.mag_a, 4)} accent />
            <ResultStat label="||b||" value={fmtNum(res.mag_b, 4)} />
            <ResultStat label="Dot Product a · b" value={fmtNum(res.dot, 4)} />
            <ResultStat label="Angle theta" value={res.angle_deg !== null ? `${fmtNum(res.angle_deg, 2)}°` : '—'} />
            <ResultStat label="a + b" value={`[${res.sum.map((v) => fmtNum(v, 3)).join(', ')}]`} />
            <ResultStat label={`${fmtNum(res.scalar, 2)} · a`} value={`[${res.scalar_mult.map((v) => fmtNum(v, 3)).join(', ')}]`} />
            {res.projection_a_on_b && (
              <ResultStat
                label="proj_b(a)"
                value={`[${res.projection_a_on_b.map((v) => fmtNum(v, 3)).join(', ')}]`}
              />
            )}
            {res.cross_product && (
              <ResultStat
                label="Cross Product a x b"
                value={`[${res.cross_product.map((v) => fmtNum(v, 3)).join(', ')}]`}
              />
            )}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to compute vector metrics.</div>
        )
      }
      visualNode={
        res &&
        (a.length === 2 ? (
          <Vector2DPlot vectors={plotVecs} title="2D Vector Geometry (a, b, a+b, and Orthogonal Projection)" />
        ) : (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Component Comparison</div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={a.map((v, idx) => ({
                    comp: `c${idx + 1}`,
                    a: v,
                    b: b[idx],
                    sum: res.sum[idx],
                  }))}
                >
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis dataKey="comp" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="a" fill="#E10600" />
                  <Bar dataKey="b" fill="#22d3ee" />
                  <Bar dataKey="sum" fill="#10b981" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 2: Vector Spaces (Basis, Span, Linear Independence)
// ---------------------------------------------------------------------------
export function VectorSpacesSection() {
  const { notify } = useToast();
  const [dim, setDim] = useState(2);
  const [count, setCount] = useState(3);
  const [vectors, setVectors] = useState<number[][]>([
    [1, 0],
    [0, 1],
    [2, 3],
  ]);
  const [checkTarget, setCheckTarget] = useState(true);
  const [target, setTarget] = useState<number[]>([5, 6]);
  const [res, setRes] = useState<VectorSpacesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { vectors: number[][]; target?: number[] }) => {
    setLoading(true);
    setError(null);
    try {
      const body = payload ?? { vectors, ...(checkTarget ? { target } : {}) };
      const data = await apiFetch<VectorSpacesResult>('math/vector-spaces', body);
      setRes(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void calculate({ vectors: [[1, 0], [0, 1], [2, 3]], target: [5, 6] });
  }, []);

  const loadF1 = () => {
    const f1Vecs = [
      [1, 0, 0.5],
      [0, 1, 0.5],
      [1, 1, 1.0],
    ];
    const f1Target = [2, 1, 1.5];
    setDim(3);
    setCount(3);
    setVectors(f1Vecs);
    setCheckTarget(true);
    setTarget(f1Target);
    void calculate({ vectors: f1Vecs, target: f1Target });
    notify('Loaded F1 Aero Setup Span example', 'success');
  };

  const reset = () => {
    setDim(2);
    setCount(3);
    setVectors([[1, 0], [0, 1], [2, 3]]);
    setCheckTarget(true);
    setTarget([5, 6]);
    void calculate({ vectors: [[1, 0], [0, 1], [2, 3]], target: [5, 6] });
  };

  const plotVecs: PlotVectorItem[] =
    res && dim === 2
      ? [
          ...vectors.map((v, i) => ({
            label: res.basis_indices.includes(i) ? `v${i + 1} (basis)` : `v${i + 1}`,
            vec: [v[0], v[1]] as [number, number],
            color: res.basis_indices.includes(i) ? '#E10600' : '#9BA5B4',
            dashed: !res.basis_indices.includes(i),
          })),
          ...(res.target
            ? [{ label: 'target w', vec: [res.target[0], res.target[1]] as [number, number], color: '#10b981' }]
            : []),
        ]
      : [];

  return (
    <ModuleSectionShell
      id="module-2"
      number="02"
      title="Vector Spaces (Basis, Span & Independence)"
      subtitle="Determine linear independence, spanning dimension, QR-pivoted basis, and target membership"
      definition="A vector space (or subspace) is closed under vector addition and scalar multiplication. A basis is a minimal, linearly independent set of vectors whose combinations span the entire space."
      formula="c_1 v_1 + c_2 v_2 + ... + c_m v_m = 0  =>  c_i = 0 (independent)  |  rank(V) + nullity = m"
      f1ExampleTitle="Aero Balance Modes & Setup Span"
      f1ExampleText="Three aero settings [front-wing, rear-wing, ride-height] show whether a 3rd test setup (v3 = v1 + v2) is linearly redundant, and tests if a desired downforce balance target vector w lies within the achievable span."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Vectors (m)</span>
              <select
                value={count}
                onChange={(e) => {
                  const m = Number(e.target.value);
                  setCount(m);
                  setVectors(resizeMatrix(vectors, m, dim));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value={2}>2 vectors</option>
                <option value={3}>3 vectors</option>
                <option value={4}>4 vectors</option>
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Dimension (R^d)</span>
              <select
                value={dim}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setDim(d);
                  setVectors(resizeMatrix(vectors, count, d));
                  setTarget(resizeVector(target, d));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value={2}>R²</option>
                <option value={3}>R³</option>
                <option value={4}>R⁴</option>
              </select>
            </label>
          </div>

          <div className="space-y-2">
            {vectors.map((vec, idx) => (
              <VectorRowInput
                key={idx}
                label={`Vector v${idx + 1}`}
                prefix={`v${idx + 1}_`}
                values={vec}
                onChange={(next) => {
                  const copy = vectors.map((r) => [...r]);
                  copy[idx] = next;
                  setVectors(copy);
                }}
              />
            ))}
          </div>

          <div className="pt-1 border-t border-[#1f2330] space-y-2">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={checkTarget}
                onChange={(e) => setCheckTarget(e.target.checked)}
                className="accent-[#E10600]"
              />
              <span>Test whether a target vector w lies in span(v₁, ..., vₘ)</span>
            </label>
            {checkTarget && (
              <VectorRowInput label="Target Vector w" prefix="w" values={target} onChange={setTarget} />
            )}
          </div>
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat label="Rank (Span Dim)" value={`${res.rank} / ${res.dimension}`} accent />
              <ResultStat label="Linearly Independent" value={res.is_independent ? 'Yes' : 'No'} />
              <ResultStat label={`Spans R^${res.dimension}`} value={res.spans_space ? 'Yes' : 'No'} />
              <ResultStat label={`Basis for R^${res.dimension}`} value={res.is_basis ? 'Yes' : 'No'} />
              <ResultStat label="Basis Indices" value={res.basis_indices.map((i) => `v${i + 1}`).join(', ') || '—'} />
              {res.target_in_span !== undefined && (
                <ResultStat
                  label="Target in Span?"
                  value={res.target_in_span ? `Yes (err ${fmtNum(res.target_residual, 4)})` : `No (err ${fmtNum(res.target_residual, 4)})`}
                />
              )}
            </div>
            {res.basis.length > 0 && <MatrixDisplay title="Extracted Basis Vectors (rows)" matrix={res.basis} />}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to analyse basis and span.</div>
        )
      }
      visualNode={
        res &&
        (dim === 2 ? (
          <Vector2DPlot vectors={plotVecs} title="2D Basis Vectors vs. Redundant Combinations & Target Vector" />
        ) : (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Singular Value Spectrum (Non-zero bars = Rank)</div>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.singular_values.map((s, idx) => ({ mode: `σ${idx + 1}`, value: s }))}>
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis dataKey="mode" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Bar dataKey="value" name="Singular Value" fill="#E10600" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 3: Matrices and Determinants
// ---------------------------------------------------------------------------
export function MatricesSection() {
  const { notify } = useToast();
  const [size, setSize] = useState<'2x2' | '3x3' | '3x2'>('3x3');
  const [A, setA] = useState<number[][]>([
    [1, 2, 3],
    [0, 1, 4],
    [5, 6, 0],
  ]);
  const [useB, setUseB] = useState(false);
  const [B, setB] = useState<number[][]>([
    [1, 0, 0],
    [0, 2, 0],
    [0, 0, 3],
  ]);
  const [res, setRes] = useState<MatricesResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { A: number[][]; B?: number[][] }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<MatricesResult>('math/matrices', payload ?? { A, ...(useB ? { B } : {}) });
      setRes(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void calculate({ A: [[1, 2, 3], [0, 1, 4], [5, 6, 0]] });
  }, []);

  const handleSizeChange = (nextSize: '2x2' | '3x3' | '3x2') => {
    setSize(nextSize);
    const [r, c] = nextSize.split('x').map(Number);
    setA(resizeMatrix(A, r, c));
    setB(resizeMatrix(B, c, r));
  };

  const loadF1 = () => {
    const f1A = [
      [420, -40, 15],
      [-40, 380, -20],
      [15, -20, 310],
    ];
    setSize('3x3');
    setA(f1A);
    setUseB(false);
    void calculate({ A: f1A });
    notify('Loaded F1 Suspension Stiffness Matrix example', 'success');
  };

  const reset = () => {
    setSize('3x3');
    const defA = [
      [1, 2, 3],
      [0, 1, 4],
      [5, 6, 0],
    ];
    setA(defA);
    setUseB(false);
    void calculate({ A: defA });
  };

  return (
    <ModuleSectionShell
      id="module-3"
      number="03"
      title="Matrices & Determinants"
      subtitle="Determinant, rank, nullity, trace, matrix inverse, transpose, and product"
      definition="A matrix is a rectangular array of numbers representing tabular data or linear operators. For a square matrix, the determinant measures volume scaling and tests whether an inverse exists."
      formula="det(A) != 0 <=> invertible  |  A · A^(-1) = I  |  rank(A) + nullity(A) = n_cols"
      f1ExampleTitle="Symmetric Chassis Stiffness Matrix"
      f1ExampleText="A 3x3 symmetric stiffness matrix couples front heave, rear heave, and roll displacements under kerb loads. A strictly positive determinant ensures unique suspension deflection solutions via A^(-1)."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Shape</span>
              <select
                value={size}
                onChange={(e) => handleSizeChange(e.target.value as '2x2' | '3x3' | '3x2')}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="2x2">2 × 2</option>
                <option value="3x3">3 × 3</option>
                <option value="3x2">3 × 2 (Rectangular)</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={useB}
                onChange={(e) => setUseB(e.target.checked)}
                className="accent-[#E10600]"
              />
              <span>Include Matrix B (compute A·B / A+B)</span>
            </label>
          </div>
          <div className="flex flex-wrap gap-4">
            <MatrixGridInput label="Matrix A" matrix={A} onChange={setA} />
            {useB && <MatrixGridInput label="Matrix B" matrix={B} onChange={setB} />}
          </div>
        </div>
      }
      resultNode={
        res ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <ResultStat label="Shape" value={`${res.shape[0]} × ${res.shape[1]}`} />
            <ResultStat label="Determinant" value={res.determinant !== null ? fmtNum(res.determinant, 4) : 'N/A (non-sq)'} accent />
            <ResultStat label="Rank / Nullity" value={`${res.rank} / ${res.nullity}`} />
            <ResultStat label="Trace tr(A)" value={res.trace !== null ? fmtNum(res.trace, 4) : '—'} />
            <ResultStat label="Symmetric" value={res.is_symmetric ? 'Yes' : 'No'} />
            <ResultStat label="Invertible" value={res.inverse ? 'Yes' : 'No'} />
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to inspect matrix properties.</div>
        )
      }
      visualNode={
        res && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <MatrixDisplay title="Transpose A^T" matrix={res.transpose} heatmap />
            {res.inverse && <MatrixDisplay title="Inverse A^(-1)" matrix={res.inverse} heatmap />}
            {res.product && <MatrixDisplay title="Product A · B" matrix={res.product} heatmap />}
          </div>
        )
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 4: Linear Transformations
// ---------------------------------------------------------------------------
export function LinearTransformationsSection() {
  const { notify } = useToast();
  const [dimMode, setDimMode] = useState<'2x2' | '2x3' | '3x3'>('2x2');
  const [operation, setOperation] = useState<'kernel_image' | 'apply' | 'compose' | 'inverse' | 'change_basis'>('apply');
  const [A, setA] = useState<number[][]>([
    [1.2, -0.4],
    [0.4, 1.2],
  ]);
  const [v, setV] = useState<number[]>([2, 1]);
  const [B, setB] = useState<number[][]>([
    [1, 1],
    [0, 1],
  ]);
  const [res, setRes] = useState<LinearTransformResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { A: number[][]; operation: string; v?: number[]; B?: number[][] }) => {
    setLoading(true);
    setError(null);
    try {
      const body = payload ?? {
        A,
        operation,
        ...(operation === 'apply' ? { v } : {}),
        ...(operation === 'compose' || operation === 'change_basis' ? { B } : {}),
      };
      const data = await apiFetch<LinearTransformResult>('math/linear-transformations', body);
      setRes(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void calculate({ A: [[1.2, -0.4], [0.4, 1.2]], operation: 'apply', v: [2, 1] });
  }, []);

  const handleDimChange = (next: '2x2' | '2x3' | '3x3') => {
    setDimMode(next);
    const [m, n] = next.split('x').map(Number);
    setA(resizeMatrix(A, m, n));
    setV(resizeVector(v, n));
    setB(resizeMatrix(B, n, n));
    if (m !== n && (operation === 'inverse' || operation === 'change_basis')) {
      setOperation('apply');
    }
  };

  const loadF1 = () => {
    const theta = Math.PI / 6; // 30-degree chassis rotation + gain
    const rotA = [
      [Number(Math.cos(theta).toFixed(3)), Number((-Math.sin(theta)).toFixed(3))],
      [Number(Math.sin(theta).toFixed(3)), Number(Math.cos(theta).toFixed(3))],
    ];
    setDimMode('2x2');
    setOperation('apply');
    setA(rotA);
    setV([1.8, 0.4]);
    void calculate({ A: rotA, operation: 'apply', v: [1.8, 0.4] });
    notify('Loaded F1 Chassis-to-Track Frame Rotation example', 'success');
  };

  const reset = () => {
    setDimMode('2x2');
    setOperation('apply');
    setA([[1.2, -0.4], [0.4, 1.2]]);
    setV([2, 1]);
    setB([[1, 1], [0, 1]]);
    void calculate({ A: [[1.2, -0.4], [0.4, 1.2]], operation: 'apply', v: [2, 1] });
  };

  const plotVecs: PlotVectorItem[] =
    res?.basis_images
      ? [
          { label: 'e1 (1,0)', vec: [1, 0], color: '#9BA5B4', dashed: true },
          { label: 'T(e1)', vec: [res.basis_images.e1_transformed[0], res.basis_images.e1_transformed[1]], color: '#E10600' },
          { label: 'e2 (0,1)', vec: [0, 1], color: '#64748b', dashed: true },
          { label: 'T(e2)', vec: [res.basis_images.e2_transformed[0], res.basis_images.e2_transformed[1]], color: '#22d3ee' },
          ...(res.input_vector && res.applied && res.applied.length === 2
            ? [
                { label: 'v', vec: [res.input_vector[0], res.input_vector[1]] as [number, number], color: '#f59e0b', dashed: true },
                { label: 'T(v)', vec: [res.applied[0], res.applied[1]] as [number, number], color: '#10b981' },
              ]
            : []),
        ]
      : [];

  return (
    <ModuleSectionShell
      id="module-4"
      number="04"
      title="Linear Transformations"
      subtitle="Kernel (null space), image (column space), rank-nullity theorem, T(v), composition & change of basis"
      definition="A linear transformation T: R^n -> R^m preserves addition and scalar scaling. Its matrix A maps domain vectors into the image while collapsing vectors in the kernel to zero."
      formula="T(x) = A x  |  dim(Ker T) + dim(Im T) = n  |  [T]_B = P^(-1) A P"
      f1ExampleTitle="Chassis-to-Track Coordinate Rotation"
      f1ExampleText="Rotating car-frame G-forces v = [longitudinal, lateral] by heading angle 30° gives world-frame acceleration T(v) = R(30°)v with det = +1 (area-preserving) and zero kernel."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Map Shape</span>
              <select
                value={dimMode}
                onChange={(e) => handleDimChange(e.target.value as '2x2' | '2x3' | '3x3')}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="2x2">R² → R² (2×2)</option>
                <option value="2x3">R³ → R² (2×3)</option>
                <option value="3x3">R³ → R³ (3×3)</option>
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Operation</span>
              <select
                value={operation}
                onChange={(e) => setOperation(e.target.value as typeof operation)}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="kernel_image">Kernel &amp; Image</option>
                <option value="apply">Apply T(v) = A·v</option>
                <option value="compose">Compose A·B</option>
                <option value="inverse" disabled={dimMode === '2x3'}>Inverse T^(-1)</option>
                <option value="change_basis" disabled={dimMode === '2x3'}>Change of Basis P^(-1)AP</option>
              </select>
            </label>
          </div>
          <MatrixGridInput label="Transformation Matrix A" matrix={A} onChange={setA} />
          {operation === 'apply' && <VectorRowInput label="Input Vector v" prefix="v" values={v} onChange={setV} />}
          {(operation === 'compose' || operation === 'change_basis') && (
            <MatrixGridInput
              label={operation === 'change_basis' ? 'Invertible Basis Matrix P' : 'Second Matrix B'}
              matrix={B}
              onChange={setB}
            />
          )}
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat label="Mapping" value={`R^${res.domain_dim} → R^${res.codomain_dim}`} />
              <ResultStat label="dim(Im T) = Rank" value={String(res.rank)} accent />
              <ResultStat label="dim(Ker T) = Nullity" value={String(res.nullity)} />
              {res.applied && (
                <ResultStat label="T(v) = A·v" value={`[${res.applied.map((x) => fmtNum(x, 3)).join(', ')}]`} accent />
              )}
              {res.basis_images && <ResultStat label="Area Scale |det|" value={fmtNum(res.basis_images.det, 4)} />}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <MatrixDisplay
                title="Image Basis (rows)"
                matrix={res.image_basis.length > 0 ? res.image_basis : [['0']]}
              />
              <MatrixDisplay
                title="Kernel Basis (rows)"
                matrix={res.kernel_basis.length > 0 ? res.kernel_basis : [['trivial {0}']]}
              />
            </div>
            {res.composed && <MatrixDisplay title="Composed Matrix A · B" matrix={res.composed} heatmap />}
            {res.change_of_basis_matrix && (
              <MatrixDisplay title="Similar Matrix [T]_B = P^(-1) A P" matrix={res.change_of_basis_matrix} heatmap />
            )}
            {res.inverse && operation === 'inverse' && <MatrixDisplay title="Inverse T^(-1)" matrix={res.inverse} heatmap />}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to analyse the linear transformation.</div>
        )
      }
      visualNode={
        res &&
        (plotVecs.length > 0 ? (
          <Vector2DPlot vectors={plotVecs} title="2D Basis Deformation: e1, e2 and v Mapped to T(e1), T(e2), T(v)" />
        ) : (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Rank-Nullity Split (dim(Im) + dim(Ker) = {res.domain_dim})</div>
            <div className="h-36 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={[{ space: 'Domain R^n', Image: res.rank, Kernel: res.nullity }]} layout="vertical">
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis type="number" domain={[0, res.domain_dim]} stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis type="category" dataKey="space" stroke="#9BA5B4" tick={{ fontSize: 10 }} width={90} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="Image" stackId="a" fill="#E10600" />
                  <Bar dataKey="Kernel" stackId="a" fill="#22d3ee" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 5: Linear Systems (Gaussian, Gauss-Jordan, LU, Jacobi, Gauss-Seidel)
// ---------------------------------------------------------------------------
export function LinearSystemsSection() {
  const { notify } = useToast();
  const [size, setSize] = useState(3);
  const [method, setMethod] = useState<'gaussian' | 'gauss-jordan' | 'lu' | 'jacobi' | 'gauss-seidel'>('jacobi');
  const [A, setA] = useState<number[][]>([
    [10, 1, 1],
    [1, 10, 1],
    [1, 1, 10],
  ]);
  const [b, setB] = useState<number[]>([12, 12, 12]);
  const [tol, setTol] = useState(1e-6);
  const [maxIter, setMaxIter] = useState(100);
  const [res, setRes] = useState<LinearSystemResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: {
    A: number[][];
    b: number[];
    method: typeof method;
    tol: number;
    max_iter: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<LinearSystemResult>(
        'math/linear-systems',
        payload ?? { A, b, method, tol, max_iter: maxIter },
      );
      setRes(data);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Calculation failed';
      setError(msg);
      notify(msg, 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void calculate({
      A: [[10, 1, 1], [1, 10, 1], [1, 1, 10]],
      b: [12, 12, 12],
      method: 'jacobi',
      tol: 1e-6,
      max_iter: 100,
    });
  }, []);

  const loadF1 = () => {
    const f1A = [
      [12, -2, 1],
      [-2, 10, -1],
      [1, -1, 8],
    ];
    const f1B = [2450, 2100, 1850];
    setSize(3);
    setMethod('gauss-seidel');
    setA(f1A);
    setB(f1B);
    void calculate({ A: f1A, b: f1B, method: 'gauss-seidel', tol, max_iter: maxIter });
    notify('Loaded F1 Tyre-Load Equilibrium System example', 'success');
  };

  const reset = () => {
    const defA = [
      [10, 1, 1],
      [1, 10, 1],
      [1, 1, 10],
    ];
    const defB = [12, 12, 12];
    setSize(3);
    setMethod('jacobi');
    setA(defA);
    setB(defB);
    setTol(1e-6);
    setMaxIter(100);
    void calculate({ A: defA, b: defB, method: 'jacobi', tol: 1e-6, max_iter: 100 });
  };

  return (
    <ModuleSectionShell
      id="module-5"
      number="05"
      title="Linear Systems (Direct & Iterative Solvers)"
      subtitle="Solve Ax = b using Gaussian, Gauss-Jordan (RREF), LU factorization, Jacobi, or Gauss-Seidel"
      definition="A system of linear equations Ax = b models simultaneous constraints. Direct solvers factorize or eliminate A in finitely many steps; iterative solvers refine an initial guess until the step difference falls below tolerance."
      formula="Ax = b  |  PA = LU  |  Jacobi: x_i^(k+1) = (b_i - sum_{j!=i} a_ij x_j^(k)) / a_ii"
      f1ExampleTitle="Corner Vertical Load Balancing"
      f1ExampleText="Coupled spring-damper equilibrium equations Ax = b compute vertical wheel-load shifts [FL, FR, Rear] in Newtons during high-speed braking. Diagonal dominance guarantees rapid Gauss-Seidel convergence."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 items-center">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Method</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="gaussian">Gaussian Elimination</option>
                <option value="gauss-jordan">Gauss-Jordan (RREF)</option>
                <option value="lu">LU Factorization (PA = LU)</option>
                <option value="jacobi">Jacobi Iterative</option>
                <option value="gauss-seidel">Gauss-Seidel Iterative</option>
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Size</span>
              <select
                value={size}
                onChange={(e) => {
                  const s = Number(e.target.value);
                  setSize(s);
                  setA(resizeMatrix(A, s, s));
                  setB(resizeVector(b, s));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value={2}>2 × 2</option>
                <option value={3}>3 × 3</option>
                <option value={4}>4 × 4</option>
              </select>
            </label>
          </div>
          {(method === 'jacobi' || method === 'gauss-seidel') && (
            <div className="flex flex-wrap gap-3">
              <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                <span>Tolerance</span>
                <input
                  type="number"
                  step="any"
                  value={tol}
                  onChange={(e) => setTol(Number(e.target.value) || 1e-6)}
                  className="w-24 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                />
              </label>
              <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                <span>Max Iterations</span>
                <input
                  type="number"
                  min={1}
                  max={2000}
                  value={maxIter}
                  onChange={(e) => setMaxIter(Number(e.target.value) || 100)}
                  className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                />
              </label>
            </div>
          )}
          <MatrixGridInput label="Augmented System [ A | b ]" matrix={A} onChange={setA} rhsVector={b} onRhsChange={setB} />
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat
                label="Solution Vector x"
                value={`[${res.solution.map((v) => fmtNum(v, 4)).join(', ')}]`}
                accent
              />
              <ResultStat label="Residual ||Ax - b||" value={res.residual_norm.toExponential(2)} />
              {res.iterations !== undefined && (
                <ResultStat label="Iterations" value={`${res.iterations} (${res.converged ? 'Converged' : 'Stopped'})`} />
              )}
              {res.diagonally_dominant !== undefined && (
                <ResultStat label="Diag Dominant" value={res.diagonally_dominant ? 'Yes' : 'No'} />
              )}
            </div>
            {res.L && res.U && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <MatrixDisplay title="Lower Factor L" matrix={res.L} />
                <MatrixDisplay title="Upper Factor U" matrix={res.U} />
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to solve Ax = b.</div>
        )
      }
      visualNode={
        res &&
        (res.error_history && res.error_history.length > 0 ? (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Iterative Convergence Curve (Step Difference vs Residual)</div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={res.error_history}>
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis dataKey="iteration" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line type="monotone" dataKey="residual" name="||Ax - b||" stroke="#E10600" strokeWidth={2} dot={{ r: 2 }} />
                  <Line type="monotone" dataKey="step_diff" name="||x^(k) - x^(k-1)||" stroke="#22d3ee" strokeWidth={2} dot={{ r: 2 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        ) : (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Solved Unknowns x₁..xₙ</div>
            <div className="h-40 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={res.solution.map((val, idx) => ({ var: `x${idx + 1}`, value: val }))}>
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis dataKey="var" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Bar dataKey="value" name="Value" fill="#E10600" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        ))
      }
    />
  );
}
