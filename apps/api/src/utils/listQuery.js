import { buildPaginationMeta } from '@edunexus/shared';

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function buildSearchRegex(search) {
  const trimmed = String(search || '').trim();
  if (!trimmed) return null;
  return { $regex: escapeRegex(trimmed), $options: 'i' };
}

export function parsePagination({ page = 1, limit = 15, maxLimit = 200 } = {}) {
  const pageNum = Math.max(1, Number(page) || 1);
  const limitNum = Math.min(maxLimit, Math.max(1, Number(limit) || 15));
  const skip = (pageNum - 1) * limitNum;
  return {
    pageNum,
    limitNum,
    skip,
    toMeta: (total) => buildPaginationMeta({ total, page: pageNum, limit: limitNum }),
  };
}

export function toDateKey(dateVal) {
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

/**
 * Builds a MongoDB date filter for either a Date column or a 'YYYY-MM-DD' dateKey string column.
 */
export function buildDateRange({ startDate, endDate, date, isDateKey = false } = {}) {
  if (isDateKey) {
    if (date) {
      const key = toDateKey(date);
      return key ? key : null;
    }
    const range = {};
    if (startDate) {
      const s = toDateKey(startDate);
      if (s) range.$gte = s;
    }
    if (endDate) {
      const e = toDateKey(endDate);
      if (e) range.$lte = e;
    }
    return Object.keys(range).length ? range : null;
  }

  const range = {};
  if (date) {
    const start = new Date(date);
    if (!Number.isNaN(start.getTime())) {
      start.setUTCHours(0, 0, 0, 0);
      const end = new Date(start);
      end.setUTCHours(23, 59, 59, 999);
      return { $gte: start, $lte: end };
    }
  }
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      start.setUTCHours(0, 0, 0, 0);
      range.$gte = start;
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setUTCHours(23, 59, 59, 999);
      range.$lte = end;
    }
  }
  return Object.keys(range).length ? range : null;
}

export function buildSort({
  sortBy,
  sortOrder = 'desc',
  allowedFields = ['createdAt'],
  defaultSort = { createdAt: -1 },
} = {}) {
  if (!sortBy || !allowedFields.includes(sortBy)) {
    return defaultSort;
  }
  const dir = String(sortOrder).toLowerCase() === 'asc' ? 1 : -1;
  return { [sortBy]: dir, _id: dir };
}
