import { Component, OnInit, inject, ElementRef, ViewChild, AfterViewChecked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CarbonService } from '../../core/carbon.service';
import { GoogleChartsService } from '../../core/google-charts.service';

@Component({
  selector: 'app-calculator',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './calculator.component.html',
  styleUrls: ['./calculator.component.css']
})
export class CalculatorComponent implements OnInit, AfterViewChecked {
  carbonService = inject(CarbonService);
  chartsService = inject(GoogleChartsService);

  @ViewChild('breakdownChart') breakdownChartRef!: ElementRef;
  @ViewChild('comparisonChart') comparisonChartRef!: ElementRef;

  // Stepper State
  currentStep = 1;
  steps = [
    { num: 1, label: 'Transportation', icon: 'directions_car' },
    { num: 2, label: 'Home Energy', icon: 'bolt' },
    { num: 3, label: 'Diet & Food', icon: 'restaurant' },
    { num: 4, label: 'Shopping', icon: 'shopping_bag' },
    { num: 5, label: 'Air Travel', icon: 'flight' },
    { num: 6, label: 'Footprint Summary', icon: 'analytics' }
  ];

  // Local Form state (loaded from latest entry)
  form = {
    transport: { milesDriven: 0, carType: 'none' as any, publicTransportHours: 0 },
    energy: { electricityKwh: 0, gasTherm: 0, renewablePercent: 0 },
    diet: { dietType: 'average' as any },
    shopping: { monthlySpend: 0, categoryType: 'average' as any },
    travel: { flightHours: 0 }
  };

  chartRendered = false;

  ngOnInit() {
    this.loadLatestEntryData();
  }

  ngAfterViewChecked() {
    // Render charts when we transition to the results step
    if (this.currentStep === 6 && !this.chartRendered && this.breakdownChartRef && this.comparisonChartRef) {
      this.chartsService.load().then(() => {
        this.drawBreakdownCharts();
        this.chartRendered = true;
      });
    }
  }

  loadLatestEntryData() {
    const entry = this.carbonService.recentEntry();
    if (entry) {
      this.form = {
        transport: {
          milesDriven: entry.transport?.milesDriven ?? 0,
          carType: entry.transport?.carType ?? 'none',
          publicTransportHours: entry.transport?.publicTransportHours ?? 0
        },
        energy: {
          electricityKwh: entry.energy?.electricityKwh ?? 0,
          gasTherm: entry.energy?.gasTherm ?? 0,
          renewablePercent: entry.energy?.renewablePercent ?? 0
        },
        diet: {
          dietType: entry.diet?.dietType ?? 'average'
        },
        shopping: {
          monthlySpend: entry.shopping?.monthlySpend ?? 0,
          categoryType: entry.shopping?.categoryType ?? 'average'
        },
        travel: {
          flightHours: entry.travel?.flightHours ?? 0
        }
      };
    } else {
      this.form = {
        transport: { milesDriven: 0, carType: 'none', publicTransportHours: 0 },
        energy: { electricityKwh: 0, gasTherm: 0, renewablePercent: 0 },
        diet: { dietType: 'average' },
        shopping: { monthlySpend: 0, categoryType: 'average' },
        travel: { flightHours: 0 }
      };
    }
  }

  // Multi-step navigation
  setStep(num: number) {
    this.currentStep = num;
    if (num !== 6) {
      this.chartRendered = false;
    }
  }

  nextStep() {
    if (this.currentStep < 6) {
      this.setStep(this.currentStep + 1);
    }
  }

  prevStep() {
    if (this.currentStep > 1) {
      this.setStep(this.currentStep - 1);
    }
  }

