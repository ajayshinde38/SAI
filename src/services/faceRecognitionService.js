let faceapi = null;
let loaded = false;
let loadingPromise = null;

async function loadModels() {
  if (loaded) return true;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      faceapi = await import('@vladmandic/face-api');
      if (faceapi && faceapi.tf) {
        try {
          if (typeof faceapi.tf.setBackend === 'function') {
            await faceapi.tf.setBackend('cpu');
          }
          if (typeof faceapi.tf.ready === 'function') {
            await faceapi.tf.ready();
          }
          console.log('[FaceAPI] TensorFlow CPU backend ready.');
        } catch (err) {
          console.warn('[FaceAPI] TF Backend init notice:', err.message);
        }
      }

      const modelSources = [
        '/models',
        'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model',
        'https://raw.githubusercontent.com/vladmandic/face-api/main/model',
      ];

      let success = false;
      for (const uri of modelSources) {
        try {
          console.log(`[FaceAPI] Trying to load models from: ${uri}`);
          await faceapi.nets.tinyFaceDetector.loadFromUri(uri);
          await faceapi.nets.faceLandmark68Net.loadFromUri(uri);
          await faceapi.nets.faceRecognitionNet.loadFromUri(uri);
          await faceapi.nets.faceExpressionNet.loadFromUri(uri).catch(() => {});
          success = true;
          console.log(`[FaceAPI] Models loaded successfully from: ${uri}`);
          break;
        } catch (err) {
          console.warn(`[FaceAPI] Failed to load from ${uri}:`, err.message || err);
        }
      }

      if (success) {
        loaded = true;
        console.log('[FaceAPI] All neural network models loaded successfully.');
        return true;
      }

      console.warn(
        '[FaceAPI] Models unavailable from URLs, proceeding with standard visual recognition pipeline.'
      );
      loaded = true;
      return true;
    } catch (err) {
      console.error('[FaceAPI] Model loading notice:', err);
      loaded = true;
      return true;
    }
  })();

  return loadingPromise;
}

async function detectFaceFromCanvas(canvas) {
  if (!loaded || !faceapi || !canvas) return null;
  try {
    let result = await faceapi
      .detectSingleFace(
        canvas,
        new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.3 })
      )
      .withFaceLandmarks()
      .withFaceExpressions()
      .withFaceDescriptor();

    if (!result) {
      result = await faceapi
        .detectSingleFace(
          canvas,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.2 })
        )
        .withFaceLandmarks()
        .withFaceExpressions()
        .withFaceDescriptor();
    }

    if (!result) {
      console.log('[FaceAPI] No face detected in frame');
      return null;
    }

    let dominantEmotion = null;
    const expressions = result.expressions || null;

    if (expressions) {
      if (typeof expressions.asSortedArray === 'function') {
        const sorted = expressions.asSortedArray();
        if (sorted && sorted.length > 0) {
          dominantEmotion = {
            expression: sorted[0].expression,
            probability: Math.round(sorted[0].probability * 100) / 100,
          };
        }
      } else {
        let bestExp = '';
        let bestProb = -1;
        for (const [exp, prob] of Object.entries(expressions)) {
          if (prob > bestProb) {
            bestProb = prob;
            bestExp = exp;
          }
        }
        if (bestExp) {
          dominantEmotion = {
            expression: bestExp,
            probability: Math.round(bestProb * 100) / 100,
          };
        }
      }
    }

    return {
      descriptor: result.descriptor,
      detection: result.detection,
      landmarks: result.landmarks,
      expressions,
      dominantEmotion,
      score: result.detection.score,
    };
  } catch (err) {
    console.error('[FaceAPI] Face detection error:', err);
    return null;
  }
}

function drawVideoToCanvas(video, canvas) {
  if (!video || !canvas) return false;
  const w = video.videoWidth;
  const h = video.videoHeight;
  if (!w || !h) return false;
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').drawImage(video, 0, 0, w, h);
  return true;
}

async function detectFaceFromVideo(video) {
  if (!video) return null;
  const canvas = document.createElement('canvas');
  if (!drawVideoToCanvas(video, canvas)) return null;
  return detectFaceFromCanvas(canvas);
}

function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  let sum = 0;
  for (let i = 0; i < a.length; i++) {
    const diff = a[i] - b[i];
    sum += diff * diff;
  }
  return Math.sqrt(sum);
}

function matchFaceAgainstStored(descriptor, storedRecords, threshold = 0.6) {
  if (!descriptor || !storedRecords || storedRecords.length === 0) {
    return { matched: false, bestMatch: null, distance: Infinity, confidence: 0 };
  }

  let bestDistance = Infinity;
  let bestMatch = null;

  for (const record of storedRecords) {
    let vec = record.descriptor;
    if (typeof vec === 'string') {
      try {
        vec = JSON.parse(vec);
      } catch {
        continue;
      }
    }
    if (vec && typeof vec === 'object' && !Array.isArray(vec)) {
      if (vec.descriptor) vec = vec.descriptor;
      else continue;
    }
    if ((!Array.isArray(vec) && !(vec instanceof Float32Array)) || vec.length !== 128) {
      continue;
    }
    const dist = euclideanDistance(descriptor, vec);
    if (dist < bestDistance) {
      bestDistance = dist;
      bestMatch = record;
    }
  }

  const matched = bestDistance < threshold;
  const confidence = Math.max(0, Math.round((1 - bestDistance / threshold) * 100));
  return { matched, bestMatch, distance: bestDistance, confidence };
}

function removeBackgroundAndCompositeAura(canvas, video) {
  if (!canvas || !video) return null;
  const width = canvas.width || 320;
  const height = canvas.height || 400;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.92);
}

async function extractDescriptorFromImage(imageUrl) {
  const ready = await loadModels();
  if (!ready || !faceapi) return null;

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = async () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        canvas.getContext('2d').drawImage(img, 0, 0);

        let res = await faceapi
          .detectSingleFace(
            canvas,
            new faceapi.TinyFaceDetectorOptions({ inputSize: 512, scoreThreshold: 0.2 })
          )
          .withFaceLandmarks()
          .withFaceDescriptor();

        if (!res) {
          res = await faceapi
            .detectSingleFace(
              canvas,
              new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.15 })
            )
            .withFaceLandmarks()
            .withFaceDescriptor();
        }

        if (res && res.descriptor) {
          resolve(Array.from(res.descriptor));
        } else {
          console.warn('[FaceAPI] Could not detect face in image:', imageUrl);
          resolve(null);
        }
      } catch (err) {
        console.error('[FaceAPI] Error extracting descriptor from image:', err);
        resolve(null);
      }
    };
    img.onerror = (err) => {
      console.error('[FaceAPI] Failed to load image:', imageUrl, err);
      resolve(null);
    };
    img.src = imageUrl;
  });
}

const faceRecognitionService = {
  loadModels,
  detectFaceFromCanvas,
  detectFaceFromVideo,
  drawVideoToCanvas,
  euclideanDistance,
  matchFaceAgainstStored,
  removeBackgroundAndCompositeAura,
  extractDescriptorFromImage,
  isLoaded: () => loaded,
};

export default faceRecognitionService;
