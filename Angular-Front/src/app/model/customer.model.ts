import { RequestStatus } from './api.model';

export interface Customer {
  id?: number;
  name: string;
  email: string;
}

export interface CustomerListState {
  status: RequestStatus;
  customers?: Customer[];
  errorMessage?: string;
}
