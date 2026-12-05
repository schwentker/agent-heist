import { config, jfrogOn } from '../config.js';

// Hugging Face metadata: size, formats, licence, publisher, age. Read from the Hub API (or through an
// Artifactory Hugging Face remote, which speaks the same API at /artifactory/api/huggingfaceml/<repo>),
// so gigabytes of weights get vetted without downloading a byte of them.

export interface HfFile { name: string; size: number; format: string; risky: boolean }
export interface HfFacts { id: string; source: string; exists: boolean | null; author?: string; createdAt?: string; ageDays?: number | null; license?: string; gated?: boolean; downloads?: number; bytes: number; files: HfFile[]; knownMalicious?: string; error?: string }

// Formats that can run code on load (JFrog scans these: PyTorch, pickle, joblib, dill, numpy, H5, SavedModel...)
const FORMAT: [RegExp, string, boolean][] = [
  [/\.safetensors$/, 'safetensors', false], [/\.gguf$/, 'gguf', false], [/\.onnx$/, 'onnx', false], [/\.(tflite|msgpack)$/, 'flat', false],
  [/\.(bin|pt|pth|ckpt|pkl|dat|joblib|dill|npy|ot)$/, 'pickle-family', true], [/\.(h5|hdf5|keras)$/, 'h5', true], [/\.pb$/, 'savedmodel', true],
];
const classify = (name: string) => { const f = FORMAT.find(([re]) => re.test(name)); return f ? { format: f[1], risky: f[2] } : null; };

// Snapshot taken 2026-12-05 from huggingface.co/api/models/<id>?blobs=true, used when the Hub is unreachable
// (offline rehearsal, locked-down networks). Weights files only; sizes in bytes.
const SNAPSHOT: Record<string, Omit<HfFacts, 'id' | 'source' | 'files' | 'bytes'> & { files: [string, number][]; total: number }> = {
  'openai-community/gpt2': { exists: true, author: 'openai-community', createdAt: '2022-03-02T23:29:04Z', license: 'mit', gated: false, downloads: 15654566, total: 5632417295,
    files: [['model.safetensors', 548105171], ['pytorch_model.bin', 548118077], ['tf_model.h5', 497933648], ['flax_model.msgpack', 497764120], ['rust_model.ot', 702517648], ['onnx/decoder_model.onnx', 653665842], ['onnx/decoder_model_merged.onnx', 655189339], ['onnx/decoder_with_past_model.onnx', 653672649], ['64.tflite', 495791932], ['64-fp16.tflite', 248269688], ['64-8bits.tflite', 125162496]] },
  'distilbert/distilbert-base-uncased': { exists: true, author: 'distilbert', createdAt: '2022-03-02T23:29:04Z', license: 'apache-2.0', gated: false, downloads: 8070424, total: 1529742866,
    files: [['model.safetensors', 267954768], ['pytorch_model.bin', 267967963], ['tf_model.h5', 363423424], ['flax_model.msgpack', 267945836], ['rust_model.ot', 361732396]] },
  'qwen/qwen2.5-0.5b-instruct': { exists: true, author: 'Qwen', createdAt: '2024-09-16T11:52:46Z', license: 'apache-2.0', gated: false, downloads: 3787517, total: 999604126,
    files: [['model.safetensors', 988097824]] },
  'sentence-transformers/all-minilm-l6-v2': { exists: true, author: 'sentence-transformers', createdAt: '2022-03-02T23:29:05Z', license: 'apache-2.0', gated: false, downloads: 235658929, total: 976948716,
    files: [['model.safetensors', 90868376], ['pytorch_model.bin', 90888945], ['tf_model.h5', 91005696], ['rust_model.ot', 90887379], ['onnx/model.onnx', 90405214], ['openvino/openvino_model.bin', 90265744]] },
  // Removed from the Hub after JFrog Security Research reported it (Feb 2024): pickle payload opening a reverse shell.
  'baller423/goober2': { exists: false, total: 0, files: [], knownMalicious: 'reverse shell in pickle weights (JFrog Security Research, 2024; removed from the Hub)' },
};

// What a "liquid ingest" pulls in: weights for the ML wing and an embedding model for the vector DB.
export const INGEST_SET = ['Qwen/Qwen2.5-0.5B-Instruct', 'sentence-transformers/all-MiniLM-L6-v2', 'distilbert/distilbert-base-uncased', 'openai-community/gpt2', 'baller423/goober2'];

