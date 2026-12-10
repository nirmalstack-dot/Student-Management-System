import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { Role } from '../models/Role.model.js';
import { resolveUserPermissions } from './rbac.service.js';
import { logAudit } from './audit.service.js';
import { AppError } from '../utils/appError.js';

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function generateAccessToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      roleKey: user.roleKey,
      collegeId: user.collegeId ? String(user.collegeId) : null,
      departmentId: user.departmentId ? String(user.departmentId) : null,
    },
    env.jwtAccessSecret,
    { expiresIn: env.jwtAccessExpiresIn }
  );
}

function generateRefreshToken(user, familyId) {
  return jwt.sign(
    {
      sub: String(user._id),
      familyId,
      jti: crypto.randomUUID(),
    },
    env.jwtRefreshSecret,
    { expiresIn: env.jwtRefreshExpiresIn }
  );
}

function sanitizeUser(user, permissions = []) {
  return {
    _id: user._id,
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.roleId,
    roleKey: user.roleKey,
    collegeId: user.collegeId,
    departmentId: user.departmentId,
    isActive: user.isActive,
    mustChangePassword: user.mustChangePassword,
    lastLoginAt: user.lastLoginAt,
    permissions,
  };
}

export async function login({ email, password, ipAddress = '', userAgent = '' }) {
  const user = await User.findOne({ email: email.toLowerCase() })
    .select('+passwordHash +refreshTokens')
    .populate('roleId', 'name key scope isActive');

  if (!user) {
    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw new AppError('Your account has been deactivated. Contact administrator.', 403, 'ACCOUNT_INACTIVE');
  }

  if (user.isLocked()) {
    user.loginHistory.unshift({
      ipAddress,
      userAgent,
      status: 'locked',
      reason: 'Account temporarily locked due to failed attempts',
    });
    user.loginHistory = user.loginHistory.slice(0, 25);
    await user.save();
    throw new AppError(
      `Account locked due to multiple failed attempts. Try again after ${user.lockUntil.toISOString()}`,
      423,
      'ACCOUNT_LOCKED'
    );
  }

  const validPassword = await user.comparePassword(password);
  if (!validPassword) {
    user.failedLoginAttempts += 1;
    if (user.failedLoginAttempts >= env.maxLoginAttempts) {
      user.lockUntil = new Date(Date.now() + env.lockoutDurationMinutes * 60 * 1000);
    }
    user.loginHistory.unshift({
      ipAddress,
      userAgent,
      status: 'failed',
      reason: 'Invalid password',
    });
    user.loginHistory = user.loginHistory.slice(0, 25);
    await user.save();

    throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
  }

  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.lastLoginAt = new Date();

  const familyId = crypto.randomUUID();
  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user, familyId);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  // Prune expired or excessive tokens (max 10 active sessions)
  user.refreshTokens = user.refreshTokens
    .filter((t) => !t.revokedAt && t.expiresAt > new Date())
    .slice(-9);

  user.refreshTokens.push({
    tokenHash: hashToken(refreshToken),
    familyId,
    userAgent,
    ipAddress,
    expiresAt,
  });

  user.loginHistory.unshift({
    ipAddress,
    userAgent,
    status: 'success',
    reason: 'Authenticated via password',
  });
  user.loginHistory = user.loginHistory.slice(0, 25);

  await user.save();

  const permissions = await resolveUserPermissions(user);
  await logAudit({
    actor: user,
    action: 'login',
    module: 'auth',
    resourceType: 'User',
    resourceId: user._id,
    description: `User ${user.email} logged in`,
  });

  return {
    accessToken,
    refreshToken,
    user: sanitizeUser(user, permissions),
  };
}

export async function rotateRefreshToken({ refreshToken, ipAddress = '', userAgent = '' }) {
  if (!refreshToken) {
    throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
  }

  let decoded;
  try {
    decoded = jwt.verify(refreshToken, env.jwtRefreshSecret);
  } catch {
    throw new AppError('Invalid or expired refresh token', 401, 'INVALID_REFRESH');
  }

  const user = await User.findById(decoded.sub)
    .select('+refreshTokens')
    .populate('roleId', 'name key scope isActive');

  if (!user || !user.isActive) {
    throw new AppError('User account unavailable', 401, 'USER_INACTIVE');
  }

  const incomingHash = hashToken(refreshToken);
  const stored = user.refreshTokens.find((t) => t.tokenHash === incomingHash);

  if (!stored) {
    // Reuse detection: revoke entire token family if token was already rotated
    if (decoded.familyId) {
      user.refreshTokens.forEach((t) => {
        if (t.familyId === decoded.familyId && !t.revokedAt) {
          t.revokedAt = new Date();
        }
      });
      await user.save();
    }
    throw new AppError('Refresh token reuse detected. Session revoked.', 401, 'REFRESH_REUSE');
  }

  if (stored.revokedAt || stored.expiresAt <= new Date()) {
    throw new AppError('Refresh token has been revoked or expired', 401, 'REFRESH_REVOKED');
  }

  // Revoke old token and issue new rotated token in the same family
  stored.revokedAt = new Date();
  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user, stored.familyId);

  user.refreshTokens.push({
    tokenHash: hashToken(newRefreshToken),
    familyId: stored.familyId,
    userAgent,
    ipAddress,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
  });
  user.refreshTokens = user.refreshTokens.slice(-20);
  await user.save();

  const permissions = await resolveUserPermissions(user);
  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
    user: sanitizeUser(user, permissions),
  };
}

