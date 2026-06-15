import { CommonModule, CurrencyPipe } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';

import { Reserva } from '../../models/app.models';

@Component({
  selector: 'app-reservas-calendario-semanal',
  imports: [CommonModule, CurrencyPipe],
  templateUrl: './reservas-calendario-semanal.component.html',
  styleUrl: './reservas-calendario-semanal.component.css'
})
export class ReservasCalendarioSemanalComponent {
  @Input({ required: true }) reservas: Reserva[] = [];
  @Input({ required: true }) weekStart!: Date;

  @Output() previousWeek = new EventEmitter<void>();
  @Output() currentWeek = new EventEmitter<void>();
  @Output() nextWeek = new EventEmitter<void>();

  readonly horas = Array.from({ length: 18 }, (_value, index) => `${String(index + 6).padStart(2, '0')}:00`);

  get dias(): Array<{ label: string; iso: string }> {
    return Array.from({ length: 7 }, (_value, index) => {
      const date = new Date(this.weekStart);
      date.setDate(this.weekStart.getDate() + index);
      return {
        label: date.toLocaleDateString('es-PE', { weekday: 'short', day: '2-digit', month: '2-digit' }),
        iso: this.formatDate(date)
      };
    });
  }

  reservasPorCelda(fecha: string, hora: string): Reserva[] {
    return this.reservas.filter((reserva) => reserva.fecha === fecha && reserva.hora_inicio === hora);
  }

  tieneAdelanto(reserva: Reserva): boolean {
    return Number(reserva.adelanto_total || 0) > 0;
  }

  private formatDate(date: Date): string {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
