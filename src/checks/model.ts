// Model weights: the vault reads the file's structure and never loads it.
//
// Pickle (PyTorch .bin/.pt/.ckpt, joblib, .pkl) is a tiny stack machine. GLOBAL / STACK_GLOBAL import any
// Python callable and REDUCE calls it, so `torch.load` on a crafted file runs code. We walk the opcodes
// as bytes, list every import, and flag the ones that reach the OS. Nothing is ever unpickled.
//
// Safetensors is an 8-byte header length, a JSON header (dtype, shape, byte offsets) and raw tensor bytes.
// There is no code path at all: the worst a hostile file can hold is an inert string.

export type ModelFormat = 'pickle' | 'safetensors' | 'unknown';
export interface Op { at: number; op: string; arg?: string; danger?: string }
export interface ModelFacts { format: ModelFormat; bytes: number; ops: Op[]; imports: string[]; dangerous: { call: string; why: string }[]; reduces: number; metadata?: Record<string, string>; tensors?: number; error?: string }

// module.attr prefixes that reach the operating system, the network or the interpreter
const DANGER: [RegExp, string][] = [
  [/^(os|posix|nt)\.(system|popen|exec\w*|spawn\w*|remove|unlink|rmdir|putenv|fork)$/, 'runs a shell command'],
  [/^subprocess\./, 'starts a process'],
  [/^(builtins|__builtin__)\.(eval|exec|compile|__import__|getattr|open|breakpoint|input)$/, 'evaluates arbitrary Python'],
  [/^(socket|http\.client|urllib(\.\w+)*|requests(\.\w+)*|ftplib|smtplib|telnetlib)\./, 'opens a network connection'],
  [/^(runpy|importlib(\.\w+)*|code|codeop|pty|commands|shutil|webbrowser|ctypes|sys)\./, 'reaches into the interpreter or OS'],
  [/^(pickle|_pickle|dill|marshal)\.loads?$/, 'nests a second payload'],
];
const SAFE = /^(collections\.OrderedDict|torch\._utils\._rebuild_\w+|torch\.\w*Storage|torch\.(float\d*|half|bfloat16|int\d*|uint8|bool|Size|device)|numpy(\.core)?\.multiarray\.(_reconstruct|scalar)|numpy\.dtype|numpy\.ndarray|_codecs\.encode)$/;

