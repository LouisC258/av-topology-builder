import { jsPDF } from 'jspdf';
import { buildDynamicGenericSpecForNode } from '../data/catalog';
import { estimateNodeHeight, NODE_WIDTH } from '../engine/layout';
import { computeRoomCableRoutes } from '../engine/wireRouter';
import { SIGNAL_TYPES } from '../data/signals';
import type {
  AVProject,
  AVRoom,
  CatalogItem,
  TenderDocMode,
} from '../types/av';

function escXml(s: string): string {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function trunc(s: string, max: number): string {
  if (!s) return '';
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

const A3_W = 1680;
const A3_H = 1188;

function renderCadTitleBlock(opts: {
  project: AVProject;
  room: AVRoom;
  drawingTitle: string;
  keyArch: string;
  sheetLabel: string;
  dwgNo: string;
  mode: TenderDocMode;
}): string {
  const { project, drawingTitle, keyArch, sheetLabel, dwgNo, mode } = opts;
  const m = project.metadata;
  const x = 22;
  const y = A3_H - 122;
  const w = A3_W - 44;
  const h = 100;

  const col1 = 460;
  const col2 = 1140;
  const col3 = 1420;
  const issuedFor =
    mode === 'clean_tender'
      ? 'TENDER SUBMISSION (BRAND-NEUTRAL)'
      : mode === 'pm_draft'
        ? 'PM REVIEW DRAFT'
        : 'INTERNAL AS-BUILT / RECORD';

  return `
    <g>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#ffffff" stroke="#0f172a" stroke-width="2"/>
      <line x1="${col1}" y1="${y}" x2="${col1}" y2="${y + h}" stroke="#0f172a" stroke-width="1.4"/>
      <line x1="${col2}" y1="${y}" x2="${col2}" y2="${y + h}" stroke="#0f172a" stroke-width="1.4"/>
      <line x1="${col3}" y1="${y}" x2="${col3}" y2="${y + h}" stroke="#0f172a" stroke-width="1.4"/>
      <line x1="${x}" y1="${y + 38}" x2="${col2}" y2="${y + 38}" stroke="#0f172a" stroke-width="1"/>
      <line x1="${col2}" y1="${y + 25}" x2="${x + w}" y2="${y + 25}" stroke="#0f172a" stroke-width="0.9"/>
      <line x1="${col2}" y1="${y + 50}" x2="${x + w}" y2="${y + 50}" stroke="#0f172a" stroke-width="0.9"/>
      <line x1="${col2}" y1="${y + 75}" x2="${x + w}" y2="${y + 75}" stroke="#0f172a" stroke-width="0.9"/>

      <text x="${x + 10}" y="${y + 13}" font-size="8.5" font-weight="700" fill="#475569">PREPARED FOR:</text>
      <text x="${x + 10}" y="${y + 29}" font-size="11" font-weight="700" fill="#0f172a">${escXml(trunc(m.client, 50))}</text>
      <text x="${x + 10}" y="${y + 52}" font-size="8.5" font-weight="700" fill="#475569">PROJECT NAME:</text>
      <text x="${x + 10}" y="${y + 71}" font-size="12" font-weight="700" fill="#0f172a">${escXml(trunc(m.name, 46))}</text>
      <text x="${x + 10}" y="${y + 89}" font-size="9.5" fill="#334155">${escXml(trunc(m.building, 58))}</text>

      <text x="${col1 + 10}" y="${y + 13}" font-size="8.5" font-weight="700" fill="#475569">DRAWING TITLE:</text>
      <text x="${col1 + 10}" y="${y + 30}" font-size="13.5" font-weight="800" fill="#0f172a">${escXml(trunc(drawingTitle, 64))}</text>
      <text x="${col1 + 10}" y="${y + 53}" font-size="8.5" font-weight="700" fill="#475569">KEY ARCHITECTURE:</text>
      <text x="${col1 + 10}" y="${y + 71}" font-size="10" fill="#1e293b">${escXml(trunc(keyArch, 92))}</text>
      <text x="${col1 + 10}" y="${y + 89}" font-size="9" font-family="monospace" fill="#475569">TENDER REF: ${escXml(m.tenderRef || 'N/A')}</text>

      <text x="${col2 + 8}" y="${y + 16}" font-size="9" font-family="monospace" fill="#0f172a"><tspan font-weight="700">REVISION:</tspan> ${escXml(trunc(m.rev, 22))}</text>
      <text x="${col2 + 8}" y="${y + 41}" font-size="8.5" font-family="monospace" fill="#0f172a"><tspan font-weight="700">ISSUED:</tspan> ${escXml(trunc(issuedFor, 26))}</text>
      <text x="${col2 + 8}" y="${y + 66}" font-size="9" font-family="monospace" fill="#0f172a"><tspan font-weight="700">DATE:</tspan> ${escXml(m.date)}</text>
      <text x="${col2 + 8}" y="${y + 91}" font-size="9" font-family="monospace" fill="#0f172a"><tspan font-weight="700">SCALE:</tspan> N.T.S. (A3 LANDSCAPE)</text>

      <text x="${col3 + 8}" y="${y + 16}" font-size="9" font-family="monospace" fill="#0f172a"><tspan font-weight="700">DRAWN BY:</tspan> ${escXml(trunc(m.author, 18))}</text>
      <text x="${col3 + 8}" y="${y + 41}" font-size="9" font-family="monospace" fill="#0f172a"><tspan font-weight="700">CHECKED:</tspan> —</text>
      <text x="${col3 + 8}" y="${y + 66}" font-size="9.5" font-family="monospace" font-weight="700" fill="#0f172a">SHEET: ${escXml(sheetLabel)}</text>
      <text x="${col3 + 8}" y="${y + 91}" font-size="9.5" font-family="monospace" font-weight="700" fill="#1e3a8a">DWG: ${escXml(dwgNo)}</text>
    </g>
  `;
}

/* ========================================================================= */
/* SHEET 1 OF 3: CAD SYSTEM SCHEMATIC (A3 LANDSCAPE 1680×1188)               */
/* ========================================================================= */
export function generateSchematicSvgString(
  project: AVProject,
  room: AVRoom,
  catalog: CatalogItem[],
  mode: TenderDocMode
): string {
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const routes = computeRoomCableRoutes(room.nodes, room.cables, room.zones, {
    cornerRadius: 2,
    portStartY: 56,
    portRowStep: 22,
  });

  // Compute full bounding box including routed busway cables above/below zones!
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  room.zones.forEach((z) => {
    minX = Math.min(minX, z.x);
    minY = Math.min(minY, z.y);
    maxX = Math.max(maxX, z.x + z.width);
    maxY = Math.max(maxY, z.y + z.height);
  });
  room.nodes.forEach((n) => {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + NODE_WIDTH);
    maxY = Math.max(maxY, n.y + estimateNodeHeight(n));
  });
  routes.forEach((r) => {
    r.points.forEach(([px, py]) => {
      minX = Math.min(minX, px - 20);
      minY = Math.min(minY, py - 18);
      maxX = Math.max(maxX, px + 20);
      maxY = Math.max(maxY, py + 18);
    });
  });

  if (!Number.isFinite(minX)) {
    minX = 0;
    minY = 0;
    maxX = 1200;
    maxY = 760;
  }

  const pad = 28;
  const contentW = Math.max(800, maxX - minX + pad * 2);
  const contentH = Math.max(520, maxY - minY + pad * 2);

  // Reserve bottom-right box inside drawing frame for CAD Signal Line Legend
  const drawAreaX = 34;
  const drawAreaY = 34;
  const drawAreaW = A3_W - 68;
  const drawAreaH = A3_H - 168;

  const scale = Math.min(drawAreaW / contentW, drawAreaH / contentH);
  const tx = drawAreaX + (drawAreaW - contentW * scale) / 2 - (minX - pad) * scale;
  const ty = drawAreaY + (drawAreaH - contentH * scale) / 2 - (minY - pad) * scale;

  const usedSignalTypes = Array.from(new Set(room.cables.map((c) => c.type)));
  const nodeMap = new Map(room.nodes.map((n) => [n.id, n]));

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A3_W}" height="${A3_H}" viewBox="0 0 ${A3_W} ${A3_H}" style="font-family: 'Microsoft JhengHei', 'PingFang HK', Inter, Arial, sans-serif; background:#ffffff;">`,
    `<rect x="0" y="0" width="${A3_W}" height="${A3_H}" fill="#ffffff"/>`,
    // Double CAD sheet border
    `<rect x="14" y="14" width="${A3_W - 28}" height="${A3_H - 28}" fill="none" stroke="#0f172a" stroke-width="2.5"/>`,
    `<rect x="22" y="22" width="${A3_W - 44}" height="${A3_H - 144}" fill="none" stroke="#0f172a" stroke-width="1.2"/>`,
    `<g transform="translate(${tx.toFixed(2)}, ${ty.toFixed(2)}) scale(${scale.toFixed(4)})">`,
  ];

  // 1. CAD Zone Frames
  room.zones.forEach((z) => {
    parts.push(
      `<rect x="${z.x}" y="${z.y}" width="${z.width}" height="${z.height}" rx="2" fill="${z.color}08" stroke="${z.color}" stroke-width="1.8"/>`,
      `<rect x="${z.x}" y="${z.y}" width="${z.width}" height="26" fill="${z.color}24" stroke="${z.color}" stroke-width="1.2"/>`,
      `<text x="${z.x + z.width / 2}" y="${z.y + 17}" text-anchor="middle" font-size="11.5" font-weight="800" letter-spacing="0.4" fill="#0f172a">${escXml(z.name.toUpperCase())}</text>`
    );
  });

  // 2. Non-Overlapping Separated Orthogonal CAD Wires
  const labelOverlays: string[] = [];
  room.cables.forEach((cab) => {
    const r = routes.get(cab.id);
    if (!r || r.points.length < 2) return;
    const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.LAN;
    const dash = spec.dashed ? 'stroke-dasharray="5 3"' : '';
    const last = r.points[r.points.length - 1];
    const arrowPts = `${last[0] - 7},${last[1] - 3.5} ${last[0] - 1},${last[1]} ${last[0] - 7},${last[1] + 3.5}`;

    // White knockout halo so perpendicular wire crossings stay clean & legible
    parts.push(
      `<path d="${r.svgPath}" fill="none" stroke="#ffffff" stroke-width="4.2"/>`,
      `<path d="${r.svgPath}" fill="none" stroke="${spec.color}" stroke-width="1.8" ${dash}/>`,
      `<polygon points="${arrowPts}" fill="${spec.color}"/>`
    );

    const tagTxt = `${cab.label} (${cab.length}m)`;
    const tagW = tagTxt.length * 5.6 + 10;
    labelOverlays.push(
      `<rect x="${r.labelX - tagW / 2}" y="${r.labelY - 8}" width="${tagW}" height="15" rx="2" fill="#ffffff" stroke="${spec.color}" stroke-width="1.1"/>`,
      `<text x="${r.labelX}" y="${r.labelY + 3}" text-anchor="middle" font-size="8.5" font-weight="700" font-family="monospace" fill="#0f172a">${escXml(tagTxt)}</text>`
    );
  });

  // 3. Sharp Technical CAD Equipment Blocks
  room.nodes.forEach((n) => {
    const nh = estimateNodeHeight(n);
    const spec = buildDynamicGenericSpecForNode(n, catalogMap);
    const subtitle = mode === 'clean_tender' ? spec.genericTitle : n.name;
    const shortSub = trunc(subtitle, 34);
    const hdrFill =
      n.category === 'video'
        ? '#831843'
        : n.category === 'audio'
          ? '#065f46'
          : n.category === 'network'
            ? '#1e3a8a'
            : n.category === 'power'
              ? '#155e75'
              : '#78350f';

    parts.push(
      `<rect x="${n.x}" y="${n.y}" width="${NODE_WIDTH}" height="${nh}" rx="2" fill="#ffffff" stroke="#0f172a" stroke-width="1.6"/>`,
      `<rect x="${n.x}" y="${n.y}" width="${NODE_WIDTH}" height="24" fill="${hdrFill}"/>`,
      `<text x="${n.x + 8}" y="${n.y + 15.5}" font-size="10.5" font-weight="800" font-family="monospace" fill="#ffffff">${escXml(n.label)}</text>`,
      n.ip
        ? `<text x="${n.x + NODE_WIDTH - 8}" y="${n.y + 15.5}" text-anchor="end" font-size="8.5" font-family="monospace" fill="#e0f2fe">${escXml(n.ip)}</text>`
        : '',
      `<rect x="${n.x}" y="${n.y + 24}" width="${NODE_WIDTH}" height="20" fill="#f1f5f9"/>`,
      `<text x="${n.x + 8}" y="${n.y + 37}" font-size="8.5" font-weight="600" fill="#334155">${escXml(shortSub)}</text>`,
      `<line x1="${n.x}" y1="${n.y + 44}" x2="${n.x + NODE_WIDTH}" y2="${n.y + 44}" stroke="#94a3b8" stroke-width="1"/>`
    );

    n.inputs.forEach((p, i) => {
      const py = n.y + 56 + i * 22;
      const ps = SIGNAL_TYPES[p.type] || SIGNAL_TYPES.LAN;
      parts.push(
        `<rect x="${n.x + 4}" y="${py - 7}" width="108" height="14" rx="1" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.8"/>`,
        `<circle cx="${n.x}" cy="${py}" r="3.2" fill="${ps.color}" stroke="#0f172a" stroke-width="0.8"/>`,
        `<text x="${n.x + 8}" y="${py + 3}" font-size="8" font-weight="600" fill="#0f172a">${escXml(trunc(p.name, 17))}</text>`
      );
    });

    n.outputs.forEach((p, i) => {
      const py = n.y + 56 + i * 22;
      const ps = SIGNAL_TYPES[p.type] || SIGNAL_TYPES.LAN;
      parts.push(
        `<rect x="${n.x + NODE_WIDTH - 112}" y="${py - 7}" width="108" height="14" rx="1" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.8"/>`,
        `<circle cx="${n.x + NODE_WIDTH}" cy="${py}" r="3.2" fill="${ps.color}" stroke="#0f172a" stroke-width="0.8"/>`,
        `<text x="${n.x + NODE_WIDTH - 8}" y="${py + 3}" text-anchor="end" font-size="8" font-weight="600" fill="#0f172a">${escXml(trunc(p.name, 17))}</text>`
      );
    });
  });

  // 4. Cable tags rendered cleanly above everything
  parts.push(...labelOverlays, `</g>`);

  // 5. Floating CAD Signal Line Legend Box (Bottom-Right inside drawing frame)
  const legW = 240;
  const legH = Math.max(70, 32 + usedSignalTypes.length * 18);
  const legX = A3_W - 22 - legW - 12;
  const legY = A3_H - 122 - legH - 10;
  parts.push(
    `<rect x="${legX}" y="${legY}" width="${legW}" height="${legH}" fill="#ffffff" stroke="#0f172a" stroke-width="1.4"/>`,
    `<rect x="${legX}" y="${legY}" width="${legW}" height="22" fill="#0f172a"/>`,
    `<text x="${legX + legW / 2}" y="${legY + 14.5}" text-anchor="middle" font-size="9.5" font-weight="700" fill="#ffffff">SIGNAL LINE LEGEND</text>`
  );
  usedSignalTypes.forEach((st, i) => {
    const sp = SIGNAL_TYPES[st];
    const ly = legY + 35 + i * 18;
    parts.push(
      `<line x1="${legX + 12}" y1="${ly}" x2="${legX + 54}" y2="${ly}" stroke="${sp.color}" stroke-width="2.4" ${sp.dashed ? 'stroke-dasharray="4 2"' : ''}/>`,
      `<polygon points="${legX + 50},${ly - 3} ${legX + 56},${ly} ${legX + 50},${ly + 3}" fill="${sp.color}"/>`,
      `<text x="${legX + 64}" y="${ly + 3}" font-size="9" font-weight="600" fill="#0f172a">${escXml(sp.label)} (${sp.prefix})</text>`
    );
  });

  // Build concise Key Architecture line
  const swCount = room.nodes.filter((n) => n.isSwitch).length;
  const totalWatts = room.nodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
  const keyArch = `${room.code} (${room.capacity} pax) | ${room.nodes.length} Units | ${room.cables.length} Cable Runs | ${swCount} Managed Switch(es) | Est. Load ${totalWatts}W (${Math.round(totalWatts * 3.412)} BTU/hr)`;

  parts.push(
    renderCadTitleBlock({
      project,
      room,
      drawingTitle: `${room.name.toUpperCase()} — AV SYSTEM SCHEMATIC`,
      keyArch,
      sheetLabel: '1 OF 3',
      dwgNo: `${project.metadata.dwg}_${room.code}_001`,
      mode,
    }),
    `</svg>`
  );

  // Silence unused variable lint
  void nodeMap;
  return parts.join('\n');
}

