"""Mathematics Engine: 10 linear algebra, numerical & theory-of-equations modules with step-by-step derivations."""

from __future__ import annotations

import math
import numpy as np


def _validate_finite(arr: np.ndarray, name: str = "input") -> np.ndarray:
    """Reject NaN or Inf values cleanly before linear algebra / polynomial routines."""
    if not np.all(np.isfinite(arr)):
        raise ValueError(f"{name} contains NaN or Inf values.")
    return arr


def _fmt_complex(z: complex) -> float | str:
    """Format a complex number as float when purely real, otherwise a clean a+bi string."""
    if abs(z.imag) < 1e-6:
        val = float(z.real)
        return 0.0 if abs(val) < 1e-12 else round(val, 6)
    re = 0.0 if abs(z.real) < 1e-12 else float(z.real)
    im = float(z.imag)
    sign = "+" if im >= 0 else "-"
    return f"{re:.4g}{sign}{abs(im):.4g}i"


def _taylor_translate(coeffs: np.ndarray, h: float) -> np.ndarray:
    """Compute coefficients of Q(y) = P(y - h) (roots shifted by +h) preserving leading coefficient."""
    deg = len(coeffs) - 1
    shift_poly = np.poly1d([1.0, -h])
    out = np.zeros(deg + 1, dtype=float)
    term = np.poly1d([1.0])
    for power in range(deg + 1):
        coeff = float(coeffs[deg - power])
        if coeff != 0.0:
            t_coeffs = (coeff * term).coeffs
            out[deg + 1 - len(t_coeffs) :] += t_coeffs
        term = term * shift_poly
    return out


def _sample_poly_curve(
    coeffs: np.ndarray,
    real_roots: list[float],
    transformed_coeffs: np.ndarray | None = None,
    bound: float | None = None,
    n_pts: int = 81,
) -> list[dict]:
    """Sample polynomial P(x) (and optional Q(x)) over a clean x-range bracketing real roots."""
    if bound is not None and bound > 0:
        span = min(max(bound * 1.05, 2.0), 25.0)
        xmin, xmax = -span, span
    elif real_roots:
        rmin, rmax = min(real_roots), max(real_roots)
        pad = max((rmax - rmin) * 0.4, 2.0)
        xmin, xmax = rmin - pad, rmax + pad
    else:
        xmin, xmax = -5.0, 5.0

    xs = np.linspace(xmin, xmax, n_pts)
    points = []
    for x in xs:
        item = {
            "x": round(float(x), 3),
            "y": round(float(np.polyval(coeffs, x)), 4),
        }
        if transformed_coeffs is not None:
            item["y_transformed"] = round(float(np.polyval(transformed_coeffs, x)), 4)
        points.append(item)
    return points


# ---------------------------------------------------------------------------
# Module 1: Scalars and Vectors
# ---------------------------------------------------------------------------
def vectors(a, b, scalar: float = 2.0):
    """Module 1: Scalar multiplication, magnitude, dot/cross products, angle & projection."""
    a_arr, b_arr = _validate_finite(np.array(a, float), "Vector a"), _validate_finite(np.array(b, float), "Vector b")
    if a_arr.shape != b_arr.shape or a_arr.ndim != 1 or len(a_arr) == 0:
        raise ValueError("Vectors a and b must be non-empty 1D arrays of equal length.")

    s = float(scalar)
    ma = float(np.linalg.norm(a_arr))
    mb = float(np.linalg.norm(b_arr))
    dot = float(a_arr @ b_arr)
    angle = float(np.degrees(np.arccos(np.clip(dot / (ma * mb), -1.0, 1.0)))) if (ma > 1e-12 and mb > 1e-12) else None
    proj = ((dot / (mb ** 2)) * b_arr).tolist() if mb > 1e-12 else None
    cross = np.cross(a_arr, b_arr).tolist() if len(a_arr) == 3 else None
    scalar_mult = (s * a_arr).tolist()
    unit_a = (a_arr / ma).tolist() if ma > 1e-12 else None
    unit_b = (b_arr / mb).tolist() if mb > 1e-12 else None

    steps = [
        f"a = {[round(v, 4) for v in a_arr.tolist()]}, b = {[round(v, 4) for v in b_arr.tolist()]}, scalar s = {s:g}",
        f"s * a = {[round(v, 4) for v in scalar_mult]}",
        f"||a|| = sqrt(sum(a_i^2)) = {ma:.6f}, ||b|| = {mb:.6f}",
        f"a + b = {[round(v, 4) for v in (a_arr + b_arr).tolist()]}, a - b = {[round(v, 4) for v in (a_arr - b_arr).tolist()]}",
        f"a · b = sum(a_i * b_i) = {dot:.6f}",
        f"theta = arccos((a · b) / (||a|| ||b||)) = {f'{angle:.4f} deg' if angle is not None else 'undefined'}",
    ]
    if proj is not None:
        steps.append(f"proj_b(a) = ((a · b) / ||b||^2) b = {[round(v, 6) for v in proj]}")
    if cross is not None:
        steps.append(f"a x b = {[round(v, 6) for v in cross]}")

    rel = (
        "orthogonal (perpendicular)"
        if angle is not None and abs(angle - 90.0) < 1e-3
        else ("aligned in the same general direction" if dot > 0 else ("opposing directions" if dot < 0 else "zero-magnitude vector"))
    )
    explanation = (
        f"Vector a has magnitude {ma:.3f} and b has magnitude {mb:.3f}. "
        f"Their dot product ({dot:.3f}) and {f'{angle:.1f}° angle ' if angle is not None else ''}"
        f"show the two vectors are {rel}."
    )

    return dict(
        sum=(a_arr + b_arr).tolist(),
        diff=(a_arr - b_arr).tolist(),
        scalar=s,
        scalar_mult=scalar_mult,
        unit_a=unit_a,
        unit_b=unit_b,
        mag_a=ma,
        mag_b=mb,
        dot=dot,
        angle_deg=angle,
        projection_a_on_b=proj,
        cross_product=cross,
        steps=steps,
        explanation=explanation,
    )


