import type { EquipmentCategory } from '../../types/av';

export type AVDeviceArchetype =
  | 'pc'
  | 'laptop'
  | 'ptz_cam'
  | 'display_tv'
  | 'touch_display'
  | 'projector'
  | 'led_wall'
  | 'led_proc'
  | 'avoip_enc'
  | 'avoip_dec'
  | 'avoip_trx'
  | 'matrix'
  | 'switcher'
  | 'wireless_byod'
  | 'wallplate'
  | 'capture'
  | 'dsp'
  | 'ceiling_mic'
  | 'array_mic'
  | 'wl_receiver'
  | 'handheld_mic'
  | 'beltpack_mic'
  | 'charger'
  | 'antenna'
  | 'di_box'
  | 'amp'
  | 'speaker'
  | 'switch_net'
  | 'ctrl_proc'
  | 'touch_panel'
  | 'ups'
  | 'pdu'
  | 'patch_panel'
  | 'rack_acc';

export function detectDeviceArchetype(
  typeId: string,
  name: string,
  category?: EquipmentCategory
): AVDeviceArchetype {
  const id = (typeId || '').toLowerCase();
  const n = (name || '').toLowerCase();

  // Power / Rack Accessories
  if (id.includes('ups') || n.includes('ups')) return 'ups';
  if (id === 'acc_pdu' || n.includes('pdu')) return 'pdu';
  if (id === 'acc_patch' || n.includes('patch panel')) return 'patch_panel';
  if (id.startsWith('acc_') || n.includes('毛刷') || n.includes('層板') || n.includes('抽屜')) {
    return 'rack_acc';
  }

  // Network Switches
  if (
    id.includes('m4250') ||
    id.includes('m4350') ||
    id.includes('sw_8p') ||
    id.includes('cisco') ||
    category === 'network'
  ) {
    return 'switch_net';
  }

  // Control
  if (
    id.includes('touch_panel') ||
    id.includes('ts1070') ||
    id.includes('tsw') ||
    id.includes('tlp') ||
    id.includes('tp10') ||
    id.includes('kt10') ||
    n.includes('觸控屏')
  ) {
    return 'touch_panel';
  }
  if (
    id.includes('cp4') ||
    id.includes('rmc4') ||
    id.includes('ipcp') ||
    id.includes('sl280') ||
    id.includes('nhd_ctl') ||
    category === 'control'
  ) {
    return 'ctrl_proc';
  }

  // Audio
  if (id.includes('di_box') || n.includes('di box')) return 'di_box';
  if (id.includes('mxn5') || id.includes('line_array') || n.includes('喇叭') || n.includes('speaker')) {
    return 'speaker';
  }
  if (id.includes('amp') || n.includes('功放') || n.includes('amplifier')) return 'amp';
  if (id.includes('sbc') || id.includes('chg') || n.includes('充電座')) return 'charger';
  if (id.includes('ua844') || id.includes('asa') || n.includes('天線分配')) return 'antenna';
  if (id.includes('handheld') || id.includes('skm') || n.includes('手持咪')) return 'handheld_mic';
  if (id.includes('beltpack') || id === 'sennheiser_sk' || n.includes('腰包')) return 'beltpack_mic';
  if (
    id.includes('ulxd') ||
    id.includes('ewdx') ||
    id.includes('apt8') ||
    n.includes('接收機')
  ) {
    return 'wl_receiver';
  }
  if (
    id.includes('ceiling_mic') ||
    id.includes('mxa920') ||
    id.includes('tcc2') ||
    id.includes('tccm') ||
    n.includes('天花陣列') ||
    n.includes('天花咪')
  ) {
    return 'ceiling_mic';
  }
  if (
    id.includes('mxa710') ||
    id.includes('mxa310') ||
    id.includes('boundary') ||
    n.includes('陣列咪') ||
    n.includes('鵝頸')
  ) {
    return 'array_mic';
  }
  if (
    id.includes('dsp') ||
    id.includes('dmp') ||
    id.includes('p300') ||
    id.includes('qsys') ||
    id.includes('afm') ||
    id.includes('aniusb') ||
    id.includes('stagebox') ||
    category === 'audio'
  ) {
    return 'dsp';
  }

  // Video
  if (id === 'room_pc' || n.includes('駐場電腦')) return 'pc';
  if (id === 'laptop' || n.includes('手提電腦') || n.includes('laptop')) return 'laptop';
  if (id.includes('ptz') || n.includes('camera')) return 'ptz_cam';
  if (id.includes('capture') || n.includes('recorder')) return 'capture';
  if (id.includes('wallplate')) return 'wallplate';
  if (id.includes('airmedia') || n.includes('無線投屏')) return 'wireless_byod';
  if (id.includes('led_wall') || n.includes('led wall 顯示屏')) return 'led_wall';
  if (id.includes('novastar') || id.includes('vx1000') || n.includes('sending box')) return 'led_proc';
  if (id.includes('proj') || n.includes('投影機')) return 'projector';
  if (id.includes('touch_tv') || n.includes('interactive touch')) return 'touch_display';
  if (id.includes('display') || id.includes('tv')) return 'display_tv';
  if (
    id.includes('nvx_35') ||
    id.includes('nvx_36') ||
    id.includes('nvx_38') ||
    id.includes('dmf_ci8') ||
    n.includes('transceiver')
  ) {
    return 'avoip_trx';
  }
  if (
    id.includes('nvx_e') ||
    id.includes('nav_e') ||
    id.includes('_tx') ||
    id.includes('kds_en') ||
    id.includes('dtp_tx')
  ) {
    return 'avoip_enc';
  }
  if (
    id.includes('nvx_d') ||
    id.includes('nav_sd') ||
    id.includes('_rx') ||
    id.includes('kds_dec') ||
    id.includes('dtp_rx')
  ) {
    return 'avoip_dec';
  }
  if (
    id.includes('matrix') ||
    id.includes('dtp84') ||
    id.includes('md4x2') ||
    id.includes('md8x8') ||
    id.includes('mx0808') ||
    id.includes('mx0402') ||
    id.includes('vs88')
  ) {
    return 'matrix';
  }
  if (
    id.includes('in1808') ||
    id.includes('vp529') ||
    id.includes('sw620') ||
    id.includes('swt3') ||
    n.includes('switcher')
  ) {
    return 'switcher';
  }

  return 'display_tv';
}