/* ========================================================================= */
/* SHEET 2 OF 3: A3 CAD RACK ELEVATION + PoE & AC POWER / BTU BUDGET TABLES  */
/* ========================================================================= */
export function generateRackSheetSvgString(
  project: AVProject,
  room: AVRoom,
  rackId: string,
  catalog: CatalogItem[],
  mode: TenderDocMode
): string {
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const brandNeutral = mode === 'clean_tender';

  const rackNodes = room.nodes
    .filter((n) => n.ru > 0 && (n.rackId || 'RACK_1') === rackId)
    .sort((a, b) => (a.rackOrder || 0) - (b.rackOrder || 0));

  const maxU = rackId === 'RACK_2' ? 22 : rackId === 'RACK_3' ? 12 : 24;
  const usedU = rackNodes.reduce((s, n) => s + n.ru, 0);
  const displayMaxU = Math.max(maxU, usedU + 4);
  const poeDevices = room.nodes.filter((n) => (n.poeWatts || 0) > 0);
  const totalPoeW = poeDevices.reduce((s, n) => s + (n.poeWatts || 0), 0);
  const totalPoeBudget = room.nodes
    .filter((n) => n.isSwitch)
    .reduce((s, n) => s + (n.poeBudget || 370), 0) || 370;

  const totalRackW = rackNodes.reduce((s, n) => s + (n.powerWatts || 0), 0);
  const totalRackBtu = Math.round(totalRackW * 3.412);
  const ups = rackNodes.find((n) => n.isUps);

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A3_W}" height="${A3_H}" viewBox="0 0 ${A3_W} ${A3_H}" style="font-family: 'Microsoft JhengHei', 'PingFang HK', Inter, Arial, sans-serif; background:#ffffff;">`,
    `<rect x="0" y="0" width="${A3_W}" height="${A3_H}" fill="#ffffff"/>`,
    `<rect x="14" y="14" width="${A3_W - 28}" height="${A3_H - 28}" fill="none" stroke="#0f172a" stroke-width="2.5"/>`,
    `<rect x="22" y="22" width="${A3_W - 44}" height="${A3_H - 144}" fill="none" stroke="#0f172a" stroke-width="1.2"/>`,
  ];

  // LEFT SIDE: 19" Rack Elevation Diagram (x: 60..660, y: 46..1030)
  const rkX = 85;
  const rkY = 82;
  const rkW = 540;
  const rkH = 910;
  parts.push(
    `<rect x="${rkX + 40}" y="44" width="${rkW - 80}" height="24" fill="#fef2f2" stroke="#dc2626" stroke-width="1.1"/>`,
    `<text x="${rkX + rkW / 2}" y="60" text-anchor="middle" font-size="10" font-weight="700" fill="#991b1b">↑ WARM AIR EXHAUST TO FALSE CEILING VOID ↑</text>`,
    `<rect x="${rkX}" y="${rkY}" width="${rkW}" height="${rkH}" fill="#f8fafc" stroke="#0f172a" stroke-width="3"/>`,
    `<rect x="${rkX + 40}" y="${rkY + rkH + 10}" width="${rkW - 80}" height="24" fill="#eff6ff" stroke="#2563eb" stroke-width="1.1"/>`,
    `<text x="${rkX + rkW / 2}" y="${rkY + rkH + 26}" text-anchor="middle" font-size="10" font-weight="700" fill="#1e40af">↑ COOL ROOM AIR INTAKE (LOUVERED / PERFORATED DOOR) ↑</text>`
  );

  const unitH = Math.min(36, Math.floor((rkH - 24) / Math.max(12, displayMaxU)));
  let curY = rkY + 12;
  let curU = displayMaxU;

  if (rackNodes.length === 0) {
    parts.push(
      `<text x="${rkX + rkW / 2}" y="${rkY + rkH / 2}" text-anchor="middle" font-size="13" fill="#64748b">NO RACKMOUNT UNITS ASSIGNED TO ${escXml(rackId)}</text>`
    );
  } else {
    rackNodes.forEach((n) => {
      const h = Math.max(unitH, n.ru * unitH);
      const title = brandNeutral
        ? buildDynamicGenericSpecForNode(n, catalogMap).genericTitle
        : n.name;
      const fill = n.isUps
        ? '#fee2e2'
        : n.isSwitch
          ? '#dbeafe'
          : n.category === 'control'
            ? '#dcfce7'
            : n.category === 'audio'
              ? '#f3e8ff'
              : '#ffffff';
      const stroke = n.isUps ? '#dc2626' : n.isSwitch ? '#1d4ed8' : '#334155';

      parts.push(
        `<rect x="${rkX + 12}" y="${curY}" width="${rkW - 24}" height="${h - 2}" fill="${fill}" stroke="${stroke}" stroke-width="1.3"/>`,
        `<rect x="${rkX + 12}" y="${curY}" width="46" height="${h - 2}" fill="#e2e8f0" stroke="${stroke}" stroke-width="1"/>`,
        `<text x="${rkX + 35}" y="${curY + h / 2 + 3}" text-anchor="middle" font-size="10" font-weight="700" font-family="monospace" fill="#0f172a">U${String(curU).padStart(2, '0')}</text>`,
        `<text x="${rkX + 68}" y="${curY + Math.min(16, h * 0.45)}" font-size="10.5" font-weight="700" font-family="monospace" fill="#0f172a">${escXml(n.label)} (${n.ru}U)</text>`,
        `<text x="${rkX + 68}" y="${curY + Math.min(29, h * 0.8)}" font-size="9" fill="#334155">${escXml(trunc(title, 54))}</text>`,
        `<text x="${rkX + rkW - 20}" y="${curY + h / 2 + 3}" text-anchor="end" font-size="9.5" font-family="monospace" font-weight="700" fill="#0f172a">${n.powerWatts || 0}W</text>`
      );
      curY += h;
      curU -= n.ru;
    });
  }

  // RIGHT SIDE: Table 1 (PoE Budget), Table 2 (AC Power & BTU), Section 3 (Notes)
  const rx = 680;
  const rw = A3_W - rx - 46;

  // Table 1: PoE+ Power Budget Verification
  let ty = 52;
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="24" fill="#0f172a"/>`,
    `<text x="${rx + 10}" y="${ty + 16}" font-size="10.5" font-weight="700" fill="#ffffff">1. SWITCH PoE+ POWER BUDGET VERIFICATION (BUDGET: ${totalPoeBudget}W)</text>`
  );
  ty += 24;
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>`,
    `<text x="${rx + 8}" y="${ty + 14.5}" font-size="9" font-weight="700" fill="#0f172a">PoE Powered Device</text>`,
    `<text x="${rx + 480}" y="${ty + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Tag</text>`,
    `<text x="${rx + 660}" y="${ty + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Std</text>`,
    `<text x="${rx + rw - 10}" y="${ty + 14.5}" text-anchor="end" font-size="9" font-weight="700" fill="#0f172a">Max Draw (W)</text>`
  );
  ty += 22;

  poeDevices.slice(0, 14).forEach((d, idx) => {
    const label = brandNeutral
      ? buildDynamicGenericSpecForNode(d, catalogMap).genericTitle
      : d.name;
    const std = d.poeWatts > 25 ? '802.3bt' : d.poeWatts > 15 ? '802.3at' : '802.3af';
    parts.push(
      `<rect x="${rx}" y="${ty}" width="${rw}" height="20" fill="${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}" stroke="#cbd5e1" stroke-width="0.7"/>`,
      `<text x="${rx + 8}" y="${ty + 13.5}" font-size="9" fill="#0f172a">${escXml(trunc(label, 58))}</text>`,
      `<text x="${rx + 480}" y="${ty + 13.5}" font-size="8.5" font-family="monospace" fill="#334155">${escXml(trunc(d.label, 22))}</text>`,
      `<text x="${rx + 660}" y="${ty + 13.5}" font-size="8.5" font-family="monospace" fill="#334155">${std}</text>`,
      `<text x="${rx + rw - 10}" y="${ty + 13.5}" text-anchor="end" font-size="9" font-family="monospace" font-weight="700" fill="#0f172a">${d.poeWatts} W</text>`
    );
    ty += 20;
  });

  const poePct = Math.round((totalPoeW / totalPoeBudget) * 100);
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="24" fill="#dbeafe" stroke="#1e3a8a" stroke-width="1"/>`,
    `<text x="${rx + 8}" y="${ty + 15.5}" font-size="9.5" font-weight="800" fill="#0f172a">TOTAL PoE+ DRAW (${poeDevices.length} Devices vs ${totalPoeBudget}W Budget — ${poePct}% Load)</text>`,
    `<text x="${rx + rw - 10}" y="${ty + 15.5}" text-anchor="end" font-size="10" font-family="monospace" font-weight="800" fill="#1e3a8a">${totalPoeW} W</text>`
  );

  // Table 2: Rack AC Power, UPS Sizing & Heat Load Calculation
  ty += 42;
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="24" fill="#0f172a"/>`,
    `<text x="${rx + 10}" y="${ty + 16}" font-size="10.5" font-weight="700" fill="#ffffff">2. AV RACK AC POWER, UPS SIZING &amp; HEAT LOAD CALCULATION (${escXml(rackId)})</text>`
  );
  ty += 24;
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>`,
    `<text x="${rx + 8}" y="${ty + 14.5}" font-size="9" font-weight="700" fill="#0f172a">In-Rack Component</text>`,
    `<text x="${rx + 540}" y="${ty + 14.5}" font-size="9" font-weight="700" fill="#0f172a">RU</text>`,
    `<text x="${rx + 660}" y="${ty + 14.5}" text-anchor="end" font-size="9" font-weight="700" fill="#0f172a">Rated AC (W)</text>`,
    `<text x="${rx + rw - 10}" y="${ty + 14.5}" text-anchor="end" font-size="9" font-weight="700" fill="#0f172a">Heat (BTU/hr)</text>`
  );
  ty += 22;

  rackNodes.slice(0, 14).forEach((n, idx) => {
    const label = brandNeutral
      ? buildDynamicGenericSpecForNode(n, catalogMap).genericTitle
      : n.name;
    const w = n.powerWatts || 0;
    parts.push(
      `<rect x="${rx}" y="${ty}" width="${rw}" height="20" fill="${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}" stroke="#cbd5e1" stroke-width="0.7"/>`,
      `<text x="${rx + 8}" y="${ty + 13.5}" font-size="9" fill="#0f172a">${escXml(trunc(`${n.label} — ${label}`, 64))}</text>`,
      `<text x="${rx + 540}" y="${ty + 13.5}" font-size="8.5" font-family="monospace" fill="#334155">${n.ru}U</text>`,
      `<text x="${rx + 660}" y="${ty + 13.5}" text-anchor="end" font-size="9" font-family="monospace" fill="#0f172a">${w} W</text>`,
      `<text x="${rx + rw - 10}" y="${ty + 13.5}" text-anchor="end" font-size="9" font-family="monospace" fill="#334155">${Math.round(w * 3.412).toLocaleString()}</text>`
    );
    ty += 20;
  });

  const amps = (totalRackW / 220).toFixed(1);
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="24" fill="#fef3c7" stroke="#b45309" stroke-width="1"/>`,
    `<text x="${rx + 8}" y="${ty + 15.5}" font-size="9.5" font-weight="800" fill="#0f172a">TOTAL RACK AC LOAD (${usedU}U / ${displayMaxU}U | ${amps}A @ 220V | ${ups ? `UPS: ${ups.label}` : 'UPS Recommended'})</text>`,
    `<text x="${rx + 660}" y="${ty + 15.5}" text-anchor="end" font-size="9.5" font-family="monospace" font-weight="800" fill="#92400e">${totalRackW} W</text>`,
    `<text x="${rx + rw - 10}" y="${ty + 15.5}" text-anchor="end" font-size="9.5" font-family="monospace" font-weight="800" fill="#92400e">${totalRackBtu.toLocaleString()} BTU/hr</text>`
  );

  // Section 3: Thermal & Compliance Notes
  ty += 42;
  const cfm = Math.max(40, Math.round(totalRackBtu / 31.6));
  parts.push(
    `<rect x="${rx}" y="${ty}" width="${rw}" height="24" fill="#0f172a"/>`,
    `<text x="${rx + 10}" y="${ty + 16}" font-size="10.5" font-weight="700" fill="#ffffff">3. THERMAL EXTRACTION &amp; ELECTRICAL COMPLIANCE NOTES</text>`,
    `<rect x="${rx}" y="${ty + 24}" width="${rw}" height="82" fill="#f8fafc" stroke="#cbd5e1" stroke-width="0.9"/>`,
    `<text x="${rx + 12}" y="${ty + 44}" font-size="9.5" fill="#0f172a">• Thermal Extraction: Required airflow for ${totalRackBtu.toLocaleString()} BTU/hr at ΔT=10°C is approx. ${cfm} CFM. Top exhaust fan shall operate at ≤32 dBA @ 1m.</text>`,
    `<text x="${rx + 12}" y="${ty + 64}" font-size="9.5" fill="#0f172a">• Electrical Supply: Dedicated 220V 50Hz 13A/16A clean earth MCB spur required. All power cords shall comply with Hong Kong EMSD / BS1363.</text>`,
    `<text x="${rx + 12}" y="${ty + 84}" font-size="9.5" fill="#0f172a">• Cabling &amp; Labelling: Maintain ≥1U vented thermal gaps above power amplifiers and UPS; machine-print permanent labels on both ends of all cables.</text>`
  );

  parts.push(
    renderCadTitleBlock({
      project,
      room,
      drawingTitle: `${room.code} — 19" AV RACK ELEVATION & POWER/THERMAL BUDGET (${rackId})`,
      keyArch: `Used ${usedU}U / ${displayMaxU}U | Rack Power: ${totalRackW}W (${amps}A) | Heat: ${totalRackBtu.toLocaleString()} BTU/hr | PoE+: ${totalPoeW}W / ${totalPoeBudget}W`,
      sheetLabel: '2 OF 3',
      dwgNo: `${project.metadata.dwg}_${room.code}_002`,
      mode,
    }),
    `</svg>`
  );

  return parts.join('\n');
}

