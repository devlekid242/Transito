import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { catchError, map } from 'rxjs/operators';
import { environment } from '../../environments/environment.prod';

export interface MomoOperatorPublicConfig {
  id: string;
  name: string;
}

export interface PaymentConfig {
  serviceFee: number;
  gatewayRateBps: number;
  momoOperators: MomoOperatorPublicConfig[];
}

interface PaymentConfigResponse {
  success: boolean;
  data: PaymentConfig;
}

@Injectable({ providedIn: 'root' })
export class PaymentConfigService {
  constructor(private http: HttpClient) {}

  /**
   * Récupère la configuration de prix; une erreur bloque le devis plutôt que
   * d'afficher un prix calculé avec des valeurs périmées.
   */
  getConfig(): Observable<PaymentConfig> {
    return this.http
      .get<PaymentConfigResponse>(`${environment.apiUrl}/public/payment-config`)
      .pipe(
        map((response) => {
          if (
            !response?.success ||
            !response.data ||
            !Number.isSafeInteger(response.data.serviceFee) ||
            response.data.serviceFee < 0 ||
            !Number.isSafeInteger(response.data.gatewayRateBps) ||
            response.data.gatewayRateBps < 0 ||
            response.data.gatewayRateBps >= 10_000 ||
            response.data.momoOperators.length === 0
          ) {
            throw new Error('Configuration de paiement absente ou invalide.');
          }
          return response.data;
        }),
        catchError((error) => {
          console.error('Failed to load payment config:', error);
          return throwError(() => error);
        })
      );
  }

  calculatePricing(
    config: PaymentConfig,
    ticketPrice: number,
    passengerCount: number
  ): {
    ticketAmount: number;
    serviceFeeAmount: number;
    gatewayFeeAmount: number;
    totalAmount: number;
  } {
    if (
      !Number.isSafeInteger(ticketPrice) ||
      ticketPrice < 0 ||
      !Number.isInteger(passengerCount) ||
      passengerCount < 1 ||
      passengerCount > 10
    ) {
      throw new RangeError('Prix ou nombre de passagers invalide.');
    }
    const perPassengerBase = ticketPrice + config.serviceFee;
    const baseAmount = perPassengerBase * passengerCount;
    if (
      !Number.isSafeInteger(perPassengerBase) ||
      !Number.isSafeInteger(baseAmount)
    ) {
      throw new RangeError('Montant de réservation hors limites.');
    }
    const denominator = 10_000 - config.gatewayRateBps;
    const quotient = Math.floor(baseAmount / denominator);
    const remainder = baseAmount % denominator;
    const totalAmount =
      quotient * 10_000 + Math.ceil((remainder * 10_000) / denominator);
    if (!Number.isSafeInteger(totalAmount)) {
      throw new RangeError('Montant de réservation hors limites.');
    }

    return {
      ticketAmount: ticketPrice * passengerCount,
      serviceFeeAmount: config.serviceFee * passengerCount,
      gatewayFeeAmount: totalAmount - baseAmount,
      totalAmount,
    };
  }
}
