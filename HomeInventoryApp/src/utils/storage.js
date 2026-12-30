/**
 * Shared AsyncStorage helpers.
 *
 * Key design rules for user-data safety:
 *  - A native read failure (getItem rejects) is NEVER confused with "no data".
 *  - Corrupt JSON is NEVER silently overwritten with empty data.
 *  - Every key has a FIFO promise queue so concurrent writes cannot interleave
 *    or finish out of order. Never nest enqueueStorageTask on the same key.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_ERROR_CODES = {
  READ_FAILED: 'STORAGE_READ_FAILED',
  WRITE_FAILED: 'STORAGE_WRITE_FAILED',
  REMOVE_FAILED: 'STORAGE_REMOVE_FAILED',
  CORRUPT: 'STORAGE_CORRUPT',
};

export class StorageError extends Error {
  constructor(code, message, cause) {
    super(message);
    this.name = 'StorageError';
    this.code = code;
    if (cause !== undefined) this.cause = cause;
  }
}

export const isStorageErrorCode = (error, code) =>
  Boolean(error) && error.code === code;

// ---------------------------------------------------------------------------
// Per-key serialized task queue
// ---------------------------------------------------------------------------
const keyQueues = new Map();

/**
 * Runs `task` after all previously queued tasks for `key` settle (pass or fail).
 * Tasks on different keys run independently.
 */
export function enqueueStorageTask(key, task) {
  const queueKey = String(key);
  const previous = keyQueues.get(queueKey) || Promise.resolve();
  const run = previous.then(
    () => task(),
    () => task(),
  );
  const tail = run.then(
    () => undefined,
    () => undefined,
  );
  keyQueues.set(queueKey, tail);

  tail.then(() => {
    if (keyQueues.get(queueKey) === tail) {
      keyQueues.delete(queueKey);
    }
  });

  return run;
}

// ---------------------------------------------------------------------------
// Low-level operations (do NOT enqueue internally — safe inside a queued task)
// ---------------------------------------------------------------------------

/**
 * Reads and parses JSON without ever throwing on bad JSON shape.
 * Throws StorageError(READ_FAILED) only when native storage itself fails to read.
 * Returns:
 *   { status: 'missing', value: null, error: null }
 *   { status: 'ok', value: any, error: null }
 *   { status: 'corrupt', value: null, error: StorageError(CORRUPT) }
 */
export async function getJsonItem(key) {
  let raw;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch (cause) {
    throw new StorageError(
      STORAGE_ERROR_CODES.READ_FAILED,
      'Device storage could not be read right now.',
      cause,
    );
  }

  if (raw === null || raw === undefined || raw === '') {
    return { status: 'missing', value: null, error: null };
  }

  try {
    return { status: 'ok', value: JSON.parse(raw), error: null };
  } catch (cause) {
    return {
      status: 'corrupt',
      value: null,
      error: new StorageError(
        STORAGE_ERROR_CODES.CORRUPT,
        'Stored data is not valid JSON.',
        cause,
      ),
    };
  }
}

/**
 * Serializes and writes JSON immediately. Throws StorageError(WRITE_FAILED) on failure.
 */
export async function setJsonItem(key, value) {
  let serialized;
  try {
    serialized = JSON.stringify(value);
  } catch (cause) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      'Data could not be prepared for storage.',
      cause,
    );
  }

  try {
    await AsyncStorage.setItem(key, serialized);
  } catch (cause) {
    throw new StorageError(
      STORAGE_ERROR_CODES.WRITE_FAILED,
      'Device storage could not be written (it may be full or unavailable).',
      cause,
    );
  }
}

/**
 * Removes a key immediately. Throws StorageError(REMOVE_FAILED) on failure.
 */
export async function removeStorageItem(key) {
  try {
    await AsyncStorage.removeItem(key);
  } catch (cause) {
    throw new StorageError(
      STORAGE_ERROR_CODES.REMOVE_FAILED,
      'Could not remove item from device storage.',
      cause,
    );
  }
}

/**
 * Queued convenience write for a single value.
 */
export function enqueueWriteJson(key, value) {
  return enqueueStorageTask(key, () => setJsonItem(key, value));
}
