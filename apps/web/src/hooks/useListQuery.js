import { useCallback, useEffect, useMemo, useState } from 'react';

/**
 * Shared hook managing paginated, searchable, date-filtered, and asc/desc sortable list state.
 */
export function useListQuery({
  initialSearch = '',
  initialFilters = {},
  initialPage = 1,
  initialLimit = 15,
  initialSortBy = 'createdAt',
  initialSortOrder = 'desc',
  initialStartDate = '',
  initialEndDate = '',
  debounceMs = 250,
} = {}) {
  const [search, setSearchState] = useState(initialSearch);
  const [debouncedSearch, setDebouncedSearch] = useState(initialSearch.trim());
  const [filters, setFiltersState] = useState(initialFilters);
  const [page, setPage] = useState(initialPage);
  const [limit, setLimitState] = useState(initialLimit);
  const [sortBy, setSortByState] = useState(initialSortBy);
  const [sortOrder, setSortOrderState] = useState(initialSortOrder);
  const [startDate, setStartDateState] = useState(initialStartDate);
  const [endDate, setEndDateState] = useState(initialEndDate);

  useEffect(() => {
    const trimmed = search.trim();
    if (trimmed === debouncedSearch) return;
    const timer = setTimeout(() => {
      setDebouncedSearch(trimmed);
      setPage(1);
    }, debounceMs);
    return () => clearTimeout(timer);
  }, [search, debouncedSearch, debounceMs]);

  const setSearch = useCallback((value) => {
    setSearchState(value);
  }, []);

  const setFilter = useCallback((key, value, cascadeReset = {}) => {
    setFiltersState((prev) => ({
      ...prev,
      ...cascadeReset,
      [key]: value,
    }));
    setPage(1);
  }, []);

  const setLimit = useCallback((nextLimit) => {
    setLimitState(Number(nextLimit) || 15);
    setPage(1);
  }, []);

  const setStartDate = useCallback((value) => {
    setStartDateState(value);
    setPage(1);
  }, []);

  const setEndDate = useCallback((value) => {
    setEndDateState(value);
    setPage(1);
  }, []);

  const setSortBy = useCallback((field) => {
    setSortByState(field);
    setPage(1);
  }, []);

  const setSortOrder = useCallback((order) => {
    setSortOrderState(order === 'asc' ? 'asc' : 'desc');
    setPage(1);
  }, []);

  const toggleSortOrder = useCallback(() => {
    setSortOrderState((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    setPage(1);
  }, []);

  const onTableSort = useCallback(
    (key) => {
      if (sortBy === key) {
        setSortOrderState((prev) => (prev === 'asc' ? 'desc' : 'asc'));
      } else {
        setSortByState(key);
        setSortOrderState('asc');
      }
      setPage(1);
    },
    [sortBy]
  );

  const resetAll = useCallback(() => {
    setSearchState(initialSearch);
    setDebouncedSearch(initialSearch.trim());
    setFiltersState(initialFilters);
    setStartDateState(initialStartDate);
    setEndDateState(initialEndDate);
    setSortByState(initialSortBy);
    setSortOrderState(initialSortOrder);
    setLimitState(initialLimit);
    setPage(1);
  }, [initialSearch, initialFilters, initialStartDate, initialEndDate, initialSortBy, initialSortOrder, initialLimit]);

  const activeFilterCount = useMemo(() => {
    let count = Object.values(filters).filter((v) => v !== '' && v !== undefined && v !== null).length;
    if (startDate) count += 1;
    if (endDate) count += 1;
    return count;
  }, [filters, startDate, endDate]);

  const hasActiveFilters = Boolean(search.trim()) || activeFilterCount > 0;

  const queryParams = useMemo(() => {
    const params = {
      page,
      limit,
      sortBy,
      sortOrder,
    };
    if (debouncedSearch) params.search = debouncedSearch;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    for (const [k, v] of Object.entries(filters)) {
      if (v !== '' && v !== undefined && v !== null) {
        params[k] = v;
      }
    }
    return params;
  }, [page, limit, sortBy, sortOrder, debouncedSearch, startDate, endDate, filters]);

  return {
    search,
    debouncedSearch,
    filters,
    page,
    limit,
    sortBy,
    sortOrder,
    startDate,
    endDate,
    activeFilterCount,
    hasActiveFilters,
    queryParams,
    setSearch,
    setFilter,
    setPage,
    setLimit,
    setStartDate,
    setEndDate,
    setSortBy,
    setSortOrder,
    toggleSortOrder,
    onTableSort,
    resetAll,
  };
}
