export type MetodoPago = 'EFECTIVO' | 'YAPE' | 'PLIN' | 'MIXTO';
export type BilleteraTipo = 'YAPE' | 'PLIN';
export type TipoTurno = 'DIA' | 'NOCHE';
export type EstadoReserva = 'Pendiente' | 'Confirmada' | 'Cancelada' | 'Pagada' | 'Finalizada';
export type TipoVenta = 'PRODUCTOS' | 'SERVICIO_GRASS' | 'COCHERA';
export type CategoriaGasto = 'COMPRA_SNACKS' | 'COMPRA_BEBIDAS' | 'MANTENIMIENTO' | 'SERVICIOS' | 'OTRO';
export type Comprobante = 'SI' | 'NO';

export interface AuthUser {
  id: number;
  nombre: string;
  email: string;
  rol: string;
}

export interface LoginResponse {
  message: string;
  token: string;
  user: AuthUser;
}

export interface PagoMixto {
  metodo_pago: MetodoPago;
  monto_efectivo?: number;
  monto_billetera?: number;
  billetera_tipo?: BilleteraTipo | null;
}

export interface Reserva {
  id: number;
  cliente_id?: number;
  cliente_nombre: string;
  cliente_celular: string;
  cliente?: string;
  celular?: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  tipo_turno: TipoTurno;
  precio_por_hora: number;
  horas_totales: number;
  monto_total: number;
  adelanto_total: number;
  metodo_adelanto?: MetodoPago | null;
  adelanto_efectivo: number;
  adelanto_billetera: number;
  billetera_tipo?: BilleteraTipo | null;
  saldo_pendiente: number;
  estado: EstadoReserva;
  observacion?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ReservaRequest {
  cliente_nombre: string;
  cliente_celular: string;
  fecha: string;
  hora_inicio: string;
  hora_fin: string;
  tipo_turno: TipoTurno;
  adelanto_total: number;
  metodo_adelanto?: MetodoPago | null;
  adelanto_efectivo?: number;
  adelanto_billetera?: number;
  billetera_tipo?: BilleteraTipo | null;
  estado: EstadoReserva;
  observacion?: string | null;
}

export interface CobroReservaRequest extends PagoMixto {
  observacion?: string | null;
}

export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  precio_venta: number;
  precio?: number;
  stock: number;
  stock_minimo: number;
  estado: 'ACTIVO' | 'INACTIVO';
  created_at?: string;
  updated_at?: string;
}

export type ProductoRequest = Omit<Producto, 'id' | 'precio' | 'created_at' | 'updated_at'>;

export interface VentaDetalle {
  id: number;
  venta_id: number;
  producto_id: number | null;
  producto_nombre: string;
  precio_unitario: number;
  cantidad: number;
  subtotal: number;
}

export interface Venta {
  id: number;
  fecha: string;
  tipo_venta: TipoVenta;
  total: number;
  metodo_pago: MetodoPago;
  total_efectivo: number;
  total_yape: number;
  total_plin: number;
  observacion?: string | null;
  created_at?: string;
  detalles: VentaDetalle[];
}

export interface VentaItemRequest {
  producto_id: number;
  cantidad: number;
}

export interface VentaRequest extends PagoMixto {
  items: VentaItemRequest[];
  observacion?: string | null;
}

export interface Cochera {
  id: number;
  cliente_nombre?: string | null;
  cliente_celular?: string | null;
  placa?: string | null;
  fecha: string;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  monto: number;
  metodo_pago: MetodoPago;
  monto_efectivo: number;
  monto_billetera: number;
  billetera_tipo?: BilleteraTipo | null;
  observacion?: string | null;
  venta_id?: number | null;
  created_at?: string;
}

export interface CocheraRequest extends PagoMixto {
  cliente_nombre?: string | null;
  cliente_celular?: string | null;
  placa?: string | null;
  fecha: string;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  monto: number;
  observacion?: string | null;
}

export interface Gasto {
  id: number;
  fecha: string;
  concepto: string;
  categoria: CategoriaGasto;
  monto: number;
  metodo_salida: Exclude<MetodoPago, 'MIXTO'>;
  comprobante: Comprobante;
  observacion?: string | null;
  created_at?: string;
}

export type GastoRequest = Omit<Gasto, 'id' | 'created_at'>;

export interface DashboardStats {
  rango: {
    filtro: string;
    desde: string;
    hasta: string;
  };
  cantidad_reservas: number;
  cantidad_productos: number;
  total_ventas: number;
  productos_stock_bajo: Producto[];
  total_ventas_dia: number;
  total_ingresos: number;
  total_efectivo: number;
  total_yape: number;
  total_plin: number;
  total_gastos: number;
  gastos_efectivo: number;
  gastos_yape: number;
  gastos_plin: number;
  caja_estimada_efectivo: number;
  total_reservas_dia: number;
  reservas_pendientes: number;
  reservas_confirmadas: number;
  total_cochera: number;
  total_alquiler_cancha: number;
  total_venta_productos: number;
  utilidad_estimada: number;
  total_gastos_por_categoria: Array<{ categoria: CategoriaGasto; total: number }>;
}
