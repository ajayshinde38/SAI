import React from 'react';
import { HUMAN_ENERGY_INPUT_LABELS, HUMAN_ENERGY_KEYS } from '@sai/shared';

export default function HumanEnergyDetails({ model }) {
  if (!model) return null;
  const term = (weights, keys) => weights.map((weight, index) => `${Number(weight.toFixed(3))}×${keys[index]}`).join(' + ');
  return <details className="rounded-xl border border-cyan-400/20 bg-cyan-400/5 p-3 text-xs">
    <summary className="cursor-pointer text-cyan-200 font-semibold">Human Energy formula · E = T × C</summary>
    <div className="flex flex-col gap-2 mt-3 text-white/70">
      <p>Inputs are normalized to 0–1 before calculation. The dashboard displays the results on a 0–100 scale.</p>
      <p className="font-mono break-words">T = {term(model.truthWeights, ['P', 'W', 'A'])}</p>
      <p className="font-mono break-words">C = {term(model.consciousnessWeights, ['Iₙ', 'Iₘ', 'Eₓ', 'M', 'K'])}</p>
      <p className="font-mono">E = {model.normalizedTruth.toFixed(3)} × {model.normalizedConsciousness.toFixed(3)} × 100 = {Math.round(model.normalizedEnergy * 100)}</p>
      <p>Fixed product weights; not learned from training data. Consciousness weights are provisional. Maslow and chakra inputs currently use conversation estimates; the specification calls for self-report surveys.</p>
      <div className="flex flex-col gap-1">
        {HUMAN_ENERGY_KEYS.map((key) => <div key={key} className="flex justify-between items-start gap-3 border-t border-white/5 pt-1">
          <span>{key} · {HUMAN_ENERGY_INPUT_LABELS[key]}</span>
          <span className="text-right shrink-0 text-white/60">{model.missingInputs.includes(key) ? 'Not assessed' : `${model.inputs[key].score}/100`}</span>
        </div>)}
      </div>
      {model.missingInputs.length > 0 && <p className="text-amber-200">Provisional result: unassessed inputs use 0.5 with zero confidence. They are not measured results.</p>}
    </div>
  </details>;
}
