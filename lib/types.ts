export interface SettingsRow {
  orderId: string;
  file: string;
  material: string;
  color: string;
  sizeMm: string;
  layerHeight: string;
  infill: string;
  walls: string;
  temps: string;
  speed: string;
  supports: boolean;
  orientation: string;
  risk: 'low' | 'medium' | 'high';
  notes: string;
}