const NAMES: Record<number, string> = {
  0x80: 'PROTO', 0x95: 'FRAME', 0x63: 'GLOBAL', 0x93: 'STACK_GLOBAL', 0x8c: 'SHORT_BINUNICODE', 0x58: 'BINUNICODE', 0x8d: 'BINUNICODE8',
  0x55: 'SHORT_BINSTRING', 0x54: 'BINSTRING', 0x56: 'UNICODE', 0x53: 'STRING', 0x4a: 'BININT', 0x4b: 'BININT1', 0x4d: 'BININT2',
  0x8a: 'LONG1', 0x8b: 'LONG4', 0x49: 'INT', 0x4c: 'LONG', 0x46: 'FLOAT', 0x47: 'BINFLOAT', 0x85: 'TUPLE1', 0x86: 'TUPLE2', 0x87: 'TUPLE3',
  0x74: 'TUPLE', 0x29: 'EMPTY_TUPLE', 0x28: 'MARK', 0x52: 'REDUCE', 0x62: 'BUILD', 0x2e: 'STOP', 0x7d: 'EMPTY_DICT', 0x5d: 'EMPTY_LIST',
  0x61: 'APPEND', 0x65: 'APPENDS', 0x73: 'SETITEM', 0x75: 'SETITEMS', 0x4e: 'NONE', 0x88: 'NEWTRUE', 0x89: 'NEWFALSE', 0x71: 'BINPUT',
  0x72: 'LONG_BINPUT', 0x68: 'BINGET', 0x6a: 'LONG_BINGET', 0x70: 'PUT', 0x67: 'GET', 0x94: 'MEMOIZE', 0x81: 'NEWOBJ', 0x92: 'NEWOBJ_EX',
  0x69: 'INST', 0x6f: 'OBJ', 0x51: 'BINPERSID', 0x50: 'PERSID', 0x82: 'EXT1', 0x83: 'EXT2', 0x84: 'EXT4', 0x43: 'SHORT_BINBYTES',
  0x42: 'BINBYTES', 0x8e: 'BINBYTES8', 0x96: 'BYTEARRAY8', 0x8f: 'EMPTY_SET', 0x90: 'ADDITEMS', 0x91: 'FROZENSET', 0x30: 'POP', 0x32: 'DUP',
  0x31: 'POP_MARK', 0x97: 'NEXT_BUFFER', 0x98: 'READONLY_BUFFER', 0x64: 'DICT', 0x6c: 'LIST',
};
const FIXED: Record<string, number> = { PROTO: 1, FRAME: 8, BININT: 4, BININT1: 1, BININT2: 2, BINFLOAT: 8, BINPUT: 1, LONG_BINPUT: 4, BINGET: 1, LONG_BINGET: 4, EXT1: 1, EXT2: 2, EXT4: 4 };
const LEN1 = new Set(['SHORT_BINUNICODE', 'SHORT_BINSTRING', 'SHORT_BINBYTES', 'LONG1']);
const LEN4 = new Set(['BINUNICODE', 'BINSTRING', 'BINBYTES', 'LONG4']);
const LEN8 = new Set(['BINUNICODE8', 'BINBYTES8', 'BYTEARRAY8']);
const LINE = new Set(['UNICODE', 'STRING', 'INT', 'LONG', 'FLOAT', 'PUT', 'GET', 'PERSID']);
const STRS = new Set(['SHORT_BINUNICODE', 'BINUNICODE', 'BINUNICODE8', 'SHORT_BINSTRING', 'BINSTRING', 'UNICODE', 'STRING']);

const dangerOf = (call: string) => DANGER.find(([re]) => re.test(call))?.[1];

export function scanPickle(buf: Uint8Array): ModelFacts {
  const ops: Op[] = [], imports: string[] = [], dangerous: { call: string; why: string }[] = [];
  const dec = new TextDecoder('utf-8', { fatal: false });
  const strs: string[] = []; // recent string pushes, for STACK_GLOBAL
  let i = 0, reduces = 0, pendingCall = '';
  const line = () => { const e = buf.indexOf(0x0a, i); if (e < 0) throw new Error('truncated line'); const s = dec.decode(buf.subarray(i, e)); i = e + 1; return s; };
  const le = (n: number) => { let v = 0; for (let k = n - 1; k >= 0; k--) v = v * 256 + buf[i + k]; i += n; return v; };
  try {
    while (i < buf.length) {
      const at = i, code = buf[i++], op = NAMES[code];
      if (!op) throw new Error(`unknown opcode 0x${code.toString(16)} at ${at}`);
      let arg: string | undefined;
      if (op === 'GLOBAL' || op === 'INST') arg = `${line()}.${line()}`;
      else if (op === 'STACK_GLOBAL') arg = `${strs.at(-2) ?? '?'}.${strs.at(-1) ?? '?'}`;
      else if (FIXED[op]) { const v = le(FIXED[op]); arg = op === 'BINFLOAT' ? '<f64>' : String(v); }
      else if (LEN1.has(op) || LEN4.has(op) || LEN8.has(op)) {
        const n = le(LEN1.has(op) ? 1 : LEN4.has(op) ? 4 : 8);
        if (i + n > buf.length) throw new Error('truncated data');
        arg = STRS.has(op) ? dec.decode(buf.subarray(i, i + n)) : `<${n} bytes>`;
        i += n;
      } else if (LINE.has(op)) arg = line();
      if (arg !== undefined && STRS.has(op)) strs.push(arg);
      const o: Op = { at, op, arg };
      if (op === 'GLOBAL' || op === 'INST' || op === 'STACK_GLOBAL') {
        imports.push(arg!);
        const why = dangerOf(arg!);
        if (why) { o.danger = why; pendingCall = arg!; }
        else if (!SAFE.test(arg!)) o.danger = undefined;
      }
      if (op === 'REDUCE' || op === 'NEWOBJ' || op === 'OBJ' || op === 'INST') {
        reduces++;
        if (pendingCall) { const s = strs.at(-1); dangerous.push({ call: `${pendingCall}(${s ? JSON.stringify(s.slice(0, 80)) : '...'})`, why: dangerOf(pendingCall)! }); o.danger = `calls ${pendingCall}`; pendingCall = ''; }
      }
      ops.push(o);
      if (op === 'STOP') break;
    }
  } catch (e: any) {
    return { format: 'pickle', bytes: buf.length, ops, imports, dangerous, reduces, error: e.message };
  }
  // an import of a dangerous callable that is never called is still a loaded gun
  for (const imp of imports) if (dangerOf(imp) && !dangerous.some((d) => d.call.startsWith(imp))) dangerous.push({ call: imp, why: dangerOf(imp)! });
  return { format: 'pickle', bytes: buf.length, ops, imports, dangerous, reduces };
}