  // Field level blur and change handlers (autosave to Firestore via LocalStorage service wrapper with range security checks)
  onFieldChange(category: string, field: string, value: any) {
    let sanitizedValue = value;

    if (typeof value === 'number') {
      if (value < 0 || isNaN(value)) {
        sanitizedValue = 0;
      }
      // Apply upper bounds matching validation schemas
      if (field === 'milesDriven' && value > 10000) sanitizedValue = 10000;
      if (field === 'publicTransportHours' && value > 168) sanitizedValue = 168;
      if (field === 'electricityKwh' && value > 100000) sanitizedValue = 100000;
      if (field === 'gasTherm' && value > 10000) sanitizedValue = 10000;
      if (field === 'renewablePercent' && value > 100) sanitizedValue = 100;
      if (field === 'monthlySpend' && value > 1000000) sanitizedValue = 1000000;
      if (field === 'flightHours' && value > 8760) sanitizedValue = 8760;
    } else if (field === 'carType') {
      const validTypes = ['electric', 'hybrid', 'gas', 'none'];
      if (!validTypes.includes(value)) sanitizedValue = 'none';
    } else if (field === 'dietType') {
      const validDiets = ['vegan', 'vegetarian', 'average', 'meat-heavy'];
      if (!validDiets.includes(value)) sanitizedValue = 'average';
    } else if (field === 'categoryType') {
      const validCategories = ['minimal', 'average', 'heavy'];
      if (!validCategories.includes(value)) sanitizedValue = 'average';
    }

    // Reflect sanitized values back to the UI form model immediately
    const categoryObj = (this.form as any)[category];
    if (categoryObj) {
      categoryObj[field] = sanitizedValue;
    }

    this.carbonService.saveEntryField(category, field, sanitizedValue);
  }

  // Card select helper
  selectOption(category: string, field: string, value: any) {
    const categoryObj = (this.form as any)[category];
    if (categoryObj) {
      categoryObj[field] = value;
    }
    this.onFieldChange(category, field, value);
  }

  drawBreakdownCharts() {
    const entry = this.carbonService.recentEntry();
    if (!entry || !entry.breakdown || !this.breakdownChartRef || !this.comparisonChartRef) return;

    try {
      const google = (window as any).google;

      // 1. Donut Chart: Breakdown by category
      const breakdownData = google.visualization.arrayToDataTable([
        ['Category', 'Emissions (kg CO2e)'],
        ['Transportation', entry.breakdown.transport],
        ['Home Energy', entry.breakdown.energy],
        ['Diet', entry.breakdown.diet],
        ['Shopping', entry.breakdown.shopping],
        ['Air Travel', entry.breakdown.travel]
      ]);

      const donutOptions = {
        title: 'Your Carbon Footprint Breakdown',
        pieHole: 0.4,
        backgroundColor: 'transparent',
        legend: { position: 'right', textStyle: { color: '#9ca3af' } },
        colors: ['#10b981', '#06b6d4', '#8b5cf6', '#f59e0b', '#f43f5e'],
        titleTextStyle: { color: '#f3f4f6', fontFamily: 'Outfit', fontSize: 16 },
        chartArea: { width: '90%', height: '80%' },
        height: 250
      };

      const donutChart = new google.visualization.PieChart(this.breakdownChartRef.nativeElement);
      donutChart.draw(breakdownData, donutOptions);

      // 2. Bar Chart: User vs Global vs Target
      const comparisonData = google.visualization.arrayToDataTable([
        ['Emissions Target', 'kg CO2e / Year', { role: 'style' }],
        ['Your Profile (Est. Annual)', (entry.totalCO2e || 0) * 12, '#10b981'],
        ['US National Average', 16000, '#6b7280'],
        ['Paris Agreement Limit', 2000, '#8b5cf6']
      ]);

      const barOptions = {
        title: 'Annual Emissions Comparison (kg CO2e)',
        backgroundColor: 'transparent',
        legend: { position: 'none' },
        hAxis: {
          textStyle: { color: '#9ca3af' },
          gridlines: { color: 'rgba(255,255,255,0.05)' }
        },
        vAxis: {
          textStyle: { color: '#9ca3af' }
        },
        titleTextStyle: { color: '#f3f4f6', fontFamily: 'Outfit', fontSize: 16 },
        chartArea: { width: '80%', height: '70%' },
        height: 250
      };

      const barChart = new google.visualization.BarChart(this.comparisonChartRef.nativeElement);
      barChart.draw(comparisonData, barOptions);

    } catch (error) {
      console.error('Error drawing calculator charts:', error);
    }
  }
}
