import { HttpContextToken } from '@angular/common/http';

export const GATEWAY_BASE_URL = 'http://localhost:8888';

export const STORE_CURRENCY = 'MAD';
export const STORE_CURRENCY_DISPLAY = 'MAD ';

export const SKIP_GLOBAL_LOADER = new HttpContextToken<boolean>(() => false);

export enum RequestStatus {
  LOADING = 'LOADING',
  SUCCESS = 'SUCCESS',
  ERROR = 'ERROR',
}

export interface HalPage {
  size: number;
  totalElements: number;
  totalPages: number;
  number: number;
}

export interface HalResponse<K extends string, T> {
  _embedded?: Record<K, T[]>;
  page?: HalPage;
}
