import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { CarbonService } from './carbon.service';
import { CarbonEntry } from '../models/carbon.models';
import { FirebaseService } from './firebase.service';

describe('CarbonService', () => {
  let service: CarbonService;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    service = TestBed.inject(CarbonService);
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should login with Google', () => {
    service.loginWithGoogle();
    expect(service.userProfile()).not.toBeNull();
    expect(service.userProfile()?.displayName).toBe('Alex Green');
    expect(service.isAuthenticated()).toBeTrue();
  });

  it('should login with Email', () => {
    service.loginWithEmail('test@test.com');
    expect(service.userProfile()).not.toBeNull();
    expect(service.userProfile()?.displayName).toBe('test');
    expect(service.userProfile()?.email).toBe('test@test.com');
  });

  it('should logout', () => {
    service.loginWithGoogle();
    service.logout();
    expect(service.userProfile()).toBeNull();
    expect(service.entries().length).toBe(0);
    expect(service.recommendations()).toBeNull();
  });

  it('should load entries from localStorage if exists', () => {
    const mockEntries: CarbonEntry[] = [{
      entryId: 'test-id',
      date: '2026-06',
      transport: { milesDriven: 100, carType: 'gas', publicTransportHours: 0 },
      energy: { electricityKwh: 100, gasTherm: 0, renewablePercent: 0 },
      diet: { dietType: 'vegan' },
      shopping: { monthlySpend: 0, categoryType: 'minimal' },
      travel: { flightHours: 0 },
      totalCO2e: 100,
      breakdown: { transport: 40.4, energy: 38, diet: 120, shopping: 50, travel: 0 }
    }];
    localStorage.setItem('carbon_user', JSON.stringify({ uid: 'mock-uid-12345', displayName: 'Alex' }));
    localStorage.setItem('carbon_entries_mock-uid-12345', JSON.stringify(mockEntries));
    
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const customService = TestBed.inject(CarbonService);
    expect(customService.entries().length).toBe(1);
    expect(customService.entries()[0].entryId).toBe('test-id');
  });

  it('should save entry fields and calculate footprint locally for different configurations', () => {
    service.loginWithGoogle();
    
    // 1. Gas Car + Vegan Diet
    service.saveEntryField('transport', 'milesDriven', 100);
    service.saveEntryField('transport', 'carType', 'gas');
    service.saveEntryField('transport', 'publicTransportHours', 10);
    service.saveEntryField('diet', 'dietType', 'vegan');
    
    let recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.404 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(120);

    // 2. Hybrid Car + Vegetarian Diet + Minimal Shopping
    service.saveEntryField('transport', 'carType', 'hybrid');
    service.saveEntryField('diet', 'dietType', 'vegetarian');
    service.saveEntryField('shopping', 'categoryType', 'minimal');
    service.saveEntryField('shopping', 'monthlySpend', 200);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.200 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(150);
    expect(recent!.breakdown!.shopping).toBe(50 + 200 * 0.1);

    // 3. Electric Car + Meat-heavy Diet + Heavy Shopping
    service.saveEntryField('transport', 'carType', 'electric');
    service.saveEntryField('diet', 'dietType', 'meat-heavy');
    service.saveEntryField('shopping', 'categoryType', 'heavy');
    service.saveEntryField('shopping', 'monthlySpend', 500);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(100 * 0.080 + 10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(400);
    expect(recent!.breakdown!.shopping).toBe(300 + 500 * 0.3);

    // 4. No Car/Other Car + Average Diet + Average Shopping + Travel
    service.saveEntryField('transport', 'carType', 'none');
    service.saveEntryField('diet', 'dietType', 'average');
    service.saveEntryField('shopping', 'categoryType', 'average');
    service.saveEntryField('shopping', 'monthlySpend', 100);
    service.saveEntryField('travel', 'flightHours', 5);
    service.saveEntryField('energy', 'electricityKwh', 200);
    service.saveEntryField('energy', 'renewablePercent', 30);
    service.saveEntryField('energy', 'gasTherm', 10);
    
    recent = service.recentEntry();
    expect(recent!.breakdown!.transport).toBeCloseTo(10 * 0.098, 1);
    expect(recent!.breakdown!.diet).toBe(250);
    expect(recent!.breakdown!.shopping).toBe(150 + 100 * 0.2);
    expect(recent!.breakdown!.travel).toBe(5 * 90);
    expect(recent!.breakdown!.energy).toBeCloseTo(200 * (1 - 30/100) * 0.380 + 10 * 5.3, 1);
  });

  it('should request and load recommendations', fakeAsync(() => {
    service.loginWithGoogle();
    
    service.saveEntryField('transport', 'milesDriven', 500);
    service.saveEntryField('transport', 'carType', 'gas');
    service.saveEntryField('energy', 'electricityKwh', 400);
    service.saveEntryField('energy', 'renewablePercent', 20);
    service.saveEntryField('energy', 'gasTherm', 5);
    service.saveEntryField('diet', 'dietType', 'meat-heavy');
    service.saveEntryField('travel', 'flightHours', 10);

    service.requestGeminiRecommendations();
    tick(1000);

    const recs = service.recommendations();
    expect(recs).not.toBeNull();
    expect(recs?.actions.length).toBe(5);

    const firstAction = recs!.actions[0].action;
    service.acceptRecommendation(firstAction);
    expect(service.recommendations()?.acceptedActions).toContain(firstAction);

    const secondAction = recs!.actions[1].action;
    service.rejectRecommendation(secondAction);
    expect(service.recommendations()?.actions.some(a => a.action === secondAction)).toBeFalse();
  }));

  it('should join challenge and log it', () => {
    const consoleSpy = spyOn(console, 'log');
    service.joinChallenge('ch-1');
    expect(consoleSpy).toHaveBeenCalledWith('Joined challenge: ch-1');
  });

  it('should calculate streak count', () => {
    expect(service.streakCount()).toBe(0);
    service.loginWithGoogle();
    expect(service.streakCount()).toBe(3);
  });

  it('should handle edge cases and null branches', () => {
    service.logout();
    service.saveEntryField('diet', 'dietType', 'vegan');
    expect(service.entries().length).toBe(0);

    service.logout();
    expect(service.recommendations()).toBeNull();
    service.acceptRecommendation('Some Action');
    service.rejectRecommendation('Some Action');
    expect(service.recommendations()).toBeNull();

    service.loginWithGoogle();
    service.recommendations.set({
      recId: 'r1',
      source: 'gemini' as const,
      actions: [{ rank: 1, action: 'Act 1', category: 'energy' as const, impactEstimate: 10, reasoning: 'R1', difficulty: 'easy' as const }],
      generatedAt: new Date(),
      acceptedActions: ['Act 1']
    });
    service.acceptRecommendation('Act 1');
    expect(service.recommendations()?.acceptedActions.length).toBe(1);

    localStorage.clear();
    const mockRecs = {
      recId: 'test-rec',
      source: 'gemini' as const,
      actions: [],
      generatedAt: new Date(),
      acceptedActions: []
    };
    localStorage.setItem('carbon_user', JSON.stringify({ uid: 'mock-uid-12345', displayName: 'Alex' }));
    localStorage.setItem('carbon_recs_mock-uid-12345', JSON.stringify(mockRecs));
    
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const customService = TestBed.inject(CarbonService);
    expect(customService.recommendations()).not.toBeNull();
    expect(customService.recommendations()?.recId).toBe('test-rec');
  });

  it('should cover Firebase paths when Firebase is enabled', fakeAsync(() => {
    // 1. Reset and configure TestBed
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const firebaseService = TestBed.inject(FirebaseService);
    
    // Enable Firebase state mock
    firebaseService.isFirebaseEnabled = true;
    firebaseService.auth = { uid: 'auth-user-id' } as any;
    firebaseService.db = {} as any;
    firebaseService.functions = {} as any;

    // Spy on FirebaseService exposed properties
    spyOn(firebaseService, 'onAuthStateChanged').and.returnValue(() => {});
    spyOn(firebaseService, 'onSnapshot').and.returnValue(() => {});
    spyOn(firebaseService, 'signInWithPopup').and.returnValue(Promise.resolve({} as any));
    spyOn(firebaseService, 'signInWithEmailAndPassword').and.returnValue(Promise.resolve({} as any));
    spyOn(firebaseService, 'createUserWithEmailAndPassword').and.returnValue(Promise.resolve({} as any));
    spyOn(firebaseService, 'signOut').and.returnValue(Promise.resolve());
    spyOn(firebaseService, 'doc').and.returnValue({} as any);
    spyOn(firebaseService, 'collection').and.returnValue({} as any);
    spyOn(firebaseService, 'query').and.returnValue({} as any);
    spyOn(firebaseService, 'orderBy').and.returnValue({} as any);
    spyOn(firebaseService, 'limit').and.returnValue({} as any);
    spyOn(firebaseService, 'setDoc').and.returnValue(Promise.resolve());
    spyOn(firebaseService, 'updateDoc').and.returnValue(Promise.resolve());
    
    const callableSpy = jasmine.createSpy('callable').and.returnValue(Promise.resolve({}));
    spyOn(firebaseService, 'httpsCallable').and.returnValue(callableSpy as any);

    const customService = TestBed.inject(CarbonService);
    expect(customService.firebaseService.isFirebaseEnabled).toBeTrue();

    // Set user profile to mock authenticated state
    customService.userProfile.set({
      uid: 'firebase-uid-999',
      displayName: 'Firebase User',
      email: 'test@firebase.com',
      createdAt: new Date(),
      region: 'US',
      goals: { targetPercent: 20, targetCO2e: 4000, targetDate: '' },
      averageCO2e: 100
    });

    // Set entries to satisfy recentEntry check in requestGeminiRecommendations()
    customService.entries.set([{
      entryId: 'e-firebase-1',
      date: '2026-06',
      transport: { milesDriven: 120, carType: 'gas', publicTransportHours: 2 },
      energy: { electricityKwh: 100, gasTherm: 10, renewablePercent: 0 },
      diet: { dietType: 'average' },
      shopping: { monthlySpend: 100, categoryType: 'average' },
      travel: { flightHours: 0 }
    } as any]);

    // 2. Test Firebase auth paths
    customService.loginWithGoogle();
    tick();
    expect(firebaseService.signInWithPopup).toHaveBeenCalled();
    
    customService.loginWithEmail('test@firebase.com');
    tick();
    expect(firebaseService.signInWithEmailAndPassword).toHaveBeenCalled();

    // 3. Test Firebase firestore write paths
    customService.saveEntryField('transport', 'milesDriven', 120);
    tick();
    expect(firebaseService.setDoc).toHaveBeenCalled();

    // 4. Test Firebase callable functions
    customService.requestGeminiRecommendations();
    tick(1000);
    expect(firebaseService.httpsCallable).toHaveBeenCalled();
    expect(callableSpy).toHaveBeenCalled();

    // Set a mock recommendation to allow accept/reject recommendations path coverage
    customService.recommendations.set({
      recId: 'rec-firebase-1',
      source: 'gemini',
      actions: [{ rank: 1, action: 'action', category: 'transport', impactEstimate: 10, reasoning: 'Reason', difficulty: 'easy' }],
      generatedAt: new Date(),
      acceptedActions: []
    });

    // 5. Test Firebase recommendation updates
    customService.acceptRecommendation('action');
    customService.rejectRecommendation('action');
    tick();
    expect(firebaseService.updateDoc).toHaveBeenCalled();

    // 6. Test logout
    customService.logout();
    tick();
    expect(firebaseService.signOut).toHaveBeenCalled();
  }));

  it('should execute Firebase auth, snapshot callbacks and catch blocks correctly', fakeAsync(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const firebaseService = TestBed.inject(FirebaseService);
    
    // Enable Firebase state mock
    firebaseService.isFirebaseEnabled = true;
    firebaseService.auth = { uid: 'auth-user-id' } as any;
    firebaseService.db = {} as any;
    firebaseService.functions = {} as any;

    let authCallback: any;
    spyOn(firebaseService, 'onAuthStateChanged').and.callFake((auth, cb) => {
      authCallback = cb;
      return () => {};
    });

    let profileCallback: any;
    let entriesCallback: any;
    let recsCallback: any;
    let snapshotCallCount = 0;
    spyOn(firebaseService, 'onSnapshot').and.callFake((refOrQuery, cb) => {
      snapshotCallCount++;
      if (snapshotCallCount === 1) {
        profileCallback = cb;
      } else if (snapshotCallCount === 2) {
        entriesCallback = cb;
      } else if (snapshotCallCount === 3) {
        recsCallback = cb;
      }
      return () => {};
    });

    // Define all other spies at the start to prevent real Firestore SDK executions
    const signInPopupSpy = spyOn(firebaseService, 'signInWithPopup').and.returnValue(Promise.resolve({} as any));
    const signInEmailSpy = spyOn(firebaseService, 'signInWithEmailAndPassword').and.returnValue(Promise.resolve({} as any));
    const createUserSpy = spyOn(firebaseService, 'createUserWithEmailAndPassword').and.returnValue(Promise.resolve({} as any));
    const signOutSpy = spyOn(firebaseService, 'signOut').and.returnValue(Promise.resolve());
    const docSpy = spyOn(firebaseService, 'doc').and.returnValue({} as any);
    const collectionSpy = spyOn(firebaseService, 'collection').and.returnValue({} as any);
    const querySpy = spyOn(firebaseService, 'query').and.returnValue({} as any);
    const orderBySpy = spyOn(firebaseService, 'orderBy').and.returnValue({} as any);
    const limitSpy = spyOn(firebaseService, 'limit').and.returnValue({} as any);
    const setDocSpy = spyOn(firebaseService, 'setDoc').and.returnValue(Promise.resolve());
    const updateDocSpy = spyOn(firebaseService, 'updateDoc').and.returnValue(Promise.resolve());
    
    const dummyCallable = jasmine.createSpy('dummyCallable').and.returnValue(Promise.resolve({}));
    const httpsCallableSpy = spyOn(firebaseService, 'httpsCallable').and.returnValue(dummyCallable as any);

    // We instantiate CarbonService to register callbacks
    const customService = TestBed.inject(CarbonService);
    expect(authCallback).toBeDefined();

    // 1. Trigger auth callbacks
    // A. User logged in
    const mockFirebaseUser = {
      uid: 'firebase-uid-abc',
      displayName: 'Firebase Custom User',
      email: 'custom@firebase.com'
    } as any;
    authCallback(mockFirebaseUser);
    expect(customService.userProfile()?.uid).toBe('firebase-uid-abc');

    // B. User logged out
    authCallback(null);
    expect(customService.userProfile()).toBeNull();

    // Re-authenticate user to check snapshot callbacks
    authCallback(mockFirebaseUser);

    // 2. Trigger snapshot callbacks
    // A. Profile changes
    const mockProfileSnap = {
      exists: () => true,
      data: () => ({
        goals: { targetPercent: 18, targetCO2e: 4200, targetDate: '2026-11' },
        averageCO2e: 512.4
      })
    } as any;
    profileCallback(mockProfileSnap);
    expect(customService.userProfile()?.goals.targetPercent).toBe(18);
    expect(customService.userProfile()?.averageCO2e).toBe(512.4);

    // Profile snap doesn't exist
    const mockNoProfileSnap = { exists: () => false } as any;
    profileCallback(mockNoProfileSnap); // should not throw or change the profile
    expect(customService.userProfile()?.goals.targetPercent).toBe(18);

    // B. Entries updates
    const mockEntriesSnap = {
      forEach: (cb: any) => {
        cb({
          id: 'e-db-1',
          data: () => ({
            date: '2026-06',
            transport: { milesDriven: 150, carType: 'gas', publicTransportHours: 0 },
            energy: { electricityKwh: 100, gasTherm: 0, renewablePercent: 0 },
            diet: { dietType: 'vegan' },
            shopping: { monthlySpend: 0, categoryType: 'minimal' },
            travel: { flightHours: 0 },
            totalCO2e: 120
          })
        });
      }
    } as any;
    entriesCallback(mockEntriesSnap);
    expect(customService.entries().length).toBe(1);
    expect(customService.entries()[0].entryId).toBe('e-db-1');

    // C. Recommendations updates
    // Non-empty
    const mockRecsSnap = {
      empty: false,
      docs: [{
        id: 'rec-db-1',
        data: () => ({
          source: 'gemini',
          actions: [{ rank: 1, action: 'Act 1', category: 'energy', impactEstimate: 20, reasoning: 'Reason 1', difficulty: 'easy' }],
          generatedAt: new Date(),
          acceptedActions: []
        })
      }]
    } as any;
    recsCallback(mockRecsSnap);
    expect(customService.recommendations()?.recId).toBe('rec-db-1');

    // Empty
    const mockEmptyRecsSnap = { empty: true } as any;
    recsCallback(mockEmptyRecsSnap);
    expect(customService.recommendations()).toBeNull();

    // 3. Trigger catch/error blocks
    // A. loginWithGoogle throwing error
    signInPopupSpy.and.returnValue(Promise.reject('Google Auth Error'));
    customService.loginWithGoogle();
    tick();
    expect(customService.userProfile()?.uid).toBe('mock-uid-12345'); // mock fallback

    // B. loginWithEmail throwing error paths
    // Case 1: user-not-found, but createUser succeeds
    signInEmailSpy.and.returnValue(Promise.reject({ code: 'auth/user-not-found' }));
    createUserSpy.and.returnValue(Promise.resolve({} as any));
    customService.loginWithEmail('test@email.com');
    tick();
    expect(signInEmailSpy).toHaveBeenCalled();
    expect(createUserSpy).toHaveBeenCalled();

    // Case 2: invalid-credential, but createUser fails -> fallback
    signInEmailSpy.and.returnValue(Promise.reject({ code: 'auth/invalid-credential' }));
    createUserSpy.and.returnValue(Promise.reject('Create User Error'));
    customService.loginWithEmail('test-fallback@email.com');
    tick();
    expect(customService.userProfile()?.email).toBe('test-fallback@email.com');

    // Case 3: generic error -> fallback
    signInEmailSpy.and.returnValue(Promise.reject({ code: 'auth/network-request-failed' }));
    customService.loginWithEmail('test-network@email.com');
    tick();
    expect(customService.userProfile()?.email).toBe('test-network@email.com');

    // C. logout throwing error
    signOutSpy.and.returnValue(Promise.reject('Logout error'));
    customService.logout();
    tick();
    expect(customService.userProfile()).toBeNull();

    // D. saveEntryField throwing error
    authCallback(mockFirebaseUser); // log back in
    setDocSpy.and.returnValue(Promise.reject('Set doc error'));
    customService.saveEntryField('transport', 'milesDriven', 222);
    tick();
    expect(customService.recentEntry()?.transport.milesDriven).toBe(222);

    // E. requestGeminiRecommendations throwing error
    const failingCallable = jasmine.createSpy('failingCallable').and.returnValue(Promise.reject('Callable error'));
    httpsCallableSpy.and.returnValue(failingCallable as any);
    customService.requestGeminiRecommendations();
    tick(1000);
    expect(customService.recommendations()).not.toBeNull();

    // F. acceptRecommendation throwing error
    customService.recommendations.set({
      recId: 'rec-r1',
      source: 'gemini',
      actions: [{ rank: 1, action: 'Act 1', category: 'energy', impactEstimate: 20, reasoning: 'Reason 1', difficulty: 'easy' }],
      generatedAt: new Date(),
      acceptedActions: []
    });
    updateDocSpy.and.returnValue(Promise.reject('Update error'));
    customService.acceptRecommendation('Act 1');
    tick();
    expect(customService.recommendations()?.acceptedActions).toContain('Act 1');

    // G. rejectRecommendation throwing error
    customService.rejectRecommendation('Act 1');
    tick();
    expect(customService.recommendations()?.actions.length).toBe(0);
  }));
});
