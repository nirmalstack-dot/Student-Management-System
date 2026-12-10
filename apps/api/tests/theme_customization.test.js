import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { THEME_PRESETS } from '@edunexus/constants';
import { createApp } from '../src/app.js';
import { setupTestDb, teardownTestDb } from './testDb.js';
import { seedDatabase } from '../src/scripts/seed.js';
import { Permission } from '../src/models/Permission.model.js';
import { User } from '../src/models/User.model.js';

let app;
let tokens = {};

describe('Dynamic Theme Customization: 8 Presets, Persistence & RBAC', () => {
  beforeAll(async () => {
    await setupTestDb();
    await seedDatabase({ skipConnect: true });
    app = createApp();

    const accounts = [
      ['superAdmin', 'superadmin@edunexus.test'],
      ['admin', 'admin@edunexus.test'],
      ['subAdmin', 'subadmin1@edunexus.test'],
      ['hod', 'hod.cse@edunexus.test'],
      ['staff', 'staff.cse01@edunexus.test'],
      ['student', 'student.cse01@edunexus.test'],
    ];

    for (const [key, email] of accounts) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password@123' });
      tokens[key] = res.body.data.accessToken;
    }
  }, 60000);

  afterAll(async () => {
    await teardownTestDb();
  });

  it('enforces global & college RBAC boundaries', async () => {
    const preset = THEME_PRESETS[1];
    const payload = {
      presetId: preset.id,
      mode: 'dark',
      colors: preset.dark,
      glassBlur: preset.glassBlur,
      borderRadius: preset.borderRadius,
    };

    // Admin cannot update global theme
    const adminGlobal = await request(app)
      .put('/api/v1/themes/global')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send(payload);
    expect(adminGlobal.status).toBe(403);

    // Super Admin can update global theme
    const superGlobal = await request(app)
      .put('/api/v1/themes/global')
      .set('Authorization', `Bearer ${tokens.superAdmin}`)
      .send(payload);
    expect(superGlobal.status).toBe(200);
    expect(superGlobal.body.data.globalTheme.presetId).toBe(preset.id);

    // HOD, Staff, Student cannot update college theme
    for (const role of ['hod', 'staff', 'student']) {
      const denied = await request(app)
        .put('/api/v1/themes/college')
        .set('Authorization', `Bearer ${tokens[role]}`)
        .send(payload);
      expect(denied.status).toBe(403);
    }

    // Admin can update college-wide theme
    const adminCollege = await request(app)
      .put('/api/v1/themes/college')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ ...payload, allowUserCustomization: true });
    expect(adminCollege.status).toBe(200);
    expect(adminCollege.body.data.collegeTheme.presetId).toBe(preset.id);
  });

  it('restricts Sub Admin unless settings:update permission is granted', async () => {
    const preset = THEME_PRESETS[2];
    const payload = {
      presetId: preset.id,
      mode: 'light',
      colors: preset.light,
      glassBlur: preset.glassBlur,
      borderRadius: preset.borderRadius,
    };

    // Sub Admin lacks settings:update by default
    const denied = await request(app)
      .put('/api/v1/themes/user')
      .set('Authorization', `Bearer ${tokens.subAdmin}`)
      .send(payload);
    expect(denied.status).toBe(403);

    // Grant settings:update to Sub Admin
    const perm = await Permission.findOne({ code: 'settings:update' }).lean();
    await User.findOneAndUpdate(
      { email: 'subadmin1@edunexus.test' },
      { $addToSet: { extraPermissionIds: perm._id } }
    );

    const allowed = await request(app)
      .put('/api/v1/themes/user')
      .set('Authorization', `Bearer ${tokens.subAdmin}`)
      .send(payload);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.effectiveTheme.presetId).toBe(preset.id);
  });

  it('persists and verifies all 8 theme presets across HOD, Staff, Student, and Admin', async () => {
    const roles = ['admin', 'hod', 'staff', 'student'];
    for (let i = 0; i < THEME_PRESETS.length; i++) {
      const preset = THEME_PRESETS[i];
      const role = roles[i % roles.length];
      const mode = i % 2 === 0 ? 'dark' : 'light';
      const colors = mode === 'light' ? preset.light : preset.dark;

      const saveRes = await request(app)
        .put('/api/v1/themes/user')
        .set('Authorization', `Bearer ${tokens[role]}`)
        .send({
          presetId: preset.id,
          mode,
          colors,
          gradient: { enabled: true, angle: 120, startColor: colors.primary, endColor: colors.secondary },
          glassBlur: preset.glassBlur,
          borderRadius: preset.borderRadius,
        });

      expect(saveRes.status).toBe(200);
      expect(saveRes.body.data.effectiveTheme.presetId).toBe(preset.id);
      expect(saveRes.body.data.effectiveTheme.colors.primary).toBe(colors.primary);

      const getRes = await request(app)
        .get('/api/v1/themes/effective')
        .set('Authorization', `Bearer ${tokens[role]}`);
      expect(getRes.status).toBe(200);
      expect(getRes.body.data.effectiveTheme.presetId).toBe(preset.id);
    }
  });

  it('supports saving/deleting custom presets, resetting, and college branding lock', async () => {
    const customSave = await request(app)
      .post('/api/v1/themes/custom-presets')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({
        name: 'My Study Neon',
        mode: 'dark',
        colors: THEME_PRESETS[0].dark,
      });
    expect(customSave.status).toBe(201);
    const savedPresetId = customSave.body.data.customPresets[0]._id;

    const customDel = await request(app)
      .delete(`/api/v1/themes/custom-presets/${savedPresetId}`)
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(customDel.status).toBe(200);
    expect(customDel.body.data.customPresets.length).toBe(0);

    // Admin locks user customization at college level
    const lockRes = await request(app)
      .put('/api/v1/themes/college')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        presetId: THEME_PRESETS[3].id,
        mode: 'dark',
        colors: THEME_PRESETS[3].dark,
        allowUserCustomization: false,
      });
    expect(lockRes.status).toBe(200);

    // Student cannot override when locked
    const lockedAttempt = await request(app)
      .put('/api/v1/themes/user')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({
        presetId: THEME_PRESETS[4].id,
        mode: 'dark',
        colors: THEME_PRESETS[4].dark,
      });
    expect(lockedAttempt.status).toBe(403);

    // Student receives college-locked theme
    const eff = await request(app)
      .get('/api/v1/themes/effective')
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(eff.body.data.effectiveTheme.presetId).toBe(THEME_PRESETS[3].id);
  });
});
