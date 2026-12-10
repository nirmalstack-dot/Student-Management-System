import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { calculateSGPA, calculateCGPA, hasPermission } from '@edunexus/shared';
import { ACTIONS, MODULES, ROLES } from '@edunexus/constants';
import authReducer from '../store/authSlice';
import uiReducer from '../store/uiSlice';
import { StatCard } from '../components/common/StatCard';
import { StatusBadge } from '../components/common/StatusBadge';
import { PermissionGuard } from '../components/common/PermissionGuard';

describe('EduNexus Shared Logic & UI Components', () => {
  it('calculates SGPA and CGPA accurately from subject credits and marks', () => {
    const sgpaResult = calculateSGPA([
      { subjectCode: 'CS301', credits: 4, totalMarks: 92, maxMarks: 100, passingMarks: 40 },
      { subjectCode: 'CS302', credits: 4, totalMarks: 82, maxMarks: 100, passingMarks: 40 },
    ]);
    expect(sgpaResult.sgpa).toBe(9.5);
    expect(sgpaResult.resultStatus).toBe('pass');

    const cgpa = calculateCGPA([
      { totalCredits: 8, sgpa: 9.5 },
      { totalCredits: 8, sgpa: 8.5 },
    ]);
    expect(cgpa).toBe(9);
  });

  it('evaluates role permissions correctly', () => {
    const studentUser = {
      roleKey: ROLES.STUDENT,
      permissions: [{ module: MODULES.RESULTS, action: ACTIONS.READ }],
    };
    expect(hasPermission(studentUser, MODULES.RESULTS, ACTIONS.READ)).toBe(true);
    expect(hasPermission(studentUser, MODULES.STUDENTS, ACTIONS.DELETE)).toBe(false);
  });

  it('renders StatCard, StatusBadge, and PermissionGuard properly', () => {
    const store = configureStore({
      reducer: { auth: authReducer, ui: uiReducer },
      preloadedState: {
        auth: {
          user: {
            name: 'Admin',
            roleKey: ROLES.ADMIN,
            permissions: [{ module: MODULES.STUDENTS, action: ACTIONS.CREATE }],
          },
          isAuthenticated: true,
          initialized: true,
        },
      },
    });

    render(
      <Provider store={store}>
        <StatCard title="Total Students" value="2,450" trend={12.8} />
        <StatusBadge status="hod_verified" />
        <PermissionGuard module={MODULES.STUDENTS} action={ACTIONS.CREATE}>
          <span>Allowed Action</span>
        </PermissionGuard>
        <PermissionGuard module={MODULES.COLLEGES} action={ACTIONS.DELETE}>
          <span>Hidden Action</span>
        </PermissionGuard>
      </Provider>
    );

    expect(screen.getByText('Total Students')).toBeInTheDocument();
    expect(screen.getByText('2,450')).toBeInTheDocument();
    expect(screen.getByText('HOD Verified')).toBeInTheDocument();
    expect(screen.getByText('Allowed Action')).toBeInTheDocument();
    expect(screen.queryByText('Hidden Action')).not.toBeInTheDocument();
  });
});
