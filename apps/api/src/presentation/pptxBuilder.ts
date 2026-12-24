import path from 'node:path';
import fs from 'node:fs/promises';
import PptxGenJSModule from 'pptxgenjs';
import type { DeckPlan, SlideSpec } from './types.js';

type PptxInstance = InstanceType<typeof PptxGenJSModule.default>;
type PptxSlide = ReturnType<PptxInstance['addSlide']>;
const PptxGenJS = (PptxGenJSModule as unknown as { default?: typeof PptxGenJSModule.default }).default ?? (PptxGenJSModule as unknown as typeof PptxGenJSModule.default);

function cleanHex(hex: string): string {
  return hex.replace('#', '').toUpperCase();
}

function addFooter(
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const mutedColor = isDark ? 'CBD5E1' : cleanHex(palette.muted);
  const tagParts: string[] = [];
  if (spec.dataStatus === 'estimate') tagParts.push('ESTIMATE');
  if (spec.dataStatus === 'assumption') tagParts.push('ASSUMPTION');
  if (spec.dataStatus === 'illustrative') tagParts.push('ILLUSTRATIVE DATA');
  const citationText = [...tagParts, ...spec.citations].join('  |  ');

  if (citationText) {
    pptxSlide.addText(citationText, {
      x: 0.65,
      y: 6.95,
      w: 10.9,
      h: 0.35,
      fontFace: typography.bodyFont,
      fontSize: typography.citationSizePt,
      color: mutedColor,
      valign: 'middle',
    });
  }

  pptxSlide.addText(`${spec.slideNumber} / ${plan.slides.length}`, {
    x: 11.75,
    y: 6.95,
    w: 0.95,
    h: 0.35,
    fontFace: typography.bodyFont,
    fontSize: typography.citationSizePt,
    color: mutedColor,
    align: 'right',
    valign: 'middle',
  });
}

function renderTitleSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
): void {
  const { palette, typography } = plan.designBrief;
  const bg = cleanHex(palette.darkBackground);
  const accent = cleanHex(palette.accent);
  const secondary = cleanHex(palette.secondaryAccent);
  const textColor = cleanHex(palette.textOnDark);

  pptxSlide.background = { color: bg };

  // Crisp geometric accent bars (editable shapes, no chat-like cards)
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 0.28,
    h: 7.5,
    fill: { color: accent },
    line: { color: accent, width: 0 },
  });
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 0.95,
    y: 2.05,
    w: 1.4,
    h: 0.08,
    fill: { color: secondary },
    line: { color: secondary, width: 0 },
  });

  pptxSlide.addText(spec.title, {
    x: 0.95,
    y: 2.35,
    w: 11.1,
    h: 1.85,
    fontFace: typography.headingFont,
    fontSize: 44,
    bold: true,
    color: textColor,
    valign: 'top',
  });

  if (spec.subtitle || plan.subtitle) {
    pptxSlide.addText(spec.subtitle || plan.subtitle || '', {
      x: 0.95,
      y: 4.3,
      w: 9.6,
      h: 0.95,
      fontFace: typography.bodyFont,
      fontSize: 22,
      color: 'CBD5E1',
      valign: 'top',
    });
  }

  pptxSlide.addText(spec.keyMessage, {
    x: 0.95,
    y: 6.1,
    w: 10.5,
    h: 0.55,
    fontFace: typography.bodyFont,
    fontSize: 14,
    color: secondary,
  });
}

function renderHeader(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 0.65,
    y: 0.45,
    w: 0.85,
    h: 0.06,
    fill: { color: cleanHex(palette.accent) },
    line: { color: cleanHex(palette.accent), width: 0 },
  });
  pptxSlide.addText(spec.title, {
    x: 0.65,
    y: 0.58,
    w: 12.0,
    h: 0.85,
    fontFace: typography.headingFont,
    fontSize: Math.min(36, Math.max(28, typography.titleSizePt)),
    bold: true,
    color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
    valign: 'middle',
  });
}

function renderStatementSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 0.9,
    y: 1.9,
    w: 0.14,
    h: 3.1,
    fill: { color: cleanHex(palette.secondaryAccent) },
    line: { color: cleanHex(palette.secondaryAccent), width: 0 },
  });
  pptxSlide.addText(spec.statement || spec.keyMessage, {
    x: 1.35,
    y: 1.95,
    w: 10.7,
    h: 3.0,
    fontFace: typography.headingFont,
    fontSize: 34,
    bold: true,
    color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
    valign: 'middle',
  });
  if (spec.statement && spec.keyMessage) {
    pptxSlide.addText(spec.keyMessage, {
      x: 1.35,
      y: 5.25,
      w: 10.5,
      h: 0.75,
      fontFace: typography.bodyFont,
      fontSize: 20,
      color: isDark ? 'CBD5E1' : cleanHex(palette.muted),
    });
  }
}

function renderComparisonSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const cmp = spec.comparison;
  if (!cmp) return;
  const textColor = isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text);
  const surface = cleanHex(palette.surface);

  const cols = [
    { x: 0.65, data: cmp.left, bar: cleanHex(palette.accent) },
    { x: 6.85, data: cmp.right, bar: cleanHex(palette.secondaryAccent) },
  ];

  for (const col of cols) {
    pptxSlide.addShape(pptx.ShapeType.rect, {
      x: col.x,
      y: 1.75,
      w: 5.8,
      h: 4.7,
      fill: { color: isDark ? '172D4B' : surface },
      line: { color: col.bar, width: 1.25 },
    });
    pptxSlide.addShape(pptx.ShapeType.rect, {
      x: col.x,
      y: 1.75,
      w: 5.8,
      h: 0.1,
      fill: { color: col.bar },
      line: { color: col.bar, width: 0 },
    });
    pptxSlide.addText(col.data.heading, {
      x: col.x + 0.3,
      y: 2.0,
      w: 5.2,
      h: 0.55,
      fontFace: typography.headingFont,
      fontSize: 23,
      bold: true,
      color: col.bar,
    });
    pptxSlide.addText(
      col.data.points.map((p) => ({
        text: p,
        options: { bullet: true, breakLine: true },
      })),
      {
        x: col.x + 0.3,
        y: 2.68,
        w: 5.2,
        h: 3.45,
        fontFace: typography.bodyFont,
        fontSize: Math.min(20, typography.bodySizePt),
        color: textColor,
        valign: 'top',
        paraSpaceAfter: 10,
      },
    );
  }
}

function renderChartSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const chart = spec.chart;
  if (!chart) return;

  const chartData = chart.series.map((s) => ({
    name: s.name,
    labels: chart.categories,
    values: s.values,
  }));

  pptxSlide.addChart(chart.type, chartData, {
    x: 0.65,
    y: 1.75,
    w: 8.6,
    h: 4.65,
    chartColors: palette.chartColors.map(cleanHex),
    showLegend: chart.series.length > 1 || chart.type === 'pie',
    legendPos: 'b',
    showValue: chart.showDataLabels,
    dataLabelFontSize: 11,
    dataLabelColor: isDark ? 'FFFFFF' : cleanHex(palette.text),
    valAxisTitle: chart.unit,
    showValAxisTitle: chart.type !== 'pie',
    valAxisMinVal: chart.scaleMin,
    valAxisMaxVal: chart.scaleMax,
    valAxisLabelColor: isDark ? 'CBD5E1' : cleanHex(palette.muted),
    catAxisLabelColor: isDark ? 'CBD5E1' : cleanHex(palette.muted),
    showTitle: false,
  });

  // Key takeaway callout beside the chart
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 9.55,
    y: 1.9,
    w: 0.08,
    h: 4.2,
    fill: { color: cleanHex(palette.secondaryAccent) },
    line: { color: cleanHex(palette.secondaryAccent), width: 0 },
  });
  pptxSlide.addText('KEY TAKEAWAY', {
    x: 9.85,
    y: 1.95,
    w: 2.8,
    h: 0.35,
    fontFace: typography.bodyFont,
    fontSize: 11,
    bold: true,
    color: cleanHex(palette.secondaryAccent),
  });
  pptxSlide.addText(spec.keyMessage, {
    x: 9.85,
    y: 2.38,
    w: 2.8,
    h: 2.8,
    fontFace: typography.bodyFont,
    fontSize: 19,
    color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
    valign: 'top',
  });
  pptxSlide.addText(`Unit: ${chart.unit}`, {
    x: 9.85,
    y: 5.55,
    w: 2.8,
    h: 0.4,
    fontFace: typography.bodyFont,
    fontSize: 12,
    color: isDark ? 'CBD5E1' : cleanHex(palette.muted),
  });
}

function renderDiagramSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const diagram = spec.diagram;
  if (!diagram) return;

  const count = diagram.nodes.length;
  const gap = 0.42;
  const totalW = 12.0;
  const nodeW = (totalW - gap * (count - 1)) / count;
  const y = 2.4;
  const h = 2.75;

  diagram.nodes.forEach((node, idx) => {
    const x = 0.65 + idx * (nodeW + gap);
    const barColor =
      idx % 2 === 0 ? cleanHex(palette.accent) : cleanHex(palette.secondaryAccent);

    pptxSlide.addShape(pptx.ShapeType.rect, {
      x,
      y,
      w: nodeW,
      h,
      fill: { color: isDark ? '172D4B' : cleanHex(palette.surface) },
      line: { color: barColor, width: 1.5 },
    });
    pptxSlide.addText(`0${idx + 1}`, {
      x: x + 0.18,
      y: y + 0.18,
      w: nodeW - 0.36,
      h: 0.4,
      fontFace: typography.headingFont,
      fontSize: 16,
      bold: true,
      color: barColor,
    });
    pptxSlide.addText(node.label, {
      x: x + 0.18,
      y: y + 0.62,
      w: nodeW - 0.36,
      h: 0.7,
      fontFace: typography.headingFont,
      fontSize: 20,
      bold: true,
      color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
      valign: 'top',
    });
    if (node.detail) {
      pptxSlide.addText(node.detail, {
        x: x + 0.18,
        y: y + 1.38,
        w: nodeW - 0.36,
        h: 1.15,
        fontFace: typography.bodyFont,
        fontSize: 14,
        color: isDark ? 'CBD5E1' : cleanHex(palette.muted),
        valign: 'top',
      });
    }

    if (idx < count - 1) {
      pptxSlide.addShape(pptx.ShapeType.rightArrow, {
        x: x + nodeW + 0.06,
        y: y + h / 2 - 0.14,
        w: gap - 0.12,
        h: 0.28,
        fill: { color: cleanHex(palette.accent) },
        line: { color: cleanHex(palette.accent), width: 0 },
      });
    }
  });

  pptxSlide.addText(diagram.caption || spec.keyMessage, {
    x: 0.65,
    y: 5.55,
    w: 12.0,
    h: 0.65,
    fontFace: typography.bodyFont,
    fontSize: 18,
    color: isDark ? 'CBD5E1' : cleanHex(palette.muted),
    align: 'center',
  });
}

function renderTimelineSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const steps = spec.timeline;
  if (!steps) return;

  const lineY = 3.15;
  pptxSlide.addShape(pptx.ShapeType.line, {
    x: 0.85,
    y: lineY,
    w: 11.6,
    h: 0,
    line: { color: cleanHex(palette.accent), width: 2.5 },
  });

  const colW = 11.8 / steps.length;
  steps.forEach((step, idx) => {
    const x = 0.75 + idx * colW;
    const dotColor =
      idx % 2 === 0 ? cleanHex(palette.accent) : cleanHex(palette.secondaryAccent);

    pptxSlide.addText(step.marker, {
      x,
      y: 2.25,
      w: colW - 0.25,
      h: 0.5,
      fontFace: typography.headingFont,
      fontSize: 18,
      bold: true,
      color: dotColor,
    });
    pptxSlide.addShape(pptx.ShapeType.ellipse, {
      x: x + 0.12,
      y: lineY - 0.18,
      w: 0.36,
      h: 0.36,
      fill: { color: dotColor },
      line: { color: 'FFFFFF', width: 1.5 },
    });
    pptxSlide.addText(step.title, {
      x,
      y: 3.58,
      w: colW - 0.25,
      h: 0.7,
      fontFace: typography.headingFont,
      fontSize: 18,
      bold: true,
      color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
      valign: 'top',
    });
    if (step.detail) {
      pptxSlide.addText(step.detail, {
        x,
        y: 4.32,
        w: colW - 0.25,
        h: 1.45,
        fontFace: typography.bodyFont,
        fontSize: 15,
        color: isDark ? 'CBD5E1' : cleanHex(palette.muted),
        valign: 'top',
      });
    }
  });
}

function renderTableSlide(
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const tbl = spec.table;
  if (!tbl) return;

  const headerRow = tbl.headers.map((h) => ({
    text: h,
    options: {
      bold: true,
      color: 'FFFFFF',
      fill: { color: cleanHex(palette.darkBackground) },
      fontSize: 15,
      fontFace: typography.headingFont,
    },
  }));
  const dataRows = tbl.rows.map((row, rIdx) =>
    row.map((cell) => ({
      text: cell,
      options: {
        color: isDark ? 'FFFFFF' : cleanHex(palette.text),
        fill: { color: rIdx % 2 === 0 ? (isDark ? '172D4B' : 'FFFFFF') : isDark ? '1E3A5F' : cleanHex(palette.surface) },
        fontSize: 14,
        fontFace: typography.bodyFont,
      },
    })),
  );

  pptxSlide.addTable([headerRow, ...dataRows], {
    x: 0.65,
    y: 1.85,
    w: 12.0,
    border: { type: 'solid', pt: 0.75, color: 'CBD5E1' },
    margin: 0.1,
    valign: 'middle',
  });
}

