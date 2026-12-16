export interface VectorsResult {
  sum: number[];
  diff: number[];
  scalar: number;
  scalar_mult: number[];
  unit_a: number[] | null;
  unit_b: number[] | null;
  mag_a: number;
  mag_b: number;
  dot: number;
  angle_deg: number | null;
  projection_a_on_b: number[] | null;
  cross_product: number[] | null;
  steps: string[];
  explanation: string;
}

export interface VectorSpacesResult {
  n_vectors: number;
  dimension: number;
  rank: number;
  nullity: number;
  is_independent: boolean;
  spans_space: boolean;
  is_basis: boolean;
  basis_indices: number[];
  basis: number[][];
  coefficients: number[][];
  singular_values: number[];
  target?: number[];
  target_in_span?: boolean;
  target_coords?: number[];
  target_residual?: number;
  steps: string[];
  explanation: string;
}

export interface MatricesResult {
  shape: number[];
  determinant: number | null;
  rank: number;
  nullity: number;
  trace: number | null;
  is_symmetric: boolean;
  transpose: number[][];
  inverse?: number[][] | null;
  sum?: number[][] | null;
  product?: number[][] | null;
  steps: string[];
  explanation: string;
}

export interface LinearTransformResult {
  domain_dim: number;
  codomain_dim: number;
  rank: number;
  nullity: number;
  kernel_basis: number[][];
  image_basis: number[][];
  operation: string;
  basis_images?: {
    e1_transformed: number[];
    e2_transformed: number[];
    det: number;
  };
  input_vector?: number[];
  applied?: number[];
  composed?: number[][];
  inverse?: number[][] | null;
  change_of_basis_matrix?: number[][];
  P_inv?: number[][];
  steps: string[];
  explanation: string;
}

export interface LinearSystemResult {
  method: string;
  solution: number[];
  residual_norm: number;
  snapshots?: number[][][];
  P?: number[][];
  L?: number[][];
  U?: number[][];
  y?: number[];
  iterations?: number;
  history?: number[][];
  error_history?: Array<{ iteration: number; step_diff: number; residual: number }>;
  converged?: boolean;
  diagonally_dominant?: boolean;
  steps: string[];
  explanation: string;
}

export interface EigenResult {
  characteristic_poly: number[];
  eigenvalues: Array<number | string>;
  real_eigenvalues: number[];
  eigenvectors: Array<Array<number | string>>;
  trace: number;
  det: number;
  is_symmetric: boolean;
  steps: string[];
  explanation: string;
}

export interface VietaRelationItem {
  k: number;
  label: string;
  formula: string;
  theoretic: number;
  from_roots: number;
}

export interface PolyPlotPoint {
  x: number;
  y: number;
  y_transformed?: number;
}

export interface TheoryEq1Result {
  degree: number;
  coefficients: number[];
  x_eval: number;
  value_at_x: number;
  roots: Array<number | string>;
  real_roots: number[];
  complex_roots: string[];
  vieta: Record<string, number>;
  vieta_relations: VietaRelationItem[];
  transformed_coeffs: number[] | null;
  transformed_roots: Array<number | string> | null;
  transform_description: string | null;
  plot_points: PolyPlotPoint[];
  steps: string[];
  explanation: string;
}

export interface TheoryEq2Result {
  degree: number;
  coefficients: number[];
  method: string;
  roots: Array<number | string>;
  real_roots: number[];
  complex_roots: string[];
  descartes_positive: number;
  descartes_negative: number;
  descartes_possible_positive: number[];
  descartes_possible_negative: number[];
  cauchy_bound: number;
  lagrange_bound: number;
  fujiwara_bound: number;
  tightest_bound: number;
  sturm_real_roots: number;
  sturm_interval_roots: number | null;
  sturm_sequence: number[][];
  plot_points: PolyPlotPoint[];
  steps: string[];
  explanation: string;
}

export interface ReciprocalResult {
  coefficients?: number[];
  degree?: number;
  equation_class?: string;
  is_palindromic?: boolean;
  is_antipalindromic?: boolean;
  fixed_roots?: number[];
  reduced_coeffs?: number[];
  y_coeffs?: number[] | null;
  y_roots?: Array<number | string> | null;
  roots?: Array<number | string>;
  real_roots?: number[];
  reciprocal_pairs?: Array<{ r: string; reciprocal: string }>;
  plot_points?: PolyPlotPoint[];
  distance_km?: number;
  speeds_kmh?: number[];
  harmonic_mean_speed_kmh?: number;
  arithmetic_mean_speed_kmh?: number;
  steps: string[];
  explanation: string;
}

export interface SvdResult {
  U: number[][];
  S: number[];
  Vt: number[][];
  rank_k: number;
  effective_rank: number;
  condition_number: number | null;
  approx: number[][];
  error_fro: number;
  energy_kept: number;
  energy_per_mode: number[];
  cumulative_energy: number[];
  steps: string[];
  explanation: string;
}
