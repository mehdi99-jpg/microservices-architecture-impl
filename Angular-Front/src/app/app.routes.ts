import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  {
    path: 'products',
    loadComponent: () => import('./products/products').then((m) => m.Products),
  },
  {
    path: 'add-product',
    loadComponent: () => import('./add-product/add-product').then((m) => m.AddProduct),
  },
  {
    path: 'customers',
    loadComponent: () => import('./customers/customers').then((m) => m.Customers),
  },
  {
    path: 'add-customer',
    loadComponent: () => import('./add-customer/add-customer').then((m) => m.AddCustomer),
  },
  {
    path: 'bills',
    loadComponent: () => import('./bills/bills').then((m) => m.Bills),
  },
  {
    path: 'add-bill',
    loadComponent: () => import('./add-bill/add-bill').then((m) => m.AddBill),
  },
  {
    path: 'bot',
    loadComponent: () => import('./bot-ui/bot-ui').then((m) => m.BotUi),
  },
  { path: '**', redirectTo: 'products' },
];
