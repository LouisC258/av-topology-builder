import ExcelJS from 'exceljs';
import { buildDynamicGenericSpecForNode } from '../data/catalog';
import { SIGNAL_TYPES } from '../data/signals';
import { getZoneForNode } from '../engine/validation';
import { buildIpMatrix, getScopeRooms } from '../engine/specEngine';
import type { AVProject, CatalogItem, TenderDocMode } from '../types/av';

const HKD_FMT = '"HK$"#,##0';

function styleHeaderRow(row: ExcelJS.Row, bgHex = 'FF1E3A8A') {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10, name: 'Calibri' };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      left: { style: 'thin', color: { argb: 'FFCBD5E1' } },
      right: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });
}

function addBorders(row: ExcelJS.Row) {
  row.eachCell((cell) => {
    cell.font = cell.font || { size: 10, name: 'Calibri' };
    cell.border = {
      top: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      bottom: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      left: { style: 'thin', color: { argb: 'FFE2E8F0' } },
      right: { style: 'thin', color: { argb: 'FFE2E8F0' } },
    };
    cell.alignment = { vertical: 'middle', wrapText: true, ...(cell.alignment || {}) };
  });
}

export async function generateWorkbookXlsxBlob(
  project: AVProject,
  catalog: CatalogItem[],
  mode: TenderDocMode,
  scope: 'active' | 'all' = 'all'
): Promise<Blob> {
  const wb = new ExcelJS.Workbook();
  wb.creator = project.metadata.author;
  wb.created = new Date();

  const cfg = project.budgetConfig;
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const ipRows = buildIpMatrix(project, catalog, mode, scope);
  const scopeRooms = getScopeRooms(project, scope);

  // Build per-room grouped inventory rows so Tab 1 Budget Summary can dynamically SUMIF Tab 2!
  interface PerRoomInvRow {
    roomCode: string;
    itemNo: number;
    category: string;
    desc: string;
    zone: string;
    tags: string;
    qty: number;
    unitPrice: number;
    ru: number;
    powerWatts: number;
    poeWatts: number;
  }

  const perRoomInvRows: PerRoomInvRow[] = [];
  let itemCounter = 1;
  scopeRooms.forEach((room) => {
    const grouped = new Map<
      string,
      {
        category: string;
        desc: string;
        zones: Set<string>;
        tags: string[];
        qty: number;
        unitPrice: number;
        ru: number;
        powerWatts: number;
        poeWatts: number;
      }
    >();

    room.nodes.forEach((n) => {
      const zone = getZoneForNode(n, room.zones);
      const spec = buildDynamicGenericSpecForNode(n, catalogMap);
      const key = `${n.name}__${n.inputs.length}I_${n.outputs.length}O`;
      let desc = spec.genericTitle;
      if (mode === 'pm_draft') desc = `${spec.genericTitle} [⚠️ PM REF: ${n.name}]`;
      else if (mode === 'as_built') desc = `${n.name} — ${spec.genericTitle}`;

      const ex = grouped.get(key);
      if (!ex) {
        grouped.set(key, {
          category: n.category.toUpperCase(),
          desc,
          zones: new Set([zone ? zone.name : 'Central AV Rack']),
          tags: [n.label],
          qty: 1,
          unitPrice: Number(n.price) || 0,
          ru: Number(n.ru) || 0,
          powerWatts: Number(n.powerWatts) || 0,
          poeWatts: Number(n.poeWatts) || 0,
        });
      } else {
        ex.qty += 1;
        ex.tags.push(n.label);
        ex.zones.add(zone ? zone.name : 'Central AV Rack');
      }
    });

    grouped.forEach((g) => {
      perRoomInvRows.push({
        roomCode: room.code,
        itemNo: itemCounter++,
        category: g.category,
        desc: g.desc,
        zone: Array.from(g.zones).join(', '),
        tags: g.tags.join(', '),
        qty: g.qty,
        unitPrice: g.unitPrice,
        ru: g.ru,
        powerWatts: g.powerWatts,
        poeWatts: g.poeWatts,
      });
    });
  });

  const totalCableRowsCount = scopeRooms.reduce((s, r) => s + r.cables.length, 0);
  const invLastRow = Math.max(2, perRoomInvRows.length + 1);
  const cabLastRow = Math.max(2, totalCableRowsCount + 1);

  // =========================================================================
  // TAB 1: BUDGET SUMMARY (Internal HKD) OR TENDERER SCHEDULE OF RATES (Clean Tender)
  // =========================================================================
  const isCleanTender = mode === 'clean_tender';
  const wsBudget = wb.addWorksheet(
    isCleanTender ? 'Tender Price Summary (HKD)' : 'Budget Summary (HKD)'
  );
  wsBudget.views = [{ state: 'frozen', ySplit: 5 }];
  wsBudget.columns = isCleanTender
    ? [
        { width: 14 },
        { width: 34 },
        { width: 22 },
        { width: 14 },
        { width: 22 },
        { width: 22 },
        { width: 22 },
        { width: 22 },
      ]
    : [
        { width: 14 },
        { width: 32 },
        { width: 18 },
        { width: 14 },
        { width: 16 },
        { width: 16 },
        { width: 16 },
        { width: 16 },
        { width: 16 },
        { width: 18 },
        { width: 18 },
      ];

  wsBudget.mergeCells(isCleanTender ? 'A1:H1' : 'A1:K1');
  const titleCell = wsBudget.getCell('A1');
  titleCell.value = isCleanTender
    ? `${project.metadata.name} — TENDERER SCHEDULE OF RATES (TO BE QUOTED IN HKD)`
    : `${project.metadata.name} — MASTER AV BUDGET PLAN (HKD)`;
  titleCell.font = { bold: true, size: 14, color: { argb: 'FF0F172A' }, name: 'Calibri' };

  wsBudget.mergeCells(isCleanTender ? 'A2:H2' : 'A2:K2');
  wsBudget.getCell('A2').value = `Tender Ref: ${project.metadata.tenderRef} | Client: ${project.metadata.client} | DWG: ${project.metadata.dwg} (${project.metadata.rev}) | Date: ${project.metadata.date}`;
  wsBudget.getCell('A2').font = { size: 10, color: { argb: 'FF475569' }, name: 'Calibri' };

  wsBudget.addRow([]);

  const startDataRow = 6;
  const endDataRow = startDataRow + scopeRooms.length - 1;

  if (isCleanTender) {
    // Clean Tender: ZERO internal budget leaks! All yellow bidder-input cells + live SUMIF formulas
    const noteRow = wsBudget.addRow([
      'NOTE:',
      'Tenderer shall complete Unit Rates in "Equipment Inventory" tab and Service Lump Sums below (All figures in HKD).',
    ]);
    noteRow.getCell(2).font = { italic: true, color: { argb: 'FF92400E' }, size: 10, name: 'Calibri' };

    const tHeader = wsBudget.addRow([
      'Room Code',
      'Venue / Room Name',
      'Equipment Supply (Auto-Sum)',
      'Est. Cable (m)',
      'Cabling & Containment (HKD)',
      'Installation, Prog & T&C (HKD)',
      '12-Mo DLP / Docs / Training (HKD)',
      'Room Tender Total (HKD)',
    ]);
    styleHeaderRow(tHeader, 'FF1E3A8A');

    scopeRooms.forEach((room, idx) => {
      const rNum = startDataRow + idx;
      const row = wsBudget.addRow([
        room.code,
        room.name,
        {
          formula: `SUMIF('Equipment Inventory'!$A$2:$A$${invLastRow},A${rNum},'Equipment Inventory'!$I$2:$I$${invLastRow})`,
        },
        {
          formula: `SUMIF('Cable Pulling Schedule'!$A$2:$A$${cabLastRow},A${rNum},'Cable Pulling Schedule'!$H$2:$H$${cabLastRow})`,
        },
        null, // Bidder to quote
        null, // Bidder to quote
        null, // Bidder to quote
        { formula: `SUM(C${rNum},E${rNum}:G${rNum})` },
      ]);
      addBorders(row);
      [3, 5, 6, 7, 8].forEach((c) => (row.getCell(c).numFmt = HKD_FMT));
      [5, 6, 7].forEach((c) => {
        row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } };
      });
      row.getCell(8).font = { bold: true, color: { argb: 'FF065F46' }, name: 'Calibri' };
    });

    const totalRow = wsBudget.addRow([
      'TOTAL',
      `GRAND TENDER SUM (${scopeRooms.length} Rooms)`,
      { formula: `SUM(C${startDataRow}:C${endDataRow})` },
      { formula: `SUM(D${startDataRow}:D${endDataRow})` },
      { formula: `SUM(E${startDataRow}:E${endDataRow})` },
      { formula: `SUM(F${startDataRow}:F${endDataRow})` },
      { formula: `SUM(G${startDataRow}:G${endDataRow})` },
      { formula: `SUM(H${startDataRow}:H${endDataRow})` },
    ]);
    styleHeaderRow(totalRow, 'FF065F46');
    [3, 5, 6, 7, 8].forEach((colIdx) => {
      totalRow.getCell(colIdx).numFmt = HKD_FMT;
      totalRow.getCell(colIdx).alignment = { horizontal: 'right', vertical: 'middle' };
    });
  } else {
    // Internal PM Draft / As-Built: Full HKD Budget Model with live SUMIF formulas
    const paramRow = wsBudget.addRow([
      'Cable HK$/m',
      cfg.cableRatePerMeter,
      'Containment %',
      cfg.containmentPct / 100,
      'Labour %',
      cfg.installLabourPct / 100,
      'Prog/T&C %',
      cfg.programmingPct / 100,
      'PM / Cont / Maint',
      cfg.pmPct / 100,
      (cfg.contingencyPct + cfg.warrantyPct) / 100,
    ]);
    paramRow.getCell(2).numFmt = HKD_FMT;
    [4, 6, 8, 10, 11].forEach((c) => {
      paramRow.getCell(c).numFmt = '0.0%';
    });

    const bHeader = wsBudget.addRow([
      'Room Code',
      'Venue / Room Name',
      'Equipment (Linked)',
      'Cable (m)',
      'Cabling (HKD)',
      `Containment (${cfg.containmentPct}%)`,
      `Labour (${cfg.installLabourPct}%)`,
      `Prog & T&C (${cfg.programmingPct}%)`,
      `PM (${cfg.pmPct}%)`,
      `Contingency (${cfg.contingencyPct}%) + Maint (${cfg.warrantyPct}%)`,
      'Room Total (HKD)',
    ]);
    styleHeaderRow(bHeader, 'FF0F172A');

    scopeRooms.forEach((room, idx) => {
      const rNum = startDataRow + idx;
      const row = wsBudget.addRow([
        room.code,
        room.name,
        {
          formula: `SUMIF('Equipment Inventory'!$A$2:$A$${invLastRow},A${rNum},'Equipment Inventory'!$I$2:$I$${invLastRow})`,
        },
        {
          formula: `SUMIF('Cable Pulling Schedule'!$A$2:$A$${cabLastRow},A${rNum},'Cable Pulling Schedule'!$H$2:$H$${cabLastRow})`,
        },
        { formula: `ROUND(D${rNum}*$B$4,0)` },
        { formula: `ROUND((C${rNum}+E${rNum})*$D$4,0)` },
        { formula: `ROUND(C${rNum}*$F$4,0)` },
        { formula: `ROUND(C${rNum}*$H$4,0)` },
        { formula: `ROUND(C${rNum}*$J$4,0)` },
        {
          formula: `ROUND(SUM(C${rNum},E${rNum}:I${rNum})*${cfg.contingencyPct / 100}+C${rNum}*${cfg.warrantyPct / 100},0)`,
        },
        { formula: `SUM(C${rNum},E${rNum}:J${rNum})` },
      ]);
      addBorders(row);
      [3, 5, 6, 7, 8, 9, 10, 11].forEach((colIdx) => {
        row.getCell(colIdx).numFmt = HKD_FMT;
      });
      row.getCell(11).font = { bold: true, color: { argb: 'FF065F46' }, name: 'Calibri' };
    });

    const totalRow = wsBudget.addRow([
      'TOTAL',
      `GRAND TOTAL (${scopeRooms.length} Rooms)`,
      { formula: `SUM(C${startDataRow}:C${endDataRow})` },
      { formula: `SUM(D${startDataRow}:D${endDataRow})` },
      { formula: `SUM(E${startDataRow}:E${endDataRow})` },
      { formula: `SUM(F${startDataRow}:F${endDataRow})` },
      { formula: `SUM(G${startDataRow}:G${endDataRow})` },
      { formula: `SUM(H${startDataRow}:H${endDataRow})` },
      { formula: `SUM(I${startDataRow}:I${endDataRow})` },
      { formula: `SUM(J${startDataRow}:J${endDataRow})` },
      { formula: `SUM(K${startDataRow}:K${endDataRow})` },
    ]);
    styleHeaderRow(totalRow, 'FF065F46');
    [3, 5, 6, 7, 8, 9, 10, 11].forEach((colIdx) => {
      totalRow.getCell(colIdx).numFmt = HKD_FMT;
      totalRow.getCell(colIdx).alignment = { horizontal: 'right', vertical: 'middle' };
    });
  }

  // =========================================================================
  // TAB 2: EQUIPMENT INVENTORY / BOM (Per-Room Breakdown for Live SUMIF!)
  // =========================================================================
  const wsInv = wb.addWorksheet('Equipment Inventory');
  wsInv.views = [{ state: 'frozen', ySplit: 1 }];
  wsInv.columns = [
    { width: 12 }, // A: Room Code (SUMIF Key!)
    { width: 8 },  // B: Item #
    { width: 12 }, // C: Category
    { width: 46 }, // D: Description
    { width: 22 }, // E: Zone
    { width: 22 }, // F: Tags
    { width: 8 },  // G: Qty
    { width: 15 }, // H: Unit Rate (HKD)
    { width: 16 }, // I: Subtotal Formula (=G*H) (SUMIF Sum Range!)
    { width: 8 },  // J: RU
    { width: 10 }, // K: Power (W)
    { width: 10 }, // L: PoE (W)
  ];
  const invHeader = wsInv.addRow([
    'Room Code',
    'Item #',
    'Category',
    'Equipment Description',
    'Zone(s)',
    'System Tag(s)',
    'Qty',
    'Unit Rate (HKD)',
    'Subtotal (HKD)',
    'RU',
    'Power (W)',
    'PoE (W)',
  ]);
  styleHeaderRow(invHeader);

  perRoomInvRows.forEach((eq, idx) => {
    const rNum = idx + 2;
    const row = wsInv.addRow([
      eq.roomCode,
      eq.itemNo,
      eq.category,
      eq.desc,
      eq.zone,
      eq.tags,
      eq.qty,
      isCleanTender ? null : eq.unitPrice, // Zero leak in Clean Tender: blank cell for Tenderer quote!
      { formula: `G${rNum}*H${rNum}` },
      eq.ru,
      eq.powerWatts,
      eq.poeWatts,
    ]);
    addBorders(row);
    row.getCell(8).numFmt = HKD_FMT;
    if (isCleanTender) {
      row.getCell(8).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFFBEB' } };
    }
    row.getCell(9).numFmt = HKD_FMT;
  });

  if (perRoomInvRows.length > 0) {
    const lastInv = perRoomInvRows.length + 1;
    const invTotal = wsInv.addRow([
      'TOTAL',
      '',
      '',
      'EQUIPMENT TOTAL (HKD)',
      '',
      '',
      { formula: `SUM(G2:G${lastInv})` },
      '',
      { formula: `SUM(I2:I${lastInv})` },
      { formula: `SUM(J2:J${lastInv})` },
      { formula: `SUM(K2:K${lastInv})` },
      { formula: `SUM(L2:L${lastInv})` },
    ]);
    styleHeaderRow(invTotal, 'FF0F172A');
    invTotal.getCell(9).numFmt = HKD_FMT;
  }

  // =========================================================================
  // TAB 3: CABLE PULLING SCHEDULE (Col A = Room Code, Col H = Length for SUMIF!)
  // =========================================================================
  const wsCab = wb.addWorksheet('Cable Pulling Schedule');
  wsCab.views = [{ state: 'frozen', ySplit: 1 }];
  wsCab.columns = [
    { width: 12 },
    { width: 14 },
    { width: 18 },
    { width: 38 },
    { width: 26 },
    { width: 26 },
    { width: 24 },
    { width: 12 },
    { width: 18 },
    { width: 12 },
  ];
  const cabHeader = wsCab.addRow([
    'Room Code',
    'Cable ID',
    'Signal Type',
    'Recommended Cable Spec',
    'From (Source)',
    'To (Destination)',
    'Routing Type',
    'Length (m)',
    'VLAN / Note',
    'T&C Verified',
  ]);
  styleHeaderRow(cabHeader);

  scopeRooms.forEach((room) => {
    room.cables.forEach((cab) => {
      const sNode = room.nodes.find((n) => n.id === cab.fromNode);
      const tNode = room.nodes.find((n) => n.id === cab.toNode);
      const sPort = sNode?.outputs.find((p) => p.id === cab.fromPort);
      const tPort = tNode?.inputs.find((p) => p.id === cab.toPort);
      const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.LAN;
      const row = wsCab.addRow([
        room.code,
        cab.label,
        spec.label,
        spec.cableSpec,
        `${sNode?.label || '?'} [${sPort?.name || cab.fromPort}]`,
        `${tNode?.label || '?'} [${tPort?.name || cab.toPort}]`,
        cab.routingType || 'Patch',
        cab.length,
        cab.vlan,
        cab.verified ? 'YES' : 'PENDING',
      ]);
      addBorders(row);
    });
  });

  // =========================================================================
  // TAB 4: IP & VLAN MATRIX
  // =========================================================================
  const wsIp = wb.addWorksheet('IP & VLAN Matrix');
  wsIp.views = [{ state: 'frozen', ySplit: 1 }];
  wsIp.columns = [
    { width: 12 },
    { width: 24 },
    { width: 22 },
    { width: 42 },
    { width: 18 },
    { width: 22 },
    { width: 12 },
    { width: 14 },
  ];
  const ipHeader = wsIp.addRow([
    'Room Code',
    'Zone',
    'System Tag',
    'Equipment',
    'Static IP Address',
    'VLAN Assignment',
    'PoE (W)',
    'Status',
  ]);
  styleHeaderRow(ipHeader);
  ipRows.forEach((r) => {
    const row = wsIp.addRow([
      r.roomCode,
      r.zoneName,
      r.tag,
      r.displayModel,
      r.ip,
      r.vlan,
      r.poeWatts,
      r.hasConflict ? 'CONFLICT!' : 'OK',
    ]);
    addBorders(row);
  });

  // =========================================================================
  // TAB 5: RACK & POWER SCHEDULE
  // =========================================================================
  const wsRack = wb.addWorksheet('Rack & Power Schedule');
  wsRack.views = [{ state: 'frozen', ySplit: 1 }];
  wsRack.columns = [
    { width: 12 },
    { width: 14 },
    { width: 8 },
    { width: 22 },
    { width: 42 },
    { width: 12 },
    { width: 14 },
    { width: 12 },
  ];
  const rackHeader = wsRack.addRow([
    'Room Code',
    'Rack ID',
    'RU',
    'System Tag',
    'Equipment',
    'Power (W)',
    'Thermal (BTU/hr)',
    'PoE (W)',
  ]);
  styleHeaderRow(rackHeader);
  let rkRowIdx = 2;
  scopeRooms.forEach((room) => {
    room.nodes
      .filter((n) => n.ru > 0 && n.rackId !== 'UNMOUNTED')
      .sort((a, b) => (a.rackOrder || 0) - (b.rackOrder || 0))
      .forEach((n) => {
        const row = wsRack.addRow([
          room.code,
          n.rackId,
          n.ru,
          n.label,
          n.name,
          n.powerWatts || 0,
          { formula: `ROUND(F${rkRowIdx}*3.412,0)` },
          n.poeWatts || 0,
        ]);
        addBorders(row);
        rkRowIdx++;
      });
  });

  const buffer = await wb.xlsx.writeBuffer();
  return new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
}
