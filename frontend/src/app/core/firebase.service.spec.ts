import { TestBed } from '@angular/core/testing';
import { FirebaseService } from './firebase.service';
import * as firebaseApp from 'firebase/app';
import * as firebaseAppCheck from 'firebase/app-check';

describe('FirebaseService', () => {
  let service: FirebaseService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FirebaseService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should default to not enabled in unit testing environment', () => {
    expect(service.isFirebaseEnabled).toBeFalse();
  });

  it('should attempt initialization and enable firebase when isTestingEnv is false', () => {
    const customService = new FirebaseService();
    customService.isTestingEnv = false;
    (customService as any).initFirebase();
    expect(customService.isFirebaseEnabled).toBeTrue();
  });

  it('should handle app check initialization in production hostname', () => {
    const customService = new FirebaseService();
    customService.isTestingEnv = false;
    spyOn(customService, 'getHostname').and.returnValue('promptwar-carbonfootprint.web.app');
    const appCheckSpy = spyOn(customService, 'initializeAppCheck').and.returnValue({} as any);
    (customService as any).initFirebase();
    expect(customService.isFirebaseEnabled).toBeTrue();
    expect(appCheckSpy).toHaveBeenCalled();
  });

  it('should handle App Check initialization errors gracefully', () => {
    const customService = new FirebaseService();
    customService.isTestingEnv = false;
    spyOn(customService, 'getHostname').and.returnValue('promptwar-carbonfootprint.web.app');
    const appCheckSpy = spyOn(customService, 'initializeAppCheck').and.throwError('App Check failed');
    (customService as any).initFirebase();
    expect(customService.isFirebaseEnabled).toBeTrue();
    expect(appCheckSpy).toHaveBeenCalled();
  });

  it('should handle general Firebase initialization errors', () => {
    const customService = new FirebaseService();
    customService.isTestingEnv = false;
    spyOn(customService, 'getApps').and.returnValue([]);
    const appSpy = spyOn(customService, 'initializeApp').and.throwError('Failed to initialize');
    (customService as any).initFirebase();
    expect(customService.isFirebaseEnabled).toBeFalse();
    expect(appSpy).toHaveBeenCalled();
  });
});
