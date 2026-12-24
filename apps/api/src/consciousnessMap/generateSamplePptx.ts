import path from 'node:path';
import {
  buildCmSnapshot,
  buildOfflineTemplateDeckSpec,
  renderCmDeckToPptx,
} from './presentationService.js';
import { CM_DEFAULT_SEMESTER, ConsciousnessMapStore } from './store.js';

async function main() {
  const store = new ConsciousnessMapStore(120);
  const snapshot = buildCmSnapshot(store, {
    scopeType: 'university',
    scopeId: null,
    semester: CM_DEFAULT_SEMESTER,
    includeE: true,
  });
  const deck = buildOfflineTemplateDeckSpec(snapshot, {
    purpose: 'Synthetic University Semester Overview',
    includeE: true,
  });
  const outPath = path.resolve(process.cwd(), '../../docs/sample_consciousness_map_report.pptx');
  await renderCmDeckToPptx(deck, snapshot, {
    theme: 'light',
    modelUsed: 'deterministic-template-no-ai',
    outputPath: outPath,
  });
  console.log(`Generated sample PPTX: ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
