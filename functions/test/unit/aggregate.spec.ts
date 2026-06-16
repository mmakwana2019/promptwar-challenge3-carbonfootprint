import fft = require('firebase-functions-test');
import * as crypto from 'crypto';

const mockEntriesGet = jest.fn().mockResolvedValue({
  forEach: (cb: any) => {
    cb({
      data: () => ({
        date: '2026-06',
        totalCO2e: 450.5,
        breakdown: { transport: 100, energy: 100, diet: 100, shopping: 100, travel: 50.5 },
        calculatedAt: {
          toDate: () => new Date('2026-06-16T12:00:00Z')
        }
      })
    });
  }
});

const mockUsersGet = jest.fn().mockResolvedValue({
  docs: [
    {
      id: 'user-xyz',
      data: () => ({ region: 'US' })
    }
  ]
});

const mockCollection = jest.fn().mockImplementation((path: string) => {
  if (path === '/users') {
    return { get: mockUsersGet };
  }
  // Otherwise it's /users/user-xyz/entries
  return { get: mockEntriesGet };
});

jest.mock('firebase-admin', () => {
  return {
    initializeApp: jest.fn(),
    apps: [],
    firestore: () => ({
      collection: mockCollection
    })
  };
});

import { aggregateToBigQuery } from '../../src/bigquery/aggregate';

const testEnv = fft();

describe('aggregateToBigQuery PubSub Schedule Function', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it('should anonymize user IDs with SHA-256 and aggregate carbon records', async () => {
    const wrapped = testEnv.wrap(aggregateToBigQuery);
    
    // Catch logger calls to inspect exported buffer sample
    const logSpy = jest.spyOn(require('firebase-functions').logger, 'info');

    await wrapped({});

    // Verify mock users collection is queried
    expect(mockCollection).toHaveBeenCalledWith('/users');
    expect(mockCollection).toHaveBeenCalledWith('/users/user-xyz/entries');

    // Verify anonymization hash: SHA-256 of "user-xyz"
    const expectedHash = crypto.createHash('sha256').update('user-xyz').digest('hex');

    // Look for logger.info call containing the sample
    const sampleRecordCall = logSpy.mock.calls.find(call => 
      call[0] === 'Successfully exported anonymized records to BigQuery local buffer:'
    );
    expect(sampleRecordCall).toBeDefined();
    
    const sampleData = (sampleRecordCall![1] as any).sample[0];
    expect(sampleData.hashedUserId).toBe(expectedHash);
    expect(sampleData.region).toBe('US');
    expect(sampleData.totalCO2e).toBe(450.5);
    expect(sampleData.transportCO2e).toBe(100);
    expect(sampleData.travelCO2e).toBe(50.5);
  });
});
