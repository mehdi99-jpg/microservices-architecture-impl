import { Routes } from '@angular/router';
import { unsavedChangesGuard } from './shared/unsaved-changes.guard';

export const routes: Routes = [
  { path: '', redirectTo: 'products', pathMatch: 'full' },
  {
    path: 'products',
    title: 'Products — EcomHub',
    loadComponent: () => import('./products/products').then((m) => m.Products),
  },
  {
    path: 'products/new',
    title: 'Add Product — EcomHub',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./add-product/add-product').then((m) => m.AddProduct),
  },
  { path: 'add-product', redirectTo: 'products/new', pathMatch: 'full' },
  {
    path: 'customers',
    title: 'Customers — EcomHub',
    loadComponent: () => import('./customers/customers').then((m) => m.Customers),
  },
  {
    path: 'customers/new',
    title: 'Add Customer — EcomHub',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./add-customer/add-customer').then((m) => m.AddCustomer),
  },
  { path: 'add-customer', redirectTo: 'customers/new', pathMatch: 'full' },
  {
    path: 'bills',
    title: 'Invoices — EcomHub',
    loadComponent: () => import('./bills/bills').then((m) => m.Bills),
  },
  {
    path: 'bills/new',
    title: 'Create Invoice — EcomHub',
    canDeactivate: [unsavedChangesGuard],
    loadComponent: () => import('./add-bill/add-bill').then((m) => m.AddBill),
  },
  { path: 'add-bill', redirectTo: 'bills/new', pathMatch: 'full' },
  {
    path: 'bot',
    title: 'Store Assistant — EcomHub',
    loadComponent: () => import('./bot-ui/bot-ui').then((m) => m.BotUi),
  },
  { path: '**', redirectTo: 'products' },
];
