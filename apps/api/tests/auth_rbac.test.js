import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app.js';
import { setupTestDb, teardownTestDb } from './testDb.js';
import { Role } from '../src/models/Role.model.js';
import { User } from '../src/models/User.model.js';
import { College } from '../src/models/College.model.js';
import { ROLES } from '@edunexus/constants';

let app;
let superAdminToken;
let superAdminRefresh;
let adminToken;
let subAdminToken;
let studentToken;

describe('Phase 2: Authentication, Refresh Token Rotation & RBAC', () => {
  beforeAll(async () => {
    await setupTestDb();
    app = createApp();

    const passwordHash = await bcrypt.hash('Password@123', 8);
    const college = await College.create({
      name: 'EduNexus Institute of Technology',
      code: 'ENIT',
      email: 'info@enit.edu',
      phone: '9876543210',
      address: '100 Tech Park',
      city: 'Bengaluru',
      state: 'Karnataka',
    });

    const roles = await Role.find({}).lean();
    const roleMap = new Map(roles.map((r) => [r.key, r._id]));

    await User.create([
      {
        name: 'Super Admin',
        email: 'super@edunexus.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.SUPER_ADMIN),
        roleKey: ROLES.SUPER_ADMIN,
      },
      {
        name: 'College Admin',
        email: 'admin@edunexus.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.ADMIN),
        roleKey: ROLES.ADMIN,
        collegeId: college._id,
      },
      {
        name: 'Sub Admin',
        email: 'subadmin@edunexus.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.SUB_ADMIN),
        roleKey: ROLES.SUB_ADMIN,
        collegeId: college._id,
      },
      {
        name: 'Student One',
        email: 'student@edunexus.edu',
        passwordHash,
        roleId: roleMap.get(ROLES.STUDENT),
        roleKey: ROLES.STUDENT,
        collegeId: college._id,
      },
    ]);
  }, 60000);

  afterAll(async () => {
    await teardownTestDb();
  });

  it('logs in Super Admin and issues access + refresh tokens', async () => {
    const res = await request(app).post('/api/v1/auth/login').send({
      email: 'super@edunexus.edu',
      password: 'Password@123',
    });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeTruthy();
    expect(res.body.data.refreshToken).toBeTruthy();
    expect(res.body.data.user.roleKey).toBe(ROLES.SUPER_ADMIN);
    superAdminToken = res.body.data.accessToken;
    superAdminRefresh = res.body.data.refreshToken;
  });

  it('rotates refresh token and revokes reused old refresh token', async () => {
    const rotateRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: superAdminRefresh });

    expect(rotateRes.status).toBe(200);
    expect(rotateRes.body.data.refreshToken).not.toBe(superAdminRefresh);

    // Reusing old refresh token must fail
    const reuseRes = await request(app)
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: superAdminRefresh });
    expect(reuseRes.status).toBe(401);
  });

  it('enforces RBAC: Admin cannot create colleges, Super Admin can', async () => {
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'admin@edunexus.edu',
      password: 'Password@123',
    });
    adminToken = adminLogin.body.data.accessToken;

    const denied = await request(app)
      .post('/api/v1/colleges')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        name: 'Another College',
        code: 'ANOT',
        email: 'a@b.com',
        phone: '9999999999',
        address: 'Addr',
        city: 'Pune',
        state: 'MH',
      });
    expect(denied.status).toBe(403);

    const allowed = await request(app)
      .post('/api/v1/colleges')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({
        name: 'EduNexus Science College',
        code: 'ENSC',
        email: 'ensc@edunexus.edu',
        phone: '9988776655',
        address: '45 Science Ave',
        city: 'Hyderabad',
        state: 'Telangana',
      });
    expect(allowed.status).toBe(201);
    expect(allowed.body.data.code).toBe('ENSC');
  });

  it('enforces RBAC: Student and Sub Admin cannot access Role management', async () => {
    const subLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'subadmin@edunexus.edu',
      password: 'Password@123',
    });
    subAdminToken = subLogin.body.data.accessToken;

    const stuLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'student@edunexus.edu',
      password: 'Password@123',
    });
    studentToken = stuLogin.body.data.accessToken;

    const subRes = await request(app)
      .get('/api/v1/rbac/roles')
      .set('Authorization', `Bearer ${subAdminToken}`);
    expect(subRes.status).toBe(403);

    const stuRes = await request(app)
      .get('/api/v1/rbac/users')
      .set('Authorization', `Bearer ${studentToken}`);
    expect(stuRes.status).toBe(403);
  });

  it('locks account after max failed login attempts', async () => {
    for (let i = 0; i < 5; i++) {
      await request(app).post('/api/v1/auth/login').send({
        email: 'student@edunexus.edu',
        password: 'WrongPassword1',
      });
    }
    const lockedRes = await request(app).post('/api/v1/auth/login').send({
      email: 'student@edunexus.edu',
      password: 'Password@123',
    });
    expect(lockedRes.status).toBe(423);
  });
});
