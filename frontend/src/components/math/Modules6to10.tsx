import { useEffect, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { apiFetch } from '../../services/api';
import { useToast } from '../Toast';
import type {
  EigenResult,
  ReciprocalResult,
  SvdResult,
  TheoryEq1Result,
  TheoryEq2Result,
} from '../../types/math';
import {
  CoeffRowInput,
  MatrixDisplay,
  MatrixGridInput,
  ModuleSectionShell,
  PolynomialCurveChart,
  ResultStat,
  Vector2DPlot,
  fmtNum,
  formatPolyString,
  type PlotVectorItem,
} from './MathShared';

function resizeMatrix(mat: number[][], rows: number, cols: number): number[][] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => (r < mat.length && c < mat[r].length ? mat[r][c] : r === c ? 1 : 0)),
  );
}

function resizeCoeffs(coeffs: number[], degree: number): number[] {
  const targetLen = degree + 1;
  if (coeffs.length === targetLen) return coeffs;
  if (coeffs.length > targetLen) return coeffs.slice(coeffs.length - targetLen);
  return [...Array.from({ length: targetLen - coeffs.length }, () => 1), ...coeffs];
}

// ---------------------------------------------------------------------------
// Module 6: Eigenvalues and Eigenvectors
// ---------------------------------------------------------------------------
export function EigenvaluesSection() {
  const { notify } = useToast();
  const [size, setSize] = useState(2);
  const [A, setA] = useState<number[][]>([
    [4, 1],
    [2, 3],
  ]);
  const [res, setRes] = useState<EigenResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { A: number[][] }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<EigenResult>('math/eigenvalues', payload ?? { A });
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
    void calculate({ A: [[4, 1], [2, 3]] });
  }, []);

  const loadF1 = () => {
    const f1Cov = [
      [5.2, 1.8],
      [1.8, 2.4],
    ];
    setSize(2);
    setA(f1Cov);
    void calculate({ A: f1Cov });
    notify('Loaded F1 Suspension Modal / Covariance Eigenvalue example', 'success');
  };

  const reset = () => {
    const defA = [
      [4, 1],
      [2, 3],
    ];
    setSize(2);
    setA(defA);
    void calculate({ A: defA });
  };

  const eigenVecs2D: PlotVectorItem[] =
    res &&
    size === 2 &&
    res.real_eigenvalues.length === 2 &&
    typeof res.eigenvectors[0]?.[0] === 'number' &&
    typeof res.eigenvectors[0]?.[1] === 'number'
      ? [
          {
            label: `v1 (λ=${fmtNum(res.eigenvalues[0], 2)})`,
            vec: [Number(res.eigenvectors[0][0]), Number(res.eigenvectors[1][0])],
            color: '#E10600',
          },
          {
            label: `v2 (λ=${fmtNum(res.eigenvalues[1], 2)})`,
            vec: [Number(res.eigenvectors[0][1]), Number(res.eigenvectors[1][1])],
            color: '#22d3ee',
          },
        ]
      : [];

  return (
    <ModuleSectionShell
      id="module-6"
      number="06"
      title="Eigenvalues & Eigenvectors"
      subtitle="Characteristic polynomial det(A - λI) = 0, eigenvalues, eigenvectors, trace & determinant checks"
      definition="An eigenvector v is a non-zero vector whose direction stays unchanged when multiplied by matrix A; the eigenvalue λ is the scalar factor by which v is stretched or reversed."
      formula="A v = lambda v  |  det(A - lambda I) = 0  |  sum(lambda_i) = tr(A),  prod(lambda_i) = det(A)"
      f1ExampleTitle="Principal Variance Axes of Lap Telemetry"
      f1ExampleText="Given a 2x2 symmetric covariance matrix [[5.2, 1.8], [1.8, 2.4]] of sector pace & tyre temperature variance, the dominant eigenvector identifies the primary coupled oscillation mode with λ₁ ≈ 6.08."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
            <span>Square Matrix Size</span>
            <select
              value={size}
              onChange={(e) => {
                const s = Number(e.target.value);
                setSize(s);
                setA(resizeMatrix(A, s, s));
              }}
              className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
            >
              <option value={2}>2 × 2</option>
              <option value={3}>3 × 3</option>
              <option value={4}>4 × 4</option>
            </select>
          </label>
          <MatrixGridInput label="Square Matrix A" matrix={A} onChange={setA} />
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat
                label="Eigenvalues (λ)"
                value={res.eigenvalues.map((v) => fmtNum(v, 4)).join(', ')}
                accent
              />
              <ResultStat label="Trace tr(A)" value={fmtNum(res.trace, 4)} />
              <ResultStat label="Determinant det(A)" value={fmtNum(res.det, 4)} />
              <ResultStat label="Symmetric" value={res.is_symmetric ? 'Yes (Orthogonal)' : 'No'} />
              <ResultStat
                label="Char. Polynomial"
                value={formatPolyString(res.characteristic_poly).replace(/x/g, 'λ')}
              />
            </div>
            <MatrixDisplay title="Eigenvector Matrix V (columns = eigenvectors)" matrix={res.eigenvectors} />
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to compute eigenvalues & eigenvectors.</div>
        )
      }
      visualNode={
        res &&
        (eigenVecs2D.length > 0 ? (
          <Vector2DPlot vectors={eigenVecs2D} title="2D Principal Eigenvector Directions" />
        ) : (
          res.real_eigenvalues.length > 0 && (
            <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
              <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">Real Eigenvalue Spectrum</div>
              <div className="h-44 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={res.real_eigenvalues.map((val, idx) => ({ eig: `λ${idx + 1}`, value: val }))}>
                    <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                    <XAxis dataKey="eig" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                    <YAxis stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                    <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                    <Bar dataKey="value" name="λ" fill="#E10600" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )
        ))
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 7: Theory of Equations I (Standalone Experiment)
// ---------------------------------------------------------------------------
export function TheoryEq1Section() {
  const { notify } = useToast();
  const [degree, setDegree] = useState(3);
  const [coeffs, setCoeffs] = useState<number[]>([1, -6, 11, -6]);
  const [xEval, setXEval] = useState(4);
  const [transformType, setTransformType] = useState<'none' | 'translate' | 'scale' | 'reciprocal' | 'depress'>('translate');
  const [shift, setShift] = useState(2);
  const [scale, setScale] = useState(2);
  const [res, setRes] = useState<TheoryEq1Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: {
    coeffs: number[];
    x_eval: number;
    transform_type: string | null;
    shift?: number;
    scale?: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const body = payload ?? {
        coeffs,
        x_eval: xEval,
        transform_type: transformType === 'none' ? null : transformType,
        ...(transformType === 'translate' ? { shift } : {}),
        ...(transformType === 'scale' ? { scale } : {}),
      };
      const data = await apiFetch<TheoryEq1Result>('math/theory-equations-1', body);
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
    void calculate({ coeffs: [1, -6, 11, -6], x_eval: 4, transform_type: 'translate', shift: 2 });
  }, []);

  const loadF1 = () => {
    // Standalone F1 aerodynamic wing-map cubic root study (NOT tyre degradation data)
    const f1Coeffs = [1, -9, 24, -16]; // (x-1)(x-4)^2 = x^3 - 9x^2 + 24x - 16
    setDegree(3);
    setCoeffs(f1Coeffs);
    setXEval(3);
    setTransformType('depress');
    void calculate({ coeffs: f1Coeffs, x_eval: 3, transform_type: 'depress' });
    notify('Loaded standalone F1 Ride-Height Crossover polynomial example', 'success');
  };

  const reset = () => {
    setDegree(3);
    setCoeffs([1, -6, 11, -6]);
    setXEval(4);
    setTransformType('translate');
    setShift(2);
    void calculate({ coeffs: [1, -6, 11, -6], x_eval: 4, transform_type: 'translate', shift: 2 });
  };

  return (
    <ModuleSectionShell
      id="module-7"
      number="07"
      title="Theory of Equations I (Roots, Vieta & Transformations)"
      subtitle="Standalone polynomial solver: roots, elementary symmetric Vieta relations & algebraic root shifts"
      definition="Theory of Equations I links a polynomial's coefficients directly to symmetric sums and products of its roots (Vieta's formulas) and transforms equations to shift, scale, invert, or depress roots."
      formula="sum(r_i) = -a_{n-1}/a_n  |  prod(r_i) = (-1)^n a_0/a_n  |  Translation: Q(y) = P(y - h)"
      f1ExampleTitle="Standalone Ride-Height Crossover Polynomial"
      f1ExampleText="A standalone cubic balance equation P(x) = x^3 - 9x^2 + 24x - 16 = 0 models aero center-of-pressure crossover points. Vieta's relation immediately yields root sum = 9 without solving, and Tschirnhaus depression removes x^2."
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
              <span>Degree</span>
              <select
                value={degree}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setDegree(d);
                  setCoeffs(resizeCoeffs(coeffs, d));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                {[2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>Degree {d}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Evaluate P(x) at x =</span>
              <input
                type="number"
                step="any"
                value={xEval}
                onChange={(e) => setXEval(e.target.value === '' ? 0 : Number(e.target.value))}
                className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
              />
            </label>
          </div>

          <CoeffRowInput coeffs={coeffs} onChange={setCoeffs} />
          <div className="text-[11px] font-mono text-sky-300">P(x) = {formatPolyString(coeffs)}</div>

          <div className="flex flex-wrap gap-3 items-center pt-1 border-t border-[#1f2330]">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Equation Transform</span>
              <select
                value={transformType}
                onChange={(e) => setTransformType(e.target.value as typeof transformType)}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="none">None (Solve + Vieta only)</option>
                <option value="translate">Translate Roots (r → r + h)</option>
                <option value="scale">Scale Roots (r → k·r)</option>
                <option value="reciprocal">Reciprocal (r → 1/r)</option>
                <option value="depress">Depress x^(n-1) Term</option>
              </select>
            </label>
            {transformType === 'translate' && (
              <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                <span>Shift h</span>
                <input
                  type="number"
                  step="any"
                  value={shift}
                  onChange={(e) => setShift(Number(e.target.value) || 0)}
                  className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                />
              </label>
            )}
            {transformType === 'scale' && (
              <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                <span>Scale k</span>
                <input
                  type="number"
                  step="any"
                  value={scale}
                  onChange={(e) => setScale(Number(e.target.value) || 1)}
                  className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                />
              </label>
            )}
          </div>
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat label="Roots" value={res.roots.map((r) => fmtNum(r, 4)).join(', ')} accent />
              <ResultStat label={`P(${fmtNum(res.x_eval, 2)})`} value={fmtNum(res.value_at_x, 4)} />
              <ResultStat label="Real / Complex" value={`${res.real_roots.length} / ${res.complex_roots.length}`} />
            </div>

            <div className="rounded-lg border border-[#232838] bg-[#0B1018] overflow-x-auto">
              <div className="px-3 py-1.5 border-b border-[#1f2330] text-[11px] font-medium text-[#9BA5B4]">
                Vieta&apos;s Elementary Symmetric Relations
              </div>
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="text-[#9BA5B4] border-b border-[#1f2330]">
                  <tr>
                    <th className="px-2.5 py-1.5">Relation</th>
                    <th className="px-2.5 py-1.5">Formula</th>
                    <th className="px-2.5 py-1.5 text-right">From Coeffs</th>
                    <th className="px-2.5 py-1.5 text-right">From Roots</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1a1e2b] text-gray-200">
                  {res.vieta_relations.map((vr) => (
                    <tr key={vr.k}>
                      <td className="px-2.5 py-1.5">{vr.label}</td>
                      <td className="px-2.5 py-1.5 text-sky-300">{vr.formula}</td>
                      <td className="px-2.5 py-1.5 text-right">{fmtNum(vr.theoretic, 4)}</td>
                      <td className="px-2.5 py-1.5 text-right text-emerald-300">{fmtNum(vr.from_roots, 4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {res.transformed_coeffs && (
              <div className="rounded-lg border border-sky-500/20 bg-sky-500/5 p-2.5 text-xs space-y-1">
                <div className="font-semibold text-sky-300">{res.transform_description}</div>
                <div className="font-mono text-[11px] text-gray-200">
                  Q(y) = {formatPolyString(res.transformed_coeffs).replace(/x/g, 'y')}
                </div>
                {res.transformed_roots && (
                  <div className="font-mono text-[11px] text-[#9BA5B4]">
                    New roots: {res.transformed_roots.map((r) => fmtNum(r, 4)).join(', ')}
                  </div>
                )}
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to solve roots, Vieta relations & transforms.</div>
        )
      }
      visualNode={
        res && (
          <PolynomialCurveChart
            title="Standalone Polynomial Curve P(x) and Transformed Q(x)"
            points={res.plot_points}
            hasTransformed={Boolean(res.transformed_coeffs)}
          />
        )
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 8: Theory of Equations II (Descartes, Bounds, Sturm)
// ---------------------------------------------------------------------------
export function TheoryEq2Section() {
  const { notify } = useToast();
  const [degree, setDegree] = useState(4);
  const [coeffs, setCoeffs] = useState<number[]>([1, 0, -5, 0, 4]);
  const [method, setMethod] = useState<'solve' | 'sturm' | 'bounds'>('sturm');
  const [useInterval, setUseInterval] = useState(true);
  const [intervalA, setIntervalA] = useState(0);
  const [intervalB, setIntervalB] = useState(2.5);
  const [res, setRes] = useState<TheoryEq2Result | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: {
    coeffs: number[];
    method: string;
    interval_a?: number;
    interval_b?: number;
  }) => {
    setLoading(true);
    setError(null);
    try {
      const body = payload ?? {
        coeffs,
        method,
        ...(useInterval ? { interval_a: intervalA, interval_b: intervalB } : {}),
      };
      const data = await apiFetch<TheoryEq2Result>('math/theory-equations-2', body);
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
    void calculate({ coeffs: [1, 0, -5, 0, 4], method: 'sturm', interval_a: 0, interval_b: 2.5 });
  }, []);

  const loadF1 = () => {
    // Standalone quartic chassis-frequency characteristic polynomial
    const f1C = [1, -10, 35, -50, 24]; // roots 1, 2, 3, 4
    setDegree(4);
    setCoeffs(f1C);
    setMethod('sturm');
    setUseInterval(true);
    setIntervalA(0.5);
    setIntervalB(3.5);
    void calculate({ coeffs: f1C, method: 'sturm', interval_a: 0.5, interval_b: 3.5 });
    notify('Loaded standalone F1 Modal Frequency Quartic example', 'success');
  };

  const reset = () => {
    setDegree(4);
    setCoeffs([1, 0, -5, 0, 4]);
    setMethod('sturm');
    setUseInterval(true);
    setIntervalA(0);
    setIntervalB(2.5);
    void calculate({ coeffs: [1, 0, -5, 0, 4], method: 'sturm', interval_a: 0, interval_b: 2.5 });
  };

  return (
    <ModuleSectionShell
      id="module-8"
      number="08"
      title="Theory of Equations II (Descartes, Root Bounds & Sturm)"
      subtitle="Descartes' rule of signs, Cauchy/Lagrange/Fujiwara bounds, and exact Sturm interval root counts"
      definition="Sturm's theorem uses a polynomial remainder sequence to count exact distinct real roots inside any interval [a, b], while Descartes' rule and Cauchy/Fujiwara bounds locate roots by coefficient inspection."
      formula="Descartes: #pos <= V(P(x))  |  Cauchy: 1 + max|a_i|  |  Lagrange: max(1, sum|a_i|)  |  Sturm: N_real(a,b] = V(a) - V(b)"
      f1ExampleTitle="Standalone Chassis Modal Frequency Bounds"
      f1ExampleText="Given a quartic natural-frequency polynomial P(x) = x^4 - 10x^3 + 35x^2 - 50x + 24, Descartes shows 4 sign changes (+x) and 0 (-x), confirming only positive resonant frequencies, while Sturm isolates 3 roots in [0.5, 3.5]."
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
              <span>Degree</span>
              <select
                value={degree}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setDegree(d);
                  setCoeffs(resizeCoeffs(coeffs, d));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                {[2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>Degree {d}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Focus Mode</span>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value as typeof method)}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="sturm">Sturm Theorem + Bounds</option>
                <option value="bounds">Root Bounds + Descartes</option>
                <option value="solve">Full Root Isolation</option>
              </select>
            </label>
          </div>

          <CoeffRowInput coeffs={coeffs} onChange={setCoeffs} />
          <div className="text-[11px] font-mono text-sky-300">P(x) = {formatPolyString(coeffs)}</div>

          <div className="pt-1 border-t border-[#1f2330] space-y-2">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={useInterval}
                onChange={(e) => setUseInterval(e.target.checked)}
                className="accent-[#E10600]"
              />
              <span>Count distinct real roots in custom Sturm interval [a, b]</span>
            </label>
            {useInterval && (
              <div className="flex flex-wrap gap-3">
                <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                  <span>Lower a</span>
                  <input
                    type="number"
                    step="any"
                    value={intervalA}
                    onChange={(e) => setIntervalA(Number(e.target.value) || 0)}
                    className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                  />
                </label>
                <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                  <span>Upper b</span>
                  <input
                    type="number"
                    step="any"
                    value={intervalB}
                    onChange={(e) => setIntervalB(Number(e.target.value) || 0)}
                    className="w-20 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      }
      resultNode={
        res ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <ResultStat label="Total Distinct Real (Sturm)" value={String(res.sturm_real_roots)} accent />
            {res.sturm_interval_roots !== null && (
              <ResultStat label={`Roots in [${intervalA}, ${intervalB}]`} value={String(res.sturm_interval_roots)} accent />
            )}
            <ResultStat label="All Roots" value={res.roots.map((r) => fmtNum(r, 3)).join(', ')} />
            <ResultStat label="Descartes (+)" value={`[${res.descartes_possible_positive.join(', ')}]`} />
            <ResultStat label="Descartes (-)" value={`[${res.descartes_possible_negative.join(', ')}]`} />
            <ResultStat
              label="Bounds (C / L / F)"
              value={`${fmtNum(res.cauchy_bound, 2)} / ${fmtNum(res.lagrange_bound, 2)} / ${fmtNum(res.fujiwara_bound, 2)}`}
            />
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to evaluate bounds & Sturm counts.</div>
        )
      }
      visualNode={
        res && (
          <PolynomialCurveChart
            title="Standalone Polynomial Plot with ±Tightest Root Bound Markers"
            points={res.plot_points}
            boundValue={res.tightest_bound}
          />
        )
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 9: Reciprocal Equations (Standalone Solver + Optional F1 Harmonic Speed)
// ---------------------------------------------------------------------------
export function ReciprocalSection() {
  const { notify } = useToast();
  const [degree, setDegree] = useState(4);
  const [coeffs, setCoeffs] = useState<number[]>([2, -9, 14, -9, 2]);
  const [includeSpeed, setIncludeSpeed] = useState(false);
  const [distanceKm, setDistanceKm] = useState(5.891);
  const [lapTimesText, setLapTimesText] = useState('89.8, 90.4, 91.1');
  const [res, setRes] = useState<ReciprocalResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const calculate = async (payload?: { coeffs: number[]; distance_km?: number; lap_times_s?: number[] }) => {
    setLoading(true);
    setError(null);
    try {
      let body: Record<string, unknown> = payload ?? { coeffs };
      if (!payload && includeSpeed) {
        const times = lapTimesText
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n) && n > 0);
        if (times.length === 0) throw new Error('Enter comma-separated positive lap times in seconds.');
        body = { ...body, distance_km: distanceKm, lap_times_s: times };
      }
      const data = await apiFetch<ReciprocalResult>('math/reciprocal', body);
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
    void calculate({ coeffs: [2, -9, 14, -9, 2] });
  }, []);

  const mirrorPalindromic = (anti = false) => {
    const half = Math.ceil(coeffs.length / 2);
    const next = [...coeffs];
    for (let i = 0; i < half; i++) {
      const oppositeIdx = next.length - 1 - i;
      if (i === oppositeIdx && anti && next.length % 2 === 1) {
        next[i] = 0;
      } else {
        next[oppositeIdx] = anti ? -next[i] : next[i];
      }
    }
    setCoeffs(next);
  };

  const loadF1 = () => {
    const f1Coeffs = [1, -4, 6, -4, 1];
    setDegree(4);
    setCoeffs(f1Coeffs);
    setIncludeSpeed(true);
    setDistanceKm(5.891);
    setLapTimesText('89.2, 90.0, 91.4');
    void calculate({ coeffs: f1Coeffs, distance_km: 5.891, lap_times_s: [89.2, 90.0, 91.4] });
    notify('Loaded Silverstone Harmonic Speed + Reciprocal Quartic example', 'success');
  };

  const reset = () => {
    setDegree(4);
    setCoeffs([2, -9, 14, -9, 2]);
    setIncludeSpeed(false);
    void calculate({ coeffs: [2, -9, 14, -9, 2] });
  };

  return (
    <ModuleSectionShell
      id="module-9"
      number="09"
      title="Reciprocal Equations (Type I/II & y = x + 1/x)"
      subtitle="Classify palindromic/anti-palindromic polynomials, deflate ±1 roots, and solve reciprocal pairs (r, 1/r)"
      definition="A reciprocal polynomial remains unchanged (up to sign) when coefficients are reversed: if r is a root, 1/r is also a root. Substituting y = x + 1/x halves the degree."
      formula="a x^4 + b x^3 + d x^2 + b x + a = 0  =>  y = x + 1/x,  a y^2 + b y + (d - 2a) = 0"
      f1ExampleTitle="Symmetric Quartic & Silverstone Harmonic Speed"
      f1ExampleText="Palindromic quartics solve cleanly by substituting y = x + 1/x to pair every root r with 1/r. In F1 timing, speed v = d / t uses the exact same reciprocal relation so true race average speed is the harmonic mean."
      onLoadF1Example={loadF1}
      onReset={reset}
      onCalculate={() => void calculate()}
      loading={loading}
      error={error}
      steps={res?.steps}
      explanation={res?.explanation}
      inputsNode={
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2 items-center">
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Degree</span>
              <select
                value={degree}
                onChange={(e) => {
                  const d = Number(e.target.value);
                  setDegree(d);
                  setCoeffs(resizeCoeffs(coeffs, d));
                }}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                {[2, 3, 4, 5, 6].map((d) => (
                  <option key={d} value={d}>Degree {d}</option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => mirrorPalindromic(false)}
              className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-[11px] text-sky-300 hover:border-sky-400"
            >
              Mirror Type I (Palindromic)
            </button>
            <button
              type="button"
              onClick={() => mirrorPalindromic(true)}
              className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-[11px] text-amber-300 hover:border-amber-400"
            >
              Mirror Type II (Anti)
            </button>
          </div>

          <CoeffRowInput coeffs={coeffs} onChange={setCoeffs} />
          <div className="text-[11px] font-mono text-sky-300">{formatPolyString(coeffs)} = 0</div>

          <div className="pt-1 border-t border-[#1f2330] space-y-2">
            <label className="flex items-center gap-2 text-xs text-[#CBD5E1] cursor-pointer">
              <input
                type="checkbox"
                checked={includeSpeed}
                onChange={(e) => setIncludeSpeed(e.target.checked)}
                className="accent-[#E10600]"
              />
              <span>Also run optional F1 Harmonic Mean Speed comparison (v = d / t)</span>
            </label>
            {includeSpeed && (
              <div className="flex flex-wrap gap-3">
                <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                  <span>Lap Distance (km)</span>
                  <input
                    type="number"
                    step="any"
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(Number(e.target.value) || 5.891)}
                    className="w-24 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                  />
                </label>
                <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
                  <span>Lap Times (s)</span>
                  <input
                    type="text"
                    value={lapTimesText}
                    onChange={(e) => setLapTimesText(e.target.value)}
                    className="w-44 rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 font-mono text-xs text-white"
                  />
                </label>
              </div>
            )}
          </div>
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat label="Classification" value={res.equation_class || '—'} accent />
              <ResultStat
                label="Roots"
                value={res.roots ? res.roots.map((r) => fmtNum(r, 4)).join(', ') : '—'}
              />
              {res.y_roots && (
                <ResultStat label="y = x + 1/x Roots" value={res.y_roots.map((y) => fmtNum(y, 4)).join(', ')} />
              )}
              {res.harmonic_mean_speed_kmh !== undefined && (
                <ResultStat label="Harmonic Speed" value={`${res.harmonic_mean_speed_kmh} km/h`} accent />
              )}
            </div>

            {res.reciprocal_pairs && res.reciprocal_pairs.length > 0 && (
              <div className="rounded-lg border border-[#232838] bg-[#0B1018] overflow-x-auto">
                <div className="px-3 py-1.5 border-b border-[#1f2330] text-[11px] font-medium text-[#9BA5B4]">
                  Reciprocal Root Pairs (r, 1/r)
                </div>
                <table className="w-full text-left font-mono text-[11px]">
                  <thead className="text-[#9BA5B4] border-b border-[#1f2330]">
                    <tr>
                      <th className="px-3 py-1.5">Root r</th>
                      <th className="px-3 py-1.5">Reciprocal 1/r</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1a1e2b] text-gray-200">
                    {res.reciprocal_pairs.map((p, idx) => (
                      <tr key={idx}>
                        <td className="px-3 py-1.5 text-white">{p.r}</td>
                        <td className="px-3 py-1.5 text-sky-300">{p.reciprocal}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to classify & solve the reciprocal equation.</div>
        )
      }
      visualNode={
        res?.plot_points && (
          <PolynomialCurveChart
            title="Reciprocal Polynomial Curve P(x) Highlighting Zero Crossings"
            points={res.plot_points}
          />
        )
      }
    />
  );
}

// ---------------------------------------------------------------------------
// Module 10: Singular Value Decomposition (SVD)
// ---------------------------------------------------------------------------
export function SvdSection() {
  const { notify } = useToast();
  const [shape, setShape] = useState<'3x2' | '2x3' | '3x3' | '4x3'>('3x2');
  const [A, setA] = useState<number[][]>([
    [3, 1],
    [1, 3],
    [0, 2],
  ]);
  const [k, setK] = useState(1);
  const [res, setRes] = useState<SvdResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxRank = Math.min(A.length, A[0]?.length || 1);

  const calculate = async (payload?: { A: number[][]; k: number }) => {
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch<SvdResult>('math/svd', payload ?? { A, k: Math.min(k, maxRank) });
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
    void calculate({ A: [[3, 1], [1, 3], [0, 2]], k: 1 });
  }, []);

  const handleShape = (next: '3x2' | '2x3' | '3x3' | '4x3') => {
    setShape(next);
    const [r, c] = next.split('x').map(Number);
    setA(resizeMatrix(A, r, c));
    setK((prev) => Math.min(prev, Math.min(r, c)));
  };

  const loadF1 = () => {
    // Drivers x Metrics (speed trap, corner min speed, braking G) telemetry block
    const f1Mat = [
      [322, 148, 4.9],
      [319, 146, 4.8],
      [314, 141, 4.5],
      [311, 139, 4.4],
    ];
    setShape('4x3');
    setA(f1Mat);
    setK(1);
    void calculate({ A: f1Mat, k: 1 });
    notify('Loaded F1 Telemetry Rank-1 Compression example', 'success');
  };

  const reset = () => {
    const defA = [
      [3, 1],
      [1, 3],
      [0, 2],
    ];
    setShape('3x2');
    setA(defA);
    setK(1);
    void calculate({ A: defA, k: 1 });
  };

  return (
    <ModuleSectionShell
      id="module-10"
      number="10"
      title="Singular Value Decomposition (SVD)"
      subtitle="Factorize any m×n matrix into A = U Σ V^T with Eckart-Young rank-k low-rank approximation"
      definition="SVD decomposes any real matrix A into orthogonal left/right singular vectors (U, V) and non-negative singular values (Sigma). Keeping only the largest k singular values produces the optimal rank-k approximation."
      formula="A = U Sigma V^T  |  A_k = sum_{i=1}^k sigma_i u_i v_i^T  |  Energy = sum_{i<=k} sigma_i^2 / sum sigma_j^2"
      f1ExampleTitle="Telemetry Matrix Rank-1 Compression"
      f1ExampleText="A 4x3 grid of [top speed, apex speed, peak braking G] across 4 drivers has 99%+ of its energy captured by a single rank-1 mode (k = 1), compressing multi-channel telemetry with near-zero error."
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
              <span>Matrix Shape</span>
              <select
                value={shape}
                onChange={(e) => handleShape(e.target.value as typeof shape)}
                className="rounded border border-[rgba(255,255,255,0.09)] bg-[#101722] px-2 py-1 text-xs text-white"
              >
                <option value="3x2">3 × 2</option>
                <option value="2x3">2 × 3</option>
                <option value="3x3">3 × 3</option>
                <option value="4x3">4 × 3</option>
              </select>
            </label>
            <label className="text-xs text-[#9BA5B4] flex items-center gap-2">
              <span>Rank k ({k}/{maxRank})</span>
              <input
                type="range"
                min={1}
                max={maxRank}
                value={Math.min(k, maxRank)}
                onChange={(e) => setK(Number(e.target.value))}
                className="accent-[#E10600]"
              />
            </label>
          </div>
          <MatrixGridInput label="Matrix A" matrix={A} onChange={setA} />
        </div>
      }
      resultNode={
        res ? (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              <ResultStat label="Singular Values (σ)" value={res.S.map((s) => fmtNum(s, 3)).join(', ')} accent />
              <ResultStat label={`Energy Kept (k=${res.rank_k})`} value={`${(res.energy_kept * 100).toFixed(2)}%`} accent />
              <ResultStat label="||A - A_k||_F Error" value={fmtNum(res.error_fro, 4)} />
              <ResultStat label="Effective Rank" value={String(res.effective_rank)} />
              <ResultStat label="Condition κ(A)" value={res.condition_number !== null ? fmtNum(res.condition_number, 3) : '∞'} />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <MatrixDisplay title={`Rank-${res.rank_k} Approximation A_${res.rank_k}`} matrix={res.approx} heatmap />
              <MatrixDisplay title="Right Singular Vectors V^T" matrix={res.Vt} />
            </div>
          </div>
        ) : (
          <div className="text-xs text-[#9BA5B4]">Click Calculate to compute SVD factors.</div>
        )
      }
      visualNode={
        res && (
          <div className="rounded-lg border border-[#232838] bg-[#0B1018] p-3">
            <div className="text-[11px] font-medium text-[#9BA5B4] mb-2">
              Singular Value Spectrum &amp; Cumulative Frobenius Energy (%)
            </div>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={res.S.map((sv, idx) => ({
                    mode: `σ${idx + 1}`,
                    sigma: Number(sv.toFixed(4)),
                    cum_pct: Number(((res.cumulative_energy[idx] || 0) * 100).toFixed(2)),
                  }))}
                >
                  <CartesianGrid stroke="#1d2230" strokeDasharray="3 3" />
                  <XAxis dataKey="mode" stroke="#9BA5B4" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="left" stroke="#E10600" tick={{ fontSize: 10 }} />
                  <YAxis yAxisId="right" orientation="right" domain={[0, 100]} stroke="#22d3ee" tick={{ fontSize: 10 }} />
                  <Tooltip contentStyle={{ backgroundColor: '#101722', borderColor: '#2a3142', fontSize: 11 }} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar yAxisId="left" dataKey="sigma" name="Singular Value σ" fill="#E10600" />
                  <Line yAxisId="right" type="monotone" dataKey="cum_pct" name="Cumulative Energy (%)" stroke="#22d3ee" strokeWidth={2} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>
        )
      }
    />
  );
}