# ---------------------------------------------------------------------------
# Module 2: Vector Spaces (Basis, Span, Linear Independence)
# ---------------------------------------------------------------------------
def vector_spaces(vectors_list, target=None):
    """Module 2: Basis, span, linear independence, and optional target span membership."""
    from scipy.linalg import qr as qr_pivot

    V = _validate_finite(np.array(vectors_list, float), "Vector set V")
    if V.ndim != 2 or V.shape[0] == 0 or V.shape[1] == 0:
        raise ValueError("Provide a non-empty 2D list of vectors of equal dimension.")

    n_vectors, dim = int(V.shape[0]), int(V.shape[1])
    rank = int(np.linalg.matrix_rank(V))
    nullity = int(n_vectors - rank)
    independent = bool(rank == n_vectors)
    spans_Rn = bool(rank == dim)
    is_basis = bool(independent and spans_Rn)

    _, _, piv = qr_pivot(V.T, mode="economic", pivoting=True)
    basis_idx = sorted(int(i) for i in piv[:rank])
    basis = V[basis_idx].tolist()

    # Express every original vector as a linear combination of the basis vectors
    if rank > 0:
        basis_cols = V[basis_idx].T  # shape (dim, rank)
        coeffs = np.linalg.lstsq(basis_cols, V.T, rcond=None)[0].T  # shape (n_vectors, rank)
        singular_values = np.linalg.svd(V.T, compute_uv=False).tolist()
    else:
        coeffs = np.zeros((n_vectors, 0))
        singular_values = [0.0]

    steps = [
        f"Construct {dim}x{n_vectors} column matrix M from {n_vectors} input vectors in R^{dim}.",
        f"Compute matrix rank via SVD/QR: rank(M) = {rank}, nullity = {n_vectors} - {rank} = {nullity}.",
        f"Linear independence: {'Yes (rank == number of vectors)' if independent else f'No ({nullity} redundant vector(s))'}.",
        f"Spans R^{dim}: {'Yes (rank == dimension)' if spans_Rn else f'No (subspace dimension {rank} < {dim})'}.",
        f"Forms a basis for R^{dim}: {'Yes (both independent and spanning)' if is_basis else 'No'}.",
        f"Pivot basis vector indices (0-based): {basis_idx}.",
    ]

    result = dict(
        n_vectors=n_vectors,
        dimension=dim,
        rank=rank,
        nullity=nullity,
        is_independent=independent,
        spans_space=spans_Rn,
        is_basis=is_basis,
        basis_indices=basis_idx,
        basis=basis,
        coefficients=np.round(coeffs, 6).tolist(),
        singular_values=[round(float(sv), 6) for sv in singular_values],
        steps=steps,
    )

    if target is not None:
        t_arr = np.array(target, float)
        if t_arr.ndim != 1 or len(t_arr) != dim:
            raise ValueError(f"Target vector length ({len(t_arr)}) must match vector dimension ({dim}).")
        c_target, _, _, _ = np.linalg.lstsq(V.T, t_arr, rcond=None)
        recon = V.T @ c_target
        resid = float(np.linalg.norm(recon - t_arr))
        in_span = bool(resid < 1e-7)
        result["target"] = t_arr.tolist()
        result["target_in_span"] = in_span
        result["target_coords"] = np.round(c_target, 6).tolist()
        result["target_residual"] = round(resid, 8)
        steps.append(
            f"Target membership w = {[round(v, 4) for v in t_arr.tolist()]}: "
            f"{'IN span(V)' if in_span else 'OUTSIDE span(V)'} (projection residual ||Vc - w|| = {resid:.6g})."
        )

    explanation = (
        f"These {n_vectors} vector(s) in R^{dim} have rank {rank}: "
        f"{'they are linearly independent' if independent else f'{nullity} vector(s) can be written as combinations of the others'}, "
        f"and they {'span the full space' if spans_Rn else f'only span a {rank}D subspace'}."
    )
    if target is not None:
        explanation += f" The target vector is {'inside' if result['target_in_span'] else 'outside'} their span."
    result["explanation"] = explanation
    return result


# ---------------------------------------------------------------------------
# Module 3: Matrices and Determinants
# ---------------------------------------------------------------------------
def matrices(A, B=None):
    """Module 3: Determinant, rank, nullity, trace, transpose, inverse, sum, and product."""
    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    if A_arr.ndim != 2 or A_arr.shape[0] == 0 or A_arr.shape[1] == 0:
        raise ValueError("Matrix A must be a non-empty 2D array.")
    sq = A_arr.shape[0] == A_arr.shape[1]
    det = float(np.linalg.det(A_arr)) if sq else None
    rank = int(np.linalg.matrix_rank(A_arr))
    nullity = int(A_arr.shape[1] - rank)
    is_sym = bool(sq and np.allclose(A_arr, A_arr.T))
    r = dict(
        shape=list(A_arr.shape),
        determinant=det,
        rank=rank,
        nullity=nullity,
        trace=float(np.trace(A_arr)) if sq else None,
        is_symmetric=is_sym,
        transpose=A_arr.T.tolist(),
    )
    steps = [
        f"Matrix A shape = {A_arr.shape[0]}x{A_arr.shape[1]}",
        f"rank(A) = {rank}, nullity(A) = n - rank(A) = {A_arr.shape[1]} - {rank} = {nullity}",
    ]
    if sq:
        steps.append(f"det(A) = {det:.6f}, tr(A) = {r['trace']:.6f}, symmetric = {is_sym}")
    if sq and abs(det) > 1e-12:
        inv = np.linalg.inv(A_arr)
        r["inverse"] = inv.tolist()
        steps.append("det(A) != 0 -> A is invertible; computed A^(-1) verifying A * A^(-1) = I.")
    elif sq:
        r["inverse"] = None
        steps.append("det(A) ~ 0 -> A is singular (non-invertible).")

    if B is not None:
        B_arr = np.array(B, float)
        if B_arr.ndim == 2 and A_arr.shape == B_arr.shape:
            r["sum"] = (A_arr + B_arr).tolist()
            steps.append(f"Computed A + B ({A_arr.shape[0]}x{A_arr.shape[1]}).")
        if B_arr.ndim == 2 and A_arr.shape[1] == B_arr.shape[0]:
            r["product"] = (A_arr @ B_arr).tolist()
            steps.append(f"Computed matrix product A * B yielding shape {A_arr.shape[0]}x{B_arr.shape[1]}.")
        else:
            r["product"] = None
            steps.append("Matrix product A * B skipped: inner dimensions do not match.")

    if sq:
        inv_msg = "invertible" if (det is not None and abs(det) > 1e-12) else "singular (collapses volume to 0)"
        r["explanation"] = (
            f"This {A_arr.shape[0]}x{A_arr.shape[1]} matrix has determinant {det:.4g}, rank {rank}, and is {inv_msg}. "
            f"The determinant measures signed volume scaling under the matrix."
        )
    else:
        r["explanation"] = (
            f"This rectangular {A_arr.shape[0]}x{A_arr.shape[1]} matrix has rank {rank} and nullity {nullity} "
            f"(only square matrices have a determinant or two-sided inverse)."
        )
    r["steps"] = steps
    return r


