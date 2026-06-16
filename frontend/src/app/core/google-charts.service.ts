import { Injectable } from '@angular/core';

@Injectable({
  providedIn: 'root'
})
export class GoogleChartsService {
  private loaded = false;
  private loadingPromise: Promise<void> | null = null;

  load(): Promise<void> {
    if (this.loaded) return Promise.resolve();
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = new Promise((resolve) => {
      // Check if already loaded in index.html or previously
      if ((window as any).google && (window as any).google.charts) {
        this.loaded = true;
        resolve();
        return;
      }

      const script = document.createElement('script');
      script.src = 'https://www.gstatic.com/charts/loader.js';
      script.type = 'text/javascript';
      script.async = true;
      script.onload = () => {
        (window as any).google.charts.load('current', { packages: ['corechart'] });
        (window as any).google.charts.setOnLoadCallback(() => {
          this.loaded = true;
          resolve();
        });
      };
      document.head.appendChild(script);
    });

    return this.loadingPromise;
  }
}
