import { HttpClient } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { form, FormField, min, minLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { GATEWAY_BASE_URL } from '../model/api.model';
import { Product } from '../model/product.model';
import { LoadingService } from '../services/loading.service';

interface AddProductModel {
  name: string;
  price: number;
  quantity: number;
}

@Component({
  selector: 'app-add-product',
  imports: [FormField, RouterLink],
  templateUrl: './add-product.html',
  styleUrl: './add-product.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AddProduct {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  public readonly loadService = inject(LoadingService);

  public readonly product = signal<AddProductModel>({
    name: '',
    price: 0,
    quantity: 1,
  });
  public readonly errorMessage = signal<string | null>(null);

  public readonly productForm = form(this.product, (path) => {
    required(path.name, { message: 'Product name is required' });
    minLength(path.name, 2, { message: 'Product name must have at least 2 characters' });
    min(path.price, 1, { message: 'Unit price must be at least 1 EUR' });
    min(path.quantity, 1, { message: 'Quantity must be at least 1 unit' });
  });

  public onSubmit(event: Event): void {
    event.preventDefault();
    if (!this.productForm().valid()) {
      return;
    }

    this.errorMessage.set(null);
    const raw = this.productForm().value();
    const payload: Product = {
      name: raw.name.trim(),
      price: Number(raw.price),
      quantity: Number(raw.quantity),
    };

    this.http
      .post<Product>(`${GATEWAY_BASE_URL}/INVENTORY-SERVICE/products`, payload)
      .subscribe({
        next: () => {
          void this.router.navigateByUrl('/products');
        },
        error: (err: { message?: string }) => {
          this.errorMessage.set(err?.message || 'Failed to save product in inventory-service.');
        },
      });
  }
}
