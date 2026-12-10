'use strict';

const fs = require('fs');
const path = require('path');

// ═══════════════════════════════════════════════════════════════════════════
// FILE LOCK (one writer at a time for a read-modify-write)
// ═══════════════════════════════════════════════════════════════════════════
//
// Parallel tracks of one run each report to the same state file. Each report reads the file,
// changes a section and writes it back, so two at once keep only the later write. A lock file,
// created with an exclusive flag, lets one writer at a time through; the others wait their turn.
// A lock left behind by a process that was killed is judged stale by its age and taken over.

/** How long a waiter keeps trying, in milliseconds. */
const DEFAULT_TIMEOUT_MS = 15000;
/** Age after which a lock is taken to belong to a process that no longer exists. */
const DEFAULT_STALE_MS = 30000;

/**
 * Sleeps without burning a core.
 *
 * @param {number} ms - Milliseconds.
 * @returns {void}
 */
function pause(ms) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/**
 * Whether an open failure means another process currently owns the lock.
 *
 * @param {NodeJS.ErrnoException} error - Error raised while opening the lock.
 * @returns {boolean} Whether acquisition may be retried.
 */
function isLockContention(error) {
    return [
        'EEXIST',
        'EPERM',
        'EACCES',
    ].includes(error.code);
}

/**
 * Removes a lock whose modification time exceeds the stale threshold.
 *
 * @param {string} lockPath - Lock file to inspect.
 * @param {number} staleMs - Age after which the lock is stale.
 * @returns {boolean} Whether the stale lock was removed.
 */
function removeStaleLock(lockPath, staleMs) {
    try {
        if (Date.now() - fs.statSync(lockPath).mtimeMs > staleMs) {
            fs.unlinkSync(lockPath);
            return true;
        }
    } catch {
        /* the lock changed between the calls: retry acquisition immediately */
    }
    return false;
}

/**
 * Waits before retrying lock acquisition, or throws when its deadline has passed.
 *
 * @param {string} lockPath - Lock file being awaited.
 * @param {number} timeoutMs - Maximum wait duration.
 * @param {number} deadline - Absolute timeout in milliseconds.
 * @returns {void}
 * @throws {Error} When the lock cannot be acquired before the deadline.
 */
function waitForLockRetry(lockPath, timeoutMs, deadline) {
    if (Date.now() > deadline) {
        throw new Error(
            `Timed out after ${timeoutMs} ms waiting for ${lockPath}. If no other engine command is running, delete that file.`,
        );
    }
    pause(20 + Math.floor(Math.random() * 30));
}

/**
 * Acquires the lock file and writes the current process identity into it.
 *
 * @param {string} lockPath - Lock file path.
 * @param {number} timeoutMs - Maximum wait duration.
 * @param {number} staleMs - Age after which an existing lock is stale.
 * @returns {number} Open file descriptor for the acquired lock.
 * @throws {Error} When the lock cannot be acquired before the deadline.
 */
function acquireLock(lockPath, timeoutMs, staleMs) {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        try {
            const fd = fs.openSync(lockPath, 'wx');
            fs.writeSync(fd, `${process.pid} ${new Date().toISOString()}\n`);
            return fd;
        } catch (error) {
            // Windows may report EPERM or EACCES while another process removes the lock.
            if (!isLockContention(error)) throw error;
            if (removeStaleLock(lockPath, staleMs)) continue;
            waitForLockRetry(lockPath, timeoutMs, deadline);
        }
    }
}

/**
 * Closes the lock descriptor and removes the lock file, ignoring already-released resources.
 *
 * @param {number} fd - Open lock descriptor.
 * @param {string} lockPath - Lock file path.
 * @returns {void}
 */
function releaseLock(fd, lockPath) {
    try {
        fs.closeSync(fd);
    } catch {
        /* already closed */
    }
    try {
        fs.unlinkSync(lockPath);
    } catch {
        /* already gone */
    }
}

/**
 * Runs a function while holding an exclusive lock on a path.
 *
 * @template T
 * @param {string} lockPath - The lock file (created and removed by this function).
 * @param {function(): T} fn - The critical section.
 * @param {{timeoutMs?: number, staleMs?: number}} [options] - Waiting limits.
 * @returns {T} What `fn` returns.
 * @throws {Error} When the lock cannot be taken within the timeout.
 */
function withFileLock(lockPath, fn, options = {}) {
    const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
    const staleMs = options.staleMs ?? DEFAULT_STALE_MS;
    fs.mkdirSync(path.dirname(lockPath), {
        recursive: true,
    });

    const fd = acquireLock(lockPath, timeoutMs, staleMs);
    try {
        return fn();
    } finally {
        releaseLock(fd, lockPath);
    }
}

module.exports = {
    withFileLock,
};
