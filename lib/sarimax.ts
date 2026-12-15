/**
 * Spesifikasi Tunggal Parsimonious:
 *   SARIMAX(1, 0, 1)(0, 0, 0)[7]
 *
 * Persamaan model (Regression with ARMA(1,1) errors, konsisten dengan statsmodels SARIMAX):
 *   y_t = X_t * beta + u_t
 *   u_t = phi_1 * u_{t-1} + eps_t + theta_1 * eps_{t-1},   eps_t ~ N(0, sigma^2)
 *
 * Variabel eksogen kalender (X_t):
 *   1. Intercept (konstanta = 1)
 *   2. 6 dummy hari dalam seminggu dengan JUMAT (Friday, UTC day = 5) sebagai kategori acuan:
 *      [Senin, Selasa, Rabu, Kamis, Sabtu, Minggu]
 *   3. Indikator Hari Libur Nasional Indonesia (0 atau 1)
 */

export const SARIMAX_MODEL_NAME = 'SARIMAX(1,0,1)(0,0,0)[7]';

/**
 * Daftar Hari Libur Nasional Indonesia (2024 - 2027) dalam format ISO YYYY-MM-DD.
 * Mencakup hari libur nasional resmi (SKB 3 Menteri) & tanggal merah tetap.
 */
const INDONESIAN_NATIONAL_HOLIDAYS = new Set<string>([
  // 2024
  '2024-01-01', // Tahun Baru Masehi
  '2024-02-08', // Isra Mikraj
  '2024-02-10', // Tahun Baru Imlek
  '2024-03-11', // Hari Suci Nyepi
  '2024-03-29', // Wafat Yesus Kristus
  '2024-03-31', // Hari Paskah
  '2024-04-10', // Hari Raya Idul Fitri
  '2024-04-11', // Hari Raya Idul Fitri
  '2024-05-01', // Hari Buruh Internasional
  '2024-05-09', // Kenaikan Yesus Kristus
  '2024-05-23', // Hari Raya Waisak
  '2024-06-01', // Hari Lahir Pancasila
  '2024-06-17', // Hari Raya Idul Adha
  '2024-07-07', // Tahun Baru Islam 1446 H
  '2024-08-17', // Hari Kemerdekaan RI
  '2024-09-16', // Maulid Nabi Muhammad SAW
  '2024-12-25', // Hari Raya Natal

  // 2025
  '2025-01-01', // Tahun Baru Masehi
  '2025-01-27', // Isra Mikraj
  '2025-01-29', // Tahun Baru Imlek
  '2025-03-29', // Hari Suci Nyepi
  '2025-03-31', // Hari Raya Idul Fitri
  '2025-04-01', // Hari Raya Idul Fitri
  '2025-04-18', // Wafat Yesus Kristus
  '2025-04-20', // Hari Paskah
  '2025-05-01', // Hari Buruh Internasional
  '2025-05-12', // Hari Raya Waisak
  '2025-05-29', // Kenaikan Yesus Kristus
  '2025-06-01', // Hari Lahir Pancasila
  '2025-06-06', // Hari Raya Idul Adha
  '2025-06-27', // Tahun Baru Islam 1447 H
  '2025-08-17', // Hari Kemerdekaan RI
  '2025-09-05', // Maulid Nabi Muhammad SAW
  '2025-12-25', // Hari Raya Natal

  // 2026
  '2026-01-01', // Tahun Baru Masehi
  '2026-01-16', // Isra Mikraj
  '2026-02-17', // Tahun Baru Imlek
  '2026-03-19', // Hari Suci Nyepi
  '2026-03-20', // Hari Raya Idul Fitri
  '2026-03-21', // Hari Raya Idul Fitri
  '2026-04-03', // Wafat Yesus Kristus
  '2026-04-05', // Hari Paskah
  '2026-05-01', // Hari Buruh Internasional
  '2026-05-14', // Kenaikan Yesus Kristus
  '2026-05-27', // Hari Raya Idul Adha
  '2026-05-31', // Hari Raya Waisak
  '2026-06-01', // Hari Lahir Pancasila
  '2026-06-16', // Tahun Baru Islam 1448 H
  '2026-08-17', // Hari Kemerdekaan RI
  '2026-08-25', // Maulid Nabi Muhammad SAW
  '2026-12-25', // Hari Raya Natal

  // 2027
  '2027-01-01', // Tahun Baru Masehi
  '2027-01-05', // Isra Mikraj
  '2027-02-06', // Tahun Baru Imlek
  '2027-03-09', // Hari Suci Nyepi
  '2027-03-10', // Hari Raya Idul Fitri
  '2027-03-11', // Hari Raya Idul Fitri
  '2027-03-26', // Wafat Yesus Kristus
  '2027-03-28', // Hari Paskah
  '2027-05-01', // Hari Buruh Internasional
  '2027-05-06', // Kenaikan Yesus Kristus
  '2027-05-17', // Hari Raya Idul Adha
  '2027-05-20', // Hari Raya Waisak
  '2027-06-01', // Hari Lahir Pancasila
  '2027-06-06', // Tahun Baru Islam 1449 H
  '2027-08-17', // Hari Kemerdekaan RI
  '2027-08-15', // Maulid Nabi Muhammad SAW
  '2027-12-25', // Hari Raya Natal
]);

