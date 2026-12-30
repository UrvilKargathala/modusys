let override: string | undefined;
try {
  override = require('./config.local').API_URL_OVERRIDE;
} catch {
  override = undefined;
}

export const API_URL: string = override ?? (__DEV__ ? 'http://localhost:3001' : 'https://modusys.co.in');

export const APP_VERSION = '1.1.0 (build 5)';
export const APP_VERSION_NAME = '1.1.0';
