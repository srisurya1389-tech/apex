import type { PcaPoint } from '../types';

export function pearsonCorrelation(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i];
    sumY += ys[i];
  }
  const mx = sumX / n;
  const my = sumY / n;
  let num = 0;
  let dx2 = 0;
  let dy2 = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    num += dx * dy;
    dx2 += dx * dx;
    dy2 += dy * dy;
  }
  const denom = Math.sqrt(dx2 * dy2);
  if (denom < 1e-12) return null;
  return Math.max(-1, Math.min(1, num / denom));
}

export function rollingMovingAverage(values: Array<number | null>, windowSize: number): Array<number | null> {
  if (windowSize <= 1 || values.length === 0) return values;
  const half = Math.floor(windowSize / 2);
  return values.map((v, idx) => {
    if (v === null || !Number.isFinite(v)) return null;
    let sum = 0;
    let count = 0;
    const start = Math.max(0, idx - half);
    const end = Math.min(values.length - 1, idx + half);
    for (let j = start; j <= end; j++) {
      const candidate = values[j];
      if (candidate !== null && Number.isFinite(candidate)) {
        sum += candidate;
        count += 1;
      }
    }
    return count > 0 ? Number((sum / count).toFixed(3)) : null;
  });
}

export interface QuadraticFitResult {
  c0: number;
  c1: number;
  c2: number;
  r2: number;
  r2Adj: number | null;
  predict: (x: number) => number;
}

/**
 * Centered OLS quadratic polynomial fit T(L) = c0 + c1*L + c2*L^2 via Gaussian elimination.
 * Centering u = L - mean(L) keeps the 3x3 Vandermonde system well-conditioned.
 */
export function fitQuadraticPolynomial(xs: number[], ys: number[]): QuadraticFitResult | null {
  const pairs: Array<[number, number]> = [];
  for (let i = 0; i < Math.min(xs.length, ys.length); i++) {
    if (Number.isFinite(xs[i]) && Number.isFinite(ys[i])) {
      pairs.push([xs[i], ys[i]]);
    }
  }
  const n = pairs.length;
  if (n < 5) return null;

  const uniqueX = new Set(pairs.map(([x]) => x));
  if (uniqueX.size < 3) return null;

  const xMean = pairs.reduce((acc, [x]) => acc + x, 0) / n;
  const yMean = pairs.reduce((acc, [, y]) => acc + y, 0) / n;

  // Normal equations A * b = rhs for b = [a0, a1, a2] in centered coordinates u = x - xMean
  const A = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  const rhs = [0, 0, 0];

  for (const [x, y] of pairs) {
    const u = x - xMean;
    const basis = [1, u, u * u];
    for (let r = 0; r < 3; r++) {
      rhs[r] += basis[r] * y;
      for (let c = 0; c < 3; c++) {
        A[r][c] += basis[r] * basis[c];
      }
    }
  }

  // Partial-pivot Gaussian elimination on 3x3 matrix
  for (let col = 0; col < 3; col++) {
    let pivot = col;
    for (let r = col + 1; r < 3; r++) {
      if (Math.abs(A[r][col]) > Math.abs(A[pivot][col])) pivot = r;
    }
    if (Math.abs(A[pivot][col]) < 1e-12) return null;
    if (pivot !== col) {
      [A[col], A[pivot]] = [A[pivot], A[col]];
      [rhs[col], rhs[pivot]] = [rhs[pivot], rhs[col]];
    }
    for (let r = col + 1; r < 3; r++) {
      const factor = A[r][col] / A[col][col];
      for (let c = col; c < 3; c++) A[r][c] -= factor * A[col][c];
      rhs[r] -= factor * rhs[col];
    }
  }

  const beta = [0, 0, 0];
  for (let r = 2; r >= 0; r--) {
    let s = rhs[r];
    for (let c = r + 1; c < 3; c++) s -= A[r][c] * beta[c];
    beta[r] = s / A[r][r];
  }

  const [a0, a1, a2] = beta;
  // Expand a0 + a1*(x - xMean) + a2*(x - xMean)^2 back to standard basis c0 + c1*x + c2*x^2
  const c2 = a2;
  const c1 = a1 - 2 * a2 * xMean;
  const c0 = a0 - a1 * xMean + a2 * xMean * xMean;

  let ssRes = 0;
  let ssTot = 0;
  for (const [x, y] of pairs) {
    const pred = c0 + c1 * x + c2 * x * x;
    ssRes += (y - pred) ** 2;
    ssTot += (y - yMean) ** 2;
  }
  const r2 = ssTot > 1e-12 ? Math.max(0, 1 - ssRes / ssTot) : 0;
  const r2Adj = n > 3 && ssTot > 1e-12 ? 1 - (1 - r2) * ((n - 1) / (n - 3)) : null;

  return {
    c0,
    c1,
    c2,
    r2,
    r2Adj,
    predict: (x: number) => Number((c0 + c1 * x + c2 * x * x).toFixed(4)),
  };
}