const FIXED_ANNUAL_HOLIDAY_MD = new Set<string>([
  '01-01', // Tahun Baru Masehi
  '05-01', // Hari Buruh Internasional
  '06-01', // Hari Lahir Pancasila
  '08-17', // Hari Kemerdekaan RI
  '12-25', // Hari Raya Natal
]);

export function isIndonesianNationalHoliday(isoDate: string): boolean {
  const key = isoDate.slice(0, 10);
  if (INDONESIAN_NATIONAL_HOLIDAYS.has(key)) return true;
  return FIXED_ANNUAL_HOLIDAY_MD.has(key.slice(5, 10));
}

/**
 * Membangun vektor eksogen 8 fitur untuk tanggal ISO YYYY-MM-DD:
 * [1, dum_senin, dum_selasa, dum_rabu, dum_kamis, dum_sabtu, dum_minggu, is_holiday]
 * dengan Jumat (day = 5) sebagai kategori acuan (seluruh 6 dummy hari = 0).
 */
export function buildCalendarExogRow(isoDate: string): number[] {
  const dow = new Date(`${isoDate.slice(0, 10)}T00:00:00Z`).getUTCDay();
  const isHoliday = isIndonesianNationalHoliday(isoDate) ? 1 : 0;

  return [
    1, // intercept
    dow === 1 ? 1 : 0, // Senin
    dow === 2 ? 1 : 0, // Selasa
    dow === 3 ? 1 : 0, // Rabu
    dow === 4 ? 1 : 0, // Kamis
    // Jumat (dow === 5) = acuan (all 0)
    dow === 6 ? 1 : 0, // Sabtu
    dow === 0 ? 1 : 0, // Minggu
    isHoliday, // Indikator Hari Libur Nasional
  ];
}

function solveLinearSystem(A: number[][], b: number[]): number[] {
  const n = b.length;
  const M = A.map((row, i) => [...row, b[i]]);

  for (let col = 0; col < n; col += 1) {
    let pivotRow = col;
    let maxAbs = Math.abs(M[col][col]);
    for (let r = col + 1; r < n; r += 1) {
      const val = Math.abs(M[r][col]);
      if (val > maxAbs) {
        maxAbs = val;
        pivotRow = r;
      }
    }

    if (maxAbs < 1e-12) {
      continue;
    }

    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }

    const pivot = M[col][col];
    for (let c = col; c <= n; c += 1) {
      M[col][c] /= pivot;
    }

    for (let r = 0; r < n; r += 1) {
      if (r === col) continue;
      const factor = M[r][col];
      if (factor === 0) continue;
      for (let c = col; c <= n; c += 1) {
        M[r][c] -= factor * M[col][c];
      }
    }
  }

  return M.map((row) => (Number.isFinite(row[n]) ? row[n] : 0));
}

function fitRidgeOLS(
  X: number[][],
  y: number[],
  ridgeLambda: number,
): number[] {
  const n = y.length;
  const p = X[0]?.length ?? 0;
  if (n === 0 || p === 0) return [];

  const XtX: number[][] = Array.from({ length: p }, () =>
    new Array<number>(p).fill(0),
  );
  const Xty = new Array<number>(p).fill(0);

  for (let i = 0; i < n; i += 1) {
    const xi = X[i];
    const yi = y[i];
    for (let j = 0; j < p; j += 1) {
      Xty[j] += xi[j] * yi;
      for (let k = j; k < p; k += 1) {
        XtX[j][k] += xi[j] * xi[k];
      }
    }
  }

  for (let j = 0; j < p; j += 1) {
    for (let k = 0; k < j; k += 1) {
      XtX[j][k] = XtX[k][j];
    }
    // Jangan beri penalti pada intercept (index 0); beri stabilisasi ringan pada dummy eksogen
    if (j > 0) {
      XtX[j][j] += ridgeLambda;
    } else {
      XtX[j][j] += 1e-9;
    }
  }

  return solveLinearSystem(XtX, Xty);
}

