import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { ROLES, SCOPES } from '@edunexus/constants';
import { env } from '../config/env.js';
import { User } from '../models/User.model.js';
import { resolveUserPermissions } from '../services/rbac.service.js';
import { logAudit } from '../services/audit.service.js';
import { AppError } from '../utils/appError.js';
import { asyncHandler } from '../utils/apiResponse.js';

export const authenticate = asyncHandler(async (req, _res, next) => {
  let token = null;
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.slice(7).trim();
  } else if (req.cookies?.edunexus_access_token) {
    token = req.cookies.edunexus_access_token;
  }

  if (!token) {
    throw new AppError('Authentication required', 401, 'AUTH_REQUIRED');
  }

  const decoded = jwt.verify(token, env.jwtAccessSecret);
  const user = await User.findById(decoded.sub).populate('roleId', 'name key scope isActive');

  if (!user || !user.isActive) {
    throw new AppError('Account is inactive or not found', 401, 'USER_INACTIVE');
  }

  if (user.roleId && !user.roleId.isActive) {
    throw new AppError('Assigned role is disabled', 403, 'ROLE_DISABLED');
  }

  if (user.passwordChangedAt && decoded.iat) {
    const changedSec = Math.floor(user.passwordChangedAt.getTime() / 1000);
    if (decoded.iat < changedSec) {
      throw new AppError('Session invalidated due to password change', 401, 'TOKEN_STALE');
    }
  }

  const permissions = await resolveUserPermissions(user);

  let studentProfile = null;
  let staffProfile = null;
  let parentProfile = null;
  if (user.roleKey === ROLES.STUDENT && mongoose.models.Student) {
    studentProfile = await mongoose.models.Student.findOne({ userId: user._id })
      .select('_id departmentId courseId sectionId semesterId academicYearId admissionNumber')
      .lean();
  } else if (
    [ROLES.STAFF, ROLES.HOD].includes(user.roleKey) &&
    mongoose.models.Staff
  ) {
    staffProfile = await mongoose.models.Staff.findOne({ userId: user._id })
      .select('_id departmentId assignedSubjectIds assignedSectionIds employeeCode')
      .lean();
  } else if (user.roleKey === ROLES.PARENT && mongoose.models.ParentProfile) {
    const pDoc = await mongoose.models.ParentProfile.findOne({ userId: user._id }).lean();
    if (pDoc) {
      parentProfile = {
        _id: pDoc._id,
        verifiedStudentIds: (pDoc.linkedStudents || [])
          .filter((l) => l.verificationStatus === 'verified')
          .map((l) => String(l.studentId)),
      };
    }
  }

  req.user = {
    _id: user._id,
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone,
    avatarUrl: user.avatarUrl,
    role: user.roleId,
    roleKey: user.roleKey,
    scope: user.roleId?.scope || SCOPES.OWN,
    collegeId: user.collegeId ? String(user.collegeId) : null,
    departmentId: user.departmentId
      ? String(user.departmentId)
      : staffProfile?.departmentId
        ? String(staffProfile.departmentId)
        : studentProfile?.departmentId
          ? String(studentProfile.departmentId)
          : null,
    studentProfile,
    staffProfile,
    parentProfile,
    permissions,
  };

  next();
});

export function authorize(moduleKey, action) {
  return async (req, _res, next) => {
    try {
      if (!req.user) {
        return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
      }

      if (req.user.roleKey === ROLES.SUPER_ADMIN) {
        return next();
      }

      const allowed = req.user.permissions?.some(
        (p) => p.module === moduleKey && p.action === action
      );

      if (!allowed) {
        await logAudit({
          req,
          action: `${moduleKey}:${action}`,
          module: moduleKey,
          status: 'denied',
          description: `Permission denied for ${req.user.email} (${req.user.roleKey})`,
        });
        return next(
          new AppError(
            `Forbidden: missing '${moduleKey}:${action}' permission`,
            403,
            'FORBIDDEN'
          )
        );
      }

      return next();
    } catch (err) {
      return next(err);
    }
  };
}

export function requireRoles(...roles) {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required', 401, 'AUTH_REQUIRED'));
    }
    if (!roles.includes(req.user.roleKey)) {
      return next(new AppError('Forbidden for your role', 403, 'ROLE_FORBIDDEN'));
    }
    return next();
  };
}

