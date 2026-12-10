import { env } from '../config/env.js';
import * as authService from '../services/auth.service.js';
import { User } from '../models/User.model.js';
import { SEED_PASSWORD } from '../database/seeds/seedDataConfig.js';
import { asyncHandler, sendResponse } from '../utils/apiResponse.js';

const cookieOptions = {
  httpOnly: true,
  secure: env.cookieSecure,
  sameSite: env.cookieSameSite,
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

export const loginController = asyncHandler(async (req, res) => {
  const result = await authService.login({
    email: req.body.email,
    password: req.body.password,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || '',
  });

  res.cookie('edunexus_refresh_token', result.refreshToken, cookieOptions);
  sendResponse(res, {
    message: 'Login successful',
    data: result,
  });
});

export const refreshController = asyncHandler(async (req, res) => {
  const token = req.body.refreshToken || req.cookies?.edunexus_refresh_token;
  const result = await authService.rotateRefreshToken({
    refreshToken: token,
    ipAddress: req.ip,
    userAgent: req.headers['user-agent'] || '',
  });

  res.cookie('edunexus_refresh_token', result.refreshToken, cookieOptions);
  sendResponse(res, {
    message: 'Token refreshed',
    data: result,
  });
});

export const logoutController = asyncHandler(async (req, res) => {
  const token = req.body?.refreshToken || req.cookies?.edunexus_refresh_token;
  await authService.logout({ userId: req.user?.id, refreshToken: token });
  res.clearCookie('edunexus_refresh_token');
  res.clearCookie('edunexus_access_token');
  sendResponse(res, { message: 'Logged out successfully' });
});

export const meController = asyncHandler(async (req, res) => {
  sendResponse(res, {
    message: 'Profile fetched',
    data: req.user,
  });
});

export const updateProfileController = asyncHandler(async (req, res) => {
  const { name, phone, avatarUrl } = req.body;
  const updated = await User.findByIdAndUpdate(
    req.user.id,
    { ...(name ? { name } : {}), ...(phone !== undefined ? { phone } : {}), ...(avatarUrl !== undefined ? { avatarUrl } : {}) },
    { new: true }
  ).populate('roleId', 'name key scope');

  sendResponse(res, {
    message: 'Profile updated',
    data: updated,
  });
});

export const changePasswordController = asyncHandler(async (req, res) => {
  await authService.changePassword({
    userId: req.user.id,
    currentPassword: req.body.currentPassword,
    newPassword: req.body.newPassword,
  });
  sendResponse(res, { message: 'Password updated successfully' });
});

export const forgotPasswordController = asyncHandler(async (req, res) => {
  const result = await authService.requestPasswordReset(req.body.email);
  sendResponse(res, {
    message: 'If that email exists, a password reset instruction has been generated.',
    data: result,
  });
});

export const resetPasswordController = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body);
  sendResponse(res, { message: 'Password has been reset. You may now log in.' });
});

export const sessionsController = asyncHandler(async (req, res) => {
  const data = await authService.getUserSessionsAndHistory(req.user.id);
  sendResponse(res, { message: 'Sessions and login history fetched', data });
});

export const revokeSessionController = asyncHandler(async (req, res) => {
  await authService.revokeSession(req.user.id, req.params.sessionId);
  sendResponse(res, { message: 'Session revoked' });
});

const DEV_SAMPLE_EMAILS = [
  { email: 'superadmin@edunexus.test', label: 'Super Admin' },
  { email: 'admin@edunexus.test', label: 'Admin' },
  { email: 'subadmin1@edunexus.test', label: 'Sub Admin' },
  { email: 'hod.cse@edunexus.test', label: 'HOD (CSE)' },
  { email: 'staff.cse01@edunexus.test', label: 'Staff' },
  { email: 'student.cse01@edunexus.test', label: 'Student' },
  { email: 'parent.cse01@edunexus.test', label: 'Parent' },
];

export const devAccountsController = asyncHandler(async (_req, res) => {
  if (env.nodeEnv === 'production') {
    return sendResponse(res, { message: 'Development accounts disabled in production', data: [] });
  }

  const emails = DEV_SAMPLE_EMAILS.map((item) => item.email);
  const users = await User.find({ email: { $in: emails }, isActive: true })
    .select('name email roleId')
    .populate('roleId', 'name key')
    .lean();

  const userByEmail = new Map(users.map((u) => [u.email, u]));
  const accounts = DEV_SAMPLE_EMAILS.filter((item) => userByEmail.has(item.email)).map((item) => {
    const user = userByEmail.get(item.email);
    return {
      label: item.label,
      name: user.name,
      email: user.email,
      role: user.roleId?.key || '',
      password: SEED_PASSWORD,
    };
  });

  sendResponse(res, { message: 'Development sample accounts fetched', data: accounts });
});
