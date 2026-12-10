import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { runEnterpriseSeed } from '../src/database/seeds/index.js';
import { verifyDatabaseIntegrity } from '../src/database/seeds/verifySeed.js';
import { setupTestDb, teardownTestDb } from './testDb.js';

let app;
let seedReport;

describe('Enterprise Seed Data System & Database Integrity', () => {
  beforeAll(async () => {
    await setupTestDb();
    seedReport = await runEnterpriseSeed({ skipConnect: true });
    app = createApp();
  }, 90000);

  afterAll(async () => {
    await teardownTestDb();
  });

  it('populates complete interconnected counts across all ERP modules with zero integrity issues', async () => {
    expect(seedReport.issues).toEqual([]);
    expect(seedReport.counts.colleges).toBe(1);
    expect(seedReport.counts.academicYears).toBe(2);
    expect(seedReport.counts.departments).toBe(8);
    expect(seedReport.counts.staff).toBe(48); // 8 HODs + 40 Staff
    expect(seedReport.counts.students).toBe(120);
    expect(seedReport.counts.subjects).toBe(48);
    expect(seedReport.counts.events).toBe(20);
    expect(seedReport.counts.libraryBooks).toBeGreaterThanOrEqual(100);
    expect(seedReport.counts.notifications).toBeGreaterThanOrEqual(50);
    expect(seedReport.counts.assignments).toBeGreaterThanOrEqual(30);
    expect(seedReport.counts.placementCompanies).toBeGreaterThanOrEqual(10);
    expect(seedReport.counts.hostelRooms).toBeGreaterThanOrEqual(8);
    expect(seedReport.counts.transportRoutes).toBeGreaterThanOrEqual(5);

    // Re-running enterprise seed is idempotent
    const secondReport = await runEnterpriseSeed({ skipConnect: true });
    expect(secondReport.issues).toEqual([]);
    expect(secondReport.counts.students).toBe(120);

    const verify = await verifyDatabaseIntegrity({ skipConnect: true });
    expect(verify.issues).toEqual([]);
  });

  it('blocks unconfirmed destructive reset and exposes dev sample accounts via API', async () => {
    await expect(runEnterpriseSeed({ skipConnect: true, reset: true, confirmReset: false })).rejects.toThrow(
      /confirm-reset/i
    );

    const devRes = await request(app).get('/api/v1/auth/dev-accounts');
    expect(devRes.status).toBe(200);
    expect(devRes.body.data.length).toBe(7);
    expect(devRes.body.data.map((a) => a.email)).toContain('student.cse01@edunexus.test');
  });
});
