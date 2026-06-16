export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  createdAt: any; // Firestore Timestamp
  region: string;
  goals: {
    targetPercent?: number;
    targetCO2e?: number;
    targetDate?: string;
  };
  averageCO2e?: number;
  lastActive?: any;
}

export interface TransportDetails {
  milesDriven: number;
  carType: 'electric' | 'hybrid' | 'gas' | 'none';
  publicTransportHours: number;
}

export interface EnergyDetails {
  electricityKwh: number;
  gasTherm: number;
  renewablePercent: number;
}

export interface DietDetails {
  dietType: 'vegan' | 'vegetarian' | 'average' | 'meat-heavy';
}

export interface ShoppingDetails {
  monthlySpend: number;
  categoryType: 'minimal' | 'average' | 'heavy';
}

export interface TravelDetails {
  flightHours: number;
}

export interface CarbonEntryBreakdown {
  transport: number;
  energy: number;
  diet: number;
  shopping: number;
  travel: number;
}

export interface CarbonEntry {
  entryId?: string;
  date: string; // YYYY-MM
  transport: TransportDetails;
  energy: EnergyDetails;
  diet: DietDetails;
  shopping: ShoppingDetails;
  travel: TravelDetails;
  totalCO2e?: number;
  calculatedAt?: any;
  breakdown?: CarbonEntryBreakdown;
}

export interface AIRecommendationAction {
  rank: number;
  action: string;
  category: 'transport' | 'energy' | 'diet' | 'shopping' | 'travel';
  impactEstimate: number;
  reasoning: string;
  difficulty: 'easy' | 'medium' | 'hard';
}

export interface AIRecommendation {
  recId: string;
  source: 'gemini';
  actions: AIRecommendationAction[];
  generatedAt: any;
  acceptedActions: string[]; // titles of actions accepted
}

export interface Challenge {
  challengeId: string;
  title: string;
  description: string;
  startDate: string;
  endDate: string;
  type: string;
  targetReduction: number;
}

export interface ChallengeParticipant {
  uid: string;
  joinedAt: any;
  currentReduction: number;
  badgesEarned: string[];
}

export interface OffsetProject {
  offsetId: string;
  name: string;
  type: 'reforestation' | 'renewable energy' | 'ocean carbon';
  location: {
    lat: number;
    lng: number;
  };
  pricePerTon: number;
  verificationBody: 'Gold Standard' | 'Verra';
  url: string;
  imageUrl?: string;
}