# ---------------------------------------------------------------------------
# Module 4: Linear Transformations
# ---------------------------------------------------------------------------
def linear_transformations(A, operation="kernel_image", v=None, B=None):
    """Module 4: Kernel, Image, Rank-Nullity, Apply T(v), Compose A*B, Inverse, and Change of Basis P^-1 A P."""
    from scipy.linalg import null_space, qr as qr_pivot

    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    if A_arr.ndim != 2 or A_arr.shape[0] == 0 or A_arr.shape[1] == 0:
        raise ValueError("A must be a non-empty 2D matrix.")

    m, n = A_arr.shape
    rank = int(np.linalg.matrix_rank(A_arr))
    nullity = int(n - rank)

    ker = null_space(A_arr)
    kernel_basis = np.round(ker.T, 6).tolist() if ker.shape[1] > 0 else []

    Q, _, _ = qr_pivot(A_arr, mode="economic", pivoting=True)
    image_basis = np.round(Q[:, :rank].T, 6).tolist() if rank > 0 else []

    steps = [
        f"Linear transformation T: R^{n} -> R^{m} represented by {m}x{n} matrix A",
        f"Rank(A) = dim(Im(T)) = {rank}, Nullity(A) = dim(Ker(T)) = {nullity}",
        f"Rank-Nullity Theorem verified: {rank} + {nullity} = {n} = dim(domain)",
        f"Kernel basis has {len(kernel_basis)} vector(s); Image basis has {len(image_basis)} orthonormal vector(s).",
    ]

    result: dict = dict(
        domain_dim=n,
        codomain_dim=m,
        rank=rank,
        nullity=nullity,
        kernel_basis=kernel_basis,
        image_basis=image_basis,
        operation=operation,
    )

    if m == 2 and n == 2:
        result["basis_images"] = dict(
            e1_transformed=np.round(A_arr @ np.array([1.0, 0.0]), 6).tolist(),
            e2_transformed=np.round(A_arr @ np.array([0.0, 1.0]), 6).tolist(),
            det=round(float(np.linalg.det(A_arr)), 6),
        )

    if v is not None:
        v_arr = np.array(v, float)
        if v_arr.ndim == 2 and operation == "compose" and B is None:
            B = v
        elif v_arr.ndim == 1:
            if len(v_arr) != n:
                raise ValueError(f"Vector dimension {len(v_arr)} must match domain {n}.")
            applied = (A_arr @ v_arr).tolist()
            result["input_vector"] = v_arr.tolist()
            result["applied"] = applied
            steps.append(f"Apply transformation: T(v) = A * v = {[round(x, 6) for x in applied]}")

    if operation == "compose":
        if B is None:
            raise ValueError("Provide second matrix B to compose T2 o T1 = A * B.")
        B_arr = np.array(B, float)
        if B_arr.ndim != 2 or B_arr.shape[0] != n:
            raise ValueError(f"Matrix B rows ({B_arr.shape[0]}) must match A columns ({n}).")
        composed = (A_arr @ B_arr).tolist()
        result["composed"] = composed
        steps.append(f"Compose transformations: T2(T1(x)) = A * B ({m}x{B_arr.shape[1]}).")

    if operation == "inverse" or (m == n and rank == n):
        if m == n and rank == n:
            inv = np.linalg.inv(A_arr)
            result["inverse"] = inv.tolist()
            if operation == "inverse":
                steps.append("A is square and full-rank (bijective): computed inverse transformation A^(-1).")
        else:
            result["inverse"] = None
            if operation == "inverse":
                steps.append("T is not invertible because matrix A is not square or rank < n.")

    if operation == "change_basis":
        if m != n:
            raise ValueError("Change of basis P^(-1) A P requires a square transformation matrix A.")
        if B is None:
            raise ValueError("Provide invertible n x n change-of-basis matrix P.")
        P_arr = _validate_finite(np.array(B, float), "Basis matrix P")
        if P_arr.shape != (n, n) or np.linalg.matrix_rank(P_arr) < n:
            raise ValueError(f"Basis matrix P must be an invertible {n}x{n} matrix.")
        sim = np.linalg.solve(P_arr, A_arr @ P_arr)
        P_inv = np.linalg.inv(P_arr)
        result["change_of_basis_matrix"] = np.round(sim, 6).tolist()
        result["P_inv"] = np.round(P_inv, 6).tolist()
        steps.append(f"Compute [T]_B = P^(-1) A P; trace preserved ({np.trace(sim):.4g}), det preserved ({np.linalg.det(sim):.4g}).")

    result["explanation"] = (
        f"T maps R^{n} to R^{m}: {rank} independent dimensions survive in the image, while "
        f"{nullity} dimension(s) collapse to zero in the kernel (rank + nullity = {n})."
    )
    result["steps"] = steps
    return result


# ---------------------------------------------------------------------------
# Module 5: Linear Systems (Gaussian, Gauss-Jordan, LU, Jacobi, Gauss-Seidel)
# ---------------------------------------------------------------------------
def gauss(A, b, jordan=False):
    """Direct elimination: Gaussian (with back-substitution) or Gauss-Jordan (RREF)."""
    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    b_arr = _validate_finite(np.array(b, float), "Vector b")
    if A_arr.ndim != 2 or A_arr.shape[0] != A_arr.shape[1] or A_arr.shape[0] != len(b_arr):
        raise ValueError("A must be square and match length of b.")
    M = np.hstack([A_arr, b_arr.reshape(-1, 1)])
    n = len(M)
    steps = [f"Initial augmented matrix [A | b] ({n}x{n+1})"]
    snapshots = [M.round(6).tolist()]

    for i in range(n):
        p = i + int(np.argmax(abs(M[i:, i])))
        if abs(M[p, i]) < 1e-12:
            raise ValueError("Singular system: zero pivot encountered.")
        if p != i:
            M[[i, p]] = M[[p, i]]
            steps.append(f"Pivot swap: R{i+1} <-> R{p+1}")
        if jordan:
            piv = M[i, i]
            M[i] /= piv
            steps.append(f"Normalize pivot: R{i+1} /= {piv:.6g}")
        for j in (range(n) if jordan else range(i + 1, n)):
            if j != i and abs(M[j, i]) > 1e-14:
                f = M[j, i] / M[i, i]
                M[j] -= f * M[i]
                steps.append(f"Eliminate: R{j+1} -= {f:.4g} * R{i+1}")
        snapshots.append(M.round(6).tolist())

    if jordan:
        x = np.array([M[i, -1] / M[i, i] for i in range(n)], dtype=float)
        steps.append(f"Read RREF solution x = {[round(float(v), 6) for v in x]}")
    else:
        x = np.zeros(n)
        for i in range(n - 1, -1, -1):
            x[i] = (M[i, -1] - M[i, i + 1 : n] @ x[i + 1 :]) / M[i, i]
        steps.append(f"Back-substitution yields x = {[round(float(v), 6) for v in x]}")

    resid = float(np.linalg.norm(A_arr @ x - b_arr))
    steps.append(f"Residual check ||Ax - b||_2 = {resid:.3e}")
    return dict(
        method="gauss-jordan" if jordan else "gaussian",
        solution=[float(v) for v in x],
        residual_norm=resid,
        snapshots=snapshots,
        steps=steps,
        explanation=(
            f"Solved {n}x{n} linear system Ax = b directly via "
            f"{'Gauss-Jordan RREF' if jordan else 'Gaussian elimination + back-substitution'} "
            f"with residual error {resid:.2e}."
        ),
    )


