import { RequestStatus } from './api.model';
import { Customer } from './customer.model';
import { Product } from './product.model';

export interface ProductItem {
  id?: number;
  productId: number;
  quantity: number;
  price: number;
  product?: Product;
}

export interface Bill {
  id?: number;
  billingDate: string;
  customerId: number;
  customer?: Customer;
  productItems?: ProductItem[];
}

export interface CreateBillRequest {
  customerId: number;
  productId: number;
  quantity: number;
}

export interface BillListState {
  status: RequestStatus;
  bills?: Bill[];
  errorMessage?: string;
}
