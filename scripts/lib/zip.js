// @ts-check
'use strict';

const zlib = require('node:zlib');

// ═══════════════════════════════════════════════════════════════════════════
// ZIP READER (the archives the engine is published in)
// ═══════════════════════════════════════════════════════════════════════════
//
// Reads what the published archives are made of — files stored or deflated, one disk, no
// encryption — and refuses anything else. What the files hold is proven by the manifest of the
// engine they carry, not here.

const END_OF_DIRECTORY = 0x06054b50;
const DIRECTORY_ENTRY = 0x02014b50;
const LOCAL_ENTRY = 0x04034b50;
/** Bytes of the end record without its comment, and of the longest comment. */
const END_SIZE = 22;
const MAX_COMMENT = 0xffff;
/** No file of the engine comes near this; an entry that claims more is not one of its archives. */
const MAX_FILE = 16 * 1024 * 1024;

/**
 * @param {Buffer} buffer - The whole archive.
 * @returns {number} Where the end record starts.
 * @throws {Error} When the buffer holds none: it is no archive, or a part of one.
 */
function endRecord(buffer) {
    const last = Math.max(0, buffer.length - END_SIZE - MAX_COMMENT);
    for (let at = buffer.length - END_SIZE; at >= last; at--) {
        if (buffer.readUInt32LE(at) === END_OF_DIRECTORY) return at;
    }
    throw new Error('not a complete ZIP archive');
}

/**
 * The files of an archive, folders left out. A file is unpacked only when its `read` is called.
 *
 * @param {Buffer} buffer - The whole archive.
 * @returns {{name: string, read: () => Buffer}[]} In the order of the archive's directory.
 * @throws {Error} When the archive is damaged. `read` throws on a file it cannot unpack.
 */
function zipFiles(buffer) {
    const end = endRecord(buffer);
    const count = buffer.readUInt16LE(end + 10);
    const files = [];
    let at = buffer.readUInt32LE(end + 16);
    for (let i = 0; i < count; i++) {
        if (buffer.readUInt32LE(at) !== DIRECTORY_ENTRY)
            throw new Error('the directory of the ZIP archive is damaged');
        const method = buffer.readUInt16LE(at + 10);
        const packed = buffer.readUInt32LE(at + 20);
        const size = buffer.readUInt32LE(at + 24);
        const nameLength = buffer.readUInt16LE(at + 28);
        const local = buffer.readUInt32LE(at + 42);
        const name = buffer.toString('utf8', at + 46, at + 46 + nameLength);
        at += 46 + nameLength + buffer.readUInt16LE(at + 30) + buffer.readUInt16LE(at + 32);
        if (name.endsWith('/')) continue;
        files.push({
            name,
            read: () =>
                unpack(buffer, {
                    name,
                    method,
                    packed,
                    size,
                    local,
                }),
        });
    }
    return files;
}

/**
 * @param {Buffer} buffer - The whole archive.
 * @param {{name: string, method: number, packed: number, size: number, local: number}} entry
 * @returns {Buffer} The content of one file.
 * @throws {Error} When the entry is damaged, too large or packed in another way.
 */
function unpack(buffer, { name, method, packed, size, local }) {
    if (size > MAX_FILE) throw new Error(`${name} is too large (${size} bytes)`);
    if (buffer.readUInt32LE(local) !== LOCAL_ENTRY) throw new Error(`${name} is damaged`);
    const start = local + 30 + buffer.readUInt16LE(local + 26) + buffer.readUInt16LE(local + 28);
    const raw = buffer.subarray(start, start + packed);
    if (method !== 0 && method !== 8) throw new Error(`${name} is packed by method ${method}`);
    const data =
        method === 0
            ? raw
            : zlib.inflateRawSync(raw, {
                  maxOutputLength: MAX_FILE,
              });
    if (data.length !== size) throw new Error(`${name} is damaged`);
    return data;
}

module.exports = {
    zipFiles,
};
