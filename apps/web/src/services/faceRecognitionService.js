let faceapi = null;
let loaded = false;
let loadedWithRecognition = false;
let loadingPromise = null;

async function loadModels({ withRecognition = false } = {}) {
  if (loaded && (!withRecognition || loadedWithRecognition)) return true;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    try {
      faceapi = await import('@vladmandic/face-api');
      if (faceapi?.tf) {
        try {
          if (typeof faceapi.tf.setBackend === 'function') {
            await faceapi.tf.setBackend('cpu');
          }
          if (typeof faceapi.tf.ready === 'function') {
            await faceapi.tf.ready();
          }
        } catch {
          // fallback to default backend
        }
      }

      // Models are served strictly from local /models (never third-party CDN)
      const modelBaseUri = '/models';
      await faceapi.nets.tinyFaceDetector.loadFromUri(modelBaseUri);
      await faceapi.nets.faceLandmark68Net.loadFromUri(modelBaseUri);
      await faceapi.nets.faceExpressionNet.loadFromUri(modelBaseUri);
      if (withRecognition) {
        await faceapi.nets.faceRecognitionNet.loadFromUri(modelBaseUri);
        loadedWithRecognition = true;
      }

      loaded = true;
      return true;
    } catch (err) {
      console.error('[FaceAPI] Failed to load local models from /models:', err);
      loaded = false;
      return false;
    } finally {
      loadingPromise = null;
    }
  })();

  return loadingPromise;
}

function estimateFrameBrightness(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx || !canvas.width || !canvas.height) return 0;
  try {
    const sampleW = Math.min(80, canvas.width);
    const sampleH = Math.min(80, canvas.height);
    const data = ctx.getImageData(0, 0, sampleW, sampleH).data;
    let sum = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 16) {
      sum += 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
      count += 1;
    }
    return count > 0 ? sum / count : 0;
  } catch {
    return 128;
  }
}

function drawVideoToCanvas(video, canvas, maxWidth = 480) {
  if (!video || !canvas) return false;
  const vw = video.videoWidth;
  const vh = video.videoHeight;
  if (!vw || !vh) return false;
  const scale = vw > maxWidth ? maxWidth / vw : 1;
  canvas.width = Math.round(vw * scale);
  canvas.height = Math.round(vh * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) return false;
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return true;
}

async function analyzeVideoFrame(video, canvas, { includeDescriptor = false } = {}) {
  if (!loaded || !faceapi) {
    return { status: 'model_error' };
  }
  if (!drawVideoToCanvas(video, canvas)) {
    return { status: 'not_ready' };
  }

  const brightness = estimateFrameBrightness(canvas);
  if (brightness < 24) {
    return { status: 'poor_lighting', brightness };
  }

  try {
    const detectorOpts = new faceapi.TinyFaceDetectorOptions({
      inputSize: 320,
      scoreThreshold: 0.35,
    });

    const baseTask = faceapi
      .detectAllFaces(canvas, detectorOpts)
      .withFaceLandmarks()
      .withFaceExpressions();

    const detections = includeDescriptor
      ? await baseTask.withFaceDescriptors()
      : await baseTask;

    if (!detections || detections.length === 0) {
      return { status: 'no_face' };
    }
    if (detections.length > 1) {
      return { status: 'multiple_faces', count: detections.length };
    }

    const single = detections[0];
    const expressions = single.expressions || {};
    return {
      status: 'ok',
      score: single.detection?.score ?? 0,
      expressions: {
        happy: Number(expressions.happy ?? 0),
        neutral: Number(expressions.neutral ?? 0),
        sad: Number(expressions.sad ?? 0),
        angry: Number(expressions.angry ?? 0),
        fearful: Number(expressions.fearful ?? 0),
        disgusted: Number(expressions.disgusted ?? 0),
        surprised: Number(expressions.surprised ?? 0),
      },
      descriptor: single.descriptor ? Array.from(single.descriptor) : null,
    };
  } catch (err) {
    console.warn('[FaceAPI] Frame analysis error:', err);
    return { status: 'no_face' };
  }
}

async function extractDescriptorFromImage(imageUrl) {
  const ready = await loadModels({ withRecognition: true });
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

        const res = await faceapi
          .detectSingleFace(
            canvas,
            new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.25 })
          )
          .withFaceLandmarks()
          .withFaceDescriptor();

        resolve(res?.descriptor ? Array.from(res.descriptor) : null);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = imageUrl;
  });
}

const faceRecognitionService = {
  loadModels,
  analyzeVideoFrame,
  drawVideoToCanvas,
  extractDescriptorFromImage,
  isLoaded: () => loaded,
};

export default faceRecognitionService;
