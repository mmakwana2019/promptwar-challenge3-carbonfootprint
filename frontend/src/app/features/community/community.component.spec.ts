import { TestBed, ComponentFixture } from '@angular/core/testing';
import { CommunityComponent } from './community.component';
import { CarbonService } from '../../core/carbon.service';

describe('CommunityComponent', () => {
  let component: CommunityComponent;
  let fixture: ComponentFixture<CommunityComponent>;
  let carbonService: CarbonService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CommunityComponent],
      providers: [CarbonService]
    }).compileComponents();

    fixture = TestBed.createComponent(CommunityComponent);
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

  it('should join and leave challenges', () => {
    const challenge = {
      challengeId: 'ch-2',
      title: 'Commute Clean',
      description: 'Test',
      startDate: '2026-06-01',
      endDate: '2026-06-30',
      type: 'transport',
      targetReduction: 80
    };
    
    expect(component.isJoined('ch-2')).toBeFalse();
    const joinSpy = spyOn(carbonService, 'joinChallenge').and.callThrough();
    component.joinChallenge(challenge);
    expect(component.isJoined('ch-2')).toBeTrue();
    expect(joinSpy).toHaveBeenCalledWith('ch-2');

    component.joinChallenge(challenge);
    expect(component.isJoined('ch-2')).toBeFalse();
  });

  it('should compute badges correctly under different user profile configurations', () => {
    let b = component.badges();
    expect(b.find(x => x.id === 'pioneer')?.unlocked).toBeTrue();
    expect(b.find(x => x.id === 'scholar')?.unlocked).toBeFalse();
    expect(b.find(x => x.id === 'solar')?.unlocked).toBeFalse();
    expect(b.find(x => x.id === 'commuter')?.unlocked).toBeFalse();

    carbonService.entries.set([]);
    b = component.badges();
    expect(b.find(x => x.id === 'pioneer')?.unlocked).toBeFalse();

    carbonService.entries.set([
      {
        entryId: 'default',
        date: '2026-06',
        transport: { milesDriven: 0, carType: 'electric', publicTransportHours: 0 },
        energy: { electricityKwh: 100, gasTherm: 0, renewablePercent: 60 },
        diet: { dietType: 'vegan' },
        shopping: { monthlySpend: 0, categoryType: 'minimal' },
        travel: { flightHours: 0 }
      }
    ]);
    carbonService.recommendations.set({
      recId: 'r1',
      source: 'gemini' as const,
      actions: [],
      generatedAt: new Date(),
      acceptedActions: ['Act 1']
    });
    
    b = component.badges();
    expect(b.find(x => x.id === 'scholar')?.unlocked).toBeTrue();
    expect(b.find(x => x.id === 'solar')?.unlocked).toBeTrue();
    expect(b.find(x => x.id === 'commuter')?.unlocked).toBeTrue();
  });
});
