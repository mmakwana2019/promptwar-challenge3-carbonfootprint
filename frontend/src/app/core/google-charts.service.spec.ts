import { TestBed } from '@angular/core/testing';
import { GoogleChartsService } from './google-charts.service';

describe('GoogleChartsService', () => {
  let service: GoogleChartsService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(GoogleChartsService);
    // Cleanup window properties
    delete (window as any).google;
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should load script if google.charts is not loaded', (done) => {
    const appendSpy = spyOn(document.head, 'appendChild').and.callFake((el: any) => {
      setTimeout(() => {
        (window as any).google = {
          charts: {
            load: jasmine.createSpy('load'),
            setOnLoadCallback: jasmine.createSpy('setOnLoadCallback').and.callFake((cb: Function) => cb())
          }
        };
        if (el.onload) el.onload();
      }, 10);
      return el;
    });

    service.load().then(() => {
      expect(appendSpy).toHaveBeenCalled();
      expect((window as any).google.charts.load).toHaveBeenCalledWith('current', { packages: ['corechart'] });
      done();
    });
  });

  it('should resolve immediately if already loaded', (done) => {
    (window as any).google = {
      charts: {}
    };
    (service as any).loaded = true;

    service.load().then(() => {
      expect((service as any).loaded).toBeTrue();
      done();
    });
  });

  it('should resolve using active loadingPromise if loading is in progress', (done) => {
    let resolveFn: Function = () => {};
    const promise = new Promise<void>((resolve) => {
      resolveFn = resolve;
    });
    (service as any).loadingPromise = promise;

    service.load().then(() => {
      expect((service as any).loadingPromise).toBe(promise);
      done();
    });

    resolveFn();
  });

  it('should resolve if window.google.charts is already defined on init load', (done) => {
    (window as any).google = {
      charts: {}
    };
    service.load().then(() => {
      expect((service as any).loaded).toBeTrue();
      done();
    });
  });
});
