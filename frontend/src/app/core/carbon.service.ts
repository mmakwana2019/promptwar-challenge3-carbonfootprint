import { Injectable, signal, computed } from '@angular/core';
import { 
  UserProfile, 
  CarbonEntry, 
  AIRecommendation, 
  Challenge, 
  OffsetProject, 
  CarbonEntryBreakdown 
} from '../models/carbon.models';

@Injectable({
  providedIn: 'root'
})
export class CarbonService {
  // Signals for state management
  userProfile = signal<UserProfile | null>(null);
  entries = signal<CarbonEntry[]>([]);
  recommendations = signal<AIRecommendation | null>(null);
  challenges = signal<Challenge[]>([]);
  offsets = signal<OffsetProject[]>([]);
  
  // Computed values
  isAuthenticated = computed(() => this.userProfile() !== null);
  
  recentEntry = computed(() => {
    const list = this.entries();
    if (list.length === 0) return null;
    return list.sort((a, b) => b.date.localeCompare(a.date))[0];
  });

  streakCount = computed(() => {
    // Simple mock streak calculation
    return this.entries().length > 0 ? this.entries().length + 2 : 0;
  });

  constructor() {
    this.initMockData();
  }

  // Auth Operations
  loginWithGoogle() {
    const mockUser: UserProfile = {
      uid: 'mock-uid-12345',
      displayName: 'Alex Green',
      email: 'alex.green@sustainability.org',
      createdAt: new Date(),
      region: 'CA',
      goals: {
        targetPercent: 25,
        targetCO2e: 4500,
        targetDate: '2026-12'
      },
      averageCO2e: 6420
    };
    this.userProfile.set(mockUser);
    localStorage.setItem('carbon_user', JSON.stringify(mockUser));
    this.loadUserEntries();
  }

  loginWithEmail(email: string) {
    const mockUser: UserProfile = {
      uid: 'mock-uid-12345',
      displayName: email.split('@')[0],
      email: email,
      createdAt: new Date(),
      region: 'US',
      goals: {
        targetPercent: 20,
        targetCO2e: 5200,
        targetDate: '2026-12'
      },
      averageCO2e: 5800
    };
    this.userProfile.set(mockUser);
    localStorage.setItem('carbon_user', JSON.stringify(mockUser));
    this.loadUserEntries();
  }

  logout() {
    this.userProfile.set(null);
    this.entries.set([]);
    this.recommendations.set(null);
    localStorage.removeItem('carbon_user');
  }

  // Load user data
  private loadUserEntries() {
    const saved = localStorage.getItem(`carbon_entries_${this.userProfile()?.uid}`);
    if (saved) {
      this.entries.set(JSON.parse(saved));
    } else {
      // Default initial mock entry to populate dashboard
      const defaultEntry: CarbonEntry = {
        entryId: 'entry-default',
        date: '2026-05',
        transport: { milesDriven: 450, carType: 'gas', publicTransportHours: 4 },
        energy: { electricityKwh: 350, gasTherm: 12, renewablePercent: 10 },
        diet: { dietType: 'average' },
        shopping: { monthlySpend: 250, categoryType: 'average' },
        travel: { flightHours: 2 },
        totalCO2e: 635.8,
        calculatedAt: new Date(),
        breakdown: {
          transport: 182.2,
          energy: 196.6,
          diet: 150,
          shopping: 70,
          travel: 37
        }
      };
      this.entries.set([defaultEntry]);
      this.saveEntriesToStorage();
    }
    this.loadRecommendations();
  }

  private saveEntriesToStorage() {
    const uid = this.userProfile()?.uid;
    if (uid) {
      localStorage.setItem(`carbon_entries_${uid}`, JSON.stringify(this.entries()));
    }
  }

