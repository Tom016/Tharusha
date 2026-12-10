/**
 * On-device background removal with transformers.js (Apache-2.0) and BiRefNet-lite (MIT).
 *
 * Stability rules (a WebGPU run on a high-res photo once took down macOS WindowServer):
 *  - CPU/WASM runtime only, capped at 2 threads. Never WebGPU.
 *  - The model loads once per page (module-level singleton) and is reused.
 *  - Callers pass a small image (≤1280 px); every tensor is disposed right after use.
 * The model (~224 MB, fp32 for the CPU runtime) downloads once from Hugging Face and is cached by the browser.
 */
import { AutoModel, AutoProcessor, RawImage, env, type Tensor } from '@huggingface/transformers'

const MODEL_ID = 'onnx-community/BiRefNet_lite-ONNX'

env.allowLocalModels = false
const onnxEnv = env.backends.onnx as { wasm?: { numThreads?: number; proxy?: boolean } }
if (onnxEnv.wasm) {
  onnxEnv.wasm.numThreads = 2 // only used when the page is cross-origin isolated; GitHub Pages runs 1 thread
  onnxEnv.wasm.proxy = false
}

type Model = Awaited<ReturnType<typeof AutoModel.from_pretrained>>
type Processor = Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>
let singleton: Promise<{ model: Model; processor: Processor }> | null = null

export function loadModel(onProgress?: (pct: number, label: string) => void) {
  if (!singleton) {
    const files = new Map<string, { loaded: number; total: number }>()
    const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
      if (p.status === 'progress' && p.file && p.total) {
        files.set(p.file, { loaded: p.loaded ?? 0, total: p.total })
        const all = [...files.values()]
        const pct = (all.reduce((s, f) => s + f.loaded, 0) / Math.max(1, all.reduce((s, f) => s + f.total, 0))) * 100
        onProgress?.(pct, 'Downloading AI model (first time only)')
      }
    }
    singleton = Promise.all([
      AutoModel.from_pretrained(MODEL_ID, { dtype: 'fp32', device: 'wasm', progress_callback }),
      AutoProcessor.from_pretrained(MODEL_ID, {}),
    ])
      .then(([model, processor]) => ({ model, processor }))
      .catch((e) => {
        singleton = null // allow a retry after a failed download
        throw e
      })
  }
  return singleton
}

const dispose = (...ts: unknown[]) => ts.forEach((t) => (t as Tensor | undefined)?.dispose?.())

/** Alpha mask (one byte per pixel, 0–255) at the size of the image passed in. */
export async function segment(blob: Blob, onProgress?: (pct: number, label: string) => void) {
  const { model, processor } = await loadModel(onProgress)
  onProgress?.(100, 'Finding the subject…')
  const image = await RawImage.fromBlob(blob)
  const inputs = (await (processor as unknown as (i: RawImage) => Promise<{ pixel_values: Tensor }>)(image)) as { pixel_values: Tensor }
  let outputs: Record<string, Tensor | Tensor[]> | null = null
  let prob: Tensor | null = null
  let bytes: Tensor | null = null
  try {
    outputs = (await (model as unknown as (x: object) => Promise<Record<string, Tensor>>)({ input_image: inputs.pixel_values })) as Record<string, Tensor>
    const out = (outputs.output_image ?? Object.values(outputs)[0]) as Tensor
    const first = (out as unknown as { [i: number]: Tensor })[0]
    prob = first.sigmoid()
    const scaled = prob.mul(255)
    bytes = scaled.to('uint8')
    dispose(scaled, first)
    const mask = RawImage.fromTensor(bytes).resize(image.width, image.height)
    const m = await mask
    const channels = m.data.length / (m.width * m.height)
    const alpha = new Uint8ClampedArray(m.width * m.height)
    for (let i = 0; i < alpha.length; i++) alpha[i] = m.data[i * channels]
    return { alpha, width: m.width, height: m.height }
  } finally {
    dispose(inputs.pixel_values, prob, bytes, ...(outputs ? Object.values(outputs).flat() : []))
  }
}
