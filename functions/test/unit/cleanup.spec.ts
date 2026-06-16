import fft = require('firebase-functions-test');

const mockDelete = jest.fn();
const mockCommit = jest.fn().mockResolvedValue(null);

const mockBatch = jest.fn().mockReturnValue({
  delete: mockDelete,
  commit: mockCommit
});

const mockEntriesGet = jest.fn().mockResolvedValue({
  forEach: (cb: any) => {
    cb({ ref: 'mock-entry-ref-1' });
    cb({ ref: 'mock-entry-ref-2' });
  }
});

const mockRecsGet = jest.fn().mockResolvedValue({
  forEach: (cb: any) => {
    cb({ ref: 'mock-rec-ref-1' });
  }
});

const mockCollection = jest.fn().mockImplementation((path: string) => {
  if (path.endsWith('/entries')) {
    return { get: mockEntriesGet };
  }
  if (path.endsWith('/recommendations')) {
    return { get: mockRecsGet };
  }
  return { get: jest.fn() };
});

const mockDoc = jest.fn().mockReturnValue('mock-user-doc-ref');

jest.mock('firebase-admin', () => {
  return {
    initializeApp: jest.fn(),
    apps: [],
    firestore: () => ({
      batch: mockBatch,
      collection: mockCollection,
      doc: mockDoc
    })
  };
});

import { onUserDelete } from '../../src/auth/cleanup';

const testEnv = fft();

describe('onUserDelete Auth Trigger', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterAll(() => {
    testEnv.cleanup();
  });

  it('should delete user entries, recommendations, and user doc in a batch transaction', async () => {
    const wrapped = testEnv.wrap(onUserDelete);
    
    const mockUser = {
      uid: 'user-to-purge-789'
    } as any;

    await wrapped(mockUser);

    // Verify subcollections and doc reference lookups are made
    expect(mockCollection).toHaveBeenCalledWith('/users/user-to-purge-789/entries');
    expect(mockCollection).toHaveBeenCalledWith('/users/user-to-purge-789/recommendations');
    expect(mockDoc).toHaveBeenCalledWith('/users/user-to-purge-789');

    // Verify batch deletions
    expect(mockBatch).toHaveBeenCalled();
    expect(mockDelete).toHaveBeenCalledWith('mock-entry-ref-1');
    expect(mockDelete).toHaveBeenCalledWith('mock-entry-ref-2');
    expect(mockDelete).toHaveBeenCalledWith('mock-rec-ref-1');
    expect(mockDelete).toHaveBeenCalledWith('mock-user-doc-ref');
    expect(mockCommit).toHaveBeenCalled();
  });
});