export function buildScopeFilter(user, opts = {}) {
  const {
    collegeField = 'collegeId',
    departmentField = 'departmentId',
    studentField = 'studentId',
    staffField = 'staffId',
    ownerField = 'userId',
  } = opts;

  const filter = {};
  if (!user) return { _id: null };

  if (user.roleKey === ROLES.SUPER_ADMIN) {
    return filter;
  }

  if (user.collegeId && collegeField) {
    filter[collegeField] = user.collegeId;
  }

  if (user.roleKey === ROLES.HOD && departmentField) {
    if (user.departmentId) {
      filter[departmentField] = user.departmentId;
    } else {
      return { _id: null };
    }
  }

  if (user.roleKey === ROLES.STAFF) {
    if (opts.allowDepartmentReadForStaff && user.departmentId && departmentField) {
      filter[departmentField] = user.departmentId;
    } else if (staffField && user.staffProfile?._id) {
      filter[staffField] = user.staffProfile._id;
    } else if (user.departmentId && departmentField) {
      filter[departmentField] = user.departmentId;
    }
  }

  if (user.roleKey === ROLES.STUDENT) {
    if (studentField && user.studentProfile?._id) {
      filter[studentField] = user.studentProfile._id;
    } else if (ownerField) {
      filter[ownerField] = user._id;
    } else {
      return { _id: null };
    }
  }

  if (user.roleKey === ROLES.PARENT) {
    const allowedIds = user.parentProfile?.verifiedStudentIds || [];
    if (studentField && allowedIds.length > 0) {
      filter[studentField] = { $in: allowedIds };
    } else if (ownerField) {
      filter[ownerField] = user._id;
    } else {
      return { _id: null };
    }
  }

  return filter;
}

export function assertResourceOwnership(user, doc, opts = {}) {
  if (!doc) {
    throw new AppError('Resource not found', 404, 'NOT_FOUND');
  }
  if (user.roleKey === ROLES.SUPER_ADMIN) return true;

  if (
    user.collegeId &&
    doc.collegeId &&
    String(doc.collegeId._id || doc.collegeId) !== String(user.collegeId)
  ) {
    throw new AppError('Forbidden: cross-college access denied', 403, 'SCOPE_FORBIDDEN');
  }

  if (user.roleKey === ROLES.HOD) {
    const docDept = doc.departmentId?._id || doc.departmentId;
    if (docDept && String(docDept) !== String(user.departmentId)) {
      throw new AppError('Forbidden: outside your department', 403, 'DEPARTMENT_FORBIDDEN');
    }
  }

  if (user.roleKey === ROLES.STAFF && opts.enforceAssignedStaff) {
    const staffId = doc.staffId?._id || doc.staffId || doc.assignedStaffId?._id || doc.assignedStaffId;
    if (staffId && String(staffId) !== String(user.staffProfile?._id)) {
      throw new AppError('Forbidden: not assigned to you', 403, 'STAFF_SCOPE_FORBIDDEN');
    }
  }

  if (user.roleKey === ROLES.STUDENT) {
    const docStudent = doc.studentId?._id || doc.studentId || (opts.isStudentModel ? doc._id : null);
    const docUser = doc.userId?._id || doc.userId;
    const matchesStudent =
      docStudent && user.studentProfile?._id && String(docStudent) === String(user.studentProfile._id);
    const matchesUser = docUser && String(docUser) === String(user._id);
    if (!matchesStudent && !matchesUser) {
      throw new AppError('Forbidden: you can only access your own records', 403, 'OWNERSHIP_FORBIDDEN');
    }
  }

  if (user.roleKey === ROLES.PARENT) {
    const docStudent = doc.studentId?._id || doc.studentId || (opts.isStudentModel ? doc._id : null);
    const allowedIds = user.parentProfile?.verifiedStudentIds || [];
    const docUser = doc.userId?._id || doc.userId;
    const matchesChild = docStudent && allowedIds.includes(String(docStudent));
    const matchesUser = docUser && String(docUser) === String(user._id);
    if (!matchesChild && !matchesUser) {
      throw new AppError(
        'Forbidden: parent access restricted to verified linked children',
        403,
        'PARENT_SCOPE_FORBIDDEN'
      );
    }
  }

  return true;
}
