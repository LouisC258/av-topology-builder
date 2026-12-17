import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  ShadingType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import {
  buildComplianceMatrix,
  buildEquipmentSchedule,
  buildIpMatrix,
  getScopeRooms,
} from '../engine/specEngine';
import { calculateProjectBudget, formatHKD } from '../engine/budget';
import type { AVProject, CatalogItem, TenderDocMode } from '../types/av';

const BORDER_LIGHT = {
  top: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  bottom: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  left: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
  right: { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' },
};

function makeCell(text: string, opts?: { bold?: boolean; fill?: string; color?: string; widthPct?: number; align?: (typeof AlignmentType)[keyof typeof AlignmentType] }) {
  return new TableCell({
    borders: BORDER_LIGHT,
    width: opts?.widthPct ? { size: opts.widthPct, type: WidthType.PERCENTAGE } : undefined,
    shading: opts?.fill ? { type: ShadingType.CLEAR, color: 'auto', fill: opts.fill } : undefined,
    margins: { top: 80, bottom: 80, left: 110, right: 110 },
    children: [
      new Paragraph({
        alignment: opts?.align,
        children: [
          new TextRun({
            text,
            bold: opts?.bold,
            color: opts?.color || '1E293B',
            size: 19,
            font: 'Calibri',
          }),
        ],
      }),
    ],
  });
}

function kvParagraph(label: string, value: string): Paragraph {
  return new Paragraph({
    spacing: { after: 70 },
    children: [
      new TextRun({ text: `${label}: `, bold: true, size: 20, font: 'Calibri', color: '0F172A' }),
      new TextRun({ text: value, size: 20, font: 'Calibri', color: '334155' }),
    ],
  });
}

export async function generateTenderSpecDocxBlob(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): Promise<Blob> {
  const m = project.metadata;
  const rooms = getScopeRooms(project, scope);
  const equipmentRows = buildEquipmentSchedule(project, catalog, mode, scope);
  const complianceRows = buildComplianceMatrix(equipmentRows, mode);
  const budgetRollup = calculateProjectBudget(project);

  const modeBannerText =
    mode === 'clean_tender'
      ? 'PUBLIC TENDER ISSUE — 100% BRAND-NEUTRAL SPECIFICATION'
      : mode === 'pm_draft'
        ? 'PM REVIEW DRAFT — CONTAINS INTERNAL [PM REF] HINTS (REMOVE BEFORE ISSUE)'
        : 'INTERNAL AS-BUILT / BUDGET REFERENCE EDITION (HKD)';

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { before: 300, after: 120 },
      children: [
        new TextRun({
          text: m.client.toUpperCase(),
          bold: true,
          size: 24,
          color: '1D4ED8',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 160 },
      children: [
        new TextRun({
          text: 'TECHNICAL SPECIFICATION FOR AUDIO-VISUAL SYSTEM',
          bold: true,
          size: 36,
          color: '0F172A',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 280 },
      children: [
        new TextRun({
          text: m.name,
          bold: true,
          size: 26,
          color: '334155',
          font: 'Calibri',
        }),
      ],
    }),
    new Paragraph({
      alignment: AlignmentType.CENTER,
      spacing: { after: 320 },
      shading: {
        type: ShadingType.CLEAR,
        color: 'auto',
        fill: mode === 'clean_tender' ? 'DCFCE7' : mode === 'pm_draft' ? 'FEF3C7' : 'E0F2FE',
      },
      children: [
        new TextRun({
          text: `  ${modeBannerText}  `,
          bold: true,
          size: 20,
          color: mode === 'clean_tender' ? '166534' : mode === 'pm_draft' ? '92400E' : '075985',
          font: 'Calibri',
        }),
      ],
    }),

    // Document Control Table
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          children: [
            makeCell('Tender Reference', { bold: true, fill: 'F1F5F9', widthPct: 28 }),
            makeCell(m.tenderRef || 'N/A', { widthPct: 72 }),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Employer / Client', { bold: true, fill: 'F1F5F9' }),
            makeCell(`${m.client} (${m.department})`),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Building / Location', { bold: true, fill: 'F1F5F9' }),
            makeCell(m.building),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Drawing Reference & Rev', { bold: true, fill: 'F1F5F9' }),
            makeCell(`${m.dwg} — ${m.rev}`),
          ],
        }),
        new TableRow({
          children: [
            makeCell('Prepared By / Date', { bold: true, fill: 'F1F5F9' }),
            makeCell(`${m.author} | ${m.date}`),
          ],
        }),
        ...(mode === 'as_built'
          ? [
              new TableRow({
                children: [
                  makeCell('Internal Budget Estimate', { bold: true, fill: 'ECFDF5' }),
                  makeCell(
                    `${formatHKD(budgetRollup.totals.grandTotal)} (Direct Works: ${formatHKD(budgetRollup.totals.directSubtotal)})`,
                    { bold: true, color: '065F46' }
                  ),
                ],
              }),
            ]
          : []),
      ],
    }),

    // Section 1
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 360, after: 120 },
      children: [new TextRun({ text: '1. GENERAL REQUIREMENTS & SCOPE OF WORKS', bold: true, font: 'Calibri' })],
    }),
    new Paragraph({
      spacing: { after: 140 },
      children: [new TextRun({ text: m.overviewNarrative, size: 21, font: 'Calibri' })],
    }),
    ...[
      '1.1 The Contractor shall be responsible for the turnkey design verification, supply, delivery, installation, termination, rack assembly, system configuration, control GUI programming, DSP acoustic tuning, testing, commissioning (T&C), documentation, user training, and 12-month Defects Liability Period (DLP) maintenance.',
      '1.2 All equipment supplied shall be brand new, current production models, certified for continuous 24/7 institutional operation on Hong Kong AC 220V ±6%, 50Hz mains with EMSD-compliant BS1363/IEC power cords.',
      '1.3 All signal, network, audio, and control cables installed in ceiling plenums, risers, and floor trunking shall be Low-Smoke Zero-Halogen (LSZH) jacketed and permanently labeled at both terminations matching the approved Cable Pulling Schedule.',
      '1.4 All uncompiled control system source code, DSP project files, network switch configurations, and CAD/PDF As-Built schematics shall become the sole property of the University upon User Acceptance Test (UAT) sign-off.',
    ].map(
      (clause) =>
        new Paragraph({
          spacing: { after: 90 },
          children: [new TextRun({ text: clause, size: 20, font: 'Calibri', color: '334155' })],
        })
    ),

    // Section 2: Covered Rooms
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 300, after: 120 },
      children: [new TextRun({ text: '2. COVERED VENUES & SYSTEM ARCHITECTURE', bold: true, font: 'Calibri' })],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Room Code', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 14 }),
            makeCell('Venue Name', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 26 }),
            makeCell('Floor / Cap.', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 16 }),
            makeCell('Functional Scope', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 44 }),
          ],
        }),
        ...rooms.map(
          (r) =>
            new TableRow({
              children: [
                makeCell(r.code, { bold: true }),
                makeCell(r.name),
                makeCell(`${r.floor} (${r.capacity} pax)`),
                makeCell(r.description),
              ],
            })
        ),
      ],
    }),

    // Section 3: Equipment Specs
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 320, after: 120 },
      children: [
        new TextRun({
          text: '3. SCHEDULE OF EQUIPMENT & MINIMUM TECHNICAL SPECIFICATIONS',
          bold: true,
          font: 'Calibri',
        }),
      ],
    }),
  ];

  // Equipment Summary Table
  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Item', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 7 }),
            makeCell('Category', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 11 }),
            makeCell('Equipment Description', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 44 }),
            makeCell('Location / Tags', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 22 }),
            makeCell('Min Qty', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 8, align: AlignmentType.CENTER }),
            ...(mode === 'as_built'
              ? [makeCell('Est. HKD', { bold: true, fill: '0F172A', color: 'FFFFFF', widthPct: 14, align: AlignmentType.RIGHT })]
              : []),
          ],
        }),
        ...equipmentRows.map(
          (eq) =>
            new TableRow({
              children: [
                makeCell(`3.${eq.itemNo}`, { bold: true }),
                makeCell(eq.category),
                makeCell(
                  eq.pmHint ? `${eq.displayTitle}\n${eq.pmHint}` : eq.displayTitle,
                  { fill: eq.pmHint ? 'FFFBEB' : undefined }
                ),
                makeCell(`${eq.rooms.join(', ')}\nTags: ${eq.tags.join(', ')}`),
                makeCell(String(eq.qty), { bold: true, align: AlignmentType.CENTER }),
                ...(mode === 'as_built'
                  ? [makeCell(formatHKD(eq.subtotal), { align: AlignmentType.RIGHT })]
                  : []),
              ],
            })
        ),
      ],
    })
  );

  // Detailed Clause-by-Clause Specs
  equipmentRows.forEach((eq) => {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 240, after: 80 },
        children: [
          new TextRun({
            text: `3.${eq.itemNo}  ${eq.displayTitle} (Qty: Not Less Than ${eq.qty})`,
            bold: true,
            font: 'Calibri',
            color: '1E3A8A',
          }),
        ],
      })
    );

    if (eq.pmHint) {
      children.push(
        new Paragraph({
          spacing: { after: 80 },
          shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'FEF3C7' },
          children: [
            new TextRun({
              text: eq.pmHint,
              bold: true,
              size: 19,
              color: '92400E',
              font: 'Calibri',
            }),
          ],
        })
      );
    }

    children.push(
      kvParagraph('Applicable Venue(s)', eq.rooms.join('; ')),
      kvParagraph('Zone / System Tag(s)', `${eq.zones.join('; ')} — [${eq.tags.join(', ')}]`),
      kvParagraph('Functional Requirement', eq.spec.funcDesc),
      kvParagraph('Minimum Technical Performance', eq.spec.perfSpec),
      kvParagraph('Minimum Input Interfaces', eq.spec.inputSpecText),
      kvParagraph('Minimum Output Interfaces', eq.spec.outputSpecText),
      kvParagraph('Chassis & Mounting', eq.spec.chassisSpecText),
      kvParagraph('Electrical & Thermal', eq.spec.powerSpecText)
    );
  });

  // Section 4: Compliance Matrix Table
  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 340, after: 120 },
      children: [
        new TextRun({
          text: '4. TECHNICAL COMPLIANCE SCHEDULE (TO BE COMPLETED BY TENDERER)',
          bold: true,
          font: 'Calibri',
        }),
      ],
    }),
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        new TableRow({
          tableHeader: true,
          children: [
            makeCell('Clause', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 9 }),
            makeCell('Section', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 17 }),
            makeCell('Technical Specification Requirement', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 48 }),
            makeCell('Comply (Yes/No)', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 11, align: AlignmentType.CENTER }),
            makeCell('Proposed Model & Remarks', { bold: true, fill: '1E3A8A', color: 'FFFFFF', widthPct: 15 }),
          ],
        }),
        ...complianceRows.map(
          (row) =>
            new TableRow({
              children: [
                makeCell(row.clauseRef, { bold: true }),
                makeCell(row.section),
                makeCell(row.requirement),
                makeCell('', { align: AlignmentType.CENTER }),
                makeCell(''),
              ],
            })
        ),
      ],
    })
  );

  const doc = new Document({
    creator: m.author,
    title: `${m.name} — Technical Specification`,
    sections: [{ children }],
  });

  return Packer.toBlob(doc);
}

