import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

export const CELL_PHONE_PATTERN = /^9\d{8}$/;
export const NAME_PATTERN = /^[\p{L}\s]+$/u;
export const MONEY_PATTERN = /^\d+(\.\d{1,2})?$/;

export function moneyValidator(allowZero = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') return { required: true };
    const text = String(value).trim();
    if (!MONEY_PATTERN.test(text) || /[eE+-]/.test(text)) return { money: true };
    const amount = Number(text);
    if (!Number.isFinite(amount) || amount < 0) return { money: true };
    if (!allowZero && amount <= 0) return { min: true };
    return null;
  };
}

export function stockValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const value = control.value;
    if (value === null || value === undefined || value === '') return { required: true };
    const text = String(value).trim();
    if (!/^\d+$/.test(text) || /[eE+-]/.test(text)) return { stock: true };
    return Number(text) >= 0 ? null : { stock: true };
  };
}

export function preventMoneyKey(event: KeyboardEvent): void {
  if (['e', 'E', '+', '-'].includes(event.key)) {
    event.preventDefault();
  }
}

export function onlyDigitsInput(event: Event, maxLength = 9): void {
  const input = event.target as HTMLInputElement;
  input.value = input.value.replace(/\D/g, '').slice(0, maxLength);
}

export function preventNumberInName(event: KeyboardEvent): void {
  if (/\d/.test(event.key)) {
    event.preventDefault();
  }
}

export function toMoney(value: unknown): number {
  const numberValue = Number(value || 0);
  return Math.round((numberValue + Number.EPSILON) * 100) / 100;
}

export function paymentSumMatches(total: number, efectivo: unknown, billetera: unknown): boolean {
  return toMoney(Number(efectivo || 0) + Number(billetera || 0)) === toMoney(total);
}
