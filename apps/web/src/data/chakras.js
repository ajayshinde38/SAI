export const CHAKRA_BASE_COLORS = {
  root: '#DA0807',
  sacral: '#F45A1C',
  solar: '#F49021',
  heart: '#069140',
  throat: '#06A5A8',
  thirdEye: '#2F15AE',
  crown: '#5D10C0',
  universal: '#7C4DFF',
};

export const CHAKRA_GLOW_COLORS = {
  root: '#FF1E27',
  sacral: '#FF7300',
  solar: '#FFD700',
  heart: '#00FF66',
  throat: '#00E5FF',
  thirdEye: '#4B0082',
  crown: '#9D00FF',
  universal: '#7C4DFF',
};

export const CHAKRAS = [
  {
    id: 'root',
    name: 'Root Chakra',
    sanskrit: 'Muladhara',
    color: CHAKRA_BASE_COLORS.root,
    exactColor: CHAKRA_BASE_COLORS.root,
    frequency: '396 Hz',
    frequencyNumber: 396,
    description: 'Grounding, stability, safety and survival.',
    element: 'Earth',
    mantra: 'LAM',
    imagePath: '/chakras/root_chakra_red-removebg-preview.png',
  },
  {
    id: 'sacral',
    name: 'Sacral Chakra',
    sanskrit: 'Svadhisthana',
    color: CHAKRA_BASE_COLORS.sacral,
    exactColor: CHAKRA_BASE_COLORS.sacral,
    frequency: '417 Hz',
    frequencyNumber: 417,
    description: 'Creativity, emotions, pleasure and relationships.',
    element: 'Water',
    mantra: 'VAM',
    imagePath: '/chakras/slar_plexus_chakra_deep_yellow-removebg-preview.png',
  },
  {
    id: 'solar',
    name: 'Solar Plexus Chakra',
    sanskrit: 'Manipura',
    color: CHAKRA_BASE_COLORS.solar,
    exactColor: CHAKRA_BASE_COLORS.solar,
    frequency: '528 Hz',
    frequencyNumber: 528,
    description: 'Confidence, transformation and personal power.',
    element: 'Fire',
    mantra: 'RAM',
    imagePath: '/chakras/slar_plexus_chakra_deep_yellow-removebg-preview.png',
  },
  {
    id: 'heart',
    name: 'Heart Chakra',
    sanskrit: 'Anahata',
    color: CHAKRA_BASE_COLORS.heart,
    exactColor: CHAKRA_BASE_COLORS.heart,
    frequency: '639 Hz',
    frequencyNumber: 639,
    description: 'Love, compassion, emotional healing and balance.',
    element: 'Air',
    mantra: 'YAM',
    imagePath: '/chakras/heart_chakra_green-removebg-preview.png',
  },
  {
    id: 'throat',
    name: 'Throat Chakra',
    sanskrit: 'Vishuddha',
    color: CHAKRA_BASE_COLORS.throat,
    exactColor: CHAKRA_BASE_COLORS.throat,
    frequency: '741 Hz',
    frequencyNumber: 741,
    description: 'Communication, truth and authentic expression.',
    element: 'Ether',
    mantra: 'HAM',
    imagePath: '/chakras/throat_chakra_teal-removebg-preview.png',
  },
  {
    id: 'thirdEye',
    name: 'Third Eye Chakra',
    sanskrit: 'Ajna',
    color: CHAKRA_BASE_COLORS.thirdEye,
    exactColor: CHAKRA_BASE_COLORS.thirdEye,
    frequency: '852 Hz',
    frequencyNumber: 852,
    description: 'Intuition, perception and spiritual awareness.',
    element: 'Light',
    mantra: 'OM',
    imagePath: '/chakras/third_eye_chakra_blue-removebg-preview.png',
  },
  {
    id: 'crown',
    name: 'Crown Chakra',
    sanskrit: 'Sahasrara',
    color: CHAKRA_BASE_COLORS.crown,
    exactColor: CHAKRA_BASE_COLORS.crown,
    frequency: '963 Hz',
    frequencyNumber: 963,
    description: 'Purpose, meaning, wisdom and inner stillness.',
    element: 'Thought',
    mantra: 'OM',
    imagePath: '/chakras/crown_chakra_indigo-removebg-preview.png',
  },
  {
    id: 'universal',
    name: 'Universal Energy',
    sanskrit: 'Brahmanda',
    color: CHAKRA_BASE_COLORS.universal,
    exactColor: CHAKRA_BASE_COLORS.universal,
    frequency: '432 Hz',
    frequencyNumber: 432,
    description: 'Universal healing energy connecting mind, body and consciousness.',
    element: 'Divine Energy',
    mantra: 'SO HUM',
    imagePath: '/chakras/crown_chakra_indigo-removebg-preview.png',
  },
];

