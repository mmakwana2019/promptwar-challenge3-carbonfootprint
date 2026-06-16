import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CarbonService } from './carbon.service';
import { CarbonEntry } from '../models/carbon.models';

describe('CarbonService', () => {
  let service: CarbonService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(CarbonService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should login with Google', () => {
    service.loginWithGoogle();
    expect(service.userProfile()).not.toBeNull();
    expect(service.userProfile()?.displayName).toBe('Alex Green');
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('should login with Email', () => {
    service.loginWithEmail('test@test.com');
    expect(service.userProfile()).not.toBeNull();
    expect(service.userProfile()?.displayName).toBe('test');
    expect(service.userProfile()?.email).toBe('test@test.com');
  });

  it('should logout', () => {
    service.loginWithGoogle();
    service.logout();
    expect(service.userProfile()).toBeNull();
    expect(service.entries().length).toBe(0);
    expect(service.recommendations()).toBeNull();
  });

  it('should load entries from localStorage if exists', () => {
    const mockEntries: CarbonEntry[] = [{
      entryId: 'test-id',
      date: '2026-06',
      transport: { milesDriven: 100, carType: 'gas', publicTransportHours: 0 },
      energy: { electricityKwh: 100, gasTherm: 0, renewablePercent: 0 },
      diet: { dietType: 'vegan' },
      shopping: { monthlySpend: 0, categoryType: 'minimal' },
      travel: { flightHours: 0 },
      totalCO2e: 100,
      breakdown: { transport: 40.4, energy: 38, diet: 120, shopping: 50, travel: 0 }
    }];
    localStorage.setItem('carbon_user', JSON.stringify({ uid: 'mock-uid-12345', displayName: 'Alex' }));
    localStorage.setItem('carbon_entries_mock-uid-12345', JSON.stringify(mockEntries));
    
    const customService = new CarbonService();
    expect(customService.entries().length).toBe(1);
    expect(customService.entries()[0].entryId).toBe('test-id');
  });

  it('should save entry fields and calculate footprint locally for different configurations', () => {
    service.loginWithGoogle();
    
    // 1. Gas Car + Vegan Diet
    service.saveEntryField('transport', 'milesDriven', 100);
    service.saveEntryField('transport', 'carType', 'gas');
    service.saveEntryField('transport', 'publicTransportHours', 10);
    service.saveEntryField('diet', 'dietType', 'vegan');
    
    let recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.404 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(120);

    // 2. Hybrid Car + Vegetarian Diet + Minimal Shopping
    service.saveEntryField('transport', 'carType', 'hybrid');
    service.saveEntryField('diet', 'dietType', 'vegetarian');
    service.saveEntryField('shopping', 'categoryType', 'minimal');
    service.saveEntryField('shopping', 'monthlySpend', 200);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.200 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(150);
    expect(recent!.breakdown!.shopping).toBe(50 + 200 * 0.1);

    // 3. Electric Car + Meat-heavy Diet + Heavy Shopping
    service.saveEntryField('transport', 'carType', 'electric');
    service.saveEntryField('diet', 'dietType', 'meat-heavy');
    service.saveEntryField('shopping', 'categoryType', 'heavy');
    service.saveEntryField('shopping', 'monthlySpend', 500);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.080 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(400);
    expect(recent!.breakdown!.shopping).toBe(300 + 500 * 0.3);

    // 4. No Car/Other Car + Average Diet + Average Shopping + Travel
    service.saveEntryField('transport', 'carType', 'none');
    service.saveEntryField('diet', 'dietType', 'average');
    service.saveEntryField('shopping', 'categoryType', 'average');
    service.saveEntryField('shopping', 'monthlySpend', 100);
    service.saveEntryField('travel', 'flightHours', 5);
    service.saveEntryField('energy', 'electricityKwh', 200);
    service.saveEntryField('energy', 'renewablePercent', 30);
    service.saveEntryField('energy', 'gasTherm', 10);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(250);
    expect(recent!.breakdown!.shopping).toBe(150 + 100 * 0.2);
    expect(recent!.breakdown!.travel).toBe(5 * 90);
    expect(recent!.breakdown!.energy).toBeCloseTo(200 * (1 - 30/100) * 0.380 + 10 * 5.3, 1);
  });

  it('should request and load recommendations', fakeAsync(() => {
    service.loginWithGoogle();
    
    service.saveEntryField('transport', 'milesDriven', 500);
    service.saveEntryField('transport', 'carType', 'gas');
    service.saveEntryField('energy', 'electricityKwh', 400);
    service.saveEntryField('energy', 'renewablePercent', 20);
    service.saveEntryField('energy', 'gasTherm', 5);
    service.saveEntryField('diet', 'dietType', 'meat-heavy');
    service.saveEntryField('travel', 'flightHours', 10);

    service.requestGeminiRecommendations();
    tick(1000);

    const recs = service.recommendations();
    expect(recs).not.toBeNull();
    expect(recs?.actions.length).toBe(5);

    const firstAction = recs!.actions[0].action;
    service.acceptRecommendation(firstAction);
    expect(service.recommendations()?.acceptedActions).toContain(firstAction);

    const secondAction = recs!.actions[1].action;
    service.rejectRecommendation(secondAction);
    expect(service.recommendations()?.actions.some(a => a.action === secondAction)).toBeFalse();
  }));

  it('should join challenge and log it', () => {
    const consoleSpy = spyOn(console, 'log');
    service.joinChallenge('ch-1');
    expect(consoleSpy).toHaveBeenCalledWith('Joined challenge: ch-1');
  });

  it('should calculate streak count', () => {
    expect(service.streakCount()).toBe(0);
    service.loginWithGoogle();
    expect(service.streakCount()).toBe(3);
  });

  it('should handle edge cases and null branches', () => {
    service.logout();
    service.saveEntryField('diet', 'dietType', 'vegan');
    expect(service.entries().length).toBe(1);

    service.logout();
    expect(service.recommendations()).toBeNull();
    service.acceptRecommendation('Some Action');
    service.rejectRecommendation('Some Action');
    expect(service.recommendations()).toBeNull();

    service.loginWithGoogle();
    service.recommendations.set({
      recId: 'r1',
      source: 'gemini' as const,
      actions: [{ rank: 1, action: 'Act 1', category: 'energy' as const, impactEstimate: 10, reasoning: 'R1', difficulty: 'easy' as const }],
      generatedAt: new Date(),
      acceptedActions: ['Act 1']
    });
    service.acceptRecommendation('Act 1');
    expect(service.recommendations()?.acceptedActions.length).toBe(1);

    localStorage.clear();
    const mockRecs = {
      recId: 'test-rec',
      source: 'gemini' as const,
      actions: [],
      generatedAt: new Date(),
      acceptedActions: []
    };
    localStorage.setItem('carbon_user', JSON.stringify({ uid: 'mock-uid-12345', displayName: 'Alex' }));
    localStorage.setItem('carbon_recs_mock-uid-12345', JSON.stringify(mockRecs));
    const customService = new CarbonService();
    expect(customService.recommendations()).not.toBeNull();
    expect(customService.recommendations()?.recId).toBe('test-rec');
  });
});
