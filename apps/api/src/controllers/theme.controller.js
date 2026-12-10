import * as themeService from '../services/theme.service.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

export const getEffectiveThemeController = asyncHandler(async (req, res) => {
  const data = await themeService.getEffectiveTheme(req.user);
  sendResponse(res, { message: 'Effective theme fetched', data });
});

export const updateUserThemeController = asyncHandler(async (req, res) => {
  const data = await themeService.saveThemeByScope({
    scope: 'user',
    user: req.user,
    payload: req.body,
    req,
  });
  sendResponse(res, { message: 'Personal theme saved', data });
});

export const updateCollegeThemeController = asyncHandler(async (req, res) => {
  const data = await themeService.saveThemeByScope({
    scope: 'college',
    user: req.user,
    payload: req.body,
    req,
  });
  sendResponse(res, { message: 'College-wide theme saved', data });
});

export const updateGlobalThemeController = asyncHandler(async (req, res) => {
  const data = await themeService.saveThemeByScope({
    scope: 'global',
    user: req.user,
    payload: req.body,
    req,
  });
  sendResponse(res, { message: 'Global default theme saved', data });
});

export const resetThemeController = asyncHandler(async (req, res) => {
  const scope = req.body.scope || 'user';
  const data = await themeService.resetThemeByScope({
    scope,
    user: req.user,
    req,
  });
  sendResponse(res, { message: `${scope} theme reset to default`, data });
});

export const saveCustomPresetController = asyncHandler(async (req, res) => {
  const data = await themeService.saveCustomPreset({
    user: req.user,
    payload: req.body,
  });
  sendResponse(res, { statusCode: 201, message: 'Custom theme preset saved', data });
});

export const deleteCustomPresetController = asyncHandler(async (req, res) => {
  const data = await themeService.deleteCustomPreset({
    user: req.user,
    presetId: req.params.presetId,
  });
  sendResponse(res, { message: 'Custom theme preset deleted', data });
});
