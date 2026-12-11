/**
 * Renders a privacy-safe PNG Soul Card containing ONLY Twin name, archetype,
 * Intuitive Alignment %, and Neural Focus % (no personal text or notes),
 * then shares via Web Share API when supported or downloads locally.
 */
export async function shareSoulCardImage({
  twinName,
  archetype,
  intuitiveAlignment,
  neuralFocus,
}) {
  const width = 840;
  const height = 520;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return 'unsupported';

  // Dark cosmic card background
  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, '#09061a');
  grad.addColorStop(0.55, '#130c2e');
  grad.addColorStop(1, '#050510');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  // Subtle card border
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  // Header
  ctx.fillStyle = '#c084fc';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('KAAL QUANT  •  SOUL CARD', 56, 76);

  // Twin Name
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 42px sans-serif';
  ctx.fillText(String(twinName || 'Digital Twin').slice(0, 28), 56, 146);

  // Archetype
  ctx.fillStyle = '#38bdf8';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(String(archetype || 'Reflective Mirror').slice(0, 36), 56, 188);

  // Metric bars (only two scores, zero personal prose)
  const drawScoreBar = (label, score, y, color) => {
    const safeScore = typeof score === 'number' ? Math.max(0, Math.min(100, score)) : 0;
    ctx.fillStyle = '#d1d5db';
    ctx.font = '600 20px sans-serif';
    ctx.fillText(label, 56, y);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px monospace';
    ctx.fillText(typeof score === 'number' ? `${safeScore}%` : '--', width - 130, y);

    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.fillRect(56, y + 18, width - 112, 16);

    ctx.fillStyle = color;
    ctx.fillRect(56, y + 18, ((width - 112) * safeScore) / 100, 16);
  };

  drawScoreBar('Intuitive Alignment', intuitiveAlignment, 278, '#c084fc');
  drawScoreBar('Neural Focus', neuralFocus, 376, '#38bdf8');

  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.font = '14px sans-serif';
  ctx.fillText('Reflective Digital Twin Snapshot · Non-clinical', 56, height - 48);

  const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
  if (!blob) return 'error';

  const file = new File([blob], 'kaal-quant-soul-card.png', { type: 'image/png' });
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] }) &&
    typeof navigator.share === 'function'
  ) {
    try {
      await navigator.share({
        files: [file],
        title: `${twinName} — Soul Card`,
      });
      return 'shared';
    } catch {
      // fallback to download if user canceled share sheet or browser rejected
    }
  }

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'kaal-quant-soul-card.png';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  return 'downloaded';
}