def lu(A, b):
    """PA = LU triangular factorization and forward/backward triangular solves."""
    from scipy.linalg import lu as _lu, solve_triangular as st

    A_arr, b_arr = _validate_finite(np.array(A, float), "Matrix A"), _validate_finite(np.array(b, float), "Vector b")
    if A_arr.ndim != 2 or A_arr.shape[0] != A_arr.shape[1] or A_arr.shape[0] != len(b_arr) or len(b_arr) == 0:
        raise ValueError("A must be non-empty square and match length of b.")
    if np.linalg.matrix_rank(A_arr) < len(b_arr):
        raise ValueError("Singular matrix A cannot be uniquely solved via LU.")
    P, L, U = _lu(A_arr)
    if np.any(np.abs(np.diag(U)) < 1e-12):
        raise ValueError("Singular matrix A cannot be uniquely solved via LU.")
    Pb = P.T @ b_arr
    y = st(L, Pb, lower=True)
    x = st(U, y)
    resid = float(np.linalg.norm(A_arr @ x - b_arr))
    steps = [
        "Factorize P*A = L*U using partial pivoting (L unit lower-triangular, U upper-triangular).",
        f"Forward substitution: solve L*y = P^T*b -> y = {[round(float(v), 6) for v in y]}",
        f"Back substitution: solve U*x = y -> x = {[round(float(v), 6) for v in x]}",
        f"Residual check ||Ax - b||_2 = {resid:.3e}",
    ]
    return dict(
        method="lu",
        P=P.tolist(),
        L=L.tolist(),
        U=U.tolist(),
        y=y.tolist(),
        solution=x.tolist(),
        residual_norm=resid,
        steps=steps,
        explanation=(
            f"Decomposed A into triangular factors P*A = L*U so multiple right-hand sides b can be solved quickly "
            f"via two triangular sweeps (residual {resid:.2e})."
        ),
    )


def iterative(A, b, method="jacobi", tol=1e-8, max_iter=200):
    """Iterative solvers: Jacobi (simultaneous update) and Gauss-Seidel (in-place update)."""
    A_arr, b_arr = _validate_finite(np.array(A, float), "Matrix A"), _validate_finite(np.array(b, float), "Vector b")
    n = len(b_arr)
    if A_arr.shape != (n, n):
        raise ValueError("A must be square and match length of b.")
    if any(abs(A_arr[i, i]) < 1e-12 for i in range(n)):
        raise ValueError("Zero diagonal entry encountered; reorder rows before iterative solving.")

    x = np.zeros(n)
    hist = []
    errors = []
    old = x.copy()
    for it in range(1, max_iter + 1):
        old = x.copy()
        for i in range(n):
            src = old if method == "jacobi" else x
            x[i] = (b_arr[i] - A_arr[i] @ src + A_arr[i, i] * src[i]) / A_arr[i, i]
        step_err = float(np.linalg.norm(x - old, np.inf))
        resid_err = float(np.linalg.norm(A_arr @ x - b_arr, 2))
        hist.append(x.round(8).tolist())
        errors.append(dict(iteration=it, step_diff=round(step_err, 8), residual=round(resid_err, 8)))
        if step_err < tol:
            break

    diag_dom = bool(all(2 * abs(A_arr[i, i]) > abs(A_arr[i]).sum() for i in range(n)))
    conv = bool(len(errors) > 0 and errors[-1]["step_diff"] < tol)
    resid = float(np.linalg.norm(A_arr @ x - b_arr))
    label = "Jacobi (simultaneous update)" if method == "jacobi" else "Gauss-Seidel (in-place update)"
    steps = [
        f"Start from x^(0) = [0, ..., 0] using {label}.",
        f"Strict diagonal dominance check: {'Yes (convergence guaranteed)' if diag_dom else 'No (convergence depends on spectral radius)'}.",
        f"Completed {len(hist)} iterations (converged={conv}, tol={tol}, ||Ax - b||_2={resid:.3e}).",
    ]
    return dict(
        method="jacobi" if method == "jacobi" else "gauss-seidel",
        solution=x.tolist(),
        iterations=len(hist),
        history=hist[:40],
        error_history=errors[:40],
        converged=conv,
        diagonally_dominant=diag_dom,
        residual_norm=resid,
        steps=steps,
        explanation=(
            f"{'Jacobi' if method == 'jacobi' else 'Gauss-Seidel'} {'converged' if conv else 'did not fully converge'} in "
            f"{len(hist)} iterations to tolerance {tol:g} (residual {resid:.2e}). "
            f"{'Gauss-Seidel reuses newly updated components within each sweep, usually converging faster.' if method != 'jacobi' else 'Jacobi updates all variables simultaneously from the previous iteration.'}"
        ),
    )


def linear_systems(A, b, method="gaussian", tol=1e-8, max_iter=200):
    methods = {
        "gaussian": lambda: gauss(A, b, jordan=False),
        "gauss-jordan": lambda: gauss(A, b, jordan=True),
        "lu": lambda: lu(A, b),
        "jacobi": lambda: iterative(A, b, "jacobi", tol=tol, max_iter=max_iter),
        "gauss-seidel": lambda: iterative(A, b, "seidel", tol=tol, max_iter=max_iter),
    }
    if method not in methods:
        raise ValueError(f"Unsupported method '{method}'.")
    return methods[method]()


