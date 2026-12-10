# EduNexus ERP — Development Seed Credentials

> **Development & Testing Only.** Never use seeded accounts or passwords in production environments.

All seeded accounts share the following development password (stored as a salted bcrypt hash in MongoDB, never in plaintext):

- **Shared Development Password:** `Password@123`
- **College:** EduNexus Institute of Technology (`ENIT`)
- **Academic Years:** `2025-2026`, `2026-2027` (Current)

---

## Core Administrative & System Roles

| Role | Name | Email | Scope & Access |
| --- | --- | --- | --- |
| **Super Admin** | Dr. Vikram Sethi | `superadmin@edunexus.test` | Global system, multi-college, roles/permissions, global theme, audit logs, SaaS integrations |
| **Admin** | Anand Rajagopal | `admin@edunexus.test` | Full EduNexus Institute of Technology access (students, staff, academics, exams, results, fees, reports) |
| **Sub Admin 1** | Meera Subramanian | `subadmin1@edunexus.test` | Assigned Admissions CRM & Certificate approvals only |
| **Sub Admin 2** | Karthik Narayanan | `subadmin2@edunexus.test` | Assigned Library, Transport & Hostel operations only |

---

## Heads of Department (8 HODs)

Each HOD has both a `User` login (`hod`) and a linked `Staff` profile assigned as `Department.hodId`, scoped strictly to their respective department.

| Department | Code | Email |
| --- | --- | --- |
| Computer Science Engineering | `CSE` | `hod.cse@edunexus.test` |
| Information Technology | `IT` | `hod.it@edunexus.test` |
| Electronics & Communication | `ECE` | `hod.ece@edunexus.test` |
| Electrical & Electronics | `EEE` | `hod.eee@edunexus.test` |
| Mechanical Engineering | `MECH` | `hod.mech@edunexus.test` |
| Civil Engineering | `CIVIL` | `hod.civil@edunexus.test` |
| AI & Data Science | `AIDS` | `hod.aids@edunexus.test` |
| Master of Business Admin | `MBA` | `hod.mba@edunexus.test` |

---

## Faculty / Staff (40 Accounts — 5 per Department)

Staff emails follow the deterministic pattern `staff.<dept><01..05>@edunexus.test` where `<dept>` is lowercase (`cse`, `it`, `ece`, `eee`, `mech`, `civil`, `aids`, `mba`).

- **Sample CSE Staff:** `staff.cse01@edunexus.test`, `staff.cse02@edunexus.test`, ..., `staff.cse05@edunexus.test`
- **Sample IT Staff:** `staff.it01@edunexus.test`, ..., `staff.it05@edunexus.test`
- **Sample MBA Staff:** `staff.mba01@edunexus.test`, ..., `staff.mba05@edunexus.test`

---

## Students (120 Accounts — 15 per Department)

Student emails follow the deterministic pattern `student.<dept><01..15>@edunexus.test` where `<dept>` is lowercase (`cse`, `it`, `ece`, `eee`, `mech`, `civil`, `aids`, `mba`).

- **Attendance Tiers Seeded:**
  - Indexes `01–02` per department: `< 75%` attendance (shortage alerts triggered)
  - Indexes `03–06` per department: `75% – 85%` attendance
  - Indexes `07–15` per department: `> 85%` attendance
- **Sample CSE Students:** `student.cse01@edunexus.test` through `student.cse15@edunexus.test`
- **Sample IT Students:** `student.it01@edunexus.test` through `student.it15@edunexus.test`
- **Sample MBA Students:** `student.mba01@edunexus.test` through `student.mba15@edunexus.test`

---

## Parent Portal (8 Accounts — 1 per Department)

Parent emails follow `parent.<dept>01@edunexus.test`. Verified parent-student links restrict each parent strictly to their linked child(ren).

- **Multi-child verified parent:** `parent.cse01@edunexus.test` (linked to `student.cse01@edunexus.test` & `student.cse02@edunexus.test`)
- **Other department parents:** `parent.it01@edunexus.test`, `parent.ece01@edunexus.test`, `parent.eee01@edunexus.test`, `parent.mech01@edunexus.test`, `parent.civil01@edunexus.test`, `parent.aids01@edunexus.test`, `parent.mba01@edunexus.test`

---

## Seed & Verification Commands

```bash
# Run idempotent enterprise seed
npm run seed

# Verify database counts & relationship integrity
npm run verify-seed

# Development-only explicit reset (blocked in production)
npm run seed -- --reset --confirm-reset
```