export const getChakraById = (id) => {
  if (!id) return CHAKRAS[3];
  const lower = String(id).toLowerCase();
  return (
    CHAKRAS.find(
      (c) =>
        c.id.toLowerCase() === lower ||
        (lower === 'thirdeye' && c.id === 'thirdEye') ||
        (lower === 'third_eye' && c.id === 'thirdEye') ||
        (lower === 'solar_plexus' && c.id === 'solar')
    ) || CHAKRAS[3]
  );
};

export const toApiChakraId = (id) => {
  const lower = String(id || 'heart').toLowerCase();
  if (lower === 'solar' || lower === 'solar_plexus') return 'solar_plexus';
  if (lower === 'thirdeye' || lower === 'third_eye') return 'third_eye';
  if (
    lower === 'root' ||
    lower === 'sacral' ||
    lower === 'heart' ||
    lower === 'throat' ||
    lower === 'crown' ||
    lower === 'universal'
  ) {
    return lower;
  }
  return 'heart';
};

export const CHAKRA_BG_GRADIENTS = {
  root: 'from-red-900/60 via-[#06060C] to-[#06060C]',
  sacral: 'from-orange-900/60 via-[#06060C] to-[#06060C]',
  solar: 'from-amber-900/60 via-[#06060C] to-[#06060C]',
  solar_plexus: 'from-amber-900/60 via-[#06060C] to-[#06060C]',
  heart: 'from-emerald-900/70 via-emerald-950/40 to-[#06060C]',
  throat: 'from-cyan-900/60 via-[#06060C] to-[#06060C]',
  thirdEye: 'from-indigo-900/60 via-[#06060C] to-[#06060C]',
  third_eye: 'from-indigo-900/60 via-[#06060C] to-[#06060C]',
  crown: 'from-purple-900/60 via-[#06060C] to-[#06060C]',
  universal: 'from-purple-900/60 via-[#06060C] to-[#06060C]',
};

export const CHAKRA_RADIAL_BACKGROUNDS = {
  root: 'radial-gradient(ellipse at top, rgba(153, 27, 27, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  sacral: 'radial-gradient(ellipse at top, rgba(194, 65, 12, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  solar: 'radial-gradient(ellipse at top, rgba(180, 83, 9, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  solar_plexus: 'radial-gradient(ellipse at top, rgba(180, 83, 9, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  heart: 'radial-gradient(ellipse at top, rgba(6, 95, 70, 0.75) 0%, rgba(5, 46, 34, 0.45) 55%, #06060C 100%)',
  throat: 'radial-gradient(ellipse at top, rgba(22, 101, 120, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  thirdEye: 'radial-gradient(ellipse at top, rgba(49, 46, 129, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  third_eye: 'radial-gradient(ellipse at top, rgba(49, 46, 129, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  crown: 'radial-gradient(ellipse at top, rgba(88, 28, 135, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
  universal: 'radial-gradient(ellipse at top, rgba(124, 77, 255, 0.65) 0%, rgba(6, 6, 12, 0.9) 60%, #06060C 100%)',
};