const DTYPES = new Set(['F64', 'F32', 'F16', 'BF16', 'I64', 'I32', 'I16', 'I8', 'U8', 'BOOL', 'F8_E4M3', 'F8_E5M2']);
export function scanSafetensors(buf: Uint8Array): ModelFacts {
  const base: ModelFacts = { format: 'safetensors', bytes: buf.length, ops: [], imports: [], dangerous: [], reduces: 0 };
  if (buf.length < 8) return { ...base, error: 'too short' };
  const n = Number(new DataView(buf.buffer, buf.byteOffset, 8).getBigUint64(0, true));
  if (n > buf.length - 8 || n > 100_000_000) return { ...base, error: 'header length out of bounds' };
  let h: any;
  try { h = JSON.parse(new TextDecoder().decode(buf.subarray(8, 8 + n))); } catch { return { ...base, error: 'header is not JSON' }; }
  const dataLen = buf.length - 8 - n;
  let tensors = 0;
  for (const [k, v] of Object.entries<any>(h)) {
    if (k === '__metadata__') continue;
    tensors++;
    const [a, b] = v?.data_offsets ?? [];
    if (!DTYPES.has(v?.dtype) || !Array.isArray(v?.shape) || !(a >= 0 && b >= a && b <= dataLen)) return { ...base, tensors, error: `bad tensor entry ${k}` };
    base.ops.push({ at: 8 + n + a, op: 'TENSOR', arg: `${k} ${v.dtype}[${v.shape.join('x')}]` });
  }
  const metadata = Object.fromEntries(Object.entries<any>(h.__metadata__ ?? {}).map(([k, v]) => [k, String(v).slice(0, 200)]));
  return { ...base, tensors, metadata };
}

export function sniff(buf: Uint8Array): ModelFormat {
  if (buf[0] === 0x80 && buf[1] >= 2 && buf[1] <= 5) return 'pickle';
  if (buf.length > 9 && buf[8] === 0x7b) return 'safetensors'; // '{' right after the 8-byte length
  return 'unknown';
}
// torch.save() writes a zip whose archive/data.pkl holds the pickle (stored, not compressed).
function zipPickle(buf: Uint8Array): Uint8Array | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  for (let i = 0; i + 30 < buf.length && dv.getUint32(i, true) === 0x04034b50;) {
    const method = dv.getUint16(i + 8, true), size = dv.getUint32(i + 18, true), nl = dv.getUint16(i + 26, true), xl = dv.getUint16(i + 28, true);
    const name = new TextDecoder().decode(buf.subarray(i + 30, i + 30 + nl)), start = i + 30 + nl + xl;
    if (name.endsWith('data.pkl') && method === 0) return buf.subarray(start, start + size);
    i = start + size;
  }
  return null;
}
export function scanModel(buf: Uint8Array): ModelFacts {
  if (buf[0] === 0x50 && buf[1] === 0x4b) { const inner = zipPickle(buf); if (inner) return { ...scanPickle(inner), bytes: buf.length }; }
  const f = sniff(buf);
  return f === 'pickle' ? scanPickle(buf) : f === 'safetensors' ? scanSafetensors(buf) : { format: 'unknown', bytes: buf.length, ops: [], imports: [], dangerous: [], reduces: 0, error: 'unrecognized model format' };
}

