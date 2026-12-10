import { Router } from 'express';
import { ROLES } from '@edunexus/constants';
import { customThemePresetSchema, themeSettingsSchema } from '@edunexus/validators';
import {
  deleteCustomPresetController,
  getEffectiveThemeController,
  resetThemeController,
  saveCustomPresetController,
  updateCollegeThemeController,
  updateGlobalThemeController,
  updateUserThemeController,
} from '../controllers/theme.controller.js';
import { authenticate, requireRoles } from '../middlewares/auth.js';
import { validate } from '../middlewares/validate.js';

const router = Router();
router.use(authenticate);

router.get('/effective', getEffectiveThemeController);
router.put('/user', validate(themeSettingsSchema), updateUserThemeController);
router.put(
  '/college',
  requireRoles(ROLES.SUPER_ADMIN, ROLES.ADMIN),
  validate(themeSettingsSchema),
  updateCollegeThemeController
);
router.put(
  '/global',
  requireRoles(ROLES.SUPER_ADMIN),
  validate(themeSettingsSchema),
  updateGlobalThemeController
);
router.post('/reset', resetThemeController);
router.post('/custom-presets', validate(customThemePresetSchema), saveCustomPresetController);
router.delete('/custom-presets/:presetId', deleteCustomPresetController);

export default router;
