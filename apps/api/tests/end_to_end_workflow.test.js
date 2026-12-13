import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setupTestDb, teardownTestDb } from './testDb.js';
import { seedDatabase } from '../src/scripts/seed.js';

let app;
let tokens = {};
let ids = {};

describe('Phase 3-13: Full End-to-End Business Workflow & RBAC Isolation', () => {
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
      expect(res.status).toBe(200);
      tokens[key] = res.body.data.accessToken;
    }
  }, 60000);

  afterAll(async () => {
    await teardownTestDb();
  });

  it('returns real aggregated KPIs for every role dashboard', async () => {
    for (const key of ['superAdmin', 'admin', 'subAdmin', 'hod', 'staff', 'student']) {
      const res = await request(app)
        .get('/api/v1/dashboard/stats')
        .set('Authorization', `Bearer ${tokens[key]}`);
      expect(res.status).toBe(200);
      expect(res.body.data.kpis).toBeTruthy();
    }
  });

  it('enforces student data ownership: student sees only own student record and own results', async () => {
    const listRes = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.length).toBe(1);
    expect(listRes.body.data[0].email).toBe('student.cse01@edunexus.test');
    ids.student1Id = listRes.body.data[0]._id;

    // Admin sees all 120 seeded students
    const adminList = await request(app)
      .get('/api/v1/students?limit=200')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.length).toBe(120);
    const otherStudent = adminList.body.data.find((s) => s.email === 'student.cse02@edunexus.test');

    // Student1 trying to access Student2 profile must fail with 403
    const crossRead = await request(app)
      .get(`/api/v1/students/${otherStudent._id}`)
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(crossRead.status).toBe(403);
  });

  it('completes academic setup, student admission, attendance marking & audit update', async () => {
    const [deptRes, courseRes, yearRes, secRes, subRes] = await Promise.all([
      request(app).get('/api/v1/academics/departments').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/courses').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/years').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/sections').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/subjects').set('Authorization', `Bearer ${tokens.admin}`),
    ]);

    ids.deptId = deptRes.body.data.find((d) => d.code === 'CSE')._id;
    ids.otherDeptId = deptRes.body.data.find((d) => d.code !== 'CSE')._id;
    ids.courseId = courseRes.body.data.find((c) => c.code === 'BTCSE')._id;
    ids.yearId = yearRes.body.data[0]._id;
    ids.sectionId = secRes.body.data.find((s) => s.name === 'CSE-A')._id;
    ids.subjectId = subRes.body.data.find((s) => s.code === 'CS301')._id;

    // Admit new student
    const admitRes = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        name: 'Vikram Aditya',
        email: 'vikram.new@edunexus.edu',
        phone: '9876501234',
        gender: 'male',
        dateOfBirth: '2005-08-20',
        departmentId: ids.deptId,
        courseId: ids.courseId,
        academicYearId: ids.yearId,
        sectionId: ids.sectionId,
        semesterNumber: 3,
        guardian: { name: 'Rajesh', relation: 'Father', phone: '9876509999' },
        address: { street: 'MG Road', city: 'Bengaluru', state: 'KA', postalCode: '560001' },
      });
    expect(admitRes.status).toBe(201);
    expect(admitRes.body.data.admissionNumber).toMatch(/^ADM/);
    ids.newStudentId = admitRes.body.data._id;

    // Staff marks bulk attendance
    const attRes = await request(app)
      .post('/api/v1/attendance/bulk')
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({
        date: '2026-12-10',
        departmentId: ids.deptId,
        courseId: ids.courseId,
        sectionId: ids.sectionId,
        subjectId: ids.subjectId,
        periodNumber: 2,
        records: [{ studentId: ids.newStudentId, status: 'absent' }],
      });
    expect(attRes.status).toBe(201);

    // Fetch attendance record and edit with audit history
    const listAtt = await request(app)
      .get('/api/v1/attendance')
      .set('Authorization', `Bearer ${tokens.staff}`)
      .query({ studentId: ids.newStudentId });
    const attId = listAtt.body.data[0]._id;

    const editAtt = await request(app)
      .put(`/api/v1/attendance/${attId}`)
      .set('Authorization', `Bearer ${tokens.hod}`)
      .send({ status: 'on_duty', reason: 'Hackathon participation' });
    expect(editAtt.status).toBe(200);
    expect(editAtt.body.data.auditHistory.length).toBe(1);
    expect(editAtt.body.data.auditHistory[0].previousStatus).toBe('absent');
  });

  it('executes full examination -> staff marks -> HOD verification -> admin publish results', async () => {
    const examRes = await request(app)
      .post('/api/v1/examinations')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        name: 'End Semester Winter 2026',
        code: 'ESE-WIN-2026',
        type: 'semester',
        academicYearId: ids.yearId,
        departmentId: ids.deptId,
        courseId: ids.courseId,
        semesterNumber: 3,
        startDate: '2026-12-15',
        endDate: '2026-12-28',
      });
    expect(examRes.status).toBe(201);
    const examId = examRes.body.data._id;

    // Staff enters marks
    const marksRes = await request(app)
      .post('/api/v1/marks')
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({
        examinationId: examId,
        subjectId: ids.subjectId,
        entries: [{ studentId: ids.student1Id, internalMarks: 28, externalMarks: 65 }],
      });
    expect(marksRes.status).toBe(201);
    const markId = marksRes.body.data[0]._id;

    // Student cannot verify or publish marks
    const stuVerify = await request(app)
      .post('/api/v1/marks/verify')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({ markIds: [markId], decision: 'approve' });
    expect(stuVerify.status).toBe(403);

    // HOD verifies marks
    const hodVerify = await request(app)
      .post('/api/v1/marks/verify')
      .set('Authorization', `Bearer ${tokens.hod}`)
      .send({ markIds: [markId], decision: 'approve' });
    expect(hodVerify.status).toBe(200);

    // Admin publishes results
    const pubRes = await request(app)
      .post('/api/v1/results/publish')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ examinationId: examId });
    expect(pubRes.status).toBe(200);
    expect(pubRes.body.data[0].isPublished).toBe(true);
    expect(pubRes.body.data[0].sgpa).toBeGreaterThan(0);
  });

  it('detects timetable conflicts across room, staff, and section', async () => {
    const ttList = await request(app)
      .get('/api/v1/timetable')
      .query({ sectionId: ids.sectionId })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(ttList.status).toBe(200);
    const slot = ttList.body.data[0];
    expect(slot).toBeTruthy();

    const conflictRes = await request(app)
      .post('/api/v1/timetable')
      .set('Authorization', `Bearer ${tokens.hod}`)
      .send({
        academicYearId: ids.yearId,
        departmentId: ids.deptId,
        courseId: ids.courseId,
        semesterNumber: slot.semesterNumber || 3,
        sectionId: ids.sectionId,
        dayOfWeek: slot.dayOfWeek,
        periodNumber: slot.periodNumber,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subjectId: slot.subjectId?._id || ids.subjectId,
        staffId: slot.staffId?._id || slot.staffId,
        room: slot.room,
      });
    expect(conflictRes.status).toBe(409);

    // Supports paginated, filtered, sorted timetable table queries
    const pagedRes = await request(app)
      .get('/api/v1/timetable')
      .query({ page: 1, limit: 15, departmentId: ids.deptId, sortBy: 'dayOfWeek', sortOrder: 'asc' })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(pagedRes.status).toBe(200);
    expect(pagedRes.body.data.length).toBe(15);
    expect(pagedRes.body.meta.total).toBeGreaterThan(15);
    expect(pagedRes.body.meta.totalPages).toBeGreaterThan(1);
    expect(pagedRes.body.data[0].dayOfWeek).toBe('Monday');

    const searchRes = await request(app)
      .get('/api/v1/timetable')
      .query({ page: 1, limit: 15, search: 'CS301', dayOfWeek: 'Monday' })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.length).toBeGreaterThan(0);
    expect(searchRes.body.data.every((s) => s.dayOfWeek === 'Monday')).toBe(true);
  });

  it('records fee payment and exports CSV, Excel, and PDF reports', async () => {
    const duesRes = await request(app)
      .get('/api/v1/fees/payments')
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(duesRes.status).toBe(200);
    const ledgerItem = duesRes.body.data.duesLedger.find((d) => d.pendingAmount > 0);
    expect(ledgerItem).toBeTruthy();

    const payRes = await request(app)
      .post('/api/v1/fees/payments')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        studentId: ledgerItem.studentId,
        feeStructureId: ledgerItem.feeStructureId,
        amountPaid: 10000,
        paymentMethod: 'card',
      });
    expect(payRes.status).toBe(201);
    expect(payRes.body.data.receiptNumber).toMatch(/^RCP/);

    for (const fmt of ['csv', 'excel', 'pdf']) {
      const exp = await request(app)
        .get('/api/v1/reports/export')
        .query({ type: 'students', format: fmt })
        .set('Authorization', `Bearer ${tokens.admin}`);
      expect(exp.status).toBe(200);
    }
  });

  it('supports common date range, search, asc/desc sorting, health check & archive CRUD', async () => {
    const health = await request(app).get('/api/v1/health');
    expect(health.status).toBe(200);
    expect(health.body.data.database).toBe('connected');

    // Asc vs Desc sorting on students
    const ascStudents = await request(app)
      .get('/api/v1/students')
      .query({ page: 1, limit: 5, sortBy: 'name', sortOrder: 'asc' })
      .set('Authorization', `Bearer ${tokens.admin}`);
    const descStudents = await request(app)
      .get('/api/v1/students')
      .query({ page: 1, limit: 5, sortBy: 'name', sortOrder: 'desc' })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(ascStudents.status).toBe(200);
    expect(descStudents.status).toBe(200);
    expect(ascStudents.body.data[0].name <= descStudents.body.data[0].name).toBe(true);

    // Date filter + search on attendance & audit logs
    const today = new Date().toISOString().slice(0, 10);
    const attFiltered = await request(app)
      .get('/api/v1/attendance')
      .query({ startDate: '2026-01-01', endDate: '2026-12-31', sortBy: 'date', sortOrder: 'asc', limit: 10 })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(attFiltered.status).toBe(200);
    expect(attFiltered.body.data.length).toBeGreaterThan(0);

    const logsFiltered = await request(app)
      .get('/api/v1/rbac/audit-logs')
      .query({ startDate: today, endDate: today, sortBy: 'createdAt', sortOrder: 'desc', limit: 10 })
      .set('Authorization', `Bearer ${tokens.superAdmin}`);
    expect(logsFiltered.status).toBe(200);

    // Payments search + date filter + asc sort
    const paySearch = await request(app)
      .get('/api/v1/fees/payments')
      .query({ search: 'RCP', sortBy: 'amountPaid', sortOrder: 'asc', limit: 10 })
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(paySearch.status).toBe(200);
    expect(paySearch.body.data.payments.length).toBeGreaterThan(0);

    // Safe student archive CRUD
    const delRes = await request(app)
      .delete(`/api/v1/students/${ids.newStudentId}`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body.data.status).toBe('dropped');
  });
});