  // Calculator Autosave & Calculation
  saveEntryField(fieldCategory: string, subField: string, value: any) {
    const current = this.recentEntry();
    const currentDate = new Date().toISOString().substring(0, 7); // YYYY-MM
    
    let entry: CarbonEntry;
    if (current && current.date === currentDate) {
      entry = { ...current };
    } else {
      entry = {
        entryId: 'entry-' + Math.random().toString(36).substr(2, 9),
        date: currentDate,
        transport: { milesDriven: 0, carType: 'none', publicTransportHours: 0 },
        energy: { electricityKwh: 0, gasTherm: 0, renewablePercent: 0 },
        diet: { dietType: 'average' },
        shopping: { monthlySpend: 0, categoryType: 'average' },
        travel: { flightHours: 0 }
      };
    }

    // Set field value dynamically
    const categoryObj = (entry as any)[fieldCategory];
    if (categoryObj) {
      categoryObj[subField] = value;
    }

    // Recalculate carbon footprint locally for instant UI responsiveness (sync with calculateFootprint Cloud Function)
    this.calculateFootprintLocally(entry);

    // Update list
    const updatedList = this.entries().filter(e => e.entryId !== entry.entryId);
    updatedList.push(entry);
    this.entries.set(updatedList);
    this.saveEntriesToStorage();

    // Trigger profile aggregate update
    const profile = this.userProfile();
    if (profile) {
      const sum = updatedList.reduce((acc, curr) => acc + (curr.totalCO2e || 0), 0);
      const avg = sum / updatedList.length;
      profile.averageCO2e = Math.round(avg * 100) / 100;
      this.userProfile.set({ ...profile });
      localStorage.setItem('carbon_user', JSON.stringify(profile));
    }
  }

  private calculateFootprintLocally(entry: CarbonEntry) {
    // 1. Transport CO2e (monthly estimates in kg)
    let transportCO2e = 0;
    const miles = entry.transport.milesDriven;
    if (entry.transport.carType === 'gas') {
      transportCO2e += miles * 0.404;
    } else if (entry.transport.carType === 'hybrid') {
      transportCO2e += miles * 0.200;
    } else if (entry.transport.carType === 'electric') {
      transportCO2e += miles * 0.080;
    }
    transportCO2e += entry.transport.publicTransportHours * 0.098;

    // 2. Energy CO2e (monthly estimates in kg)
    let energyCO2e = 0;
    const gridElectricity = entry.energy.electricityKwh * (1 - entry.energy.renewablePercent / 100);
    energyCO2e += gridElectricity * 0.380;
    energyCO2e += entry.energy.gasTherm * 5.3;

    // 3. Diet CO2e (monthly estimates in kg)
    let dietCO2e = 250;
    if (entry.diet.dietType === 'vegan') {
      dietCO2e = 120;
    } else if (entry.diet.dietType === 'vegetarian') {
      dietCO2e = 150;
    } else if (entry.diet.dietType === 'meat-heavy') {
      dietCO2e = 400;
    }

    // 4. Shopping CO2e (monthly estimates in kg)
    let shoppingCO2e = 150;
    if (entry.shopping.categoryType === 'minimal') {
      shoppingCO2e = 50 + entry.shopping.monthlySpend * 0.1;
    } else if (entry.shopping.categoryType === 'heavy') {
      shoppingCO2e = 300 + entry.shopping.monthlySpend * 0.3;
    } else {
      shoppingCO2e = 150 + entry.shopping.monthlySpend * 0.2;
    }

    // 5. Travel CO2e (monthly estimates in kg)
    const travelCO2e = entry.travel.flightHours * 90;

    // Sum it all up
    const totalCO2e = transportCO2e + energyCO2e + dietCO2e + shoppingCO2e + travelCO2e;

    entry.totalCO2e = Math.round(totalCO2e * 10) / 10;
    entry.calculatedAt = new Date();
    entry.breakdown = {
      transport: Math.round(transportCO2e * 10) / 10,
      energy: Math.round(energyCO2e * 10) / 10,
      diet: Math.round(dietCO2e * 10) / 10,
      shopping: Math.round(shoppingCO2e * 10) / 10,
      travel: Math.round(travelCO2e * 10) / 10
    };
  }

  // AI Reduction Recommendations
  requestGeminiRecommendations() {
    const entry = this.recentEntry();
    if (!entry) return;

    // Simulate Cloud Function delay
    setTimeout(() => {
      const breakdown = entry.breakdown || { transport: 100, energy: 100, diet: 100, shopping: 100, travel: 100 };
      const topCategories = Object.entries(breakdown)
        .map(([name, val]) => ({ name, value: val as number }))
        .sort((a, b) => b.value - a.value);

      const recommendationsList = this.generateLocalGeminiMock(topCategories, entry);
      const recResult: AIRecommendation = {
        recId: 'rec-' + Math.random().toString(36).substr(2, 9),
        source: 'gemini',
        actions: recommendationsList,
        generatedAt: new Date(),
        acceptedActions: []
      };

      this.recommendations.set(recResult);
      localStorage.setItem(`carbon_recs_${this.userProfile()?.uid}`, JSON.stringify(recResult));
    }, 1000);
  }