/* ========================================================================= */
/* SHEET 3 OF 3: A3 CAD SWITCH PORT MAP & AUDIO DSP I/O SCHEDULE             */
/* ========================================================================= */
export function generatePortMapSheetSvgString(
  project: AVProject,
  room: AVRoom,
  catalog: CatalogItem[],
  mode: TenderDocMode
): string {
  const catalogMap = new Map(catalog.map((c) => [c.typeId, c]));
  const brandNeutral = mode === 'clean_tender';

  const switches = room.nodes.filter((n) => n.isSwitch);
  const switchIds = new Set(switches.map((s) => s.id));
  const mainSw = switches[0];
  const swCables = room.cables.filter(
    (c) =>
      (c.type === 'LAN' || c.type === 'DANTE' || c.type === 'FIBER' || c.type === 'HDBT') &&
      (switchIds.has(c.fromNode) || switchIds.has(c.toNode))
  );

  const audioCables = room.cables.filter(
    (c) => c.type === 'DANTE' || c.type === 'AUDIO' || c.type === 'SPEAKER' || c.type === 'RF'
  );

  const parts: string[] = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${A3_W}" height="${A3_H}" viewBox="0 0 ${A3_W} ${A3_H}" style="font-family: 'Microsoft JhengHei', 'PingFang HK', Inter, Arial, sans-serif; background:#ffffff;">`,
    `<rect x="0" y="0" width="${A3_W}" height="${A3_H}" fill="#ffffff"/>`,
    `<rect x="14" y="14" width="${A3_W - 28}" height="${A3_H - 28}" fill="none" stroke="#0f172a" stroke-width="2.5"/>`,
    `<rect x="22" y="22" width="${A3_W - 44}" height="${A3_H - 144}" fill="none" stroke="#0f172a" stroke-width="1.2"/>`,
  ];

  // LEFT TABLE: MANAGED AV SWITCH PORT & VLAN ALLOCATION
  const lx = 44;
  const lw = 780;
  let ly = 48;
  const swTitle = mainSw
    ? brandNeutral
      ? buildDynamicGenericSpecForNode(mainSw, catalogMap).genericTitle
      : `${mainSw.label} (${mainSw.name})`
    : 'MANAGED AV SWITCH';

  parts.push(
    `<rect x="${lx}" y="${ly}" width="${lw}" height="26" fill="#0f172a"/>`,
    `<text x="${lx + 10}" y="${ly + 17}" font-size="10.5" font-weight="700" fill="#ffffff">${escXml(trunc(swTitle.toUpperCase(), 72))} — PORT, CABLE ID &amp; VLAN ALLOCATION</text>`
  );
  ly += 26;
  parts.push(
    `<rect x="${lx}" y="${ly}" width="${lw}" height="22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>`,
    `<text x="${lx + 8}" y="${ly + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Port</text>`,
    `<text x="${lx + 68}" y="${ly + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Cable ID</text>`,
    `<text x="${lx + 160}" y="${ly + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Connected Equipment</text>`,
    `<text x="${lx + 540}" y="${ly + 14.5}" font-size="9" font-weight="700" fill="#0f172a">VLAN</text>`,
    `<text x="${lx + lw - 10}" y="${ly + 14.5}" text-anchor="end" font-size="9" font-weight="700" fill="#0f172a">PoE</text>`
  );
  ly += 22;

  const usedPorts = new Set<number>();
  swCables.slice(0, 32).forEach((cab, idx) => {
    const sNode = room.nodes.find((n) => n.id === cab.fromNode);
    const tNode = room.nodes.find((n) => n.id === cab.toNode);
    if (!sNode || !tNode) return;
    const peer = tNode.isSwitch ? sNode : tNode;
    const swPort = tNode.isSwitch
      ? tNode.inputs.find((p) => p.id === cab.toPort)?.name || ''
      : sNode.outputs.find((p) => p.id === cab.fromPort)?.name || '';
    const m = swPort.match(/\d+/);
    let pNum = m ? Number(m[0]) : idx + 1;
    while (usedPorts.has(pNum)) pNum += 1;
    usedPorts.add(pNum);

    const peerDesc = brandNeutral
      ? `${peer.label} — ${buildDynamicGenericSpecForNode(peer, catalogMap).genericTitle}`
      : `${peer.label} (${peer.name})`;

    parts.push(
      `<rect x="${lx}" y="${ly}" width="${lw}" height="22" fill="${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}" stroke="#cbd5e1" stroke-width="0.7"/>`,
      `<text x="${lx + 8}" y="${ly + 14.5}" font-size="9" font-family="monospace" font-weight="700" fill="#1e3a8a">P${String(pNum).padStart(2, '0')}</text>`,
      `<text x="${lx + 68}" y="${ly + 14.5}" font-size="8.5" font-family="monospace" fill="#0f172a">${escXml(cab.label)} (${cab.length}m)</text>`,
      `<text x="${lx + 160}" y="${ly + 14.5}" font-size="8.5" fill="#0f172a">${escXml(trunc(peerDesc, 48))}</text>`,
      `<text x="${lx + 540}" y="${ly + 14.5}" font-size="8.5" font-family="monospace" fill="#047857">${escXml(trunc(cab.vlan || 'VLAN 30', 18))}</text>`,
      `<text x="${lx + lw - 10}" y="${ly + 14.5}" text-anchor="end" font-size="8.5" font-family="monospace" fill="#334155">${peer.poeWatts ? `${peer.poeWatts}W` : 'AC'}</text>`
    );
    ly += 22;
  });

  // RIGHT TABLE: AUDIO DSP & SIGNAL ROUTING MATRIX
  const rx = 856;
  const rw = A3_W - rx - 44;
  let ry = 48;
  parts.push(
    `<rect x="${rx}" y="${ry}" width="${rw}" height="26" fill="#0f172a"/>`,
    `<text x="${rx + 10}" y="${ry + 17}" font-size="10.5" font-weight="700" fill="#ffffff">AUDIO DSP CORE &amp; DANTE / ANALOG I/O ROUTING MATRIX</text>`
  );
  ry += 26;
  parts.push(
    `<rect x="${rx}" y="${ry}" width="${rw}" height="22" fill="#e2e8f0" stroke="#94a3b8" stroke-width="0.8"/>`,
    `<text x="${rx + 8}" y="${ry + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Cable ID</text>`,
    `<text x="${rx + 86}" y="${ry + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Source Device → Destination</text>`,
    `<text x="${rx + 510}" y="${ry + 14.5}" font-size="9" font-weight="700" fill="#0f172a">Format</text>`,
    `<text x="${rx + rw - 10}" y="${ry + 14.5}" text-anchor="end" font-size="9" font-weight="700" fill="#0f172a">Length / Note</text>`
  );
  ry += 22;

  audioCables.slice(0, 32).forEach((cab, idx) => {
    const sNode = room.nodes.find((n) => n.id === cab.fromNode);
    const tNode = room.nodes.find((n) => n.id === cab.toNode);
    if (!sNode || !tNode) return;
    const spec = SIGNAL_TYPES[cab.type] || SIGNAL_TYPES.AUDIO;
    parts.push(
      `<rect x="${rx}" y="${ry}" width="${rw}" height="22" fill="${idx % 2 === 0 ? '#ffffff' : '#f8fafc'}" stroke="#cbd5e1" stroke-width="0.7"/>`,
      `<text x="${rx + 8}" y="${ry + 14.5}" font-size="8.5" font-family="monospace" font-weight="700" fill="${spec.color}">${escXml(cab.label)}</text>`,
      `<text x="${rx + 86}" y="${ry + 14.5}" font-size="8.5" fill="#0f172a">${escXml(trunc(`${sNode.label} → ${tNode.label}`, 52))}</text>`,
      `<text x="${rx + 510}" y="${ry + 14.5}" font-size="8.5" font-family="monospace" fill="#334155">${escXml(spec.shortLabel)}</text>`,
      `<text x="${rx + rw - 10}" y="${ry + 14.5}" text-anchor="end" font-size="8.5" font-family="monospace" fill="#475569">${cab.length}m | ${escXml(trunc(cab.vlan, 16))}</text>`
    );
    ry += 22;
  });

  parts.push(
    renderCadTitleBlock({
      project,
      room,
      drawingTitle: `${room.code} — SWITCH PORT MAP & AUDIO DSP I/O SCHEDULE`,
      keyArch: `${swCables.length} Active Switch Endpoints | ${audioCables.length} Dante/Audio Signal Paths | VLAN 10 Ctrl / VLAN 20 Dante / VLAN 30 AVoIP`,
      sheetLabel: '3 OF 3',
      dwgNo: `${project.metadata.dwg}_${room.code}_003`,
      mode,
    }),
    `</svg>`
  );

  return parts.join('\n');
}