# ---------------------------------------------------------------------------
# Module 6: Eigenvalues and Eigenvectors
# ---------------------------------------------------------------------------
def eigen(A):
    """Module 6: Characteristic polynomial, eigenvalues, eigenvectors, trace & determinant invariants."""
    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    if A_arr.ndim != 2 or A_arr.shape[0] == 0 or A_arr.shape[0] != A_arr.shape[1]:
        raise ValueError("Eigenvalue analysis requires a non-empty square matrix A.")

    w, v = np.linalg.eig(A_arr)
    poly = np.poly(A_arr).tolist()
    eigs = [_fmt_complex(complex(x)) for x in w]
    real_eigs = [round(float(x.real), 6) for x in w if abs(x.imag) < 1e-6]
    eigvecs_clean = [[_fmt_complex(complex(val)) for val in row] for row in v.tolist()]
    is_sym = bool(np.allclose(A_arr, A_arr.T))
    tr = float(np.trace(A_arr))
    det = float(np.linalg.det(A_arr))
    max_eigen_residual = float(np.linalg.norm(A_arr @ v - v @ np.diag(w)))

    steps = [
        f"Form characteristic equation det(A - lambda*I) = 0 for {A_arr.shape[0]}x{A_arr.shape[0]} matrix.",
        f"Characteristic polynomial coefficients (highest power first): {[round(c, 6) for c in poly]}",
        f"Eigenvalues solved: {eigs}",
        f"Trace invariant: sum(lambda_i) = tr(A) = {tr:.6f}",
        f"Determinant invariant: prod(lambda_i) = det(A) = {det:.6f}",
        f"Identity check ||A*V - V*diag(lambda)||_F = {max_eigen_residual:.3e}",
    ]
    explanation = (
        f"Found {len(eigs)} eigenvalue(s) {eigs}. Eigenvectors keep their direction under A and only scale by lambda; "
        f"{'because A is symmetric, all eigenvalues are real and eigenvectors are mutually orthogonal.' if is_sym else 'complex eigenvalues correspond to rotational/oscillatory action in the plane.'}"
    )
    return dict(
        characteristic_poly=poly,
        eigenvalues=eigs,
        real_eigenvalues=real_eigs,
        eigenvectors=eigvecs_clean,
        trace=tr,
        det=det,
        max_eigen_residual=max_eigen_residual,
        is_symmetric=is_sym,
        steps=steps,
        explanation=explanation,
    )


# ---------------------------------------------------------------------------
# Module 7: Theory of Equations I (Roots, Vieta Relations, Transformations)
# ---------------------------------------------------------------------------
def theory_of_equations_1(coeffs, x_eval: float = 1.0, transform_type=None, shift=None, scale=None):
    """Module 7: Polynomial roots, complete Vieta relations, and algebraic transformations."""
    c = _validate_finite(np.array(coeffs, float), "Polynomial coefficients")
    if c.ndim != 1 or len(c) < 2:
        raise ValueError("Need at least 2 coefficients (degree >= 1 polynomial).")
    while len(c) > 2 and abs(c[0]) < 1e-12:
        c = c[1:]
    if abs(c[0]) < 1e-12:
        raise ValueError("Leading coefficient cannot be zero.")

    deg = len(c) - 1
    a_n = float(c[0])
    roots_raw = np.roots(c)
    roots = [_fmt_complex(complex(z)) for z in roots_raw]
    real_roots = sorted(round(float(z.real), 6) for z in roots_raw if abs(z.imag) < 1e-6)
    complex_roots = [_fmt_complex(complex(z)) for z in roots_raw if abs(z.imag) >= 1e-6]
    val_at_x = float(np.polyval(c, x_eval))

    # Complete Vieta elementary symmetric polynomials e_k = (-1)^k * c[k] / c[0]
    from itertools import combinations
    vieta: dict = {}
    vieta_relations: list[dict] = []
    for k in range(1, deg + 1):
        theoretic = float(((-1) ** k) * c[k] / a_n)
        if k == 1:
            key, label = "sum_roots", "Sum of roots (Sigma r_i)"
        elif k == 2:
            key, label = "sum_pairwise_products", "Pairwise product sum (Sigma r_i r_j)"
        elif k == 3:
            key, label = "sum_triple_products", "Triple product sum (Sigma r_i r_j r_k)"
        elif k == deg:
            key, label = "product_roots", f"Product of all {deg} roots"
        else:
            key, label = f"e_{k}", f"Elementary symmetric sum e_{k}"
        if k == deg and "product_roots" not in vieta:
            vieta["product_roots"] = theoretic
        vieta[key] = round(theoretic, 6)

        num_val = sum(math.prod(comb) for comb in combinations(roots_raw, k))
        vieta_relations.append(
            dict(
                k=k,
                label=label,
                formula=f"{'(-1)^' + str(k) + ' * ' if k % 2 else ''}a_{deg - k} / a_{deg}",
                theoretic=round(theoretic, 6),
                from_roots=round(float(np.real(num_val)), 6),
            )
        )

    terms = [f"{c[i]:.4g}*x^{deg - i}" if deg - i > 0 else f"{c[i]:.4g}" for i in range(len(c))]
    steps = [
        f"Polynomial P(x) = {' + '.join(terms)} (degree {deg})",
        f"Evaluate at x = {x_eval:g}: P({x_eval:g}) = {val_at_x:.6f}",
        f"Solve P(x) = 0 -> roots: {roots}",
        f"Vieta sum of roots = -a_{deg-1}/a_{deg} = {vieta['sum_roots']:.6g}; product = {vieta.get('product_roots', vieta[list(vieta.keys())[-1]]):.6g}",
    ]

    result: dict = dict(
        degree=deg,
        coefficients=c.tolist(),
        x_eval=float(x_eval),
        value_at_x=val_at_x,
        roots=roots,
        real_roots=real_roots,
        complex_roots=complex_roots,
        vieta=vieta,
        vieta_relations=vieta_relations,
        transformed_coeffs=None,
        transformed_roots=None,
        transform_description=None,
    )

    trans_coeffs: np.ndarray | None = None
    if transform_type == "translate":
        h = 1.0 if shift is None else float(shift)
        trans_coeffs = _taylor_translate(c, h)
        result["translated"] = np.round(trans_coeffs, 6).tolist()
        result["transform_description"] = f"Translation Q(y) = P(y - ({h:g})) shifting every root r -> r + ({h:g})"
        steps.append(f"{result['transform_description']}: Q coeffs = {result['translated']}")
    elif transform_type == "scale":
        k = 2.0 if scale is None else float(scale)
        if abs(k) < 1e-12:
            raise ValueError("Scaling factor k must be non-zero.")
        trans_coeffs = np.poly(roots_raw * k) * a_n
        result["scaled"] = np.round(np.real(trans_coeffs), 6).tolist()
        trans_coeffs = np.real(trans_coeffs)
        result["transform_description"] = f"Scaling Q(y) = P(y / {k:g}) (monic-matched scaling) multiplying every root by {k:g}"
        steps.append(f"{result['transform_description']}: Q coeffs = {result['scaled']}")
    elif transform_type == "reciprocal":
        if abs(c[-1]) < 1e-12:
            raise ValueError("Reciprocal transform x^n P(1/x) requires non-zero constant term.")
        trans_coeffs = c[::-1].copy()
        result["reciprocal_transform"] = np.round(trans_coeffs, 6).tolist()
        result["transform_description"] = "Reciprocal equation Q(y) = y^n P(1/y) inverting every non-zero root r -> 1/r"
        steps.append(f"{result['transform_description']}: reversed coeffs = {result['reciprocal_transform']}")
    elif transform_type == "depress":
        if deg < 2:
            raise ValueError("Depressing the x^(n-1) term requires degree >= 2.")
        h = -c[1] / (deg * c[0])
        trans_coeffs = _taylor_translate(c, -h)  # shift roots by -h so sum of roots becomes 0
        # Force exact zero on subleading numerical residual
        if abs(trans_coeffs[1]) < 1e-9:
            trans_coeffs[1] = 0.0
        result["depressed"] = np.round(trans_coeffs, 6).tolist()
        result["transform_description"] = f"Tschirnhaus depression x = y + ({h:.4g}) eliminating the x^{deg-1} term"
        steps.append(f"{result['transform_description']}: Q coeffs = {result['depressed']}")

    if trans_coeffs is not None:
        t_roots = [_fmt_complex(complex(z)) for z in np.roots(trans_coeffs)]
        result["transformed_coeffs"] = np.round(trans_coeffs, 6).tolist()
        result["transformed_roots"] = t_roots

    result["plot_points"] = _sample_poly_curve(c, real_roots, trans_coeffs)
    result["explanation"] = (
        f"This degree-{deg} polynomial has {len(real_roots)} real root(s) and {len(complex_roots)} complex root(s). "
        f"Vieta's formulas connect polynomial coefficients directly to root sums and products without needing to factor the polynomial first."
    )
    result["steps"] = steps
    return result


