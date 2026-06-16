import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { DashboardComponent } from './dashboard.component';
import { CarbonService } from '../../core/carbon.service';
import { GoogleChartsService } from '../../core/google-charts.service';
import { ElementRef } from '@angular/core';

describe('DashboardComponent', () => {
  let component: DashboardComponent;
  let fixture: ComponentFixture<DashboardComponent>;
  let carbonService: CarbonService;
  let chartsService: GoogleChartsService;

  beforeEach(async () => {
    localStorage.clear();
    (window as any).google = {
      visualization: {
        arrayToDataTable: (data: any) => ({}),
        LineChart: class {
          draw() {}
        }
      }
    };
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [CarbonService, GoogleChartsService]
    }).compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    carbonService = TestBed.inject(CarbonService);
    chartsService = TestBed.inject(GoogleChartsService);
    carbonService.loginWithGoogle();
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize goals from profile on init', () => {
    expect(component.goalPercent).toBe(25);
    expect(component.goalTarget).toBe(4500);
  });

  it('should update goals and redraw charts', fakeAsync(() => {
    const drawSpy = jasmine.createSpy('draw');
    (window as any).google = {
      visualization: {
        arrayToDataTable: (data: any) => data,
        LineChart: class {
          draw = drawSpy;
        }
      }
    };
    component.trendChartRef = new ElementRef(document.createElement('div'));

    component.goalPercent = 30;
    component.goalTarget = 3600;
    component.updateGoals();
    expect(component.isSavingGoal).toBeTrue();
    tick(500);

    expect(component.isSavingGoal).toBeFalse();
    const profile = carbonService.userProfile();
    expect(profile?.goals.targetPercent).toBe(30);
    expect(profile?.goals.targetCO2e).toBe(3600);
    expect(drawSpy).toHaveBeenCalled();
  }));

  it('should draw trend chart after view init', fakeAsync(() => {
    const drawSpy = jasmine.createSpy('draw');
    (window as any).google = {
      visualization: {
        arrayToDataTable: (data: any) => data,
        LineChart: class {
          draw = drawSpy;
        }
      }
    };
    component.trendChartRef = new ElementRef(document.createElement('div'));
    
    spyOn(chartsService, 'load').and.returnValue(Promise.resolve());
    component.ngAfterViewInit();
    tick();

    expect(chartsService.load).toHaveBeenCalled();
    expect(drawSpy).toHaveBeenCalled();
  }));

  it('should handle errors gracefully during trend chart drawing', () => {
    const consoleSpy = spyOn(console, 'error');
    delete (window as any).google;
    component.trendChartRef = new ElementRef(document.createElement('div'));
    
    component.drawTrendChart();
    expect(consoleSpy).toHaveBeenCalled();
  });

  it('should return immediately if no elements or entries', () => {
    component.trendChartRef = undefined as any;
    expect(component.drawTrendChart()).toBeUndefined();

    component.trendChartRef = new ElementRef(document.createElement('div'));
    carbonService.entries.set([]);
    expect(component.drawTrendChart()).toBeUndefined();
  });
});
