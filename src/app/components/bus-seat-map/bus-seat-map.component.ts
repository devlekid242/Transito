import {
  ChangeDetectionStrategy,
  Component,
  EventEmitter,
  Input,
  OnChanges,
  Output,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  columnLetter,
  seatLabel as buildSeatLabel,
  seatRowCount,
} from '../../utils/seat-layout.util';

interface SeatRow {
  left: (number | null)[];
  right: (number | null)[];
}

interface ColumnHeader {
  letter: string;
}

/**
 * Plan de bus pour choisir ses places (vue de dessus, avant en haut).
 * - Composant « bête » : il affiche et émet (seatToggle), la logique de
 *   sélection reste dans la page (toggleSeat).
 * - Disposition : [leftColumns] + [rightColumns] de part et d'autre de l'allée
 *   (2+2, 3+2, 3+1, 2+1), fournie par le backend (bus.seatLayout).
 * - Numérotation par colonne dans le sens de la longueur : A1, A2… (colonne A,
 *   de l'avant vers l'arrière), puis B1, B2… Le numéro émis reste l'entier
 *   1..capacité attendu par le backend ; seule l'étiquette affichée change.
 */
@Component({
  selector: 'app-bus-seat-map',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bus-seat-map.component.html',
  styleUrls: ['./bus-seat-map.component.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BusSeatMapComponent implements OnChanges {
  @Input() capacity = 0;
  @Input() takenSeats: number[] = [];
  @Input() selectedSeats: number[] = [];
  @Input() loading = false;
  @Input() disabled = false;
  @Input() leftColumns = 2;
  @Input() rightColumns = 2;

  @Output() seatToggle = new EventEmitter<number>();

  rows: SeatRow[] = [];
  leftHeaders: ColumnHeader[] = [];
  rightHeaders: ColumnHeader[] = [];
  gridTemplate = '';

  private taken = new Set<number>();
  private selected = new Set<number>();

  ngOnChanges(): void {
    this.taken = new Set(this.takenSeats ?? []);
    this.selected = new Set(this.selectedSeats ?? []);
    this.buildRows();
  }

  private buildRows(): void {
    const left = Math.max(1, this.leftColumns);
    const right = Math.max(0, this.rightColumns);
    const perRow = left + right;
    const total = Math.max(0, Math.floor(this.capacity));

    this.gridTemplate = `repeat(${left}, minmax(0, 1fr)) 1.25rem${
      right ? ` repeat(${right}, minmax(0, 1fr))` : ''
    }`;

    const rowCount = seatRowCount(total, { left, right });
    const rows: SeatRow[] = [];
    for (let r = 1; r <= rowCount; r++) {
      // Numérotation par colonne : la place de la colonne c, rangée r vaut c * rowCount + r.
      const cells = Array.from({ length: perRow }, (_, c) => {
        const n = c * rowCount + r;
        return n <= total ? n : null;
      });
      rows.push({ left: cells.slice(0, left), right: cells.slice(left) });
    }
    this.rows = rows;
    this.leftHeaders = Array.from({ length: left }, (_, i) => ({ letter: columnLetter(i) }));
    this.rightHeaders = Array.from({ length: right }, (_, i) => ({
      letter: columnLetter(left + i),
    }));
  }

  /** Étiquette affichée (A1, B3…) pour un numéro de place. */
  labelOf(seat: number): string {
    return buildSeatLabel(seat, Math.floor(this.capacity), {
      left: Math.max(1, this.leftColumns),
      right: Math.max(0, this.rightColumns),
    });
  }

  isTaken(seat: number): boolean {
    return this.taken.has(seat);
  }

  isSelected(seat: number): boolean {
    return this.selected.has(seat);
  }

  isLocked(seat: number): boolean {
    return this.isTaken(seat) || this.disabled || this.loading;
  }

  onSeat(seat: number): void {
    if (this.isLocked(seat)) return;
    this.seatToggle.emit(seat);
  }

  seatLabel(seat: number): string {
    const label = this.labelOf(seat);
    if (this.isTaken(seat)) return `Place ${label}, occupée`;
    if (this.isSelected(seat)) return `Place ${label}, choisie`;
    return `Place ${label}, libre`;
  }

  seatClasses(seat: number): string {
    if (this.isTaken(seat)) {
      return 'bg-surface-container border-transparent text-on-surface-variant/40 cursor-not-allowed';
    }
    if (this.isSelected(seat)) {
      return 'bg-primary border-primary text-on-primary shadow-md scale-105';
    }
    return 'bg-surface-container-lowest border-outline-variant/40 text-on-surface active:scale-95';
  }

  cushionClasses(seat: number): string {
    if (this.isTaken(seat)) return 'bg-outline-variant/20';
    if (this.isSelected(seat)) return 'bg-white/30';
    return 'bg-outline-variant/30';
  }

  trackRow(index: number): number {
    return index;
  }
}