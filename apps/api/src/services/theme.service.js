import { ACTIONS, DEFAULT_THEME_CONFIG, MODULES, ROLES, THEME_PRESETS } from '@edunexus/constants';
import { ThemeSettings } from '../models/ThemeSettings.model.js';
import { logAudit } from './audit.service.js';
import { AppError } from '../utils/appError.js';

function normalizeThemeDoc(doc) {
  if (!doc) return null;
  return {
    _id: doc._id,
    scope: doc.scope,
    presetId: doc.presetId || DEFAULT_THEME_CONFIG.presetId,
    mode: doc.mode || DEFAULT_THEME_CONFIG.mode,
    colors: {
      ...DEFAULT_THEME_CONFIG.colors,
      ...(doc.colors || {}),
    },
    gradient: {
      ...DEFAULT_THEME_CONFIG.gradient,
      ...(doc.gradient || {}),
    },
    glassBlur: doc.glassBlur ?? DEFAULT_THEME_CONFIG.glassBlur,
    borderRadius: doc.borderRadius ?? DEFAULT_THEME_CONFIG.borderRadius,
    allowUserCustomization: doc.allowUserCustomization ?? true,
    customPresets: doc.customPresets || [],
  };
}

export function evaluateThemePermissions(user, collegeThemeDoc = null, globalThemeDoc = null) {
  const roleKey = user?.roleKey;
  const hasSettingsUpdatePerm =
    roleKey === ROLES.SUPER_ADMIN ||
    user?.permissions?.some((p) => p.module === MODULES.SETTINGS && p.action === ACTIONS.UPDATE);

  const allowUserCustomization =
    collegeThemeDoc?.allowUserCustomization ??
    globalThemeDoc?.allowUserCustomization ??
    true;

  const canEditGlobal = roleKey === ROLES.SUPER_ADMIN;
  const canEditCollege =
    [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(roleKey) ||
    (roleKey === ROLES.SUB_ADMIN && hasSettingsUpdatePerm && false);

  let canEditPersonal = true;
  if (roleKey === ROLES.SUB_ADMIN) {
    canEditPersonal = Boolean(hasSettingsUpdatePerm);
  } else if ([ROLES.HOD, ROLES.STAFF, ROLES.STUDENT].includes(roleKey)) {
    canEditPersonal = Boolean(allowUserCustomization);
  }

  return {
    canEditGlobal,
    canEditCollege,
    canEditPersonal,
    allowUserCustomization,
    hasSettingsUpdatePerm,
  };
}

export async function getEffectiveTheme(user) {
  const [globalDoc, collegeDoc, userDoc] = await Promise.all([
    ThemeSettings.findOne({ scope: 'global', collegeId: null, userId: null }).lean(),
    user?.collegeId
      ? ThemeSettings.findOne({ scope: 'college', collegeId: user.collegeId, userId: null }).lean()
      : null,
    user?._id
      ? ThemeSettings.findOne({ scope: 'user', userId: user._id }).lean()
      : null,
  ]);

  const permissions = evaluateThemePermissions(user, collegeDoc, globalDoc);
  const canUsePersonal =
    userDoc &&
    (permissions.allowUserCustomization || [ROLES.SUPER_ADMIN, ROLES.ADMIN].includes(user?.roleKey));

  const effective =
    (canUsePersonal ? normalizeThemeDoc(userDoc) : null) ||
    normalizeThemeDoc(collegeDoc) ||
    normalizeThemeDoc(globalDoc) || {
      ...DEFAULT_THEME_CONFIG,
      scope: 'default',
      customPresets: [],
    };

  return {
    effectiveTheme: effective,
    userTheme: normalizeThemeDoc(userDoc),
    collegeTheme: normalizeThemeDoc(collegeDoc),
    globalTheme: normalizeThemeDoc(globalDoc),
    customPresets: [
      ...(userDoc?.customPresets || []),
      ...(collegeDoc?.customPresets || []),
    ],
    presets: THEME_PRESETS,
    permissions,
  };
}

export async function saveThemeByScope({ scope, user, payload, req = null }) {
  const [globalDoc, collegeDoc] = await Promise.all([
    ThemeSettings.findOne({ scope: 'global', collegeId: null, userId: null }).lean(),
    user?.collegeId
      ? ThemeSettings.findOne({ scope: 'college', collegeId: user.collegeId, userId: null }).lean()
      : null,
  ]);

  const perms = evaluateThemePermissions(user, collegeDoc, globalDoc);

  if (scope === 'global' && !perms.canEditGlobal) {
    throw new AppError('Only Super Admin can configure global default themes', 403, 'FORBIDDEN');
  }
  if (scope === 'college') {
    if (!perms.canEditCollege) {
      throw new AppError('Only Admin or Super Admin can configure college-wide themes', 403, 'FORBIDDEN');
    }
    if (!user.collegeId && !payload.collegeId) {
      throw new AppError('College context required for college theme', 400, 'COLLEGE_REQUIRED');
    }
  }
  if (scope === 'user' && !perms.canEditPersonal) {
    throw new AppError(
      user.roleKey === ROLES.SUB_ADMIN
        ? 'Sub Admin requires settings:update permission to customize appearance'
        : 'Theme customization is locked by college branding policy',
      403,
      'THEME_LOCKED'
    );
  }

  const filter =
    scope === 'global'
      ? { scope: 'global', collegeId: null, userId: null }
      : scope === 'college'
        ? { scope: 'college', collegeId: payload.collegeId || user.collegeId, userId: null }
        : { scope: 'user', collegeId: user.collegeId || null, userId: user._id };

  const updateFields = {
    presetId: payload.presetId,
    mode: payload.mode,
    colors: {
      ...DEFAULT_THEME_CONFIG.colors,
      ...payload.colors,
    },
    gradient: {
      ...DEFAULT_THEME_CONFIG.gradient,
      ...(payload.gradient || {}),
      startColor: payload.gradient?.startColor || payload.colors.primary,
      endColor: payload.gradient?.endColor || payload.colors.secondary,
    },
    glassBlur: payload.glassBlur ?? 16,
    borderRadius: payload.borderRadius ?? 16,
    updatedBy: user._id,
  };

  if ((scope === 'college' || scope === 'global') && typeof payload.allowUserCustomization === 'boolean') {
    updateFields.allowUserCustomization = payload.allowUserCustomization;
  }

  const saved = await ThemeSettings.findOneAndUpdate(filter, { $set: updateFields }, { upsert: true, new: true });

  await logAudit({
    req,
    actor: user,
    action: 'update',
    module: 'settings',
    resourceType: 'ThemeSettings',
    resourceId: saved._id,
    after: { scope, presetId: saved.presetId, mode: saved.mode },
    description: `Updated ${scope} theme (${saved.presetId}, ${saved.mode})`,
  });

  return getEffectiveTheme(user);
}

export async function resetThemeByScope({ scope, user, req = null }) {
  const [globalDoc, collegeDoc] = await Promise.all([
    ThemeSettings.findOne({ scope: 'global', collegeId: null, userId: null }).lean(),
    user?.collegeId
      ? ThemeSettings.findOne({ scope: 'college', collegeId: user.collegeId, userId: null }).lean()
      : null,
  ]);
  const perms = evaluateThemePermissions(user, collegeDoc, globalDoc);

  if (scope === 'global' && !perms.canEditGlobal) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (scope === 'college' && !perms.canEditCollege) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }
  if (scope === 'user' && !perms.canEditPersonal) {
    throw new AppError('Forbidden', 403, 'FORBIDDEN');
  }

  if (scope === 'user') {
    await ThemeSettings.deleteOne({ scope: 'user', userId: user._id });
  } else if (scope === 'college') {
    await ThemeSettings.deleteOne({ scope: 'college', collegeId: user.collegeId, userId: null });
  } else {
    await ThemeSettings.deleteOne({ scope: 'global', collegeId: null, userId: null });
  }

  await logAudit({
    req,
    actor: user,
    action: 'update',
    module: 'settings',
    resourceType: 'ThemeSettings',
    description: `Reset ${scope} theme to inherited default`,
  });

  return getEffectiveTheme(user);
}

