import { RequestStatus } from './api.model';

export interface Product {
  id?: number;
  name: string;
  price: number;
  quantity: number;
}

export interface ProductListState {
  status: RequestStatus;
  products?: Product[];
  errorMessage?: string;
}
