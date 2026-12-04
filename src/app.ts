import express, { Application } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { env } from './lib/env.js';
import { API_ROUTE, APP_BASE } from './common/base/baseRoutes.js';
import { SubjectRoutes } from './modules/subject/index.js';
import { SubjectClassRoutes } from './modules/subjectClass/index.js';
import { ClassRoutes } from './modules/class/index.js';
import { StudentRoutes } from './modules/student/index.js';
import { TestRoutes } from './modules/test/index.js';
import { StudentScoreRoutes } from './modules/studentScore/index.js';
import { GradeRoutes } from './modules/grade/index.js';
import { ConductRoutes } from './modules/conduct/index.js';
import { ReportRoutes } from './modules/report/index.js';
import { InstituteRoutes } from './modules/institute/index.js';
import { DashboardRoutes } from './modules/dashboard/index.js';
import { AuthRoutes } from './modules/auth/index.js';
import { notFoundMiddleware } from './middleware/notFound.middleware.js';
import { errorMiddleware } from './middleware/error.middleware.js';
import { authMiddleware } from './middleware/auth.middleware.js';
import { requestLogger } from './middleware/requestLogger.middleware.js';
import { serveWeb } from './middleware/web.middleware.js';
import { ApiSuccess } from './common/responses/index.js';
import { securityHeaders } from './middleware/securityHeaders.middleware.js';

const app: Application = express();
// APP_BASE = '/edu-tracker';
// API_ROUTE = '/api/v1';
const BASE = APP_BASE + API_ROUTE;
const SUBJECT = BASE + '/subject';
const SUBJECT_CLASS = BASE + '/subject-class';
const CLASS = BASE + '/class';
const STUDENT = BASE + '/student';
const TEST = BASE + '/test';
const STUDENT_SCORE = BASE + '/student-score';
const GRADE_SCALE = BASE + '/grade-scale';
const CONDUCT = BASE + '/conduct';
const REPORT = BASE + '/report';
const INSTITUTE = BASE + '/institute';
const DASHBOARD = BASE + '/dashboard';
const AUTH = BASE + '/auth';

app.set('trust proxy', env.trustProxy);
app.use(securityHeaders);

// The app's own files, when this server serves the frontend too (production). Before the
// request logger, so a page load doesn't log a line for every script and image.
if (env.webDist) app.use(serveWeb(env.webDist));

app.use(requestLogger);

// Global middlewares
app.use(cookieParser());
app.use(cors({ origin: env.frontendUrl, credentials: true }));
// Bigger limits for the bodies that need them. Whichever parser runs first handles the body.
// The school's logo
app.use(INSTITUTE, express.json({ limit: '500kb' }));
// A whole class's first marks entry
app.use(STUDENT_SCORE, express.json({ limit: '1mb' }));
// An Excel or CSV import, up to 1000 rows (POST /class/import, /subject/import, ...)
app.use(BASE + '/:resource/import', express.json({ limit: '1mb' }));
app.use(express.json());

app.get('/', (_req, res) => {
  res.send('EduTracker Backend Working');
});
// Health check
app.get('/health', (_, res) => {
  res.json({ status: 'OK' });
});

// What the app needs to know before sign-in: whether this is the public demo, and its login
// (public on purpose: it is printed in the README). Nothing else is ever added here.
app.get(BASE + '/config', (_req, res) => {
  res.json(
    ApiSuccess.sendResponse({
      message: 'Config fetched successfully',
      code: 200,
      keyName: 'config',
      config: env.demoMode
        ? { demoMode: true, demoLogin: { email: env.adminEmail, password: env.adminPassword } }
        : { demoMode: false },
    }),
  );
});

//Application Routes
app.use(AUTH, AuthRoutes);

app.use(SUBJECT, authMiddleware, SubjectRoutes);
app.use(SUBJECT_CLASS, authMiddleware, SubjectClassRoutes);
app.use(CLASS, authMiddleware, ClassRoutes);
app.use(STUDENT, authMiddleware, StudentRoutes);
app.use(TEST, authMiddleware, TestRoutes);
app.use(STUDENT_SCORE, authMiddleware, StudentScoreRoutes);
app.use(GRADE_SCALE, authMiddleware, GradeRoutes);
app.use(CONDUCT, authMiddleware, ConductRoutes);
app.use(REPORT, authMiddleware, ReportRoutes);
app.use(INSTITUTE, authMiddleware, InstituteRoutes);
app.use(DASHBOARD, authMiddleware, DashboardRoutes);

// 404 + error handlers — must be registered AFTER all routes
app.use(notFoundMiddleware);
app.use(errorMiddleware);

export default app;
