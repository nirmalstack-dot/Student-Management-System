import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { setupTestDb, teardownTestDb } from './testDb.js';
import { seedDatabase } from '../src/scripts/seed.js';

let app;
let tokens = {};
let ctx = {};

describe('Expanded Enterprise Modules (Modules 1-16) & Security Validation', () => {
  beforeAll(async () => {
    await setupTestDb();
    await seedDatabase({ skipConnect: true });
    app = createApp();

    const accounts = [
      ['superAdmin', 'superadmin@edunexus.test'],
      ['admin', 'admin@edunexus.test'],
      ['hod', 'hod.cse@edunexus.test'],
      ['staff', 'staff.cse01@edunexus.test'],
      ['student', 'student.cse01@edunexus.test'],
      ['parent', 'parent.cse01@edunexus.test'],
    ];

    for (const [k, email] of accounts) {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email, password: 'Password@123' });
      expect(res.status).toBe(200);
      tokens[k] = res.body.data.accessToken;
    }

    const [depts, courses, years, secs, subs, students, staff] = await Promise.all([
      request(app).get('/api/v1/academics/departments').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/courses').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/years').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/sections').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/academics/subjects').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/students?limit=200').set('Authorization', `Bearer ${tokens.admin}`),
      request(app).get('/api/v1/staff?limit=100').set('Authorization', `Bearer ${tokens.admin}`),
    ]);

    ctx.deptId = depts.body.data.find((d) => d.code === 'CSE')._id;
    ctx.courseId = courses.body.data.find((c) => c.code === 'BTCSE')._id;
    ctx.yearId = years.body.data[0]._id;
    ctx.sectionId = secs.body.data.find((s) => s.name === 'CSE-A')._id;
    ctx.subjectId = subs.body.data.find((s) => s.code === 'CS301')._id;
    ctx.student1 = students.body.data.find((s) => s.email === 'student.cse01@edunexus.test');
    ctx.student2 = students.body.data.find((s) => s.email === 'student.it01@edunexus.test');
    ctx.staff1 = staff.body.data.find((s) => s.email === 'staff.cse01@edunexus.test');
  }, 60000);

  afterAll(async () => {
    await teardownTestDb();
  });

  it('Module 1: Admission CRM enquiry -> verification -> merit list -> confirmed student', async () => {
    const createRes = await request(app)
      .post('/api/v1/admissions')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        applicantName: 'Tanvi Kulkarni',
        email: 'tanvi.k@example.edu',
        phone: '9876511122',
        dateOfBirth: '2007-02-14',
        departmentId: ctx.deptId,
        courseId: ctx.courseId,
        academicYearId: ctx.yearId,
        qualifyingPercentage: 95,
        entranceScore: 90,
        guardianName: 'Prakash Kulkarni',
        guardianPhone: '9876511100',
      });
    expect(createRes.status).toBe(201);
    const appId = createRes.body.data._id;

    const verifyRes = await request(app)
      .patch(`/api/v1/admissions/${appId}/stage`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ stage: 'merit_listed', documentVerified: true });
    expect(verifyRes.status).toBe(200);

    const confirmRes = await request(app)
      .post(`/api/v1/admissions/${appId}/confirm`)
      .set('Authorization', `Bearer ${tokens.admin}`);
    expect(confirmRes.status).toBe(201);
    expect(confirmRes.body.data.student.admissionNumber).toMatch(/^ADM/);
  });

  it('Module 4: Parent Portal enforces verified child isolation and supports meeting booking', async () => {
    const childrenRes = await request(app)
      .get('/api/v1/parent/children')
      .set('Authorization', `Bearer ${tokens.parent}`);
    expect(childrenRes.status).toBe(200);
    expect(childrenRes.body.data.children.length).toBeGreaterThanOrEqual(1);
    expect(childrenRes.body.data.children.some((c) => c.student._id === ctx.student1._id)).toBe(true);

    // Allowed linked child
    const okChild = await request(app)
      .get(`/api/v1/parent/children/${ctx.student1._id}/overview`)
      .set('Authorization', `Bearer ${tokens.parent}`);
    expect(okChild.status).toBe(200);

    // Unlinked student2 MUST be forbidden
    const forbiddenChild = await request(app)
      .get(`/api/v1/parent/children/${ctx.student2._id}/overview`)
      .set('Authorization', `Bearer ${tokens.parent}`);
    expect(forbiddenChild.status).toBe(403);

    // Book meeting
    const meetRes = await request(app)
      .post('/api/v1/parent/meetings')
      .set('Authorization', `Bearer ${tokens.parent}`)
      .send({
        studentId: ctx.student1._id,
        staffId: ctx.staff1._id,
        scheduledAt: new Date(Date.now() + 86400000).toISOString(),
        topic: 'Mid-semester progress review',
      });
    expect(meetRes.status).toBe(201);
  });

  it('Module 2, 3 & 5: Smart Attendance QR, Biometric, AI Insights & Comm Center', async () => {
    const qrRes = await request(app)
      .post('/api/v1/smart-attendance/qr-sessions')
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({
        departmentId: ctx.deptId,
        courseId: ctx.courseId,
        sectionId: ctx.sectionId,
        subjectId: ctx.subjectId,
        periodNumber: 3,
      });
    expect(qrRes.status).toBe(201);
    const token = qrRes.body.data.token;

    const checkin = await request(app)
      .post('/api/v1/smart-attendance/qr-checkin')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({ token });
    expect(checkin.status).toBe(201);

    const insightsRes = await request(app)
      .get('/api/v1/ai-insights')
      .set('Authorization', `Bearer ${tokens.hod}`);
    expect(insightsRes.status).toBe(200);
    expect(insightsRes.body.data.advisoryDisclaimer).toContain('advisory');

    const reviewRes = await request(app)
      .post(`/api/v1/ai-insights/${ctx.student1._id}/review`)
      .set('Authorization', `Bearer ${tokens.staff}`)
      .send({ reviewStatus: 'intervention_planned', actionPlan: 'Weekly advisor check-in' });
    expect(reviewRes.status).toBe(200);

    const dispatchRes = await request(app)
      .post('/api/v1/communication/dispatch')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({
        title: 'Exam Hall Ticket Notice',
        body: 'Download hall tickets before Friday.',
        channels: ['in_app', 'email', 'whatsapp'],
      });
    expect(dispatchRes.status).toBe(201);
  });

  it('Module 6, 7, 8, 9 & 10: Library, Hostel, Transport GPS, Placement & Online Exam security', async () => {
    // Transport GPS update
    const trList = await request(app).get('/api/v1/campus/transport').set('Authorization', `Bearer ${tokens.admin}`);
    const routeId = trList.body.data[0]._id;
    const gpsRes = await request(app)
      .patch(`/api/v1/campus/transport/${routeId}/gps`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ latitude: 12.98, longitude: 77.6, speedKmph: 40, currentStop: 'Silk Board' });
    expect(gpsRes.status).toBe(200);
    expect(gpsRes.body.data.gpsTelemetry.currentStop).toBe('Silk Board');

    // Hostel outpass
    const outpassRes = await request(app)
      .post('/api/v1/campus/hostel/outpass')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({
        reason: 'Family function',
        destination: 'Mysuru',
        outDate: new Date().toISOString(),
        returnDate: new Date(Date.now() + 86400000).toISOString(),
      });
    expect(outpassRes.status).toBe(201);

    // Placement apply -> select -> offer PDF
    const plRes = await request(app).get('/api/v1/placements/overview').set('Authorization', `Bearer ${tokens.student}`);
    const jobId = plRes.body.data.jobs[0]._id;
    const applyRes = await request(app)
      .post(`/api/v1/placements/jobs/${jobId}/apply`)
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(applyRes.status).toBe(201);

    const selectRes = await request(app)
      .patch(`/api/v1/placements/applications/${applyRes.body.data._id}`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'selected' });
    expect(selectRes.status).toBe(200);
    expect(selectRes.body.data.offerLetterNumber).toMatch(/^OFR-/);

    // Online exam: student cannot read raw question bank, start strips correctAnswer, submit auto-grades
    const bankDenied = await request(app)
      .get('/api/v1/online-exams/questions')
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(bankDenied.status).toBe(403);

    const examsRes = await request(app).get('/api/v1/online-exams').set('Authorization', `Bearer ${tokens.student}`);
    const examId = examsRes.body.data[0]._id;
    const startRes = await request(app)
      .post(`/api/v1/online-exams/${examId}/start`)
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.questions[0].correctAnswer).toBeUndefined();

    const mcqQuestion = startRes.body.data.questions.find((q) => q.type === 'mcq');
    expect(mcqQuestion).toBeTruthy();

    const submitRes = await request(app)
      .post(`/api/v1/online-exams/attempts/${startRes.body.data.attempt._id}/submit`)
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({
        answers: [{ questionId: mcqQuestion._id, answerText: 'Option A (Optimal)' }],
      });
    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.autoScore).toBe(5);
  });

  it('Module 11, 12, 13, 14, 15 & 16: Certificates, Anonymous Grievance, Portfolio, SaaS & RBAC AI Assistant', async () => {
    // Certificate issue + QR verification
    const certs = await request(app).get('/api/v1/campus/certificates').set('Authorization', `Bearer ${tokens.admin}`);
    const pendingCert = certs.body.data.find((c) => c.status === 'pending') || certs.body.data[0];
    const issueRes = await request(app)
      .patch(`/api/v1/campus/certificates/${pendingCert._id}/issue`)
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ status: 'issued' });
    expect(issueRes.status).toBe(200);
    const certNum = issueRes.body.data.certificateNumber;

    const verRes = await request(app)
      .get(`/api/v1/campus/certificates/verify/${certNum}`)
      .set('Authorization', `Bearer ${tokens.student}`);
    expect(verRes.status).toBe(200);

    // Anonymous Grievance hides student name from admin
    const grvList = await request(app).get('/api/v1/grievances').set('Authorization', `Bearer ${tokens.admin}`);
    const anonGrievance = grvList.body.data.find((g) => g.isAnonymous);
    expect(anonGrievance).toBeTruthy();
    expect(anonGrievance.submittedByName).toBe('Anonymous Student');

    // Portfolio upsert
    const portRes = await request(app)
      .put('/api/v1/portfolio')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({ headline: 'AI & Systems Engineer', skills: ['React', 'Node.js', 'Go'] });
    expect(portRes.status).toBe(200);

    // Campus Ops
    const opsRes = await request(app).get('/api/v1/operations/overview').set('Authorization', `Bearer ${tokens.admin}`);
    expect(opsRes.status).toBe(200);
    expect(opsRes.body.data.labs.length).toBeGreaterThan(0);

    // SaaS Integration Key & Backup
    const keyRes = await request(app)
      .post('/api/v1/saas/integrations')
      .set('Authorization', `Bearer ${tokens.superAdmin}`)
      .send({ name: 'LMS Sync' });
    expect(keyRes.status).toBe(201);
    expect(keyRes.body.data.apiKey).toMatch(/^ednx_live_/);

    // RBAC AI Assistant: Admin succeeds, Student denied institution-wide fee query
    const adminAi = await request(app)
      .post('/api/v1/ai-assistant/query')
      .set('Authorization', `Bearer ${tokens.admin}`)
      .send({ prompt: 'Show pending fee students' });
    expect(adminAi.status).toBe(200);
    expect(adminAi.body.data.denied).toBeUndefined();

    const studentAiDenied = await request(app)
      .post('/api/v1/ai-assistant/query')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({ prompt: 'Show pending fee students' });
    expect(studentAiDenied.status).toBe(200);
    expect(studentAiDenied.body.data.denied).toBe(true);

    const studentAiAllowed = await request(app)
      .post('/api/v1/ai-assistant/query')
      .set('Authorization', `Bearer ${tokens.student}`)
      .send({ prompt: 'Show my attendance' });
    expect(studentAiAllowed.status).toBe(200);
    expect(studentAiAllowed.body.data.answer).toContain('attendance');
  });
});
