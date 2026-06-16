import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { AdvisorComponent } from './advisor.component';
import { CarbonService } from '../../core/carbon.service';
import { AIRecommendationAction } from '../../models/carbon.models';

describe('AdvisorComponent', () => {
  let component: AdvisorComponent;
  let fixture: ComponentFixture<AdvisorComponent>;
  let carbonService: CarbonService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [AdvisorComponent],
      providers: [CarbonService]
    }).compileComponents();

    fixture = TestBed.createComponent(AdvisorComponent);
    component = fixture.componentInstance;
    carbonService = TestBed.inject(CarbonService);
    carbonService.loginWithGoogle();
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should map categories to icons correctly', () => {
    expect(component.getCategoryIcon('transport')).toBe('directions_car');
    expect(component.getCategoryIcon('energy')).toBe('bolt');
    expect(component.getCategoryIcon('diet')).toBe('restaurant');
    expect(component.getCategoryIcon('shopping')).toBe('shopping_bag');
    expect(component.getCategoryIcon('travel')).toBe('flight');
    expect(component.getCategoryIcon('unknown')).toBe('nature_people');
  });

  it('should accept recommendation action', () => {
    const action: AIRecommendationAction = {
      rank: 1,
      action: 'Test Action',
      category: 'diet',
      impactEstimate: 10,
      reasoning: 'Test reason',
      difficulty: 'easy'
    };
    const acceptSpy = spyOn(carbonService, 'acceptRecommendation').and.callThrough();
    component.acceptAction(action);
    expect(acceptSpy).toHaveBeenCalledWith('Test Action');
  });

  it('should reject recommendation action', () => {
    const action: AIRecommendationAction = {
      rank: 2,
      action: 'Test Action 2',
      category: 'diet',
      impactEstimate: 10,
      reasoning: 'Test reason',
      difficulty: 'easy'
    };
    const rejectSpy = spyOn(carbonService, 'rejectRecommendation').and.callThrough();
    component.rejectAction(action);
    expect(rejectSpy).toHaveBeenCalledWith('Test Action 2');
  });

  it('should handle regeneration of suggestions', fakeAsync(() => {
    const requestSpy = spyOn(carbonService, 'requestGeminiRecommendations').and.callThrough();
    component.regenerateSuggestions();
    expect(component.isRegenerating()).toBeTrue();
    tick(1500);
    expect(requestSpy).toHaveBeenCalled();
    expect(component.isRegenerating()).toBeFalse();
  }));

  it('should compute active and accepted recommendations correctly', () => {
    const mockRecs = {
      recId: 'test-rec',
      source: 'gemini' as const,
      actions: [
        { rank: 1, action: 'Act 1', category: 'energy' as const, impactEstimate: 10, reasoning: 'R1', difficulty: 'easy' as const },
        { rank: 2, action: 'Act 2', category: 'diet' as const, impactEstimate: 20, reasoning: 'R2', difficulty: 'medium' as const }
      ],
      generatedAt: new Date(),
      acceptedActions: ['Act 1']
    };
    carbonService.recommendations.set(mockRecs);
    fixture.detectChanges();

    expect(component.activeRecommendations().length).toBe(1);
    expect(component.activeRecommendations()[0].action).toBe('Act 2');

    expect(component.acceptedRecommendations().length).toBe(1);
    expect(component.acceptedRecommendations()[0].action).toBe('Act 1');
  });

  it('should return empty lists if there are no recommendations', () => {
    carbonService.recommendations.set(null);
    expect(component.activeRecommendations()).toEqual([]);
    expect(component.acceptedRecommendations()).toEqual([]);
  });
});
