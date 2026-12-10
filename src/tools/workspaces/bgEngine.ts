/**
 * On-device background removal with transformers.js (Apache-2.0) and BiRefNet-lite (MIT).
 * Loaded only when someone uses the Background Remover; the model (~115 MB, fp16) downloads once from
 * Hugging Face and is cached by the browser. No image ever leaves the device.
 */
import { AutoModel, AutoProcessor, RawImage, env } from '@huggingface/transformers'

const MODEL_ID = 'onnx-community/BiRefNet_lite-ONNX'
env.allowLocalModels = false

type Loaded = { model: Awaited<ReturnType<typeof AutoModel.from_pretrained>>; processor: Awaited<ReturnType<typeof AutoProcessor.from_pretrained>>; device: string }
let loading: Promise<Loaded> | null = null

async function pickDevice(): Promise<'webgpu' | 'wasm'> {
  try {
    const gpu = (navigator as Navigator & { gpu?: { requestAdapter: () => Promise<unknown> } }).gpu
    if (gpu && (await gpu.requestAdapter())) return 'webgpu'
  } catch {
    /* fall through */
  }
  return 'wasm'
}

export function loadModel(onProgress?: (pct: number, label: string) => void) {
  if (!loading) {
    loading = (async () => {
      const device = await pickDevice()
      const files = new Map<string, { loaded: number; total: number }>()
      const progress_callback = (p: { status: string; file?: string; loaded?: number; total?: number }) => {
        if (p.status === 'progress' && p.file && p.total) {
          files.set(p.file, { loaded: p.loaded ?? 0, total: p.total })
          const all = [...files.values()]
          const pct = (all.reduce((s, f) => s + f.loaded, 0) / Math.max(1, all.reduce((s, f) => s + f.total, 0))) * 100
          onProgress?.(pct, 'Downloading AI model (first time only)')
        }
      }
      const [model, processor] = await Promise.all([
        AutoModel.from_pretrained(MODEL_ID, { dtype: 'fp16', device, progress_callback }),
        AutoProcessor.from_pretrained(MODEL_ID, {}),
      ])
      return { model, processor, device }
    })().catch((e) => {
      loading = null
      throw e
    })
  }
  return loading
}

/** Returns an alpha mask (0–255) at the image's own size. */
export async function segment(blob: Blob, onProgress?: (pct: number, label: string) => void) {
  const { model, processor } = await loadModel(onProgress)
  onProgress?.(100, 'Finding the subject…')
  const image = await RawImage.fromBlob(blob)
  const { pixel_values } = await (processor as unknown as (i: RawImage) => Promise<{ pixel_values: unknown }>)(image)
  const out = (await (model as unknown as (x: object) => Promise<Record<string, { sigmoid: () => { mul: (n: number) => { to: (t: string) => unknown } } }[]>>)({ input_image: pixel_values }))
  const tensor = (out.output_image ?? Object.values(out)[0])[0]
  const mask = await RawImage.fromTensor(tensor.sigmoid().mul(255).to('uint8') as Parameters<typeof RawImage.fromTensor>[0]).resize(image.width, image.height)
  return { data: mask.data as Uint8ClampedArray | Uint8Array, width: image.width, height: image.height }
}