function dot(a: number[], b: number[]): number {
  let sum = 0;
  for (let i = 0; i < a.length; i += 1) {
    sum += a[i] * b[i];
  }
  return sum;
}

/**
 * Evaluasi Conditional Sum of Squares (CSS) untuk error ARMA(1, 1):
 *   eps_t = u_t - phi * u_{t-1} - theta * eps_{t-1}
 */
function arma11Css(u: number[], phi: number, theta: number): {
  sse: number;
  lastEps: number;
} {
  let sse = 0;
  let prevEps = 0;
  let prevU = 0;

  for (let t = 0; t < u.length; t += 1) {
    const eps = u[t] - phi * prevU - theta * prevEps;
    sse += eps * eps;
    prevEps = eps;
    prevU = u[t];
  }

  return { sse, lastEps: prevEps };
}

/**
 * Estimasi (phi_1, theta_1) pada wilayah stasioner & invertibel [-0.95, 0.95]^2
 * menggunakan pencarian grid kasar-ke-halus + refinement koordinat.
 */
function fitArma11(u: number[]): {
  phi: number;
  theta: number;
  sigma: number;
  lastEps: number;
} {
  const n = u.length;
  if (n < 6) {
    const meanSq =
      n > 0 ? u.reduce((acc, v) => acc + v * v, 0) / n : 0;
    return {
      phi: 0,
      theta: 0,
      sigma: Math.sqrt(Math.max(0, meanSq)),
      lastEps: u[n - 1] ?? 0,
    };
  }

  let bestPhi = 0;
  let bestTheta = 0;
  let bestSse = arma11Css(u, 0, 0).sse;

  // 1. Coarse grid (-0.90 s/d 0.90 langkah 0.15)
  for (let phi = -0.9; phi <= 0.9001; phi += 0.15) {
    for (let theta = -0.9; theta <= 0.9001; theta += 0.15) {
      const { sse } = arma11Css(u, phi, theta);
      if (sse < bestSse) {
        bestSse = sse;
        bestPhi = phi;
        bestTheta = theta;
      }
    }
  }

  // 2. Fine local coordinate refinement
  for (const step of [0.05, 0.015, 0.005]) {
    let improved = true;
    let iter = 0;
    while (improved && iter < 12) {
      improved = false;
      iter += 1;
      for (const dPhi of [-step, 0, step]) {
        for (const dTheta of [-step, 0, step]) {
          if (dPhi === 0 && dTheta === 0) continue;
          const candPhi = Math.max(-0.95, Math.min(0.95, bestPhi + dPhi));
          const candTheta = Math.max(-0.95, Math.min(0.95, bestTheta + dTheta));
          const { sse } = arma11Css(u, candPhi, candTheta);
          if (sse + 1e-9 < bestSse) {
            bestSse = sse;
            bestPhi = candPhi;
            bestTheta = candTheta;
            improved = true;
          }
        }
      }
    }
  }

  const finalEval = arma11Css(u, bestPhi, bestTheta);
  const dof = Math.max(1, n - 2);
  const sigma = Math.sqrt(Math.max(0, finalEval.sse / dof));

  return {
    phi: bestPhi,
    theta: bestTheta,
    sigma,
    lastEps: finalEval.lastEps,
  };
}

/**
 * Filter ARMA(1, 1) untuk 1-step GLS refinement pada variabel regresi:
 *   tilde_z_t = z_t - phi * z_{t-1} - theta * tilde_z_{t-1}
 */
function applyArma11Filter(series: number[], phi: number, theta: number): number[] {
  const out = new Array<number>(series.length).fill(0);
  let prevFiltered = 0;
  let prevRaw = 0;

  for (let t = 0; t < series.length; t += 1) {
    const val = series[t] - phi * prevRaw - theta * prevFiltered;
    out[t] = val;
    prevFiltered = val;
    prevRaw = series[t];
  }

  return out;
}

export interface SarimaxDailyPoint {
  date: string;
  predictedQuantity: number;
  lowerBound: number;
  upperBound: number;
  rawForecast: number;
}

export interface SarimaxFitResult {
  modelUsed: string;
  phi1: number;
  theta1: number;
  sigma: number;
  forecasts: SarimaxDailyPoint[];
}

/**
 * Melatih SARIMAX(1, 0, 1)(0, 0, 0)[7] dengan 6 dummy hari (acuan Jumat) + Hari Libur Nasional,
 * lalu menghasilkan proyeksi multi-langkah untuk `forecastDates`.
 */
