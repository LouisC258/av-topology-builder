import { createCable, createNodeFromCatalog, genId } from '../data/templates';
import { normalizeLegacySignalType } from '../data/signals';
import { buildEquipmentSchedule } from './specEngine';
import type { AVProject, AVRoom, CatalogItem } from '../types/av';

async function callGemini(apiKey: string, model: string, prompt: string, expectJson = false): Promise<string> {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model || 'gemini-2.5-flash'
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;

  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: prompt }] }],
  };
  if (expectJson) {
    body.generationConfig = { responseMimeType: 'application/json' };
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errTxt = await res.text().catch(() => res.statusText);
    throw new Error(`Gemini API HTTP ${res.status}: ${errTxt.slice(0, 220)}`);
  }

  const data = await res.json();
  const text: string = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  if (!text) throw new Error('Empty response from Gemini API.');
  return text;
}

export async function polishTenderNarrativeWithAI(
  apiKey: string,
  model: string,
  project: AVProject,
  catalog: CatalogItem[]
): Promise<string> {
  const equip = buildEquipmentSchedule(project, catalog, 'clean_tender', 'all');
  const roomSummary = project.rooms
    .map(
      (r) =>
        `- ${r.code} (${r.name}, ${r.floor}, ${r.capacity} pax): ${r.nodes.length} devices, ${r.cables.length} runs. ${r.description}`
    )
    .join('\n');
  const eqSummary = equip.map((e) => `- ${e.qty}x ${e.genericTitle}`).join('\n');

  const prompt = `You are a Principal Hong Kong University AV Consultant writing an official public tender specification in crisp, formal British/Hong Kong English.
Write a 2-paragraph Executive System Overview & Scope of Works narrative (100% BRAND-NEUTRAL, zero brand or model names!) suitable for Section 1 of a University AV Tender Document.

Project: ${project.metadata.name}
Client: ${project.metadata.client}
Building: ${project.metadata.building}

Rooms:
${roomSummary}

Generic Equipment Scope:
${eqSummary}

Return ONLY the plain English narrative text (no markdown headings or bullet lists).`;

  return (await callGemini(apiKey, model, prompt, false)).trim();
}

interface AiRoomBlueprint {
  code: string;
  name: string;
  floor: string;
  capacity: number;
  description: string;
  nodes: Array<{
    key: string;
    typeId: string;
    label: string;
    zone: 'left' | 'center' | 'right';
    ip?: string;
  }>;
  connections: Array<{
    fromKey: string;
    toKey: string;
    signalType: string;
    lengthMeters?: number;
    vlan?: string;
  }>;
}

export async function generateRoomFromBriefWithAI(
  apiKey: string,
  model: string,
  brief: string,
  catalog: CatalogItem[]
): Promise<AVRoom> {
  const compactCatalog = catalog.slice(0, 70).map((c) => ({
    typeId: c.typeId,
    cat: c.category,
    name: c.name,
  }));

  const prompt = `You are a Senior Hong Kong University AV Systems Engineer.
Convert the following room requirement brief into a structured JSON AV topology using ONLY typeId values from the catalog below.

Room Brief:
"${brief}"

Available Catalog (pick realistic matching typeIds):
${JSON.stringify(compactCatalog)}

Return JSON strictly matching this schema:
{
  "code": "RM-AI-01",
  "name": "Short room name",
  "floor": "G/F",
  "capacity": 80,
  "description": "Concise English architectural & AV summary",
  "nodes": [
    { "key": "pc1", "typeId": "room_pc", "label": "Lectern-PC", "zone": "left", "ip": "10.20.30.50" }
  ],
  "connections": [
    { "fromKey": "pc1", "toKey": "sw1", "signalType": "HDMI", "lengthMeters": 3, "vlan": "N/A" }
  ]
}
Keep 6 to 14 well-chosen nodes distributed across zone="left" (Sources/Mics/Touch Panel), zone="center" (Switch/DSP/Matrix/Control/UPS), and zone="right" (Displays/LED/Projectors/Amps/Speakers).`;

  const raw = await callGemini(apiKey, model, prompt, true);
  const cleaned = raw.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
  const parsed = JSON.parse(cleaned) as AiRoomBlueprint;

  const colY = { left: 85, center: 85, right: 85 };
  const colX = { left: 60, center: 440, right: 830 };
  const keyToNode = new Map<string, ReturnType<typeof createNodeFromCatalog>>();

  const nodes = (parsed.nodes || []).map((item) => {
    const z = item.zone === 'center' || item.zone === 'right' ? item.zone : 'left';
    const node = createNodeFromCatalog(
      catalog,
      item.typeId,
      colX[z],
      colY[z],
      item.label || item.key,
      item.ip || ''
    );
    colY[z] += 155;
    keyToNode.set(item.key, node);
    return node;
  });

  const cables = (parsed.connections || [])
    .map((conn) => {
      const s = keyToNode.get(conn.fromKey);
      const t = keyToNode.get(conn.toKey);
      if (!s || !t) return null;
      const sig = normalizeLegacySignalType(conn.signalType);
      const sPort = s.outputs.find((p) => p.type === sig) || s.outputs[0];
      const tPort = t.inputs.find((p) => p.type === sig) || t.inputs[0];
      if (!sPort || !tPort) return null;
      return createCable(
        s.id,
        sPort.id,
        t.id,
        tPort.id,
        sig,
        Number(conn.lengthMeters) || 8,
        conn.vlan || 'N/A',
        false
      );
    })
    .filter((c): c is NonNullable<typeof c> => c !== null);

  const maxH = Math.max(colY.left, colY.center, colY.right, 620);
  return {
    id: genId('room'),
    code: parsed.code || 'RM-AI',
    name: parsed.name || 'AI Generated AV Room',
    floor: parsed.floor || 'G/F',
    capacity: Number(parsed.capacity) || 60,
    description: parsed.description || brief,
    zones: [
      { id: genId('zone'), name: 'Sources, Lectern & Capture', x: 30, y: 40, width: 340, height: maxH, color: '#3b82f6' },
      { id: genId('zone'), name: 'Central AV Rack & Core', x: 405, y: 40, width: 350, height: maxH, color: '#8b5cf6' },
      { id: genId('zone'), name: 'Displays, LED & PA Output', x: 790, y: 40, width: 350, height: maxH, color: '#10b981' },
    ],
    nodes,
    cables,
  };
}
