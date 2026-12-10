import { DEFAULT_GRADE_SCALE, ROLES } from '@edunexus/constants';

export function calculateGradeFromPercentage(percentage, gradeScale = DEFAULT_GRADE_SCALE) {
  const clamped = Math.max(0, Math.min(100, Number(percentage) || 0));
  for (const band of gradeScale) {
    if (clamped >= band.minPercentage && clamped <= band.maxPercentage) {
      return band;
    }
  }
  return gradeScale[gradeScale.length - 1];
}

export function calculateSGPA(subjectResults = [], gradeScale = DEFAULT_GRADE_SCALE) {
  let totalCredits = 0;
  let totalWeightedPoints = 0;
  let allPassed = true;

  const evaluated = subjectResults.map((item) => {
    const credits = Number(item.credits) || 0;
    const maxMarks = Number(item.maxMarks) || 100;
    const obtained = Number(item.totalMarks) || 0;
    const passingMarks = Number(item.passingMarks) ?? 40;
    const percentage = maxMarks > 0 ? Number(((obtained / maxMarks) * 100).toFixed(2)) : 0;
    const passed = !item.isAbsent && obtained >= passingMarks;
    if (!passed) allPassed = false;
    const gradeBand = passed
      ? calculateGradeFromPercentage(percentage, gradeScale)
      : gradeScale[gradeScale.length - 1];

    totalCredits += credits;
    totalWeightedPoints += credits * gradeBand.gradePoints;

    return {
      ...item,
      percentage,
      grade: gradeBand.grade,
      gradePoints: gradeBand.gradePoints,
      passed,
    };
  });

  const sgpa = totalCredits > 0 ? Number((totalWeightedPoints / totalCredits).toFixed(2)) : 0;
  return {
    sgpa,
    totalCredits,
    totalWeightedPoints,
    resultStatus: allPassed ? 'pass' : 'fail',
    subjects: evaluated,
  };
}

export function calculateCGPA(semesterResults = []) {
  let cumulativeCredits = 0;
  let cumulativePoints = 0;
  for (const sem of semesterResults) {
    const credits = Number(sem.totalCredits) || 0;
    const sgpa = Number(sem.sgpa) || 0;
    cumulativeCredits += credits;
    cumulativePoints += credits * sgpa;
  }
  return cumulativeCredits > 0
    ? Number((cumulativePoints / cumulativeCredits).toFixed(2))
    : 0;
}

export function hasPermission(user, moduleKey, action) {
  if (!user) return false;
  if (user.role?.key === ROLES.SUPER_ADMIN || user.roleKey === ROLES.SUPER_ADMIN) {
    return true;
  }
  const perms = user.permissions || [];
  return perms.some(
    (p) =>
      (p.module === moduleKey || p.module === '*') &&
      (p.action === action || p.action === '*')
  );
}

export function buildPaginationMeta({ total, page = 1, limit = 10 }) {
  const safeLimit = Math.max(1, Number(limit) || 10);
  const safePage = Math.max(1, Number(page) || 1);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  return {
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
    hasNextPage: safePage < totalPages,
    hasPrevPage: safePage > 1,
  };
}

export function formatCurrency(amount, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(Number(amount) || 0);
}

export function formatDate(value) {
  if (!value) return '-';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function toCSV(rows = [], columns = []) {
  if (!rows.length) return '';
  const headers = columns.length ? columns : Object.keys(rows[0]).map((k) => ({ key: k, label: k }));
  const escape = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const headerLine = headers.map((h) => escape(h.label)).join(',');
  const lines = rows.map((row) =>
    headers
      .map((h) => {
        const val = typeof h.accessor === 'function' ? h.accessor(row) : row[h.key];
        return escape(val);
      })
      .join(',')
  );
  return [headerLine, ...lines].join('\n');
}
