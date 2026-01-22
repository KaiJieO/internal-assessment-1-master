import express, { Application, Request, Response, NextFunction } from 'express';
import passport from 'passport';
import cors from 'cors';
import path from 'path';
import morgan from 'morgan';
import moment from 'moment-timezone';  // Changed to moment-timezone for better timezone handling
import helmet from 'helmet';  // Added for security
import { rateLimit, RateLimitRequestHandler } from 'express-rate-limit';  // Added for rate limiting
import compression from 'compression';  // Added for response compression

import { mkdirSync } from 'fs';
import FileStreamRotator from "file-stream-rotator/lib/FileStreamRotator";
import {errorHandler} from "./src/utils/error.util";

import fs from 'fs';

// Import routes
import authRoutes from './src/routes/auth.route';

// Constants
const DEFAULT_PORT = 3000;
const LOGS_DIR = path.join(process.cwd(), 'logs');
const DOCUMENTS_DIR = 'DOCUMENT_ROOT';
const MALAYSIA_TIMEZONE = 'Asia/Kuala_Lumpur';

// Define types for custom morgan tokens
// Extend Express Request to include id property


declare module 'morgan' {
  interface TokenIndexer {
    body: express.Request;
    malaysiaTimezone: express.Request;
    'req-id': express.Request;
  }
}

interface AppConfig {
  port: number;
  env: string;
  corsOptions: cors.CorsOptions;
  rateLimitOptions: {
    windowMs: number;
    max: number;
  };
}

const config: AppConfig = {
  port: parseInt(process.env.PORT || DEFAULT_PORT.toString(), 10),
  env: process.env.NODE_ENV || 'development',
  corsOptions: {
    origin: process.env.ALLOWED_ORIGINS?.split(',') || '*',
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
    credentials: true,
  },
  rateLimitOptions: {
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // Limit each IP to 100 requests per windowMs
  },
};

const setupMiddlewares = (app: Application): void => {

  // Security middleware
  app.use(helmet());

  // CORS
  app.use(cors(config.corsOptions));

  // Rate limiting
  app.use(rateLimit(config.rateLimitOptions));

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Response compression
  app.use(compression());

  // Trust proxy if behind reverse proxy
  if (process.env.TRUST_PROXY === 'true') {
    app.set('trust proxy', 1);
  }
};

const formatLogMessage = (args: any[]): string => {
  return args
    .map((arg) => {
      if (arg instanceof Error) {
        return `${arg.message}\n${arg.stack}`;
      }
      return typeof arg === 'string' ? arg : JSON.stringify(arg);
    })
    .join(' ');
};

const setupLogging = (app: Application): void => {
  const accessLogStream = FileStreamRotator.getStream({
    filename: path.join(LOGS_DIR, '%DATE%'),
    frequency: 'daily',
    verbose: false,
    date_format: 'YYYY-MM-DD',
    max_logs: '14d', // Keep logs for 14 days
    audit_file: path.join(LOGS_DIR, 'audit.json'),
    extension: '.log',
  });

  const errorLogStream = FileStreamRotator.getStream({
    filename: path.join(LOGS_DIR, '%DATE%-error'),
    frequency: 'daily',
    verbose: false,
    date_format: 'YYYY-MM-DD',
    max_logs: '14d',
    audit_file: path.join(LOGS_DIR, 'error-audit.json'),
    extension: '.log',
  });

  // Configure morgan tokens
  morgan.token('body', (req: Request) => {
    const sanitizedBody = { ...req.body };
    // Remove sensitive fields
    ['password', 'token', 'apiKey'].forEach(field => delete sanitizedBody[field]);
    return JSON.stringify(sanitizedBody);
  });

  morgan.token('malaysiaTimezone', () =>
    moment().tz(MALAYSIA_TIMEZONE).format('YYYY-MM-DD, HH:mm:ss')
  );

  // Logging format
  const loggingFormat = ':malaysiaTimezone :remote-addr :method :url :status :body - :response-time ms';

  // Apply morgan middleware with skip option for health checks
  const skipHealthCheck = (req: Request) => req.url === '/health';
  app.use(morgan(loggingFormat, { skip: skipHealthCheck }));
  app.use(morgan(loggingFormat, { stream: accessLogStream, skip: skipHealthCheck }));

  // Enhanced console methods
  const enhanceConsole = () => {
    const origConsoleLog = console.log;
    const origConsoleError = console.error;

    console.log = (...args: any[]) => {
      origConsoleLog(...args);
      const logMessage = formatLogMessage(args);
      accessLogStream.write(
        `${moment().tz(MALAYSIA_TIMEZONE).format('YYYY-MM-DD, HH:mm:ss')} - LOG: ${logMessage}\n`
      );
    };

    console.error = (...args: any[]) => {
      origConsoleError(...args);
      const logMessage = formatLogMessage(args);
      errorLogStream.write(
        `${moment().tz(MALAYSIA_TIMEZONE).format('YYYY-MM-DD, HH:mm:ss')} - ERROR: ${logMessage}\n`
      );
    };
  };

  enhanceConsole();
};

const setupRoutes = (app: Application): void => {
  // Health check endpoint
  app.get('/health', (req: Request, res: Response) => {
    res.status(200).json({ status: 'healthy', timestamp: new Date().toISOString() });
  });

  // API routes
  app.use('/api/auth', authRoutes);
};

const setupErrorHandling = (app: Application): void => {
  // 404 handler
  app.use((req: Request, res: Response, next: NextFunction) => {
    res.status(404).json({
      status: 'error',
      message: `Cannot ${req.method} ${req.url}`,
    });
  });

  // Global error handler
  app.use(errorHandler);
};

const gracefulShutdown = (server: any): void => {
  const shutdown = () => {
    console.log('Received kill signal, shutting down gracefully');
    server.close(() => {
      console.log('Closed out remaining connections');
      process.exit(0);
    });

    // Force shutdown after 30 seconds
    setTimeout(() => {
      console.error('Could not close connections in time, forcefully shutting down');
      process.exit(1);
    }, 30000);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

const createServer = (): Application => {
  const app = express();

  setupMiddlewares(app);
  setupLogging(app);
  setupRoutes(app);
  setupErrorHandling(app);

  return app;
};

const startServer = (app: Application): void => {
  const server = app.listen(config.port, () => {
    console.log(`Server running in ${config.env} mode on port ${config.port}`);
  });

  gracefulShutdown(server);
};

// Create and start the server
const app = createServer();
startServer(app);

export default app;