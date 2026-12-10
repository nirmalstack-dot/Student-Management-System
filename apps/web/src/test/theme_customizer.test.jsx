import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { ROLES, THEME_PRESETS } from '@edunexus/constants';
import authReducer from '../store/authSlice';
import uiReducer from '../store/uiSlice';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { ThemeCustomizer } from '../components/theme/ThemeCustomizer';

describe('ThemeCustomizer & Live CSS Variable Engine', () => {
  it('renders all 8 theme presets and updates CSS variables live on selection', () => {
    const store = configureStore({
      reducer: { auth: authReducer, ui: uiReducer },
      preloadedState: {
        auth: {
          user: { name: 'Admin', roleKey: ROLES.ADMIN, permissions: [] },
          isAuthenticated: false,
          initialized: true,
        },
      },
    });

    render(
      <Provider store={store}>
        <ThemeProvider>
          <ToastProvider>
            <ThemeCustomizer />
          </ToastProvider>
        </ThemeProvider>
      </Provider>
    );

    for (const preset of THEME_PRESETS) {
      expect(screen.getByText(preset.name)).toBeInTheDocument();
    }

    // Select Ocean Emerald preset
    fireEvent.click(screen.getByText('Ocean Emerald'));
    expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#0EA5E9');
    expect(screen.getByText(/unsaved theme changes/i)).toBeInTheDocument();

    // Switch to Light mode
    const lightButtons = screen.getAllByRole('button', { name: /Light/i });
    fireEvent.click(lightButtons[0]);
    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(document.documentElement.style.getPropertyValue('--theme-primary')).toBe('#0284C7');
  });
});