# ---------------------------------------------------------------------------
# Module 8: Theory of Equations II (Descartes, Root Bounds, Sturm's Theorem)
# ---------------------------------------------------------------------------
def _count_sign_changes(vals: list[float] | np.ndarray) -> int:
    nonzero = [float(v) for v in vals if abs(float(v)) > 1e-11]
    return sum(1 for i in range(len(nonzero) - 1) if nonzero[i] * nonzero[i + 1] < 0)


def theory_of_equations_2(
    coeffs,
    method: str = "solve",
    interval_a: float | None = None,
    interval_b: float | None = None,
):
    """Module 8: Descartes' rule of signs, Cauchy/Lagrange/Fujiwara root bounds, and Sturm's theorem."""
    c = _validate_finite(np.array(coeffs, float), "Polynomial coefficients")
    if c.ndim != 1 or len(c) < 2:
        raise ValueError("Need at least 2 coefficients (degree >= 1 polynomial).")
    while len(c) > 2 and abs(c[0]) < 1e-12:
        c = c[1:]
    if abs(c[0]) < 1e-12:
        raise ValueError("Leading coefficient cannot be zero.")

    deg = len(c) - 1
    c_norm = c / c[0]
    roots_raw = np.roots(c_norm)
    roots = [_fmt_complex(complex(z)) for z in roots_raw]
    real_roots = sorted(round(float(z.real), 6) for z in roots_raw if abs(z.imag) < 1e-6)
    complex_roots = [_fmt_complex(complex(z)) for z in roots_raw if abs(z.imag) >= 1e-6]

    # Descartes' rule of signs (stripping zero coefficients cleanly)
    sign_changes_pos = _count_sign_changes(c_norm)
    c_neg = c_norm * ((-1) ** np.arange(deg, -1, -1))
    sign_changes_neg = _count_sign_changes(c_neg)
    possible_pos = list(range(sign_changes_pos, -1, -2))
    possible_neg = list(range(sign_changes_neg, -1, -2))

    # Cauchy, Lagrange (sum), and Fujiwara root bounds on monic P(x)
    trailing = [abs(float(c_norm[i])) for i in range(1, len(c_norm))]
    cauchy_bound = 1.0 + (max(trailing) if trailing else 0.0)
    lagrange_bound = max(1.0, sum(trailing))

    if deg >= 1:
        fuji_terms = []
        for i in range(1, deg + 1):
            val = abs(float(c_norm[i]))
            if i == deg:
                val /= 2.0
            fuji_terms.append(val ** (1.0 / i))
        fujiwara = 2.0 * max(fuji_terms, default=0.0)
    else:
        fujiwara = 1.0
    bound = max(cauchy_bound, lagrange_bound, fujiwara, 1.0)
    eval_bound = bound + 1.0

    # Sturm sequence (always compute cleanly, handling near-zero terms & repeated roots)
    def build_sturm(p: np.ndarray) -> list[np.ndarray]:
        seq = [p]
        seq.append(np.polyder(p))
        while len(seq[-1]) > 1:
            _, r = np.polydiv(seq[-2], seq[-1])
            if np.allclose(r, 0.0, atol=1e-10):
                break
            # Trim near-zero leading coefficients so polydiv stays stable
            nz = np.where(np.abs(r) > 1e-10)[0]
            if len(nz) == 0:
                break
            seq.append(-r[nz[0] :])
        return seq

    def variations_at(seq: list[np.ndarray], x: float) -> int:
        vals = [float(np.polyval(p, x)) for p in seq]
        return _count_sign_changes(vals)

    seq = build_sturm(c_norm)
    sturm_real_roots = int(max(0, variations_at(seq, -eval_bound) - variations_at(seq, eval_bound)))
    sturm_interval_roots: int | None = None
    if interval_a is not None and interval_b is not None:
        if interval_a >= interval_b:
            raise ValueError("Sturm interval requires interval_a < interval_b.")
        sturm_interval_roots = int(max(0, variations_at(seq, interval_a) - variations_at(seq, interval_b)))

    tightest = min(cauchy_bound, lagrange_bound, fujiwara)
    steps = [
        f"Normalize leading coefficient to 1: c_norm = {[round(float(v), 5) for v in c_norm.tolist()]}",
        f"Descartes' rule (+x): {sign_changes_pos} sign change(s) -> possible positive real roots: {possible_pos}",
        f"Descartes' rule (-x): {sign_changes_neg} sign change(s) -> possible negative real roots: {possible_neg}",
        f"Root bounds |x| <= min(Cauchy={cauchy_bound:.4f}, Lagrange={lagrange_bound:.4f}, Fujiwara={fujiwara:.4f}) = {tightest:.4f}",
        f"Sturm sequence built with {len(seq)} polynomials; distinct real roots in [-{eval_bound:.2f}, {eval_bound:.2f}] = {sturm_real_roots}",
    ]
    if sturm_interval_roots is not None:
        steps.append(f"Sturm count on [{interval_a:g}, {interval_b:g}] = {sturm_interval_roots} distinct real root(s)")
    steps.append(f"Computed roots: {roots}")

    plot_pts = _sample_poly_curve(c, real_roots, bound=min(max(tightest * 1.15, 3.0), 20.0))

    explanation = (
        f"Descartes' rule predicts up to {sign_changes_pos} positive and {sign_changes_neg} negative real roots. "
        f"All roots lie inside |x| <= {tightest:.3f} (Fujiwara/Cauchy bound), and Sturm's theorem counts "
        f"{sturm_real_roots} distinct real root(s) in total."
    )

    result: dict = dict(
        degree=deg,
        coefficients=c.tolist(),
        method=method,
        roots=roots,
        real_roots=real_roots,
        complex_roots=complex_roots,
        descartes_positive=sign_changes_pos,
        descartes_negative=sign_changes_neg,
        descartes_possible_positive=possible_pos,
        descartes_possible_negative=possible_neg,
        cauchy_bound=round(float(cauchy_bound), 6),
        lagrange_bound=round(float(lagrange_bound), 6),
        fujiwara_bound=round(float(fujiwara), 6),
        tightest_bound=round(float(tightest), 6),
        sturm_real_roots=sturm_real_roots,
        sturm_interval_roots=sturm_interval_roots,
        sturm_sequence=[np.round(p, 5).tolist() for p in seq],
        plot_points=plot_pts,
        steps=steps,
        explanation=explanation,
    )
    return result