function renderBulletsSlide(
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
  isDark: boolean,
): void {
  const { palette, typography } = plan.designBrief;
  const items = spec.bullets ?? [spec.keyMessage];
  pptxSlide.addText(
    items.map((item) => ({
      text: item,
      options: { bullet: true, breakLine: true },
    })),
    {
      x: 0.85,
      y: 1.9,
      w: 11.4,
      h: 4.5,
      fontFace: typography.bodyFont,
      fontSize: Math.min(24, Math.max(20, typography.bodySizePt)),
      color: isDark ? cleanHex(palette.textOnDark) : cleanHex(palette.text),
      valign: 'top',
      paraSpaceAfter: 16,
    },
  );
}

function renderClosingSlide(
  pptx: PptxInstance,
  pptxSlide: PptxSlide,
  spec: SlideSpec,
  plan: DeckPlan,
): void {
  const { palette, typography } = plan.designBrief;
  pptxSlide.background = { color: cleanHex(palette.darkBackground) };
  pptxSlide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.18,
    fill: { color: cleanHex(palette.secondaryAccent) },
    line: { color: cleanHex(palette.secondaryAccent), width: 0 },
  });
  pptxSlide.addText(spec.title, {
    x: 0.85,
    y: 1.1,
    w: 11.5,
    h: 1.0,
    fontFace: typography.headingFont,
    fontSize: 38,
    bold: true,
    color: cleanHex(palette.textOnDark),
  });
  const actions = spec.bullets ?? [spec.keyMessage];
  pptxSlide.addText(
    actions.map((a, idx) => ({
      text: `${idx + 1}.  ${a}`,
      options: { breakLine: true },
    })),
    {
      x: 0.85,
      y: 2.35,
      w: 11.3,
      h: 3.6,
      fontFace: typography.bodyFont,
      fontSize: 22,
      color: 'E2E8F0',
      paraSpaceAfter: 18,
      valign: 'top',
    },
  );
  if (spec.subtitle) {
    pptxSlide.addText(spec.subtitle, {
      x: 0.85,
      y: 6.1,
      w: 11.0,
      h: 0.5,
      fontFace: typography.bodyFont,
      fontSize: 16,
      color: cleanHex(palette.secondaryAccent),
    });
  }
}

export async function buildPptx(plan: DeckPlan, outputPath: string): Promise<string> {
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in (16:9)
  pptx.title = plan.title;
  pptx.subject = plan.subtitle || plan.title;

  for (const spec of plan.slides) {
    const pptxSlide = pptx.addSlide();
    const isDark = spec.darkTheme ?? (spec.layout === 'title' || spec.layout === 'closing');
    if (spec.layout !== 'title' && spec.layout !== 'closing') {
      pptxSlide.background = {
        color: isDark ? cleanHex(plan.designBrief.palette.darkBackground) : cleanHex(plan.designBrief.palette.background),
      };
      renderHeader(pptx, pptxSlide, spec, plan, isDark);
    }

    switch (spec.layout) {
      case 'title':
        renderTitleSlide(pptx, pptxSlide, spec, plan);
        break;
      case 'statement':
        renderStatementSlide(pptx, pptxSlide, spec, plan, isDark);
        break;
      case 'comparison':
        renderComparisonSlide(pptx, pptxSlide, spec, plan, isDark);
        break;
      case 'chart':
        renderChartSlide(pptx, pptxSlide, spec, plan, isDark);
        break;
      case 'diagram':
        renderDiagramSlide(pptx, pptxSlide, spec, plan, isDark);
        break;
      case 'timeline':
        renderTimelineSlide(pptx, pptxSlide, spec, plan, isDark);
        break;
      case 'table':
        renderTableSlide(pptxSlide, spec, plan, isDark);
        break;
      case 'closing':
        renderClosingSlide(pptx, pptxSlide, spec, plan);
        break;
      case 'bullets':
      default:
        renderBulletsSlide(pptxSlide, spec, plan, isDark);
        break;
    }

    if (spec.layout !== 'title') {
      addFooter(pptxSlide, spec, plan, isDark);
    }

    const notesLines = [spec.speakerNotes];
    if (spec.citations.length > 0) {
      notesLines.push('', 'Sources:', ...spec.citations.map((c) => `- ${c}`));
    }
    pptxSlide.addNotes(notesLines.join('\n'));
  }

  const resolved = path.resolve(outputPath);
  await fs.mkdir(path.dirname(resolved), { recursive: true });
  await pptx.writeFile({ fileName: resolved });
  return resolved;
}