export async function logout({ userId, refreshToken }) {
  if (!userId && !refreshToken) return;
  const query = userId ? { _id: userId } : { 'refreshTokens.tokenHash': hashToken(refreshToken) };
  const user = await User.findOne(query).select('+refreshTokens');
  if (!user) return;

  if (refreshToken) {
    const incomingHash = hashToken(refreshToken);
    user.refreshTokens.forEach((t) => {
      if (t.tokenHash === incomingHash && !t.revokedAt) {
        t.revokedAt = new Date();
      }
    });
  } else {
    user.refreshTokens.forEach((t) => {
      if (!t.revokedAt) t.revokedAt = new Date();
    });
  }
  await user.save();
}

export async function changePassword({ userId, currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+passwordHash +refreshTokens');
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const matches = await user.comparePassword(currentPassword);
  if (!matches) {
    throw new AppError('Current password is incorrect', 400, 'INVALID_CURRENT_PASSWORD');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  user.passwordChangedAt = new Date();
  user.mustChangePassword = false;
  user.refreshTokens.forEach((t) => {
    if (!t.revokedAt) t.revokedAt = new Date();
  });
  await user.save();
}

export async function requestPasswordReset(email) {
  const user = await User.findOne({ email: email.toLowerCase() }).select(
    '+resetPasswordTokenHash +resetPasswordExpiresAt'
  );
  if (!user) {
    return { sent: true };
  }
  const rawToken = crypto.randomBytes(32).toString('hex');
  user.resetPasswordTokenHash = hashToken(rawToken);
  user.resetPasswordExpiresAt = new Date(Date.now() + 30 * 60 * 1000);
  await user.save();

  return {
    sent: true,
    // Exposed only in non-production for local testing/verification
    ...(env.nodeEnv !== 'production' ? { resetToken: rawToken } : {}),
  };
}

export async function resetPassword({ token, newPassword }) {
  const tokenHash = hashToken(token);
  const user = await User.findOne({
    resetPasswordTokenHash: tokenHash,
    resetPasswordExpiresAt: { $gt: new Date() },
  }).select('+passwordHash +refreshTokens +resetPasswordTokenHash +resetPasswordExpiresAt');

  if (!user) {
    throw new AppError('Invalid or expired password reset token', 400, 'INVALID_RESET_TOKEN');
  }

  user.passwordHash = await bcrypt.hash(newPassword, env.bcryptRounds);
  user.passwordChangedAt = new Date();
  user.resetPasswordTokenHash = null;
  user.resetPasswordExpiresAt = null;
  user.failedLoginAttempts = 0;
  user.lockUntil = null;
  user.refreshTokens.forEach((t) => {
    if (!t.revokedAt) t.revokedAt = new Date();
  });
  await user.save();
}

export async function getUserSessionsAndHistory(userId) {
  const user = await User.findById(userId).select('+refreshTokens loginHistory').lean();
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const activeSessions = (user.refreshTokens || [])
    .filter((t) => !t.revokedAt && new Date(t.expiresAt) > new Date())
    .map((t) => ({
      _id: t._id,
      userAgent: t.userAgent,
      ipAddress: t.ipAddress,
      createdAt: t.createdAt,
      expiresAt: t.expiresAt,
    }));

  return {
    activeSessions,
    loginHistory: (user.loginHistory || []).slice(0, 15),
  };
}

export async function revokeSession(userId, sessionId) {
  const user = await User.findById(userId).select('+refreshTokens');
  if (!user) throw new AppError('User not found', 404, 'USER_NOT_FOUND');

  const token = user.refreshTokens.id(sessionId);
  if (!token) throw new AppError('Session not found', 404, 'SESSION_NOT_FOUND');
  token.revokedAt = new Date();
  await user.save();
}

export async function createManagedUser(payload, actor) {
  const existing = await User.findOne({ email: payload.email.toLowerCase() });
  if (existing) {
    throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
  }

  let role = null;
  if (payload.roleId) {
    role = await Role.findById(payload.roleId);
  } else if (payload.roleKey) {
    role = await Role.findOne({ key: payload.roleKey });
  }
  if (!role) {
    throw new AppError('Target role not found', 404, 'ROLE_NOT_FOUND');
  }

  const passwordHash = await bcrypt.hash(payload.password, env.bcryptRounds);
  const user = await User.create({
    name: payload.name,
    email: payload.email.toLowerCase(),
    passwordHash,
    phone: payload.phone || '',
    roleId: role._id,
    roleKey: role.key,
    collegeId: payload.collegeId ?? actor?.collegeId ?? null,
    departmentId: payload.departmentId ?? null,
    isActive: true,
  });

  await logAudit({
    actor,
    action: 'create',
    module: 'users',
    resourceType: 'User',
    resourceId: user._id,
    after: { name: user.name, email: user.email, roleKey: user.roleKey },
    description: `Created user ${user.email} with role ${role.name}`,
  });

  return User.findById(user._id).populate('roleId', 'name key scope').lean();
}
