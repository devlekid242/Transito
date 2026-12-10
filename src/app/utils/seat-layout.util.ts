/**
 * Règles du plan de bus (identiques au backend, voir Bus::getSeatMap / getSeatLabel).
 * - Disposition « gauche + droite » de l'allée : '2+2', '3+2', '3+1', '2+1'.
 * - Numérotation par colonne dans le sens de la longueur : la colonne A va de l'avant
 *   vers l'arrière (A1, A2…), puis la colonne B, etc.
 * - Le numéro de place enregistré en base reste un entier 1..capacité (A1 = 1,
 *   A2 = 2…, B1 = nombre de rangées + 1…) : seule l'étiquette change.
 */

export interface SeatColumns {
  left: number;
  right: number;
}

export function parseSeatLayout(layout?: string | null): SeatColumns {
  const match = /^(\d)\+(\d)$/.exec((layout ?? '').trim());
  if (match) {
    const left = Number(match[1]);
    const right = Number(match[2]);
    if (left >= 1 && left <= 4 && right >= 0 && right <= 4) {
      return { left, right };
    }
  }
  return { left: 2, right: 2 }; // disposition par défaut
}

export function seatRowCount(capacity: number, columns: SeatColumns): number {
  const perRow = columns.left + columns.right;
  return Math.max(1, Math.ceil(Math.max(0, capacity) / perRow));
}

export function columnLetter(index: number): string {
  return String.fromCharCode(65 + index);
}

/** Étiquette d'une place : 14 → « B3 » sur un bus de 11 rangées. */
export function seatLabel(
  seat: number | string,
  capacity: number,
  columns: SeatColumns
): string {
  const n = Number(seat);
  if (!Number.isFinite(n) || n < 1) return String(seat);
  const rows = seatRowCount(capacity, columns);
  const index = n - 1;
  return `${columnLetter(Math.floor(index / rows))}${(index % rows) + 1}`;
}