/**
 * Renders an A3 CAD SVG string onto a crisp 2.2x high-DPI canvas for razor-sharp PDF output
 * with 100% OS CJK + English typography fidelity and identical layout to the vector SVG.
 */
async function renderSvgToHighDpiPngDataUrl(
  svgString: string
): Promise<{ dataUrl: string; width: number; height: number }> {
  const scale = 2.0; // 3360 × 2376 px — crisp A3 print quality (~205+ DPI)
  const blob = new Blob([svgString], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = (err) => reject(err);
      el.src = url;
    });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(A3_W * scale);
    canvas.height = Math.round(A3_H * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    return {
      dataUrl: canvas.toDataURL('image/png', 0.96),
      width: A3_W,
      height: A3_H,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Exports a FULL 3-SHEET A3 LANDSCAPE CAD PDF PACKAGE per room:
 * - Sheet 1: AV System Schematic (Separated CAD Wire Lanes + Legend + Engineering Title Block)
 * - Sheet 2: 19" AV Rack Elevation + PoE+ Budget + AC Power/BTU Heat Load Verification
 * - Sheet 3: Managed Switch Port Map + Audio DSP I/O Routing Matrix
 */
export async function generateSchematicPdfBlob(
  project: AVProject,
  rooms: AVRoom[],
  catalog: CatalogItem[],
  mode: TenderDocMode
): Promise<Blob> {
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a3' });
  const pageW = 420;
  const pageH = 297;
  let firstPage = true;

  for (const room of rooms) {
    const sheets = [
      generateSchematicSvgString(project, room, catalog, mode),
      generateRackSheetSvgString(project, room, 'RACK_1', catalog, mode),
      generatePortMapSheetSvgString(project, room, catalog, mode),
    ];

    for (const svg of sheets) {
      if (!firstPage) pdf.addPage('a3', 'landscape');
      firstPage = false;

      if (typeof document !== 'undefined') {
        const rendered = await renderSvgToHighDpiPngDataUrl(svg);
        pdf.addImage(rendered.dataUrl, 'PNG', 0, 0, pageW, pageH, undefined, 'FAST');
      }
    }
  }

  return pdf.output('blob');
}

export function generateRackSvgString(
  project: AVProject,
  room: AVRoom,
  rackId: string,
  catalog: CatalogItem[],
  brandNeutral: boolean
): string {
  return generateRackSheetSvgString(
    project,
    room,
    rackId,
    catalog,
    brandNeutral ? 'clean_tender' : 'as_built'
  );
}
