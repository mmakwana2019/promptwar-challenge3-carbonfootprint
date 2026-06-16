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

  it('should sanitize negative and NaN values in onFieldChange', () => {
    const saveSpy = spyOn(carbonService, 'saveEntryField').and.callThrough();
    component.onFieldChange('transport', 'milesDriven', -100);
    expect(component.form.transport.milesDriven).toBe(0);
    expect(saveSpy).toHaveBeenCalledWith('transport', 'milesDriven', 0);

    component.onFieldChange('transport', 'milesDriven', NaN);
    expect(component.form.transport.milesDriven).toBe(0);
  });

  it('should enforce upper bounds in onFieldChange', () => {
    component.onFieldChange('transport', 'milesDriven', 20000);
    expect(component.form.transport.milesDriven).toBe(10000);

    component.onFieldChange('transport', 'publicTransportHours', 200);
    expect(component.form.transport.publicTransportHours).toBe(168);

    component.onFieldChange('energy', 'electricityKwh', 200000);
    expect(component.form.energy.electricityKwh).toBe(100000);

    component.onFieldChange('energy', 'gasTherm', 20000);
    expect(component.form.energy.gasTherm).toBe(10000);

    component.onFieldChange('energy', 'renewablePercent', 150);
    expect(component.form.energy.renewablePercent).toBe(100);

    component.onFieldChange('shopping', 'monthlySpend', 2000000);
    expect(component.form.shopping.monthlySpend).toBe(1000000);

    component.onFieldChange('travel', 'flightHours', 10000);
    expect(component.form.travel.flightHours).toBe(8760);
  });

  it('should validate string types in onFieldChange', () => {
    component.onFieldChange('transport', 'carType', 'gas');
    expect(component.form.transport.carType).toBe('gas');

    component.onFieldChange('transport', 'carType', 'invalid-car');
    expect(component.form.transport.carType).toBe('none');

    component.onFieldChange('diet', 'dietType', 'vegan');
    expect(component.form.diet.dietType).toBe('vegan');

    component.onFieldChange('diet', 'dietType', 'invalid-diet');
    expect(component.form.diet.dietType).toBe('average');

    component.onFieldChange('shopping', 'categoryType', 'minimal');
    expect(component.form.shopping.categoryType).toBe('minimal');

    component.onFieldChange('shopping', 'categoryType', 'invalid-category');
    expect(component.form.shopping.categoryType).toBe('average');
  });

  it('should handle null/missing fields during loadLatestEntryData', () => {
    carbonService.entries.set([]);
    component.loadLatestEntryData();
    expect(component.form.transport.milesDriven).toBe(0);

    carbonService.entries.set([{
      entryId: 'e1',
      date: '2026-06'
    } as any]);
    component.loadLatestEntryData();
    expect(component.form.transport.milesDriven).toBe(0);
    expect(component.form.transport.carType).toBe('none');
    expect(component.form.diet.dietType).toBe('average');
  });

  it('should return immediately in drawBreakdownCharts if no recent entry exists', () => {
    carbonService.entries.set([]);
    expect(component.drawBreakdownCharts()).toBeUndefined();
  });
});
