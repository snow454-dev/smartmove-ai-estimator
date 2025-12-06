export interface RecognizedItem {
  id: string;
  name: string;
  quantity: number;
  category: 'furniture' | 'appliance' | 'boxable' | 'other';
  estimatedBuybackPrice: number; // In Yen
  volumeM3: number; // Cubic meters for move cost calc
  isJunk: boolean; // Selected for disposal/sale
}

export interface AnalysisResult {
  items: RecognizedItem[];
  estimatedBoxCount: number;
}

export interface FormData {
  fromAddress: string;
  toAddress: string;
  moveDate: string;
  images: File[];
  imagePreviews: string[]; // Base64 strings for display and API
}

export enum AppStep {
  INPUT = 1,
  REVIEW = 2,
  RESULT = 3,
}

export interface Quote {
  baseMoveCost: number;
  variableMoveCost: number;
  totalMoveCost: number;
  totalBuybackValue: number;
  finalUserCost: number;
}