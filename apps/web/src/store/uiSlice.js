import { createSlice } from '@reduxjs/toolkit';

const getStoredAcademicYear = () => {
  try {
    return typeof window !== 'undefined' && typeof window.localStorage?.getItem === 'function'
      ? window.localStorage.getItem('edunexus-academic-year') || ''
      : '';
  } catch {
    return '';
  }
};

const uiSlice = createSlice({
  name: 'ui',
  initialState: {
    sidebarCollapsed: false,
    mobileSidebarOpen: false,
    selectedAcademicYear: getStoredAcademicYear(),
    academicYears: [],
    unreadNotifications: 0,
  },
  reducers: {
    toggleSidebar: (state) => {
      state.sidebarCollapsed = !state.sidebarCollapsed;
    },
    setMobileSidebarOpen: (state, action) => {
      state.mobileSidebarOpen = action.payload;
    },
    setAcademicYears: (state, action) => {
      state.academicYears = action.payload;
      if (!state.selectedAcademicYear && action.payload.length) {
        const current = action.payload.find((y) => y.isCurrent) || action.payload[0];
        if (current) {
          state.selectedAcademicYear = current._id;
          localStorage.setItem('edunexus-academic-year', current._id);
        }
      }
    },
    setSelectedAcademicYear: (state, action) => {
      state.selectedAcademicYear = action.payload;
      if (action.payload) {
        localStorage.setItem('edunexus-academic-year', action.payload);
      } else {
        localStorage.removeItem('edunexus-academic-year');
      }
    },
    setUnreadNotifications: (state, action) => {
      state.unreadNotifications = action.payload;
    },
  },
});

export const {
  toggleSidebar,
  setMobileSidebarOpen,
  setAcademicYears,
  setSelectedAcademicYear,
  setUnreadNotifications,
} = uiSlice.actions;

export default uiSlice.reducer;