  private loadRecommendations() {
    const saved = localStorage.getItem(`carbon_recs_${this.userProfile()?.uid}`);
    if (saved) {
      this.recommendations.set(JSON.parse(saved));
    } else {
      this.requestGeminiRecommendations();
    }
  }

  acceptRecommendation(actionTitle: string) {
    const recs = this.recommendations();
    if (recs) {
      if (!recs.acceptedActions.includes(actionTitle)) {
        recs.acceptedActions.push(actionTitle);
        this.recommendations.set({ ...recs });
        localStorage.setItem(`carbon_recs_${this.userProfile()?.uid}`, JSON.stringify(recs));
        
        // Award badge or complete milestone if appropriate
        this.checkCommunityMilestones(actionTitle);
      }
    }
  }

  rejectRecommendation(actionTitle: string) {
    const recs = this.recommendations();
    if (recs) {
      recs.actions = recs.actions.filter(a => a.action !== actionTitle);
      this.recommendations.set({ ...recs });
      localStorage.setItem(`carbon_recs_${this.userProfile()?.uid}`, JSON.stringify(recs));
    }
  }

  private checkCommunityMilestones(actionTitle: string) {
    // Simulate updating milestone tracking
    console.log(`Accepted action: ${actionTitle}. Training local user personalization model...`);
  }

  // Community Challenges
  joinChallenge(challengeId: string) {
    // Mock joining
    console.log(`Joined challenge: ${challengeId}`);
  }

  // Mock static data initializations
  private initMockData() {
    // Load local storage session if exists
    const savedUser = localStorage.getItem('carbon_user');
    if (savedUser) {
      this.userProfile.set(JSON.parse(savedUser));
      this.loadUserEntries();
    }

    this.challenges.set([
      {
        challengeId: 'ch-1',
        title: 'Meatless Month',
        description: 'Reduce emissions by switching to vegetarian or vegan meals for 30 days.',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        type: 'diet',
        targetReduction: 50
      },
      {
        challengeId: 'ch-2',
        title: 'Commute Clean',
        description: 'Replace solo driving commutes with public transit, cycling, or walking.',
        startDate: '2026-06-01',
        endDate: '2026-06-30',
        type: 'transport',
        targetReduction: 80
      },
      {
        challengeId: 'ch-3',
        title: 'Vampire Draw Slayer',
        description: 'Unplug idle electronics and use smart power strips to lower home energy drag.',
        startDate: '2026-06-15',
        endDate: '2026-06-25',
        type: 'energy',
        targetReduction: 15
      }
    ]);

    this.offsets.set([
      {
        offsetId: 'off-1',
        name: 'Amazon Rainforest Protection',
        type: 'reforestation',
        location: { lat: -3.4653, lng: -62.2159 },
        pricePerTon: 15,
        verificationBody: 'Verra',
        url: 'https://registry.verra.org',
        imageUrl: 'assets/reforestation.jpg'
      },
      {
        offsetId: 'off-2',
        name: 'Kenya Wind Farm Energy Ingestion',
        type: 'renewable energy',
        location: { lat: -1.2921, lng: 36.8219 },
        pricePerTon: 12,
        verificationBody: 'Gold Standard',
        url: 'https://registry.goldstandard.org',
        imageUrl: 'assets/wind.jpg'
      },
      {
        offsetId: 'off-3',
        name: 'Pacific Kelp Reforestation Project',
        type: 'ocean carbon',
        location: { lat: 37.7749, lng: -122.4194 },
        pricePerTon: 28,
        verificationBody: 'Gold Standard',
        url: 'https://registry.goldstandard.org',
        imageUrl: 'assets/kelp.jpg'
      }
    ]);
  }

