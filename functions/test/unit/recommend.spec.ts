import fft = require('firebase-functions-test');

const mockSet = jest.fn().mockResolvedValue(null);
const mockGetDoc = jest.fn().mockResolvedValue({
  exists: true,
  data: () => ({
    region: 'CA'
  })
});

const mockEntriesGet = jest.fn().mockResolvedValue({
  empty: false,
  docs: [{
    data: () => ({
      transport: { milesDriven: 1000, carType: 'gas', publicTransportHours: 0 },
      energy: { electricityKwh: 300, gasTherm: 10, renewablePercent: 10 },
      diet: { dietType: 'average' },
      shopping: { monthlySpend: 200, categoryType: 'average' },
      travel: { flightHours: 0 },
      breakdown: { transport: 404, energy: 110, diet: 250, shopping: 190, travel: 0 }
    })
  }]
});

const mockCollection = jest.fn().mockReturnValue({
  orderBy: jest.fn().mockReturnThis(),
  limit: jest.fn().mockReturnThis(),
  get: mockEntriesGet,
  doc: jest.fn().mockReturnValue({
    id: 'mock-rec-id',
    set: mockSet
  })
});

const mockDoc = jest.fn().mockReturnValue({
  get: mockGetDoc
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

import { generateRecommendations } from '../../src/recommendations/recommend';

const testEnv = fft();

describe('generateRecommendations Callable Function', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it('should throw an unauthenticated error if context.auth is missing', async () => {
    const wrapped = testEnv.wrap(generateRecommendations);
    await expect(wrapped({}, {})).rejects.toThrow('The function must be called while authenticated.');
  });

  it('should throw not-found if the user profile does not exist', async () => {
    mockGetDoc.mockResolvedValueOnce({ exists: false });
    const wrapped = testEnv.wrap(generateRecommendations);

    await expect(wrapped({}, { auth: { uid: 'user-id-123' } })).rejects.toThrow('User profile not found.');
  });

  it('should return success false if the user has no entries', async () => {
    mockEntriesGet.mockResolvedValueOnce({ empty: true });
    const wrapped = testEnv.wrap(generateRecommendations);

    const result = await wrapped({}, { auth: { uid: 'user-id-123' } });
    expect(result).toEqual({
      success: false,
      message: 'No carbon data entries found. Please fill out the calculator first.'
    });
  });

  it('should generate 5 ranked recommendations and save them to Firestore', async () => {
    const wrapped = testEnv.wrap(generateRecommendations);
    const result = await wrapped({}, { auth: { uid: 'user-id-123' } });

    expect(result.success).toBe(true);
    expect(result.recId).toBe('mock-rec-id');
    expect(result.recommendations.length).toBe(5);

    // Verify recommendations have expected fields
    result.recommendations.forEach((rec: any, idx: number) => {
      expect(rec.rank).toBe(idx + 1);
      expect(rec.action).toBeDefined();
      expect(rec.category).toBeDefined();
      expect(rec.impactEstimate).toBeDefined();
      expect(rec.reasoning).toBeDefined();
      expect(rec.difficulty).toBeDefined();
    });

    // Check firestore saving
    expect(mockSet).toHaveBeenCalledWith(
      expect.objectContaining({
        recId: 'mock-rec-id',
        source: 'gemini',
        actions: result.recommendations,
        generatedAt: 'mock-timestamp',
        acceptedActions: []
      })
    );
  });
});
