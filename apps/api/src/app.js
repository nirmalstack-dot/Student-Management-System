import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import swaggerUi from 'swagger-ui-express';
import path from 'path';
import { env } from './config/env.js';
import { swaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { sendResponse } from './utils/apiResponse.js';
import authRoutes from './routes/auth.routes.js';
import rbacRoutes from './routes/rbac.routes.js';
import collegeRoutes from './routes/college.routes.js';
import dashboardRoutes from './routes/dashboard.routes.js';
import academicRoutes from './routes/academic.routes.js';
import studentRoutes from './routes/student.routes.js';
import staffRoutes from './routes/staff.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import examinationRoutes from './routes/examination.routes.js';
import feeRoutes from './routes/fee.routes.js';
import timetableRoutes from './routes/timetable.routes.js';
import assignmentRoutes from './routes/assignment.routes.js';
import reportRoutes from './routes/report.routes.js';
import communicationRoutes from './routes/communication.routes.js';
import campusRoutes from './routes/campus.routes.js';
import themeRoutes from './routes/theme.routes.js';
import admissionRoutes from './routes/admission.routes.js';
import parentRoutes from './routes/parent.routes.js';
import smartAttendanceRoutes from './routes/smartAttendance.routes.js';
import aiInsightsRoutes from './routes/aiInsights.routes.js';
import placementRoutes from './routes/placement.routes.js';
import onlineExamRoutes from './routes/onlineExam.routes.js';
import grievanceRoutes from './routes/grievance.routes.js';
import portfolioRoutes from './routes/portfolio.routes.js';
import operationsRoutes from './routes/operations.routes.js';
import saasRoutes from './routes/saas.routes.js';
import aiAssistantRoutes from './routes/aiAssistant.routes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.clientUrl
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        const normalized = origin.replace(/\/+$/, '');
        if (
          allowedOrigins.includes('*') ||
          allowedOrigins.includes(normalized) ||
          (process.env.ALLOW_VERCEL_PREVIEWS === 'true' && normalized.endsWith('.vercel.app'))
        ) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Academic-Year'],
    })
  );

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  const isLoopback = (req) => {
    const ip = req.ip || req.socket?.remoteAddress || '';
    return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
  };

  const limiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.nodeEnv === 'production' ? Math.max(env.rateLimitMaxRequests, 1000) : Math.max(env.rateLimitMaxRequests, 10000),
    skip: (req) => env.nodeEnv === 'development' && isLoopback(req),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests, please try again later.',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });
  app.use('/api', limiter);

  const authLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.nodeEnv === 'production' ? 30 : 500,
    skip: (req) => env.nodeEnv === 'development' && isLoopback(req),
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many authentication attempts, please try again later.',
      code: 'AUTH_RATE_LIMIT_EXCEEDED',
    },
  });
  app.use(`${env.apiPrefix}/auth/login`, authLimiter);
  app.use(`${env.apiPrefix}/auth/forgot-password`, authLimiter);
  app.use(`${env.apiPrefix}/auth/reset-password`, authLimiter);

  app.use(express.json({ limit: '5mb' }));
  app.use(express.urlencoded({ extended: true, limit: '5mb' }));
  app.use(cookieParser());

  app.use('/uploads', express.static(path.resolve(env.uploadDir)));

  app.get(`${env.apiPrefix}/health`, (_req, res) => {
    sendResponse(res, {
      message: 'EduNexus API is healthy',
      data: {
        service: 'edunexus-api',
        environment: env.nodeEnv,
        database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
        timestamp: new Date().toISOString(),
      },
    });
  });

  app.use(`${env.apiPrefix}/auth`, authRoutes);
  app.use(`${env.apiPrefix}/rbac`, rbacRoutes);
  app.use(`${env.apiPrefix}/colleges`, collegeRoutes);
  app.use(`${env.apiPrefix}/dashboard`, dashboardRoutes);
  app.use(`${env.apiPrefix}/academics`, academicRoutes);
  app.use(`${env.apiPrefix}/students`, studentRoutes);
  app.use(`${env.apiPrefix}/staff`, staffRoutes);
  app.use(`${env.apiPrefix}/attendance`, attendanceRoutes);
  app.use(`${env.apiPrefix}`, examinationRoutes);
  app.use(`${env.apiPrefix}/fees`, feeRoutes);
  app.use(`${env.apiPrefix}/timetable`, timetableRoutes);
  app.use(`${env.apiPrefix}/assignments`, assignmentRoutes);
  app.use(`${env.apiPrefix}/reports`, reportRoutes);
  app.use(`${env.apiPrefix}/communication`, communicationRoutes);
  app.use(`${env.apiPrefix}/campus`, campusRoutes);
  app.use(`${env.apiPrefix}/themes`, themeRoutes);
  app.use(`${env.apiPrefix}/admissions`, admissionRoutes);
  app.use(`${env.apiPrefix}/parent`, parentRoutes);
  app.use(`${env.apiPrefix}/smart-attendance`, smartAttendanceRoutes);
  app.use(`${env.apiPrefix}/ai-insights`, aiInsightsRoutes);
  app.use(`${env.apiPrefix}/placements`, placementRoutes);
  app.use(`${env.apiPrefix}/online-exams`, onlineExamRoutes);
  app.use(`${env.apiPrefix}/grievances`, grievanceRoutes);
  app.use(`${env.apiPrefix}/portfolio`, portfolioRoutes);
  app.use(`${env.apiPrefix}/operations`, operationsRoutes);
  app.use(`${env.apiPrefix}/saas`, saasRoutes);
  app.use(`${env.apiPrefix}/ai-assistant`, aiAssistantRoutes);

  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