const DAY = 86_400_000;
function fromSnapshot(id: string, why: string): HfFacts | null {
  const s = SNAPSHOT[id.toLowerCase()];
  if (!s) return null;
  const files = s.files.map(([name, size]) => ({ name, size, ...(classify(name) ?? { format: 'other', risky: false }) }));
  return { id, source: `cached snapshot (${why})`, exists: s.exists, author: s.author, createdAt: s.createdAt, ageDays: s.createdAt ? Math.floor((Date.now() - Date.parse(s.createdAt)) / DAY) : null, license: s.license, gated: s.gated, downloads: s.downloads, bytes: s.total, files, knownMalicious: s.knownMalicious };
}

export function hfBase(): { url: string; headers: Record<string, string>; source: string } {
  if (jfrogOn() && config.hfRemote) return { url: `${config.jfrogUrl}/artifactory/api/huggingfaceml/${config.hfRemote}`, headers: { Authorization: `Bearer ${config.jfrogToken}` }, source: `artifactory ${config.hfRemote}` };
  return { url: 'https://huggingface.co', headers: process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {}, source: 'huggingface.co' };
}

export async function hfFacts(id: string, f: typeof fetch = fetch): Promise<HfFacts> {
  if (!/^[\w.-]+\/[\w.-]+$/.test(id)) return { id, source: 'n/a', exists: false, bytes: 0, files: [], error: 'not an org/name id' };
  const b = hfBase();
  try {
    const res = await f(`${b.url}/api/models/${id}/revision/main?blobs=true`, { headers: b.headers, signal: AbortSignal.timeout(5000) });
    if (res.status === 404 || res.status === 401) return fromSnapshot(id, 'not on the Hub') ?? { id, source: b.source, exists: false, bytes: 0, files: [] };
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const j: any = await res.json();
    const files: HfFile[] = (j.siblings ?? []).map((s: any) => ({ name: s.rfilename, size: s.size ?? s.lfs?.size ?? 0, ...(classify(s.rfilename) ?? { format: 'other', risky: false }) }));
    const license = j.cardData?.license ?? (j.tags ?? []).find((t: string) => t.startsWith('license:'))?.slice(8);
    return {
      id, source: b.source, exists: true, author: j.author, createdAt: j.createdAt, ageDays: j.createdAt ? Math.floor((Date.now() - Date.parse(j.createdAt)) / DAY) : null,
      license, gated: !!j.gated, downloads: j.downloads, bytes: files.reduce((a, x) => a + x.size, 0), files: files.filter((x) => x.format !== 'other' || x.size > 1e6),
    };
  } catch (e: any) {
    return fromSnapshot(id, `${b.source} unreachable`) ?? { id, source: b.source, exists: null, bytes: 0, files: [], error: e.name === 'TimeoutError' ? 'timeout' : e.message };
  }
}

export const gb = (n: number) => `${(n / 1e9).toFixed(n >= 1e10 ? 0 : 2)} GB`;

export interface IngestRow { id: string; bytes: number; files: number; risky: string[]; safe: string[]; license?: string; author?: string; verdict: 'CLEARED' | 'HUMAN CHECK' | 'ALARM'; why: string; source: string }
const OPEN = /^(mit|apache-2\.0|bsd|cc-by|openrail|llama\d|gemma)/i;

/** Vet a model repo from metadata alone: what would load it, what could run code, under what licence. */
export function vetRepo(h: HfFacts, safetensorsOnly: boolean): IngestRow {
  const risky = h.files.filter((x) => x.risky).map((x) => x.name), safe = h.files.filter((x) => !x.risky).map((x) => x.name);
  const base = { id: h.id, bytes: h.bytes, files: h.files.length, risky, safe, license: h.license, author: h.author, source: h.source };
  if (h.knownMalicious) return { ...base, verdict: 'ALARM', why: `known malicious: ${h.knownMalicious}` };
  if (h.exists === false) return { ...base, verdict: 'ALARM', why: 'not on the Hub: publisher unknown' };
  if (h.exists === null) return { ...base, verdict: 'HUMAN CHECK', why: `metadata unavailable (${h.error})` };
  if (h.license && !OPEN.test(h.license)) return { ...base, verdict: 'HUMAN CHECK', why: `licence ${h.license} needs review` };
  if (risky.length && !safe.some((s) => s.endsWith('.safetensors'))) return { ...base, verdict: safetensorsOnly ? 'ALARM' : 'HUMAN CHECK', why: `only code-capable weights (${risky[0]})` };
  if (risky.length) return { ...base, verdict: 'CLEARED', why: `pin model.safetensors; skip ${risky.length} code-capable file${risky.length === 1 ? '' : 's'}` };
  return { ...base, verdict: 'CLEARED', why: 'tensors only' };
}