export function detectBrandBadge(name: string): { label: string; color: string } | null {
  const n = (name || '').toLowerCase();
  if (n.includes('crestron')) return { label: 'Crestron', color: '#38bdf8' };
  if (n.includes('extron')) return { label: 'Extron', color: '#60a5fa' };
  if (n.includes('shure')) return { label: 'Shure', color: '#4ade80' };
  if (n.includes('sennheiser')) return { label: 'Sennheiser', color: '#34d399' };
  if (n.includes('netgear')) return { label: 'NETGEAR', color: '#818cf8' };
  if (n.includes('kramer')) return { label: 'Kramer', color: '#f472b6' };
  if (n.includes('wyrestorm')) return { label: 'WyreStorm', color: '#fb923c' };
  if (n.includes('novastar')) return { label: 'NovaStar', color: '#facc15' };
  if (n.includes('radial')) return { label: 'Radial', color: '#c084fc' };
  if (n.includes('apc')) return { label: 'APC', color: '#22d3ee' };
  return null;
}

const ARCHETYPE_COLORS: Record<AVDeviceArchetype, { accent: string; bg: string }> = {
  pc: { accent: '#38bdf8', bg: 'rgba(56,189,248,0.14)' },
  laptop: { accent: '#60a5fa', bg: 'rgba(96,165,250,0.14)' },
  ptz_cam: { accent: '#f43f5e', bg: 'rgba(244,63,94,0.14)' },
  display_tv: { accent: '#ec4899', bg: 'rgba(236,72,153,0.14)' },
  touch_display: { accent: '#e879f9', bg: 'rgba(232,121,249,0.14)' },
  projector: { accent: '#fb7185', bg: 'rgba(251,113,133,0.14)' },
  led_wall: { accent: '#f97316', bg: 'rgba(249,115,22,0.15)' },
  led_proc: { accent: '#fb923c', bg: 'rgba(251,146,60,0.14)' },
  avoip_enc: { accent: '#f472b6', bg: 'rgba(244,114,182,0.14)' },
  avoip_dec: { accent: '#a855f7', bg: 'rgba(168,85,247,0.14)' },
  avoip_trx: { accent: '#d946ef', bg: 'rgba(217,70,239,0.15)' },
  matrix: { accent: '#ec4899', bg: 'rgba(236,72,153,0.15)' },
  switcher: { accent: '#f472b6', bg: 'rgba(244,114,182,0.14)' },
  wireless_byod: { accent: '#06b6d4', bg: 'rgba(6,182,212,0.14)' },
  wallplate: { accent: '#c084fc', bg: 'rgba(192,132,252,0.14)' },
  capture: { accent: '#ef4444', bg: 'rgba(239,68,68,0.14)' },
  dsp: { accent: '#10b981', bg: 'rgba(16,185,129,0.14)' },
  ceiling_mic: { accent: '#34d399', bg: 'rgba(52,211,153,0.15)' },
  array_mic: { accent: '#2dd4bf', bg: 'rgba(45,212,191,0.14)' },
  wl_receiver: { accent: '#22c55e', bg: 'rgba(34,197,94,0.14)' },
  handheld_mic: { accent: '#4ade80', bg: 'rgba(74,222,128,0.14)' },
  beltpack_mic: { accent: '#86efac', bg: 'rgba(134,239,172,0.14)' },
  charger: { accent: '#a3e635', bg: 'rgba(163,230,53,0.14)' },
  antenna: { accent: '#eab308', bg: 'rgba(234,179,8,0.15)' },
  di_box: { accent: '#a855f7', bg: 'rgba(168,85,247,0.15)' },
  amp: { accent: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  speaker: { accent: '#ef4444', bg: 'rgba(239,68,68,0.14)' },
  switch_net: { accent: '#3b82f6', bg: 'rgba(59,130,246,0.16)' },
  ctrl_proc: { accent: '#f59e0b', bg: 'rgba(245,158,11,0.15)' },
  touch_panel: { accent: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
  ups: { accent: '#06b6d4', bg: 'rgba(6,182,212,0.16)' },
  pdu: { accent: '#64748b', bg: 'rgba(100,116,139,0.16)' },
  patch_panel: { accent: '#38bdf8', bg: 'rgba(56,189,248,0.14)' },
  rack_acc: { accent: '#94a3b8', bg: 'rgba(148,163,184,0.14)' },
};

function renderDeviceSvgGlyph(kind: AVDeviceArchetype, color: string) {
  switch (kind) {
    case 'pc':
      return (
        <>
          <rect x="3" y="4" width="12" height="9" rx="1.5" />
          <path d="M6.5 16h5M9 13v3" />
          <rect x="17" y="4" width="4" height="12" rx="1" />
          <circle cx="19" cy="13.5" r="0.6" fill={color} />
        </>
      );
    case 'laptop':
      return (
        <>
          <rect x="4" y="5" width="16" height="10" rx="1.5" />
          <path d="M2 18h20l-1.5-3h-17z" />
        </>
      );
    case 'ptz_cam':
      return (
        <>
          <path d="M6 19h12M12 15v4" />
          <rect x="5" y="6" width="14" height="9" rx="4.5" />
          <circle cx="12" cy="10.5" r="2.6" />
          <circle cx="12" cy="10.5" r="0.9" fill={color} />
          <path d="M9 4l3-1.5L15 4" />
        </>
      );
    case 'display_tv':
      return (
        <>
          <rect x="2.5" y="4.5" width="19" height="12" rx="1.5" />
          <path d="M8 19.5h8M12 16.5v3" />
          <path d="M6 8l2 2-2 2" opacity="0.65" />
        </>
      );
    case 'touch_display':
      return (
        <>
          <rect x="2.5" y="4" width="19" height="12.5" rx="1.5" />
          <path d="M8.5 19.5h7M12 16.5v3" />
          <circle cx="13.5" cy="9.5" r="2.4" opacity="0.55" />
          <path d="M13.5 9.5v4.5M13.5 9.5l2.5 2" />
        </>
      );
    case 'projector':
      return (
        <>
          <rect x="2.5" y="8" width="16" height="8" rx="2" />
          <circle cx="14" cy="12" r="2.2" />
          <path d="M5.5 10.5h3M5.5 13.5h3" />
          <path d="M18.5 10.5L22 8.5v7l-3.5-2" opacity="0.7" />
        </>
      );
    case 'led_wall':
      return (
        <>
          <rect x="2.5" y="4.5" width="19" height="13" rx="1.2" />
          <path d="M8.8 4.5v13M15.2 4.5v13M2.5 11h19" />
          <path d="M7 20h10" />
        </>
      );
    case 'led_proc':
      return (
        <>
          <rect x="2.5" y="6.5" width="19" height="11" rx="1.5" />
          <rect x="5" y="9" width="5" height="6" rx="0.8" />
          <path d="M12.5 9.5h2M16.5 9.5h2M12.5 12.5h2M16.5 12.5h2M12.5 15h6" />
        </>
      );
    case 'avoip_enc':
      return (
        <>
          <rect x="2.5" y="6" width="13.5" height="12" rx="2" />
          <path d="M6 10h6M6 14h4" />
          <path d="M16 12h5.5M19 9.5L21.5 12 19 14.5" />
        </>
      );
    case 'avoip_dec':
      return (
        <>
          <rect x="8" y="6" width="13.5" height="12" rx="2" />
          <path d="M11.5 10h6M11.5 14h4" />
          <path d="M2.5 12H8M5.5 9.5L8 12l-2.5 2.5" />
        </>
      );
    case 'avoip_trx':
      return (
        <>
          <rect x="5.5" y="5.5" width="13" height="13" rx="2" />
          <path d="M9 10h6M13 8l2 2-2 2" />
          <path d="M15 14H9M11 12l-2 2 2 2" />
          <path d="M2.5 10h3M18.5 14h3" />
        </>
      );
    case 'matrix':
      return (
        <>
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <path d="M3 9.3h18M3 14.7h18M9 4v16M15 4v16" opacity="0.55" />
          <circle cx="6" cy="6.6" r="1" fill={color} />
          <circle cx="12" cy="12" r="1" fill={color} />
          <circle cx="18" cy="17.3" r="1" fill={color} />
        </>
      );
    case 'switcher':
      return (
        <>
          <rect x="2.5" y="6.5" width="19" height="11" rx="2" />
          <path d="M6 10l3 2-3 2" />
          <path d="M11 12h7M15.5 9.5L18 12l-2.5 2.5" />
        </>
      );
    case 'wireless_byod':
      return (
        <>
          <rect x="4" y="13" width="16" height="6" rx="1.5" />
          <circle cx="16.5" cy="16" r="0.9" fill={color} />
          <path d="M8.5 10.2a5 5 0 0 1 7 0" />
          <path d="M6 7.5a8.5 8.5 0 0 1 12 0" />
        </>
      );
    case 'wallplate':
      return (
        <>
          <rect x="4" y="3" width="16" height="18" rx="2" />
          <rect x="7.5" y="7" width="9" height="3.2" rx="1" />
          <rect x="8.5" y="13.5" width="7" height="2.6" rx="1.2" />
          <circle cx="12" cy="5" r="0.6" fill={color} />
          <circle cx="12" cy="19" r="0.6" fill={color} />
        </>
      );
    case 'capture':
      return (
        <>
          <rect x="2.5" y="6" width="19" height="12" rx="2" />
          <circle cx="8" cy="12" r="2.5" fill={color} />
          <path d="M13.5 9.5l5 2.5-5 2.5z" />
        </>
      );
    case 'dsp':
      return (
        <>
          <rect x="2.5" y="5" width="19" height="14" rx="2" />
          <path d="M7.5 8.5v7M12 8.5v7M16.5 8.5v7" />
          <circle cx="7.5" cy="10.5" r="1.3" fill={color} />
          <circle cx="12" cy="13.5" r="1.3" fill={color} />
          <circle cx="16.5" cy="10" r="1.3" fill={color} />
        </>
      );
    case 'ceiling_mic':
      return (
        <>
          <rect x="4" y="4" width="16" height="16" rx="2" />
          <rect x="7.5" y="7.5" width="9" height="9" rx="1" opacity="0.55" />
          <circle cx="12" cy="12" r="1.6" fill={color} />
          <path d="M4 4l3.5 3.5M20 4l-3.5 3.5M4 20l3.5-3.5M20 20l-3.5-3.5" opacity="0.5" />
        </>
      );
    case 'array_mic':
      return (
        <>
          <rect x="2.5" y="9" width="19" height="6" rx="3" />
          <circle cx="7" cy="12" r="1" fill={color} />
          <circle cx="12" cy="12" r="1" fill={color} />
          <circle cx="17" cy="12" r="1" fill={color} />
        </>
      );
    case 'wl_receiver':
      return (
        <>
          <path d="M6 10L4.5 3.5M18 10l1.5-6.5" />
          <rect x="3" y="10" width="18" height="9" rx="1.5" />
          <rect x="6" y="12.5" width="6" height="4" rx="0.6" />
          <circle cx="15.5" cy="14.5" r="1" fill={color} />
          <circle cx="18.2" cy="14.5" r="0.8" fill={color} />
        </>
      );
    case 'handheld_mic':
      return (
        <>
          <circle cx="15" cy="8.5" r="3.5" />
          <path d="M12.5 11L5.5 18l2 2 7-7" />
          <path d="M13 6.5l4 4" opacity="0.6" />
        </>
      );
    case 'beltpack_mic':
      return (
        <>
          <path d="M9 8V3.5M15 8V5l2-1.5" />
          <rect x="6.5" y="8" width="11" height="12.5" rx="2" />
          <rect x="9" y="10.5" width="6" height="3.5" rx="0.6" />
          <circle cx="12" cy="17" r="1" fill={color} />
        </>
      );
    case 'charger':
      return (
        <>
          <path d="M4 14h16l1 5H3l1-5z" />
          <rect x="6.5" y="6" width="3.5" height="8" rx="1" />
          <rect x="14" y="6" width="3.5" height="8" rx="1" />
          <path d="M11.8 15.3l-1 1.6h1.6l-.8 1.6" />
        </>
      );
    case 'antenna':
      return (
        <>
          <path d="M12 20v-7" />
          <path d="M12 13L5.5 5.5a9 9 0 0 1 13 0L12 13z" />
          <path d="M9 8.5a4.5 4.5 0 0 1 6 0" opacity="0.65" />
        </>
      );
    case 'di_box':
      return (
        <>
          <rect x="3" y="6" width="18" height="12" rx="2" />
          <path d="M6.5 12a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0" />
          <path d="M13.1 12a2.2 2.2 0 1 0 4.4 0 2.2 2.2 0 1 0-4.4 0" />
          <path d="M12 8.5v7" strokeDasharray="1.5 1.5" />
        </>
      );
    case 'amp':
      return (
        <>
          <rect x="2.5" y="6" width="19" height="12" rx="1.8" />
          <circle cx="7.5" cy="12" r="2.2" />
          <circle cx="16.5" cy="12" r="2.2" />
          <path d="M11 9.5h2M11 12h2M11 14.5h2" />
        </>
      );
    case 'speaker':
      return (
        <>
          <rect x="5" y="3" width="14" height="18" rx="2" />
          <circle cx="12" cy="8" r="1.7" />
          <circle cx="12" cy="15" r="3.4" />
          <circle cx="12" cy="15" r="1" fill={color} />
        </>
      );
    case 'switch_net':
      return (
        <>
          <rect x="2.5" y="7" width="19" height="10" rx="1.8" />
          <rect x="5" y="10.5" width="2" height="3" rx="0.4" fill={color} />
          <rect x="8.2" y="10.5" width="2" height="3" rx="0.4" fill={color} />
          <rect x="11.4" y="10.5" width="2" height="3" rx="0.4" fill={color} />
          <rect x="14.6" y="10.5" width="2" height="3" rx="0.4" fill={color} />
          <rect x="18" y="10" width="1.8" height="4" rx="0.4" />
        </>
      );
    case 'ctrl_proc':
      return (
        <>
          <rect x="3" y="6.5" width="18" height="11" rx="2" />
          <rect x="6" y="9.5" width="5" height="5" rx="1" />
          <path d="M14 10h4M14 13.5h4" />
          <circle cx="8.5" cy="12" r="0.9" fill={color} />
        </>
      );
    case 'touch_panel':
      return (
        <>
          <path d="M4.5 5.5h15l1.5 11H3l1.5-11z" />
          <path d="M8 19.5h8" />
          <rect x="7" y="8" width="4" height="3.2" rx="0.6" opacity="0.7" />
          <rect x="13" y="8" width="4" height="3.2" rx="0.6" opacity="0.7" />
          <path d="M7 13.5h10" opacity="0.65" />
        </>
      );
    case 'ups':
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="2" />
          <path d="M12.8 8L9.8 12.5h3L11.2 16l3.2-4.5h-2.8L12.8 8z" fill={color} />
          <path d="M6 9v6M18 9v6" opacity="0.45" />
        </>
      );
    case 'pdu':
      return (
        <>
          <rect x="2.5" y="8.5" width="19" height="7" rx="1.5" />
          <circle cx="6.5" cy="12" r="1.2" />
          <circle cx="10.2" cy="12" r="1.2" />
          <circle cx="13.8" cy="12" r="1.2" />
          <circle cx="17.5" cy="12" r="1.2" fill={color} />
        </>
      );
    case 'patch_panel':
      return (
        <>
          <rect x="2.5" y="8" width="19" height="8" rx="1.2" />
          <path d="M5.5 10.5h1.5v3H5.5zM9 10.5h1.5v3H9zM12.5 10.5H14v3h-1.5zM16 10.5h1.5v3H16z" />
        </>
      );
    case 'rack_acc':
    default:
      return (
        <>
          <rect x="3" y="5" width="18" height="14" rx="1.8" />
          <path d="M3 10h18M3 14.5h18" />
          <circle cx="6" cy="7.5" r="0.7" fill={color} />
          <circle cx="6" cy="12.2" r="0.7" fill={color} />
        </>
      );
  }
}

interface AVDeviceIconProps {
  typeId: string;
  name: string;
  category?: EquipmentCategory;
  size?: 'sm' | 'md';
}

export function AVDeviceIcon({ typeId, name, category, size = 'md' }: AVDeviceIconProps) {
  const kind = detectDeviceArchetype(typeId, name, category);
  const { accent, bg } = ARCHETYPE_COLORS[kind];
  const boxCls =
    size === 'sm'
      ? 'w-6 h-6 rounded-md'
      : 'w-8 h-8 rounded-lg';
  const svgSize = size === 'sm' ? 15 : 19;

  return (
    <div
      className={`${boxCls} flex items-center justify-center shrink-0 border`}
      style={{
        backgroundColor: bg,
        borderColor: `${accent}44`,
      }}
    >
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 24 24"
        fill="none"
        stroke={accent}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {renderDeviceSvgGlyph(kind, accent)}
      </svg>
    </div>
  );
}