export async function generateOmManualDocxBlob(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): Promise<Blob> {
  const m = project.metadata;
  const rooms = getScopeRooms(project, scope);
  const ipRows = buildIpMatrix(project, catalog, mode, scope);

  const doc = new Document({
    creator: m.author,
    title: `${m.name} — O&M User Manual`,
    sections: [
      {
        children: [
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { before: 240, after: 120 },
            children: [
              new TextRun({
                text: 'SYSTEM OPERATION & MAINTENANCE (O&M) MANUAL',
                bold: true,
                size: 34,
                color: '0F172A',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 240 },
            children: [
              new TextRun({
                text: `${m.name} | ${m.dwg} (${m.rev}) | ${m.date}`,
                size: 22,
                color: '475569',
                font: 'Calibri',
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 200, after: 100 },
            children: [new TextRun({ text: '1. DAILY OPERATOR QUICK-START GUIDE', bold: true, font: 'Calibri' })],
          }),
          ...[
            'Step 1: Touch the lectern or wall-mounted Touch Control Panel to wake the system.',
            'Step 2: Press "System Power ON" to automatically power displays, projectors, and audio DSP.',
            'Step 3: Select the desired presentation source (Lectern PC, USB-C/HDMI BYOD Laptop, or Wireless Presentation).',
            'Step 4: Adjust program audio level and microphone mute/gain from the audio controls on screen.',
            'Step 5: Press "System Shutdown" after class or event to power down all displays safely.',
          ].map(
            (s) =>
              new Paragraph({
                spacing: { after: 80 },
                children: [new TextRun({ text: s, size: 20, font: 'Calibri' })],
              })
          ),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 260, after: 100 },
            children: [new TextRun({ text: '2. VENUE POWER & THERMAL SUMMARY', bold: true, font: 'Calibri' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  makeCell('Room Code', { bold: true, fill: '0F172A', color: 'FFFFFF' }),
                  makeCell('Room Name', { bold: true, fill: '0F172A', color: 'FFFFFF' }),
                  makeCell('Units', { bold: true, fill: '0F172A', color: 'FFFFFF', align: AlignmentType.CENTER }),
                  makeCell('Cables', { bold: true, fill: '0F172A', color: 'FFFFFF', align: AlignmentType.CENTER }),
                  makeCell('Power (W)', { bold: true, fill: '0F172A', color: 'FFFFFF', align: AlignmentType.RIGHT }),
                  makeCell('Thermal (BTU/hr)', { bold: true, fill: '0F172A', color: 'FFFFFF', align: AlignmentType.RIGHT }),
                ],
              }),
              ...rooms.map((r) => {
                const watts = r.nodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
                return new TableRow({
                  children: [
                    makeCell(r.code, { bold: true }),
                    makeCell(r.name),
                    makeCell(String(r.nodes.length), { align: AlignmentType.CENTER }),
                    makeCell(String(r.cables.length), { align: AlignmentType.CENTER }),
                    makeCell(`${watts}W`, { align: AlignmentType.RIGHT }),
                    makeCell(`${Math.round(watts * 3.412).toLocaleString()}`, { align: AlignmentType.RIGHT }),
                  ],
                });
              }),
            ],
          }),
          new Paragraph({
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 260, after: 100 },
            children: [new TextRun({ text: '3. NETWORKED EQUIPMENT IP & VLAN DIRECTORY', bold: true, font: 'Calibri' })],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              new TableRow({
                tableHeader: true,
                children: [
                  makeCell('Room', { bold: true, fill: '1E3A8A', color: 'FFFFFF' }),
                  makeCell('System Tag', { bold: true, fill: '1E3A8A', color: 'FFFFFF' }),
                  makeCell('Equipment', { bold: true, fill: '1E3A8A', color: 'FFFFFF' }),
                  makeCell('IP Address', { bold: true, fill: '1E3A8A', color: 'FFFFFF' }),
                  makeCell('VLAN', { bold: true, fill: '1E3A8A', color: 'FFFFFF' }),
                ],
              }),
              ...ipRows.map(
                (r) =>
                  new TableRow({
                    children: [
                      makeCell(r.roomCode),
                      makeCell(r.tag, { bold: true }),
                      makeCell(r.displayModel),
                      makeCell(r.ip),
                      makeCell(r.vlan),
                    ],
                  })
              ),
            ],
          }),
        ],
      },
    ],
  });

  return Packer.toBlob(doc);
}