  private generateLocalGeminiMock(topCategories: any[], entry: CarbonEntry) {
    const region = this.userProfile()?.region || 'US';
    const recommendations: any[] = [];
    let rank = 1;

    for (const cat of topCategories) {
      if (cat.name === 'transport' && entry.transport.milesDriven > 0) {
        if (entry.transport.carType === 'gas') {
          recommendations.push({
            rank,
            action: 'Switch to a Hybrid or Electric Vehicle',
            category: 'transport',
            impactEstimate: Math.round(entry.transport.milesDriven * 0.3 * 10) / 10,
            reasoning: `Since you drive ${entry.transport.milesDriven} miles/month in a conventional gas car, transitioning to an EV or hybrid would reduce your transportation emissions by up to 80% based on the current grid mix in ${region}.`,
            difficulty: 'hard'
          });
          rank++;
        }
        recommendations.push({
          rank,
          action: 'Incorporate Public Transit or Cycling',
          category: 'transport',
          impactEstimate: Math.round(entry.transport.milesDriven * 0.15 * 10) / 10,
          reasoning: `Your driving habits generate ${cat.value} kg CO2e/month. Replacing just 20% of your solo car trips with train, bus, or cycling will save significant fuel and emissions in ${region}.`,
          difficulty: 'medium'
        });
        rank++;
      }

      if (cat.name === 'energy' && entry.energy.electricityKwh > 0) {
        if (entry.energy.renewablePercent < 50) {
          recommendations.push({
            rank,
            action: 'Enroll in a Community Solar Program',
            category: 'energy',
            impactEstimate: Math.round(entry.energy.electricityKwh * 0.38 * (0.8 - entry.energy.renewablePercent / 100) * 10) / 10,
            reasoning: `Your renewable energy share is currently only ${entry.energy.renewablePercent}%. Enrolling in a local community solar program in ${region} will allow you to power your home with green electricity, cutting carbon with zero installation cost.`,
            difficulty: 'easy'
          });
          rank++;
        }
        if (entry.energy.gasTherm > 0) {
          recommendations.push({
            rank,
            action: 'Install a Smart Thermostat',
            category: 'energy',
            impactEstimate: Math.round(entry.energy.gasTherm * 5.3 * 0.12 * 10) / 10,
            reasoning: `Heating with gas accounts for a substantial portion of your energy footprint. A smart thermostat can optimize heating schedules, typically reducing gas usage by 10-15%.`,
            difficulty: 'easy'
          });
          rank++;
        }
      }

      if (cat.name === 'diet') {
        if (entry.diet.dietType === 'meat-heavy' || entry.diet.dietType === 'average') {
          recommendations.push({
            rank,
            action: 'Adopt a "Meatless Mondays" Habit',
            category: 'diet',
            impactEstimate: 35.0,
            reasoning: `Transitioning just one day a week from a meat-centric diet to plant-based meals cuts agricultural emissions, water usage, and reduces diet-related greenhouse gases by ~15%.`,
            difficulty: 'easy'
          });
          rank++;
        }
      }

      if (cat.name === 'travel' && entry.travel.flightHours > 0) {
        recommendations.push({
          rank,
          action: 'Choose Direct Flights and Offset Emissions',
          category: 'travel',
          impactEstimate: Math.round(entry.travel.flightHours * 15 * 10) / 10,
          reasoning: `Flying ${entry.travel.flightHours} hours annually contributes heavily to your footprint. Taking direct flights eliminates extra fuel burn on takeoff and landing.`,
          difficulty: 'medium'
        });
        rank++;
      }
    }

    const generalPool = [
      {
        action: 'Upgrade to Energy Star Appliances',
        category: 'energy',
        impactEstimate: 20.5,
        reasoning: 'Replacing older, inefficient appliances with energy star certified models decreases electricity usage and reduces the load on local municipal grids.',
        difficulty: 'medium'
      },
      {
        action: 'Reduce Household Food Waste',
        category: 'diet',
        impactEstimate: 15.0,
        reasoning: 'Food decomposing in landfills releases highly potent methane. Composting and planning meals reduces landfilled organic waste.',
        difficulty: 'easy'
      },
      {
        action: 'Support Local Circular Economy',
        category: 'shopping',
        impactEstimate: 12.0,
        reasoning: 'Purchasing secondhand goods or local goods reduces packaging and long-haul shipping freight emissions.',
        difficulty: 'easy'
      }
    ];

    for (const item of generalPool) {
      if (recommendations.length >= 5) break;
      if (!recommendations.some(r => r.action === item.action)) {
        recommendations.push({
          rank,
          ...item
        });
        rank++;
      }
    }

    return recommendations.slice(0, 5);
  }
}