export interface TelemetrySignalAnalytics {
  sampleCount: number;
  meanDsMeters: number | null;
  trapezoidalTimeS: number | null;
  peakAccelG: number | null;
  peakDecelG: number | null;
  corrSpeedThrottle: number | null;
  corrSpeedBrake: number | null;
  sectorStats: Array<{
    sector: string;
    avgSpeed: number | null;
    peakSpeed: number | null;
    avgThrottle: number | null;
  }>;
}

export function computeTelemetrySignalAnalytics(
  distance: number[],
  speedKmh: Array<number | null> | null | undefined,
  throttlePct: Array<number | null> | null | undefined,
  brakePct: Array<number | null> | null | undefined,
  trackLengthKm: number | null | undefined
): TelemetrySignalAnalytics {
  const n = distance.length;
  const trackM = trackLengthKm && trackLengthKm > 0 ? trackLengthKm * 1000 : null;

  let integratedTime = 0;
  let integratedSteps = 0;
  let dsSum = 0;
  let maxAccelMs2 = 0;
  let maxDecelMs2 = 0;

  if (n >= 2 && speedKmh && trackM) {
    for (let i = 1; i < n; i++) {
      const ds = Math.max(0, (distance[i] - distance[i - 1]) * trackM);
      if (ds <= 0.1) continue;
      dsSum += ds;
      const v0 = speedKmh[i - 1];
      const v1 = speedKmh[i];
      if (v0 !== null && v1 !== null && Number.isFinite(v0) && Number.isFinite(v1)) {
        const ms0 = Math.max(2.0, v0 / 3.6);
        const ms1 = Math.max(2.0, v1 / 3.6);
        const vAvg = 0.5 * (ms0 + ms1);
        integratedTime += ds / vAvg;
        integratedSteps += 1;

        // Spatial derivative a_x = v * dv / ds
        const ax = vAvg * ((ms1 - ms0) / ds);
        if (ax > maxAccelMs2 && ax < 30) maxAccelMs2 = ax;
        if (-ax > maxDecelMs2 && -ax < 75) maxDecelMs2 = -ax;
      }
    }
  }

  const spThrPairsX: number[] = [];
  const spThrPairsY: number[] = [];
  const spBrkPairsX: number[] = [];
  const spBrkPairsY: number[] = [];

  for (let i = 0; i < n; i++) {
    const sp = speedKmh?.[i];
    const th = throttlePct?.[i];
    const br = brakePct?.[i];
    if (sp !== null && sp !== undefined && Number.isFinite(sp)) {
      if (th !== null && th !== undefined && Number.isFinite(th)) {
        spThrPairsX.push(sp);
        spThrPairsY.push(th);
      }
      if (br !== null && br !== undefined && Number.isFinite(br)) {
        spBrkPairsX.push(sp);
        spBrkPairsY.push(br);
      }
    }
  }

  const bounds: Array<[string, number, number]> = [
    ['S1 (0–33%)', 0, 0.333],
    ['S2 (33–67%)', 0.333, 0.667],
    ['S3 (67–100%)', 0.667, 1.01],
  ];

  const sectorStats = bounds.map(([sector, lo, hi]) => {
    const spVals: number[] = [];
    const thVals: number[] = [];
    for (let i = 0; i < n; i++) {
      const d = distance[i];
      if (d >= lo && d < hi) {
        const sp = speedKmh?.[i];
        const th = throttlePct?.[i];
        if (sp !== null && sp !== undefined && Number.isFinite(sp)) spVals.push(sp);
        if (th !== null && th !== undefined && Number.isFinite(th)) thVals.push(th);
      }
    }
    return {
      sector,
      avgSpeed: spVals.length ? spVals.reduce((a, b) => a + b, 0) / spVals.length : null,
      peakSpeed: spVals.length ? Math.max(...spVals) : null,
      avgThrottle: thVals.length ? thVals.reduce((a, b) => a + b, 0) / thVals.length : null,
    };
  });

  return {
    sampleCount: n,
    meanDsMeters: integratedSteps > 0 ? dsSum / integratedSteps : null,
    trapezoidalTimeS: integratedSteps > 5 ? Number(integratedTime.toFixed(2)) : null,
    peakAccelG: maxAccelMs2 > 0 ? Number((maxAccelMs2 / 9.81).toFixed(2)) : null,
    peakDecelG: maxDecelMs2 > 0 ? Number((maxDecelMs2 / 9.81).toFixed(2)) : null,
    corrSpeedThrottle: pearsonCorrelation(spThrPairsX, spThrPairsY),
    corrSpeedBrake: pearsonCorrelation(spBrkPairsX, spBrkPairsY),
    sectorStats,
  };
}

