import { CommonModule, CurrencyPipe, DatePipe } from '@angular/common';
import { Component, OnInit, inject } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';

import { BilleteraTipo, MetodoPago, Producto, Venta, VentaRequest } from '../../models/app.models';
import { moneyValidator, paymentSumMatches, preventMoneyKey, stockValidator, toMoney } from '../../shared/form-utils';
import { ProductosService } from '../../services/productos.service';
import { VentasService } from '../../services/ventas.service';

interface CarritoItem {
  producto: Producto;
  cantidad: number;
  subtotal: number;
}

@Component({
  selector: 'app-ventas',
  imports: [CommonModule, ReactiveFormsModule, CurrencyPipe, DatePipe],
  templateUrl: './ventas.component.html',
  styleUrl: './ventas.component.css'
})
export class VentasComponent implements OnInit {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly productosService = inject(ProductosService);
  private readonly ventasService = inject(VentasService);

  productos: Producto[] = [];
  ventas: Venta[] = [];
  carrito: CarritoItem[] = [];
  loading = false;
  saving = false;
  error = '';
  success = '';

  readonly preventMoneyKey = preventMoneyKey;

  readonly itemForm = this.fb.group({
    producto_id: [0, [Validators.required, Validators.min(1)]],
    cantidad: [1, [stockValidator()]]
  });

  readonly pagoForm = this.fb.group({
    metodo_pago: ['EFECTIVO' as MetodoPago, Validators.required],
    monto_efectivo: [0, [moneyValidator(true)]],
    monto_billetera: [0, [moneyValidator(true)]],
    billetera_tipo: ['YAPE' as BilleteraTipo],
    observacion: ['']
  });

  ngOnInit(): void {
    this.cargarDatos();
  }

  get total(): number {
    return toMoney(this.carrito.reduce((sum, item) => sum + item.subtotal, 0));
  }

  get subtotalComprobante(): number {
    return toMoney(this.total / 1.18);
  }

  get igvComprobante(): number {
    return toMoney(this.total - this.subtotalComprobante);
  }

  get esPagoMixto(): boolean {
    return this.pagoForm.controls.metodo_pago.value === 'MIXTO';
  }

  pagoMixtoInvalido(): boolean {
    if (!this.esPagoMixto || this.total <= 0) return false;
    return !paymentSumMatches(
      this.total,
      this.pagoForm.controls.monto_efectivo.value,
      this.pagoForm.controls.monto_billetera.value
    );
  }

  cargarDatos(): void {
    this.loading = true;
    this.error = '';

    this.productosService.listar().subscribe({
      next: (productos) => {
        this.productos = productos.filter((producto) => producto.estado === 'ACTIVO');
        this.cargarVentas();
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudieron cargar los productos';
        this.loading = false;
      }
    });
  }

  cargarVentas(): void {
    this.ventasService.listar().subscribe({
      next: (ventas) => {
        this.ventas = ventas;
        this.loading = false;
      },
      error: (error) => {
        this.error = error.error?.message || 'No se pudieron cargar las ventas';
        this.loading = false;
      }
    });
  }

  agregarProducto(): void {
    if (this.itemForm.invalid) {
      this.itemForm.markAllAsTouched();
      return;
    }

    const { producto_id, cantidad } = this.itemForm.getRawValue();
    const producto = this.productos.find((item) => item.id === Number(producto_id));
    const cantidadTotal = Number(cantidad) + this.cantidadEnCarrito(Number(producto_id));

    if (!producto) {
      this.error = 'Selecciona un producto valido';
      return;
    }

    if (cantidadTotal > producto.stock) {
      this.error = `Stock insuficiente para ${producto.nombre}. Stock actual: ${producto.stock}`;
      return;
    }

    const existing = this.carrito.find((item) => item.producto.id === producto.id);
    if (existing) {
      existing.cantidad += Number(cantidad);
      existing.subtotal = toMoney(existing.cantidad * producto.precio_venta);
    } else {
      this.carrito.push({
        producto,
        cantidad: Number(cantidad),
        subtotal: toMoney(producto.precio_venta * Number(cantidad))
      });
    }

    this.error = '';
    this.itemForm.reset({ producto_id: 0, cantidad: 1 });
  }

  quitarProducto(productoId: number): void {
    this.carrito = this.carrito.filter((item) => item.producto.id !== productoId);
  }

  registrarVenta(): void {
    if (this.carrito.length === 0) {
      this.error = 'Agrega al menos un producto a la venta';
      return;
    }

    if (this.pagoForm.invalid || this.pagoMixtoInvalido()) {
      this.pagoForm.markAllAsTouched();
      this.error = this.pagoMixtoInvalido()
        ? 'En pago mixto, efectivo + billetera debe coincidir con el total'
        : 'Completa los datos de pago';
      return;
    }

    const pago = this.pagoForm.getRawValue();
    const venta: VentaRequest = {
      items: this.carrito.map((item) => ({ producto_id: item.producto.id, cantidad: item.cantidad })),
      metodo_pago: pago.metodo_pago,
      monto_efectivo: this.esPagoMixto ? Number(pago.monto_efectivo) : 0,
      monto_billetera: this.esPagoMixto ? Number(pago.monto_billetera) : 0,
      billetera_tipo: this.esPagoMixto ? pago.billetera_tipo : null,
      observacion: pago.observacion || null
    };

    this.saving = true;
    this.error = '';
    this.success = '';

    this.ventasService.crear(venta).subscribe({
      next: () => {
        this.success = 'Venta registrada correctamente';
        this.carrito = [];
        this.pagoForm.reset({
          metodo_pago: 'EFECTIVO',
          monto_efectivo: 0,
          monto_billetera: 0,
          billetera_tipo: 'YAPE',
          observacion: ''
        });
        this.cargarDatos();
        this.saving = false;
      },
      error: (error) => {
        this.error = error.error?.details?.join(', ') || error.error?.message || 'No se pudo registrar la venta';
        this.saving = false;
      }
    });
  }

  productoDeVenta(venta: Venta): string {
    return venta.detalles.map((detalle) => `${detalle.producto_nombre} x${detalle.cantidad}`).join(', ');
  }

  private cantidadEnCarrito(productoId: number): number {
    return this.carrito.find((item) => item.producto.id === productoId)?.cantidad || 0;
  }
}
