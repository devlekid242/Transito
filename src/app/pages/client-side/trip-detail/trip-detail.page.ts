import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonHeader, NavController } from '@ionic/angular';
import { ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';
import { TripDetail } from '../../../models';
import { TripService } from '../../../services';
import { UiNotificationService } from '../../../services/ui-notification.service';
import { environment } from 'src/environments/environment.prod';

/** Équipements à bord (clés identiques à Bus::AMENITIES côté backend). */
const AMENITY_META: Record<string, { label: string; icon: string }> = {
  wifi: { label: 'Wi-Fi', icon: 'fa-wifi' },
  climatisation: { label: 'Climatisation', icon: 'fa-snowflake' },
  ventilation: { label: 'Ventilation', icon: 'fa-fan' },
  toilettes: { label: 'Toilettes', icon: 'fa-restroom' },
  television: { label: 'Télévision', icon: 'fa-tv' },
  prises_usb: { label: 'Prises USB', icon: 'fa-plug' },
  sieges_inclinables: { label: 'Sièges inclinables', icon: 'fa-chair' },
};

@Component({
  selector: 'app-trip-detail',
  templateUrl: './trip-detail.page.html',
  styleUrls: ['./trip-detail.page.scss'],
  standalone: true,
  imports: [CommonModule, IonContent, IonHeader],
})
export class TripDetailPage implements OnInit, OnDestroy {
  readonly baseApiUrl = environment.baseApiUrl;

  trip: TripDetail | null = null;
  isLoading = true;
  loadError = false;

  private tripId: string | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private navCtrl: NavController,
    private tripService: TripService,
    private notificationService: UiNotificationService
  ) {}

  ngOnInit(): void {
    this.tripId = this.route.snapshot.paramMap.get('id');
    if (!this.tripId) {
      this.isLoading = false;
      this.loadError = true;
      return;
    }
    this.loadTripDetails(this.tripId);
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadTripDetails(id: string): void {
    this.isLoading = true;
    this.loadError = false;

    this.tripService
      .getTripDetails(id)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (trip) => {
          this.trip = trip;
          this.isLoading = false;
        },
        error: (err) => {
          console.error('Erreur lors du chargement du détail du voyage:', err);
          this.isLoading = false;
          this.loadError = true;
        },
      });
  }

  /**
   * Équipements du bus. Le cast passe par unknown tant que l'interface
   * TripDetail.bus (models) n'a pas `amenities?: string[]` ; à retirer ensuite.
   */
  get amenities(): { label: string; icon: string }[] {
    const keys =
      (this.trip?.bus as unknown as { amenities?: string[] } | undefined)?.amenities ?? [];
    return keys
      .filter((key) => !!AMENITY_META[key])
      .map((key) => AMENITY_META[key]);
  }

  /** Alerte les voyageurs quand il reste peu de places (seuil historique : 10). */
  get isLowSeats(): boolean {
    return !!this.trip && this.trip.availableSeats < 10;
  }

  /** Largeur (en %) de la jauge des places restantes. */
  get seatsLeftPercent(): number {
    if (!this.trip || !this.trip.maxSeats) return 0;
    const ratio = (this.trip.availableSeats / this.trip.maxSeats) * 100;
    return Math.min(100, Math.max(0, Math.round(ratio)));
  }

  async proceedToBooking(): Promise<void> {
    if (!this.trip) return;

    if (!this.trip.availableSeats || this.trip.availableSeats <= 0) {
      await this.notificationService.showInfoAlert(
        'Ce voyage ne dispose plus de places disponibles.',
        'Complet'
      );
      return;
    }

    // Le choix des points de montée/descente et des places se fait dans
    // booking-form (qui recharge lui-même le voyage via l'id de la route).
    this.navCtrl.navigateForward(`/booking-form/${this.trip.id}`);
  }

  goBack(): void {
    this.navCtrl.back();
  }

  retry(): void {
    if (this.tripId) this.loadTripDetails(this.tripId);
  }

  /** Réutilise la même logique de calcul de durée que home/search-results. */
  formatDuration(departure: string, arrival: string): string {
    if (!departure || !arrival) return 'N/A';
    try {
      const [depH, depM] = departure.split(':').map(Number);
      const [arrH, arrM] = arrival.split(':').map(Number);

      let diffMinutes = arrH * 60 + arrM - (depH * 60 + depM);
      if (diffMinutes < 0) diffMinutes += 24 * 60;

      const hours = Math.floor(diffMinutes / 60);
      const minutes = diffMinutes % 60;

      return minutes > 0 ? `${hours}h ${minutes}min` : `${hours}h`;
    } catch (e) {
      return 'N/A';
    }
  }

  formatDisplayDate(dateStr: string): string {
    try {
      const date = new Date(dateStr);
      return date.toLocaleDateString('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      });
    } catch {
      return dateStr;
    }
  }
}