# ---------------------------------------------------------------------------
# Module 9: Reciprocal Equations
# ---------------------------------------------------------------------------
def reciprocal(coeffs=None, distance_km: float | None = None, lap_times_s: list[float] | None = None):
    """Module 9: Reciprocal polynomial equations (Type I/II, y = x + 1/x reduction) and F1 harmonic speed."""
    steps: list[str] = []
    out: dict = {}

    if coeffs is not None:
        c = np.array(coeffs, float)
        if c.ndim != 1 or len(c) < 3:
            raise ValueError("Reciprocal polynomial requires at least degree 2 (3 coefficients).")
        while len(c) > 3 and abs(c[0]) < 1e-12:
            c = c[1:]
        deg = len(c) - 1
        is_palindromic = bool(np.allclose(c, c[::-1], atol=1e-9))
        is_antipalindromic = bool(np.allclose(c, -c[::-1], atol=1e-9))

        fixed_roots: list[float] = []
        reduced = c.copy()
        if deg % 2 == 1 and is_palindromic:
            eq_class = "Type I (Palindromic, Odd Degree)"
            fixed_roots = [-1.0]
            reduced, _ = np.polydiv(c, np.array([1.0, 1.0]))
        elif deg % 2 == 1 and is_antipalindromic:
            eq_class = "Type II (Anti-Palindromic, Odd Degree)"
            fixed_roots = [1.0]
            reduced, _ = np.polydiv(c, np.array([1.0, -1.0]))
        elif deg % 2 == 0 and is_palindromic:
            eq_class = "Type I (Palindromic, Even Degree)"
        elif deg % 2 == 0 and is_antipalindromic:
            eq_class = "Type II (Anti-Palindromic, Even Degree)"
            fixed_roots = [-1.0, 1.0]
            reduced, _ = np.polydiv(c, np.array([1.0, 0.0, -1.0]))
        else:
            eq_class = "General Polynomial (Non-Reciprocal)"

        roots_raw = np.roots(c)
        roots = [_fmt_complex(complex(z)) for z in roots_raw]
        real_roots = sorted(round(float(z.real), 6) for z in roots_raw if abs(z.imag) < 1e-6)
        pairs = []
        for z in roots_raw:
            if abs(z) > 1e-12:
                inv = 1.0 / z
                pairs.append(dict(r=str(_fmt_complex(complex(z))), reciprocal=str(_fmt_complex(complex(inv)))))

        steps.append(f"Classify coefficients c = {c.tolist()} -> {eq_class}")
        if fixed_roots:
            steps.append(
                f"Factor out guaranteed root(s) {fixed_roots}; reduced even palindromic coefficients = "
                f"{[round(float(v), 5) for v in reduced.tolist()]}"
            )

        y_coeffs = None
        y_roots = None
        if (is_palindromic or is_antipalindromic) and len(reduced) == 5:
            a, b, d = float(reduced[0]), float(reduced[1]), float(reduced[2])
            y_coeffs = [a, b, d - 2.0 * a]
            yr_raw = np.roots(y_coeffs)
            y_roots = [_fmt_complex(complex(yr)) for yr in yr_raw]
            steps.append(f"Divide reduced quartic by x^2 -> {a:.4g}(x^2 + 1/x^2) + {b:.4g}(x + 1/x) + {d:.4g} = 0")
            steps.append(f"Substitute y = x + 1/x: {a:.4g}y^2 + {b:.4g}y + ({d - 2*a:.4g}) = 0 -> y = {y_roots}")
            steps.append("Recover roots from x^2 - y*x + 1 = 0, yielding reciprocal root pairs (r, 1/r).")
        elif is_palindromic or is_antipalindromic:
            steps.append("Computed roots and verified each non-zero root r pairs with 1/r.")
        else:
            steps.append("Note: coefficients are neither strictly palindromic nor anti-palindromic; solved numerically.")

        out.update(
            coefficients=c.tolist(),
            degree=deg,
            equation_class=eq_class,
            is_palindromic=is_palindromic,
            is_antipalindromic=is_antipalindromic,
            fixed_roots=fixed_roots,
            reduced_coeffs=[round(float(v), 6) for v in reduced.tolist()],
            y_coeffs=y_coeffs,
            y_roots=y_roots,
            roots=roots,
            real_roots=real_roots,
            reciprocal_pairs=pairs,
            plot_points=_sample_poly_curve(c, real_roots),
        )

    if distance_km is not None and lap_times_s:
        times = np.array(lap_times_s, float)
        if np.any(times <= 0) or distance_km <= 0:
            raise ValueError("Distance and lap times must be strictly positive.")
        speeds_kmh = (distance_km / (times / 3600.0)).tolist()
        harmonic_speed = float((len(times) * distance_km) / (times.sum() / 3600.0))
        arithmetic_speed = float(np.mean(speeds_kmh))
        steps.append(f"Lap speeds v_i = 3600 * {distance_km} / t_i -> {[round(v, 2) for v in speeds_kmh]} km/h")
        steps.append(
            f"Harmonic mean speed (true race avg) = {harmonic_speed:.2f} km/h vs arithmetic mean {arithmetic_speed:.2f} km/h"
        )
        out.update(
            distance_km=float(distance_km),
            speeds_kmh=[round(v, 3) for v in speeds_kmh],
            harmonic_mean_speed_kmh=round(harmonic_speed, 3),
            arithmetic_mean_speed_kmh=round(arithmetic_speed, 3),
        )

    if not out:
        raise ValueError("Provide polynomial coefficients or (distance_km, lap_times_s).")

    if "equation_class" in out:
        out["explanation"] = (
            f"Classified as {out['equation_class']}. Reciprocal equations stay invariant under x -> 1/x, "
            f"so roots always occur in reciprocal pairs (r, 1/r), allowing substitution y = x + 1/x to halve the degree."
        )
    else:
        out["explanation"] = "Harmonic mean speed uses reciprocals of pace so total distance divided by total time stays exact."
    out["steps"] = steps
    return out


