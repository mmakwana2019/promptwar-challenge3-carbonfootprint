import { Component, OnInit, inject, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CarbonService } from '../../core/carbon.service';
import { GoogleChartsService } from '../../core/google-charts.service';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent implements OnInit, AfterViewInit {
  carbonService = inject(CarbonService);
  chartsService = inject(GoogleChartsService);

  @ViewChild('trendChart') trendChartRef!: ElementRef;

  // Local component states
  goalPercent = 20;
  goalTarget = 4000;
  isSavingGoal = false;
  showMapGrid = true;

  // Maps properties (mock coordinates for beautiful map representation)
  userCoordinates = { lat: 37.7749, lng: -122.4194 }; // default San Francisco
  regionalAvg = 520; // kg CO2e / month

  ngOnInit() {
    const profile = this.carbonService.userProfile();
    if (profile && profile.goals) {
      this.goalPercent = profile.goals.targetPercent || 20;
      this.goalTarget = profile.goals.targetCO2e || 4000;
    } else {
      this.goalPercent = 20;
      this.goalTarget = 4000;
    }
  }

  ngAfterViewInit() {
    // Render the Google Chart once scripts are loaded
    this.chartsService.load().then(() => {
      this.drawTrendChart();
    });
  }

  updateGoals() {
    this.isSavingGoal = true;
    setTimeout(() => {
      const profile = this.carbonService.userProfile();
      if (profile) {
        profile.goals = {
          targetPercent: this.goalPercent,
          targetCO2e: this.goalTarget,
          targetDate: '2026-12'
        };
        this.carbonService.userProfile.set({ ...profile });
        localStorage.setItem('carbon_user', JSON.stringify(profile));
      }
      this.isSavingGoal = false;
      this.drawTrendChart();
    }, 500);
  }

  drawTrendChart() {
    if (!this.trendChartRef) return;
    
    const entries = this.carbonService.entries();
    if (entries.length === 0) return;

    // Format data for Google Charts
    const sorted = [...entries].sort((a, b) => a.date.localeCompare(b.date));
    
    const dataArray: any[][] = [['Month', 'Your Footprint', 'Target Goal']];
    sorted.forEach(entry => {
      const monthLabel = entry.date;
      const val = entry.totalCO2e || 0;
      // Calculate target based on goal target divided by 12 (monthly)
      const target = Math.round((this.goalTarget / 12) * 10) / 10;
      dataArray.push([monthLabel, val, target]);
    });

    try {
      const google = (window as any).google;
      const data = google.visualization.arrayToDataTable(dataArray);

      const options = {
        title: 'Monthly Carbon Footprint Trend (kg CO2e)',
        curveType: 'function',
        legend: { position: 'bottom' },
        backgroundColor: 'transparent',
        colors: ['#10b981', '#8b5cf6'],
        hAxis: {
          textStyle: { color: '#9ca3af' },
          gridlines: { color: 'rgba(255,255,255,0.05)' }
        },
        vAxis: {
          textStyle: { color: '#9ca3af' },
          gridlines: { color: 'rgba(255,255,255,0.05)' }
        },
        titleTextStyle: { color: '#f3f4f6', fontFamily: 'Outfit' },
        legendTextStyle: { color: '#f3f4f6' },
        chartArea: { width: '85%', height: '70%' },
        height: 300
      };

      const chart = new google.visualization.LineChart(this.trendChartRef.nativeElement);
      chart.draw(data, options);
    } catch (err) {
      console.error('Error drawing google chart:', err);
    }
  }
}
