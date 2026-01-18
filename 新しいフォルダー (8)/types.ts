
export interface WeightRecord {
  id: string;
  date: string;
  weight: number;
}

export interface Cattle {
  id: string;
  name: string;
  tagId: string;
  breed: string;
  birthDate: string;
  sex: 'オス' | 'メス' | '去勢';
  records: WeightRecord[];
  targetDG: number; // 目標デイリーゲイン (kg/day)
}

export interface DGResult {
  currentDG: number;
  periodDays: number;
  weightGain: number;
  status: 'normal' | 'low' | 'high';
}

export type View = 'dashboard' | 'cattle-list' | 'cattle-detail' | 'calculator';