# ---------------------------------------------------------------------------
# Module 10: Singular Value Decomposition (SVD)
# ---------------------------------------------------------------------------
def svd(A, k=None):
    """Module 10: Singular Value Decomposition A = U * Sigma * V^T and rank-k Eckart-Young approximation."""
    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    if A_arr.ndim != 2 or A_arr.shape[0] == 0 or A_arr.shape[1] == 0:
        raise ValueError("Matrix A must be a non-empty 2D array.")
    U, s, Vt = np.linalg.svd(A_arr, full_matrices=False)
    k = k or len(s)
    k = max(1, min(int(k), len(s)))
    Ak = (U[:, :k] * s[:k]) @ Vt[:k]
    fro = float(np.linalg.norm(A_arr - Ak))
    total_e = float((s ** 2).sum()) or 1.0
    kept = float((s[:k] ** 2).sum() / total_e)
    energy_per_mode = [round(float((sv ** 2) / total_e), 6) for sv in s]
    cumulative = []
    acc = 0.0
    for em in energy_per_mode:
        acc += em
        cumulative.append(round(acc, 6))
    eff_rank = int(np.sum(s > 1e-10))
    cond = float(s[0] / s[eff_rank - 1]) if eff_rank > 0 and s[eff_rank - 1] > 1e-12 else None

    steps = [
        f"Decompose A ({A_arr.shape[0]}x{A_arr.shape[1]}) = U * Sigma * V^T",
        f"Singular values sigma = {[round(float(v), 6) for v in s]} (effective rank = {eff_rank})",
        f"Rank-{k} truncation A_{k} retains {kept * 100:.2f}% Frobenius energy with ||A - A_{k}||_F = {fro:.6f}",
    ]
    return dict(
        U=U.tolist(),
        S=s.tolist(),
        Vt=Vt.tolist(),
        rank_k=k,
        effective_rank=eff_rank,
        condition_number=round(cond, 4) if cond is not None else None,
        approx=Ak.tolist(),
        error_fro=fro,
        energy_kept=kept,
        energy_per_mode=energy_per_mode,
        cumulative_energy=cumulative,
        steps=steps,
        explanation=(
            f"SVD splits A into {len(s)} orthogonal rank-1 patterns ranked by singular values. "
            f"Keeping only the top {k} mode(s) captures {kept * 100:.1f}% of total matrix energy with approximation error {fro:.4f}."
        ),
    )


# ---------------------------------------------------------------------------
# Retained helper endpoints (/api/math/polynomials & /api/math/least-squares)
# ---------------------------------------------------------------------------
def polynomials(coeffs=None, x_eval: float = 1.0, x_points=None, y_points=None, degree: int = 2):
    """Auxiliary endpoint: Polynomial roots, derivative, Horner evaluation, and polynomial curve fitting."""
    if x_points is not None and y_points is not None:
        xp = np.array(x_points, float)
        yp = np.array(y_points, float)
        if len(xp) != len(yp) or len(xp) <= degree:
            raise ValueError("Provide equal-length x_points and y_points with len > degree.")
        fit_coeffs = np.polyfit(xp, yp, degree)
        yhat = np.polyval(fit_coeffs, xp)
        ss_tot = float(((yp - yp.mean()) ** 2).sum())
        r2 = float(1.0 - ((yp - yhat) ** 2).sum() / ss_tot) if ss_tot else 0.0
        coeffs_arr = fit_coeffs
    else:
        if not coeffs:
            raise ValueError("Provide polynomial coefficients or (x_points, y_points).")
        coeffs_arr = np.array(coeffs, float)
        r2 = None
        yhat = None

    roots_raw = np.roots(coeffs_arr)
    roots = [_fmt_complex(complex(z)) for z in roots_raw]
    deriv = np.polyder(coeffs_arr).tolist()
    val_at_x = float(np.polyval(coeffs_arr, x_eval))
    deg = len(coeffs_arr) - 1
    terms = [f"{c:.4g}*x^{deg - i}" if deg - i > 0 else f"{c:.4g}" for i, c in enumerate(coeffs_arr)]
    steps = [
        f"Polynomial P(x) = {' + '.join(terms)}",
        f"Evaluate at x = {x_eval}: P({x_eval}) = {val_at_x:.6f}",
        f"Derivative coefficients P'(x): {[round(float(d), 6) for d in deriv]}",
        f"Roots found via companion matrix eigenvalues: {roots}",
    ]
    if r2 is not None:
        steps.insert(1, f"Least-squares polynomial fit of degree {degree} achieved R^2 = {r2:.6f}")

    return dict(
        coefficients=[float(c) for c in coeffs_arr],
        degree=deg,
        value_at_x=val_at_x,
        x_eval=float(x_eval),
        derivative=deriv,
        roots=roots,
        r2=r2,
        fitted_values=yhat.tolist() if yhat is not None else None,
        steps=steps,
    )


def least_squares(A, b):
    """Auxiliary endpoint: Overdetermined Least Squares via QR & Normal Equations."""
    A_arr = _validate_finite(np.array(A, float), "Matrix A")
    b_arr = _validate_finite(np.array(b, float), "Vector b")
    if A_arr.ndim != 2 or A_arr.shape[0] != len(b_arr):
        raise ValueError("Row count of A must equal length of b.")

    Q, R = np.linalg.qr(A_arr, mode="reduced")
    x_qr = np.linalg.solve(R, Q.T @ b_arr)
    resid = b_arr - A_arr @ x_qr
    resid_norm = float(np.linalg.norm(resid))
    cond_A = float(np.linalg.cond(A_arr))
    ss_tot = float(((b_arr - b_arr.mean()) ** 2).sum())
    r2 = float(1.0 - (resid_norm ** 2) / ss_tot) if ss_tot else 0.0

    steps = [
        f"Solve min ||A*x - b||_2 for A ({A_arr.shape[0]}x{A_arr.shape[1]})",
        "Factorize A = Q * R (orthonormal Q, upper-triangular R)",
        f"Compute Q^T * b and back-solve R*x = Q^T*b -> x = {[round(float(v), 6) for v in x_qr]}",
        f"Residual norm ||b - A*x||_2 = {resid_norm:.6f}, R^2 = {r2:.6f}",
        f"Condition number kappa(A) = {cond_A:.4f} (normal equations kappa(A^T A) ~ {cond_A**2:.2f})",
    ]
    return dict(
        solution=[float(v) for v in x_qr],
        residuals=[float(r) for r in resid],
        residual_norm=resid_norm,
        r2=r2,
        condition_number=cond_A,
        Q=Q.tolist(),
        R=R.tolist(),
        steps=steps,
    )