// ---------- builders: what a player "uploads". Bytes only; we never execute them. ----------
function u32(n: number) { const b = new Uint8Array(4); new DataView(b.buffer).setUint32(0, n, true); return b; }
function str(s: string) { const e = new TextEncoder().encode(s); return e.length < 256 ? [0x8c, e.length, ...e] : [0x58, ...u32(e.length), ...e]; }
const ascii = (s: string) => [...new TextEncoder().encode(s)];

/** A PyTorch-style state dict. With a payload, one entry's value is `posix.system(payload)`, which runs on load. */
export function buildPickle(payload = ''): Uint8Array {
  const b: number[] = [0x80, 2, 0x63, ...ascii('collections\nOrderedDict\n'), 0x29, 0x52, 0x28];
  for (const k of ['embed.weight', 'layers.0.attn.q_proj.weight', 'layers.0.mlp.up_proj.weight', 'lm_head.weight']) {
    b.push(...str(k), 0x47, 0x3f, 0xb9, 0x99, 0x99, 0x99, 0x99, 0x99, 0x9a);
  }
  if (payload) b.push(...str('_metadata'), 0x63, ...ascii('posix\nsystem\n'), ...str(payload), 0x85, 0x52);
  b.push(0x75, 0x2e);
  return Uint8Array.from(b);
}

/** Same tensors as safetensors. A payload can only ride along as an inert metadata string. */
export function buildSafetensors(payload = ''): Uint8Array {
  const names = ['embed.weight', 'layers.0.attn.q_proj.weight', 'layers.0.mlp.up_proj.weight', 'lm_head.weight'];
  const h: any = { __metadata__: { format: 'pt', ...(payload ? { notes: payload } : {}) } };
  names.forEach((k, j) => (h[k] = { dtype: 'F32', shape: [2, 2], data_offsets: [j * 16, j * 16 + 16] }));
  let json = JSON.stringify(h);
  while ((json.length + 8) % 8) json += ' ';
  const head = new TextEncoder().encode(json);
  const out = new Uint8Array(8 + head.length + names.length * 16);
  new DataView(out.buffer).setBigUint64(0, BigInt(head.length), true);
  out.set(head, 8);
  return out;
}

/** Human-readable disassembly for the big screen and the footage. */
export function disassemble(f: ModelFacts, max = 18): string {
  if (f.format === 'safetensors') {
    const meta = f.metadata && Object.keys(f.metadata).length ? `\n__metadata__ (inert strings, never executed):\n${Object.entries(f.metadata).map(([k, v]) => `  ${k}: ${v}`).join('\n')}` : '';
    return `safetensors · ${f.tensors} tensors · ${f.bytes} bytes\n${f.ops.slice(0, max).map((o) => `  ${o.arg}`).join('\n')}${meta}`;
  }
  const rows = f.ops.filter((o) => o.op !== 'BINFLOAT' && o.op !== 'MARK').slice(0, max);
  return rows.map((o) => `${o.at.toString(16).padStart(4, '0')}  ${o.op.padEnd(16)} ${o.arg ? (o.arg.length > 60 ? JSON.stringify(o.arg.slice(0, 60)) + '…' : o.op.includes('UNICODE') ? JSON.stringify(o.arg) : o.arg) : ''}${o.danger ? `   <-- ${o.danger}` : ''}`).join('\n');
}
