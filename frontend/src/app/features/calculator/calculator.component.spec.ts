import { TestBed, ComponentFixture, fakeAsync, tick } from '@angular/core/testing';
import { CalculatorComponent } from './calculator.component';
import { CarbonService } from '../../core/carbon.service';
import { GoogleChartsService } from '../../core/google-charts.service';
import { ElementRef } from '@angular/core';

describe('CalculatorComponent', () => {
  let component: CalculatorComponent;
  let fixture: ComponentFixture<CalculatorComponent>;
  let carbonService: CarbonService;
  let chartsService: GoogleChartsService;

  beforeEach(async () => {
    localStorage.clear();
    await TestBed.configureTestingModule({
      imports: [CalculatorComponent],
      providers: [CarbonService, GoogleChartsService]
    }).compileComponents();

    fixture = TestBed.createComponent(CalculatorComponent);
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

  it('should load latest entry data on init', () => {
    component.loadLatestEntryData();
    expect(component.form.transport.milesDriven).toBe(450);
    expect(component.form.diet.dietType).toBe('average');
  });

  it('should navigate between steps', () => {
    expect(component.currentStep).toBe(1);
    component.nextStep();
    expect(component.currentStep).toBe(2);
    component.prevStep();
    expect(component.currentStep).toBe(1);
    component.setStep(6);
    expect(component.currentStep).toBe(6);
  });

  it('should not go below step 1 or above step 6', () => {
    component.setStep(1);
    component.prevStep();
    expect(component.currentStep).toBe(1);

    component.setStep(6);
    component.nextStep();
    expect(component.currentStep).toBe(6);
  });

  it('should trigger save on field change', () => {
    const saveSpy = spyOn(carbonService, 'saveEntryField').and.callThrough();
    component.onFieldChange('diet', 'dietType', 'vegan');
    expect(saveSpy).toHaveBeenCalledWith('diet', 'dietType', 'vegan');
  });

  it('should select card option and save', () => {
    const saveSpy = spyOn(carbonService, 'saveEntryField').and.callThrough();
    component.selectOption('diet', 'dietType', 'vegetarian');
    expect(component.form.diet.dietType).toBe('vegetarian');
    expect(saveSpy).toHaveBeenCalledWith('diet', 'dietType', 'vegetarian');
  });

  it('should draw charts when reaching results step (step 6)', fakeAsync(() => {
    const drawPieSpy = jasmine.createSpy('draw');
    const drawBarSpy = jasmine.createSpy('draw');
    (window as any).google = {
      visualization: {
        arrayToDataTable: (data: any) => data,
        PieChart: class {
          draw = drawPieSpy;
        },
        BarChart: class {
          draw = drawBarSpy;
        }
      }
    };

    spyOn(chartsService, 'load').and.returnValue(Promise.resolve());

    component.breakdownChartRef = new ElementRef(document.createElement('div'));
    component.comparisonChartRef = new ElementRef(document.createElement('div'));

    component.setStep(6);
    component.ngAfterViewChecked();
    tick();

    expect(chartsService.load).toHaveBeenCalled();
    expect(drawPieSpy).toHaveBeenCalled();
    expect(drawBarSpy).toHaveBeenCalled();
    expect(component.chartRendered).toBeTrue();

    component.setStep(1);
    expect(component.chartRendered).toBeFalse();
  }));

  it('should handle errors gracefully during chart drawing', () => {
    const consoleSpy = spyOn(console, 'error');
    delete (window as any).google;
    component.breakdownChartRef = new ElementRef(document.createElement('div'));
    component.comparisonChartRef = new ElementRef(document.createElement('div'));
    
    component.drawBreakdownCharts();
    expect(consoleSpy).toHaveBeenCalled();
  });
});
