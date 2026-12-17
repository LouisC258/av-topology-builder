import type { SignalLayer, SignalType } from '../types/av';

export interface SignalTypeSpec {
  type: SignalType;
  label: string;
  shortLabel: string;
  color: string;
  layer: Exclude<SignalLayer, 'ALL'>;
  maxMeters: number;
  prefix: string;
  dashed?: boolean;
  cableSpec: string;
}

export const SIGNAL_TYPES: Record<SignalType, SignalTypeSpec> = {
  HDMI: {
    type: 'HDMI',
    label: 'HDMI 2.0 / 2.1',
    shortLabel: 'HDMI',
    color: '#ec4899',
    layer: 'VIDEO',
    maxMeters: 15,
    prefix: 'HDMI',
    cableSpec: 'High-Speed 18Gbps / 48Gbps Certified HDMI (AOC for >10m)',
  },
  SDI: {
    type: 'SDI',
    label: '12G / 3G-SDI',
    shortLabel: 'SDI',
    color: '#f59e0b',
    layer: 'VIDEO',
    maxMeters: 90,
    prefix: 'SDI',
    cableSpec: '75-Ohm Belden 1694A / 4794R Coaxial with BNC Connectors',
  },
  HDBT: {
    type: 'HDBT',
    label: 'HDBaseT / DTP',
    shortLabel: 'HDBT',
    color: '#f97316',
    layer: 'VIDEO',
    maxMeters: 100,
    prefix: 'HDBT',
    cableSpec: 'Shielded Cat6A F/FTP 23AWG Solid Copper (HDBaseT Certified)',
  },
  USB: {
    type: 'USB',
    label: 'USB-C / USB 3.2',
    shortLabel: 'USB',
    color: '#e879f9',
    layer: 'VIDEO',
    maxMeters: 10,
    prefix: 'USB',
    cableSpec: 'Active Optical USB-C / USB 3.2 Gen2 Cable (DP Alt-Mode + Data)',
  },
  LAN: {
    type: 'LAN',
    label: 'Cat6A LAN / AVoIP',
    shortLabel: 'LAN',
    color: '#3b82f6',
    layer: 'NET',
    maxMeters: 100,
    prefix: 'CAT6A',
    cableSpec: 'Cat6A S/FTP LSZH 10G Shielded Twisted Pair',
  },
  FIBER: {
    type: 'FIBER',
    label: 'OM3 / OM4 Fiber',
    shortLabel: 'FIBER',
    color: '#06b6d4',
    layer: 'NET',
    maxMeters: 300,
    prefix: 'FIB',
    cableSpec: 'OM3/OM4 50/125μm Duplex LC Multimode Optical Fiber (LSZH)',
  },
  DANTE: {
    type: 'DANTE',
    label: 'Dante / AES67 AoIP',
    shortLabel: 'DANTE',
    color: '#10b981',
    layer: 'AUDIO',
    maxMeters: 100,
    prefix: 'DNT',
    cableSpec: 'Cat6A S/FTP LSZH Dedicated Audio Network Cable',
  },
  AUDIO: {
    type: 'AUDIO',
    label: 'Analog Balanced Audio',
    shortLabel: 'AUD',
    color: '#a855f7',
    layer: 'AUDIO',
    maxMeters: 15,
    prefix: 'AUD',
    cableSpec: '22AWG Shielded Twisted Pair Audio Cable (Belden 8451 / 9451)',
  },
  SPEAKER: {
    type: 'SPEAKER',
    label: 'Loudspeaker Line',
    shortLabel: 'SPK',
    color: '#ef4444',
    layer: 'AUDIO',
    maxMeters: 100,
    prefix: 'SPK',
    cableSpec: '14AWG / 16AWG 2-Core Oxygen-Free Copper LSZH Speaker Cable',
  },
  RF: {
    type: 'RF',
    label: 'UHF RF Antenna',
    shortLabel: 'RF',
    color: '#eab308',
    layer: 'AUDIO',
    maxMeters: 50,
    prefix: 'RF',
    cableSpec: '50-Ohm Low-Loss Coaxial Cable (RG-213 / LMR-400) with BNC',
  },
  RS232: {
    type: 'RS232',
    label: 'RS-232 / RS-422',
    shortLabel: 'COM',
    color: '#94a3b8',
    layer: 'CTRL',
    maxMeters: 50,
    prefix: 'COM',
    dashed: true,
    cableSpec: '22AWG 3-Core Shielded Control Cable (LSZH)',
  },
  CONTROL_IO: {
    type: 'CONTROL_IO',
    label: 'Relay / Dry Contact / IR',
    shortLabel: 'IO',
    color: '#64748b',
    layer: 'CTRL',
    maxMeters: 100,
    prefix: 'CTL',
    dashed: true,
    cableSpec: '20AWG 2-Core / 4-Core Shielded Control & Relay Cable',
  },
};

export const SIGNAL_TYPE_LIST = Object.values(SIGNAL_TYPES);

export function areSignalTypesCompatible(a: SignalType, b: SignalType): boolean {
  if (a === b) return true;
  const pairs: [SignalType, SignalType][] = [
    ['DANTE', 'LAN'],
    ['HDBT', 'LAN'],
    ['USB', 'HDMI'],
    ['SPEAKER', 'AUDIO'],
    ['RF', 'SDI'],
  ];
  return pairs.some(([x, y]) => (a === x && b === y) || (a === y && b === x));
}

export function normalizeLegacySignalType(raw: string): SignalType {
  const upper = (raw || 'LAN').toUpperCase();
  if (upper in SIGNAL_TYPES) return upper as SignalType;
  if (upper.includes('HDMI') || upper.includes('USB')) return 'HDMI';
  if (upper.includes('DANTE')) return 'DANTE';
  if (upper.includes('SDI')) return 'SDI';
  if (upper.includes('FIBER') || upper.includes('SFP')) return 'FIBER';
  if (upper.includes('RS232') || upper.includes('COM')) return 'RS232';
  if (upper.includes('AUD')) return 'AUDIO';
  return 'LAN';
}