export function fitAndForecastSarimax101(params: {
  historyDates: string[];
  historyValues: number[];
  forecastDates: string[];
}): SarimaxFitResult {
  const { historyDates, historyValues, forecastDates } = params;
  const n = historyValues.length;

  if (n === 0) {
    return {
      modelUsed: SARIMAX_MODEL_NAME,
      phi1: 0,
      theta1: 0,
      sigma: 0,
      forecasts: forecastDates.map((date) => ({
        date,
        predictedQuantity: 0,
        lowerBound: 0,
        upperBound: 0,
        rawForecast: 0,
      })),
    };
  }

  const totalSum = historyValues.reduce((acc, v) => acc + v, 0);
  if (totalSum <= 0) {
    return {
      modelUsed: SARIMAX_MODEL_NAME,
      phi1: 0,
      theta1: 0,
      sigma: 0,
      forecasts: forecastDates.map((date) => ({
        date,
        predictedQuantity: 0,
        lowerBound: 0,
        upperBound: 0,
        rawForecast: 0,
      })),
    };
  }

  const X = historyDates.map((date) => buildCalendarExogRow(date));
  const p = X[0].length;

  // Regularisasi sangat kecil untuk histori cukup (>= 21 hari), lebih lembut untuk histori pendek
  const ridgeLambda = n >= 21 ? 1e-4 : 0.25;

  // Tahap 1: Estimasi awal koefisien regresi eksogen beta
  let beta = fitRidgeOLS(X, historyValues, ridgeLambda);
  let u = historyValues.map((y, t) => y - dot(X[t], beta));

  // Tahap 2: Estimasi ARMA(1, 1) pada residual regresi u_t
  let arma = fitArma11(u);

  // Tahap 3: 1-step GLS refinement agar beta & (phi_1, theta_1) optimal secara simultan
  if (n >= 14 && (Math.abs(arma.phi) > 0.02 || Math.abs(arma.theta) > 0.02)) {
    const yTilde = applyArma11Filter(historyValues, arma.phi, arma.theta);
    const xColsFiltered: number[][] = [];
    for (let j = 0; j < p; j += 1) {
      const col = X.map((row) => row[j]);
      xColsFiltered.push(applyArma11Filter(col, arma.phi, arma.theta));
    }
    const XTilde: number[][] = Array.from({ length: n }, (_, t) =>
      xColsFiltered.map((col) => col[t]),
    );

    beta = fitRidgeOLS(XTilde, yTilde, ridgeLambda);
    u = historyValues.map((y, t) => y - dot(X[t], beta));
    arma = fitArma11(u);
  }

  // Tahap 4: Proyeksi multi-langkah H = 1..forecastDates.length
  const lastU = u[n - 1] ?? 0;
  const lastEps = arma.lastEps;
  const { phi, theta, sigma } = arma;

  // Bobot MA(infinity) psi_j untuk varians error prediksi h-langkah:
  // psi_0 = 1, psi_1 = phi + theta, psi_j = phi * psi_{j-1}
  const psiWeights: number[] = [1];
  for (let j = 1; j < forecastDates.length; j += 1) {
    if (j === 1) {
      psiWeights.push(phi + theta);
    } else {
      psiWeights.push(phi * psiWeights[j - 1]);
    }
  }

  let prevUHat = lastU;
  let cumulativePsiSq = 0;
  const forecasts: SarimaxDailyPoint[] = [];

  for (let h = 0; h < forecastDates.length; h += 1) {
    const date = forecastDates[h];
    const xFuture = buildCalendarExogRow(date);
    const exogPart = dot(xFuture, beta);

    // E[u_{T+1} | F_T] = phi * u_T + theta * eps_T
    // E[u_{T+h} | F_T] = phi * E[u_{T+h-1} | F_T]  untuk h >= 2
    const uHat = h === 0 ? phi * lastU + theta * lastEps : phi * prevUHat;
    prevUHat = uHat;

    const rawForecast = Math.max(0, exogPart + uHat);
    const predictedQuantity = Math.max(0, Math.round(rawForecast));

    cumulativePsiSq += psiWeights[h] * psiWeights[h];
    const forecastSe = sigma * Math.sqrt(cumulativePsiSq);

    // Interval prediksi 80% (z = 1.2816 => P10 s/d P90)
    const margin = 1.2816 * forecastSe;
    const lowerBound = Math.max(0, Math.round(rawForecast - margin));
    const upperBound = Math.max(
      predictedQuantity,
      Math.round(rawForecast + margin),
    );

    forecasts.push({
      date,
      predictedQuantity,
      lowerBound,
      upperBound,
      rawForecast: Number(rawForecast.toFixed(4)),
    });
  }

  return {
    modelUsed: SARIMAX_MODEL_NAME,
    phi1: Number(phi.toFixed(4)),
    theta1: Number(theta.toFixed(4)),
    sigma: Number(sigma.toFixed(4)),
    forecasts,
  };
}
