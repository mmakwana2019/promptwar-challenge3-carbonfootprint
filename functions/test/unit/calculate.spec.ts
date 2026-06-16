const mockUpdate = jest.fn().mockResolvedValue(null);
const mockSet = jest.fn().mockResolvedValue(null);
const mockGet = jest.fn().mockResolvedValue({
  forEach: (cb: any) => {
    cb({
      id: 'e-prev-1',
      data: () => ({
        totalCO2e: 450,
        date: '2026-05'
      })
    });
  }
});

const mockCollection = jest.fn().mockReturnValue({
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  get: mockGet
});

const mockDoc = jest.fn().mockReturnValue({
  update: mockUpdate,
  set: mockSet,
  get: mockGet
});

jest.mock('firebase-admin', () => {
  return {
    initializeApp: jest.fn(),
    apps: [],
    firestore: Object.assign(
      () => ({
        doc: mockDoc,
        collection: mockCollection
      }),
      {
        FieldValue: {
          serverTimestamp: jest.fn().mockReturnValue('mock-timestamp')
        }
      }
    )
  };
});

// Import function after mocking admin
import { calculateFootprint } from '../../src/calculator/calculate';

describe('calculateFootprint Firestore Trigger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should exit early if the document is deleted', async () => {
    const change = {
      after: {
        exists: false,
        data: () => null
      }
    } as any;

    const result = await calculateFootprint.run(change, {
      params: { userId: 'user123', entryId: 'entry456' }
    } as any);
    expect(result).toBeNull();
    expect(mockDoc).not.toHaveBeenCalled();
  });

  it('should exit early if calculatedAt and totalCO2e are already present to avoid loop', async () => {
    const change = {
      after: {
        exists: true,
        data: () => ({
          date: '2026-06',
          totalCO2e: 300,
          calculatedAt: '2026-06-16T12:00:00Z'
        })
      }
    } as any;

    const result = await calculateFootprint.run(change, {
      params: { userId: 'user123', entryId: 'entry456' }
    } as any);
    expect(result).toBeNull();
    expect(mockDoc).not.toHaveBeenCalled();
  });

  it('should calculate footprint correctly for gas car, vegan diet, and moderate shopping', async () => {
    const change = {
      after: {
        exists: true,
        data: () => ({
          date: '2026-06',
          transport: { milesDriven: 1000, carType: 'gas', publicTransportHours: 10 },
          energy: { electricityKwh: 400, gasTherm: 20, renewablePercent: 25 },
          diet: { dietType: 'vegan' },
          shopping: { monthlySpend: 500, categoryType: 'average' },
          travel: { flightHours: 5 }
        })
      }
    } as any;

    await calculateFootprint.run(change, {
      params: { userId: 'user123', entryId: 'entry456' }
    } as any);

    expect(mockDoc).toHaveBeenCalledWith('/users/user123/entries/entry456');
    expect(mockUpdate).toHaveBeenCalled();
    const updateArg = mockUpdate.mock.calls[0][0];
    
    // Expected Transport: 1000 * 0.404 + 10 * 0.098 = 404.98
    // Expected Energy: 400 * (1 - 0.25) * 0.380 + 20 * 5.3 = 114 + 106 = 220
    // Expected Diet: 120 (vegan)
    // Expected Shopping: 150 + 500 * 0.2 = 250
    // Expected Travel: 5 * 90 = 450
    // Total: 404.98 + 220 + 120 + 250 + 450 = 1444.98
    expect(updateArg.totalCO2e).toBeCloseTo(1444.98, 2);
    expect(updateArg.breakdown.transport).toBeCloseTo(404.98, 2);
    expect(updateArg.breakdown.energy).toBeCloseTo(220.0, 2);
    expect(updateArg.breakdown.diet).toBe(120);
    expect(updateArg.breakdown.shopping).toBe(250);
    expect(updateArg.breakdown.travel).toBe(450);

    // Verify user profile aggregate sets merge
    expect(mockDoc).toHaveBeenCalledWith('/users/user123');
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({
        averageCO2e: expect.any(Number)
      }),
      { merge: true }
    );
  });

  it('should calculate footprint correctly for hybrid car, vegetarian diet, and minimal shopping', async () => {
    const change = {
      after: {
        exists: true,
        data: () => ({
          date: '2026-06',
          transport: { milesDriven: 500, carType: 'hybrid', publicTransportHours: 0 },
          energy: { electricityKwh: 300, gasTherm: 10, renewablePercent: 50 },
          diet: { dietType: 'vegetarian' },
          shopping: { monthlySpend: 100, categoryType: 'minimal' },
          travel: { flightHours: 0 }
        })
      }
    } as any;

    await calculateFootprint.run(change, {
      params: { userId: 'user123', entryId: 'entry456' }
    } as any);

    const updateArg = mockUpdate.mock.calls[0][0];
    // Expected Transport: 500 * 0.200 + 0 = 100
    // Expected Energy: 300 * 0.5 * 0.380 + 10 * 5.3 = 57 + 53 = 110
    // Expected Diet: 150 (vegetarian)
    // Expected Shopping: 50 + 100 * 0.1 = 60
    // Expected Travel: 0
    // Total: 100 + 110 + 150 + 60 + 0 = 420
    expect(updateArg.totalCO2e).toBeCloseTo(420.0, 2);
    expect(updateArg.breakdown.transport).toBe(100);
    expect(updateArg.breakdown.energy).toBe(110);
    expect(updateArg.breakdown.diet).toBe(150);
    expect(updateArg.breakdown.shopping).toBe(60);
    expect(updateArg.breakdown.travel).toBe(0);
  });

  it('should calculate footprint correctly for electric car, meat-heavy diet, and heavy shopping', async () => {
    const change = {
      after: {
        exists: true,
        data: () => ({
          date: '2026-06',
          transport: { milesDriven: 1000, carType: 'electric', publicTransportHours: 5 },
          energy: { electricityKwh: 200, gasTherm: 0, renewablePercent: 100 },
          diet: { dietType: 'meat-heavy' },
          shopping: { monthlySpend: 1000, categoryType: 'heavy' },
          travel: { flightHours: 2 }
        })
      }
    } as any;

    await calculateFootprint.run(change, {
      params: { userId: 'user123', entryId: 'entry456' }
    } as any);

    const updateArg = mockUpdate.mock.calls[0][0];
    // Expected Transport: 1000 * 0.08 + 5 * 0.098 = 80 + 0.49 = 80.49
    // Expected Energy: 0 (renewable 100) + 0 = 0
    // Expected Diet: 400
    // Expected Shopping: 300 + 1000 * 0.3 = 600
    // Expected Travel: 2 * 90 = 180
    // Total: 80.49 + 0 + 400 + 600 + 180 = 1260.49
    expect(updateArg.totalCO2e).toBeCloseTo(1260.49, 2);
  });
});