export interface DriverClusterResult {
  driver: string;
  clusterId: number;
  clusterLabel: string;
  pc1: number;
  pc2: number;
}

/**
 * Deterministic 2D k-Means clustering on standardized PCA coordinates (PC1, PC2).
 */
export function clusterDriversInPcaSpace(points: PcaPoint[]): DriverClusterResult[] {
  if (points.length < 3) return [];
  const k = Math.min(3, points.length);
  const sortedByPc1 = points.slice().sort((a, b) => a.pc1 - b.pc1);

  // Deterministic quantile initialization (fastest/lowest PC1 -> mid -> slowest/highest PC1)
  let centroids = [
    { x: sortedByPc1[0].pc1, y: sortedByPc1[0].pc2 },
    { x: sortedByPc1[Math.floor(sortedByPc1.length / 2)].pc1, y: sortedByPc1[Math.floor(sortedByPc1.length / 2)].pc2 },
    { x: sortedByPc1[sortedByPc1.length - 1].pc1, y: sortedByPc1[sortedByPc1.length - 1].pc2 },
  ].slice(0, k);

  let assignments = new Array<number>(points.length).fill(0);
  for (let iter = 0; iter < 15; iter++) {
    let changed = false;
    for (let i = 0; i < points.length; i++) {
      let bestC = 0;
      let bestD = Infinity;
      for (let c = 0; c < k; c++) {
        const d = (points[i].pc1 - centroids[c].x) ** 2 + (points[i].pc2 - centroids[c].y) ** 2;
        if (d < bestD) {
          bestD = d;
          bestC = c;
        }
      }
      if (assignments[i] !== bestC) {
        assignments[i] = bestC;
        changed = true;
      }
    }
    if (!changed) break;

    centroids = centroids.map((prev, c) => {
      const members = points.filter((_, i) => assignments[i] === c);
      if (!members.length) return prev;
      return {
        x: members.reduce((a, m) => a + m.pc1, 0) / members.length,
        y: members.reduce((a, m) => a + m.pc2, 0) / members.length,
      };
    });
  }

  // Order clusters by mean avg_lap_time so Cluster 1 is Pace Leaders, Cluster 2 Midfield, Cluster 3 High-Deg/Tail
  const clusterStats = Array.from({ length: k }, (_, c) => {
    const members = points.filter((_, i) => assignments[i] === c);
    const meanAvgLap = members.length
      ? members.reduce((a, m) => a + m.metrics.avg_lap_time, 0) / members.length
      : Infinity;
    return { c, meanAvgLap };
  }).sort((a, b) => a.meanAvgLap - b.meanAvgLap);

  const labelByRawCluster = new Map<number, { id: number; label: string }>();
  const NAMES = ['Pace Leaders', 'Balanced Midfield', 'Higher Wear / Tail'];
  clusterStats.forEach((st, rank) => {
    labelByRawCluster.set(st.c, { id: rank + 1, label: NAMES[rank] || `Cluster ${rank + 1}` });
  });

  return points.map((pt, i) => {
    const meta = labelByRawCluster.get(assignments[i]) || { id: 1, label: 'Cluster 1' };
    return {
      driver: pt.driver,
      clusterId: meta.id,
      clusterLabel: meta.label,
      pc1: pt.pc1,
      pc2: pt.pc2,
    };
  });
}
