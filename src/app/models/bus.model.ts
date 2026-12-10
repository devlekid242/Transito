export interface Bus {
  id: number;
  registrationNumber: string;
  category: string;
  capacity: number;
  brand?: string | null;
  model?: string | null;
  seatLayout?: '2+1' | '2+2' | '3+1' | '3+2';
  seatMap?: {
    layout: string;
    leftColumns: number;
    rightColumns: number;
    rows: number;
    columns: string[];
    numbering: 'column';
  };
  amenities?: string[]; // wifi, climatisation, ventilation, toilettes, television, prises_usb, sieges_inclinables
}
export interface BusResponse {
  data: Bus[];
  total: number;
  page: number;
  pageSize: number;
}