export async function saveCustomPreset({ user, payload }) {
  const [globalDoc, collegeDoc] = await Promise.all([
    ThemeSettings.findOne({ scope: 'global', collegeId: null, userId: null }).lean(),
    user?.collegeId
      ? ThemeSettings.findOne({ scope: 'college', collegeId: user.collegeId, userId: null }).lean()
      : null,
  ]);
  const perms = evaluateThemePermissions(user, collegeDoc, globalDoc);
  if (!perms.canEditPersonal) {
    throw new AppError('You do not have permission to save custom themes', 403, 'FORBIDDEN');
  }

  let userDoc = await ThemeSettings.findOne({ scope: 'user', userId: user._id });
  if (!userDoc) {
    userDoc = new ThemeSettings({
      scope: 'user',
      collegeId: user.collegeId || null,
      userId: user._id,
    });
  }

  userDoc.customPresets.push({
    name: payload.name,
    mode: payload.mode,
    colors: {
      ...DEFAULT_THEME_CONFIG.colors,
      ...payload.colors,
    },
    gradient: {
      ...DEFAULT_THEME_CONFIG.gradient,
      ...(payload.gradient || {}),
      startColor: payload.gradient?.startColor || payload.colors.primary,
      endColor: payload.gradient?.endColor || payload.colors.secondary,
    },
    glassBlur: payload.glassBlur ?? 16,
    borderRadius: payload.borderRadius ?? 16,
  });

  await userDoc.save();
  return getEffectiveTheme(user);
}

export async function deleteCustomPreset({ user, presetId }) {
  const userDoc = await ThemeSettings.findOne({ scope: 'user', userId: user._id });
  if (!userDoc) throw new AppError('Custom preset not found', 404, 'NOT_FOUND');

  userDoc.customPresets = userDoc.customPresets.filter((p) => String(p._id) !== String(presetId));
  await userDoc.save();
  return getEffectiveTheme(user);
}
