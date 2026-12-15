import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { type EnvironmentMode, VALIDATION_LIMITS } from '../../src/lib/validationConstants.ts';

dotenv.config();

export interface FirebaseAppletPublicConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
  recaptchaSiteKey?: string;
}

export interface ServerEnvironment {
  nodeEnv: string;
  port: number;
  environmentMode: EnvironmentMode;
  appUrl: string;
  allowedCorsOrigins: string[];
  requestTimeoutMs: number;
  maxJsonBodyBytes: string;
  trustProxy: boolean;
  firebaseConfig: FirebaseAppletPublicConfig;
}

function loadFirebaseAppletConfig(): FirebaseAppletPublicConfig {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  return JSON.parse(raw) as FirebaseAppletPublicConfig;
}

function parseEnvironmentMode(raw: string | undefined): EnvironmentMode {
  const normalized = (raw || 'sandbox').trim().toLowerCase();
  if (
    VALIDATION_LIMITS.ENVIRONMENT_MODES.includes(normalized as EnvironmentMode)
  ) {
    return normalized as EnvironmentMode;
  }
  return 'sandbox';
}

function parseCorsOrigins(appUrl: string): string[] {
  const configured = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);

  const defaults = [
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    appUrl.trim().replace(/\/+$/, ''),
  ].filter((origin) => origin.length > 0 && origin !== 'MY_APP_URL');

  return Array.from(new Set([...defaults, ...configured]));
}

export function loadServerEnvironment(): ServerEnvironment {
  const port = Number.parseInt(process.env.PORT || '3000', 10);
  const appUrl = (process.env.APP_URL || process.env.VITE_SITE_URL || '').trim();
  const nodeEnv = process.env.NODE_ENV || 'development';
  const environmentMode = parseEnvironmentMode(process.env.PENNYVAULT_ENV);
  const requestTimeoutMs = Number.parseInt(
    process.env.API_REQUEST_TIMEOUT_MS || '15000',
    10
  );

  return {
    nodeEnv,
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    environmentMode,
    appUrl,
    allowedCorsOrigins: parseCorsOrigins(appUrl),
    requestTimeoutMs:
      Number.isFinite(requestTimeoutMs) && requestTimeoutMs >= 1000
        ? requestTimeoutMs
        : 15000,
    maxJsonBodyBytes: '64kb',
    trustProxy: true,
    firebaseConfig: loadFirebaseAppletConfig(),
  };
}
