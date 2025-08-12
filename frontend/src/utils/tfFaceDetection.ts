// TensorFlow.js face detection fallback (BlazeFace)
// Lazy-loads tfjs + blazeface and returns MediaPipe-compatible result shape

export interface TfFace {
  bbox: { originX: number; originY: number; width: number; height: number };
  confidence: number;
}

export interface TfFaceDetectionResult {
  facesDetected: boolean;
  faces: Array<{ bbox: TfFace['bbox']; landmarks: Array<{ x: number; y: number }>; confidence: number }>;
}

let tfLoaded = false;
let blazefaceModel: any = null;

async function ensureTfLoaded(): Promise<void> {
  if (tfLoaded) return;
  try {
    const tf = await import('@tensorflow/tfjs');
    await tf.setBackend('webgl');
    await tf.ready();
    tfLoaded = true;
  } catch (e) {
    // Fallback: load from CDN
    await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@3.21.0/dist/tf.min.js');
    const tf = (window as any).tf;
    if (!tf) throw new Error('Failed to load TensorFlow.js');
    await tf.setBackend('webgl');
    await tf.ready();
    tfLoaded = true;
  }
}

export async function initializeTfDetector(): Promise<void> {
  await ensureTfLoaded();
  if (!blazefaceModel) {
    try {
      const blazeface = await import('@tensorflow-models/blazeface');
      blazefaceModel = await blazeface.load();
    } catch (e) {
      await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow-models/blazeface@0.0.7/dist/blazeface.min.js');
      const blazeface = (window as any).blazeface;
      if (!blazeface) throw new Error('Failed to load BlazeFace');
      blazefaceModel = await blazeface.load();
    }
  }
}

export async function detectFacesFromImageElement(img: HTMLImageElement): Promise<TfFaceDetectionResult> {
  if (!blazefaceModel) {
    await initializeTfDetector();
  }
  // Improve recall: multi-scale + horizontal flip
  const scales = img.width >= 900 || img.height >= 900 ? [1] : [1, 1.5];
  let aggregated: any[] = [];

  for (const scale of scales) {
    const src = scale === 1 ? img : await createScaledImage(img, scale);
    const preds = await blazefaceModel.estimateFaces(src, false);
    const mapped = mapPredsToOriginal(preds, scale, img.width);
    aggregated = aggregated.concat(mapped);
    // flip at this scale too
    const flipped = await createFlippedImage(src);
    const predsFlip = await blazefaceModel.estimateFaces(flipped, false);
    const mappedFlip = mapPredsFlippedToOriginal(predsFlip, scale, img.width);
    aggregated = aggregated.concat(mappedFlip);
  }
  const predictions = aggregated;
  // predictions: { topLeft: [x,y], bottomRight: [x,y], probability: [p], landmarks }
  let faces = (predictions || []).map((p: any) => {
    const [x1, y1] = p.topLeft as [number, number];
    const [x2, y2] = p.bottomRight as [number, number];
    const width = x2 - x1;
    const height = y2 - y1;
    const bbox = { originX: x1, originY: y1, width, height };
    const confidence = Array.isArray(p.probability) ? p.probability[0] : (p.probability || 0);
    const landmarks = Array.isArray(p.landmarks)
      ? p.landmarks.map((l: [number, number]) => ({ x: l[0], y: l[1] }))
      : [];
    return { bbox, confidence, landmarks };
  });
  // Basic NMS to merge overlapping faces
  faces = nonMaxSuppression(faces, 0.4);
  return { facesDetected: faces.length > 0, faces };
}

export async function detectFacesFromCanvas(canvas: HTMLCanvasElement): Promise<TfFaceDetectionResult> {
  const img = new Image();
  img.src = canvas.toDataURL();
  await img.decode();
  return detectFacesFromImageElement(img);
}

function iou(a: any, b: any): number {
  const x1 = Math.max(a.bbox.originX, b.bbox.originX);
  const y1 = Math.max(a.bbox.originY, b.bbox.originY);
  const x2 = Math.min(a.bbox.originX + a.bbox.width, b.bbox.originX + b.bbox.width);
  const y2 = Math.min(a.bbox.originY + a.bbox.height, b.bbox.originY + b.bbox.height);
  const inter = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
  const areaA = a.bbox.width * a.bbox.height;
  const areaB = b.bbox.width * b.bbox.height;
  const union = areaA + areaB - inter;
  return union > 0 ? inter / union : 0;
}

function nonMaxSuppression(dets: any[], iouThresh: number): any[] {
  const sorted = [...dets].sort((a, b) => (b.confidence || 0) - (a.confidence || 0));
  const kept: any[] = [];
  while (sorted.length) {
    const cur = sorted.shift()!;
    kept.push(cur);
    for (let i = sorted.length - 1; i >= 0; i--) {
      if (iou(cur, sorted[i]) > iouThresh) {
        sorted.splice(i, 1);
      }
    }
  }
  return kept;
}

async function createFlippedImage(orig: HTMLImageElement): Promise<HTMLImageElement> {
  const canvas = document.createElement('canvas');
  canvas.width = orig.width;
  canvas.height = orig.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return orig;
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(orig, 0, 0);
  const img = new Image();
  img.src = canvas.toDataURL();
  await img.decode();
  return img;
}

async function createScaledImage(orig: HTMLImageElement, scale: number): Promise<HTMLImageElement> {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(orig.width * scale);
  canvas.height = Math.round(orig.height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return orig;
  ctx.drawImage(orig, 0, 0, canvas.width, canvas.height);
  const img = new Image();
  img.src = canvas.toDataURL();
  await img.decode();
  return img;
}

function mapPredsToOriginal(preds: any[], scale: number, _origWidth: number): any[] {
  return (preds || []).map((p: any) => {
    const [x1, y1] = p.topLeft as [number, number];
    const [x2, y2] = p.bottomRight as [number, number];
    const nx1 = x1 / scale;
    const ny1 = y1 / scale;
    const nx2 = x2 / scale;
    const ny2 = y2 / scale;
    return { ...p, topLeft: [nx1, ny1], bottomRight: [nx2, ny2] };
  });
}

function mapPredsFlippedToOriginal(preds: any[], scale: number, origWidth: number): any[] {
  return (preds || []).map((p: any) => {
    const [x1, y1] = p.topLeft as [number, number];
    const [x2, y2] = p.bottomRight as [number, number];
    const widthScaled = origWidth * scale;
    const nx1 = (widthScaled - x2) / scale;
    const ny1 = y1 / scale;
    const nx2 = (widthScaled - x1) / scale;
    const ny2 = y2 / scale;
    return { ...p, topLeft: [nx1, ny1], bottomRight: [nx2, ny2] };
  });
}

async function loadScriptOnce(src: string): Promise<void> {
  if (document.querySelector(`script[src="${src}"]`)) return;
  await new Promise<void>((resolve, reject) => {
    const s = document.createElement('script');
    s.src = src;
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => reject(new Error(`Failed to load script ${src}`));
    document.head.appendChild(s);
  });
}

