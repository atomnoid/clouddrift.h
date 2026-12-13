export type ZipDirectory = { firstByte: number; length: number; count: number };
const decoder = new TextDecoder('utf-8', { fatal: true });

export function directoryLocation(bytes: Uint8Array, size: number): ZipDirectory {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let i = bytes.length - 22; i >= 0; i--) {
    if (view.getUint32(i, true) !== 0x06054b50 || i + 22 + view.getUint16(i + 20, true) !== bytes.length) continue;
    const count = view.getUint16(i + 10, true);
    const length = view.getUint32(i + 12, true);
    const firstByte = view.getUint32(i + 16, true);
    if (view.getUint32(i + 4, true) !== 0 || count !== view.getUint16(i + 8, true) ||
        count < 1 || count === 65535 || length > 8388608 || firstByte < 1 || length < 46 ||
        firstByte + length !== size - bytes.length + i) break;
    return { firstByte, length, count };
  }
  throw new Error('Use a complete, single-volume ZIP with a standard central directory.');
}

export function zipManifest(bytes: Uint8Array, count: number, projects: string[]) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = new Set<string>();
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    if (cursor + 46 > bytes.length || view.getUint32(cursor, true) !== 0x02014b50) throw new Error('The ZIP directory is incomplete.');
    const flags = view.getUint16(cursor + 8, true);
    const filenameLength = view.getUint16(cursor + 28, true);
    const extra = view.getUint16(cursor + 30, true);
    const comment = view.getUint16(cursor + 32, true);
    const next = cursor+46+filenameLength+extra+comment;
    if (!filenameLength || next > bytes.length || (flags & 1) !== 0) throw new Error('The ZIP contains an invalid or encrypted entry.');
    const name = decoder.decode(bytes.subarray(cursor+46,cursor+46+filenameLength));
    const mode = (view.getUint32(cursor + 38, true) >>> 16) & 0xf000;
    const components = name.replace(/\/$/, '').split('/');
    if (name.includes('\\') || /[\x00-\x1f:]/.test(name) || mode === 0xa000 ||
        components.some(part => !part || part === '.' || part === '..' || /^(node_modules|\.git|\.env(?:\..+)?|id_rsa|id_ed25519)$/i.test(part) || /\.(pem|p12|key)$/i.test(part))) {
      throw new Error('The ZIP contains an unsafe path, link, dependency folder, or likely credential file.');
    }
    if (!name.endsWith('/')) {
      if (files.has(name)) throw new Error('The ZIP contains duplicate files.');
      files.add(name);
    }
    cursor = next;
  }
  if (cursor !== bytes.length || !files.has('INDEX.md') || !files.has('LICENSE.md')) throw new Error('Include INDEX.md and LICENSE.md at the top level.');
  for (const slug of projects) {
    if (!files.has(slug+'/README.md')) throw new Error('Missing '+slug+'/README.md in the ZIP.');
  }
  const index = ['INDEX.md', 'LICENSE.md'];
  for (const slug of projects) {
    index.push(slug+'/', '  README.md');
    const entries = [...new Set([...files].filter(file => file.startsWith(slug+'/') && file !== slug+'/README.md')
      .map(file => { const [, first, ...rest] = file.split('/'); return first+(rest.length ? '/' : ''); }))].sort();
    if (!entries.length) throw new Error('Include the project files alongside '+slug+'/README.md.');
    index.push(...entries.slice(0,5).map(name => '  '+name));
    if (entries.length > 5) index.push('  …');
  }
  return index.join('\n');
}

export async function readZipRange(url: string, from: number, end: number, size: number) {
  const response = await fetch(url, { headers: { Range: 'bytes='+from+'-'+end }, cache: 'no-store', signal: AbortSignal.timeout(14000) });
  if (response.status === 206 && response.headers.get('content-range') === 'bytes '+from+'-'+end+'/'+size) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === end-from+1) return bytes;
  }
  if (response.status === 200 && size <= 8388608 && Number(response.headers.get('content-length')) === size) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.length === size) return bytes.subarray(from,end+1);
  }
  await response.body?.cancel().catch(() => undefined);
  throw new Error('Storage did not return the expected ZIP byte range.');
}
