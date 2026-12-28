export const GATEWAY_BASE_URL = 'http://localhost:8888';

export enum RequestStatus {
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface HalResponse<K extends string, T> {
  _embedded?: Record<K, T[]>;
}
