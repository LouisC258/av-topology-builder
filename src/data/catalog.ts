import rawLegacyCatalog from './legacyCatalogData.json';
import { normalizeLegacySignalType } from './signals';
import type {
  AVNodeInstance,
  CatalogItem,
  EquipmentCategory,
  GenericSpecProfile,
  PortDef,
} from '../types/av';

interface LegacyRawItem {
  typeId: string;
  category?: string;
  name: string;
  icon?: string;
  ru?: number;
  poeWatts?: number;
  powerWatts?: number;
  price?: number;
  resCap?: string;
  bwGbps?: number;
  isSwitch?: boolean;
  totalPorts?: number;
  poeBudget?: number;
  isUps?: boolean;
  upsVa?: number;
  isRackAcc?: boolean;
  inputs?: Array<{ name: string; type: string; unbalanced?: boolean }>;
  outputs?: Array<{ name: string; type: string; unbalanced?: boolean }>;
}

function normalizeCategory(cat?: string, isUps?: boolean): EquipmentCategory {
  if (isUps) return 'power';
  const c = (cat || 'video').toLowerCase();
  if (c === 'video' || c === 'audio' || c === 'network' || c === 'control' || c === 'power') {
    return c;
  }
  return 'video';
}

function normalizePorts(ports?: Array<{ name: string; type: string; unbalanced?: boolean }>): PortDef[] {
  return (ports || []).map((p) => ({
    name: p.name || p.type || 'Port',
    type: normalizeLegacySignalType(p.type),
    unbalanced: Boolean(p.unbalanced),
  }));
}

const V6_EXTRA_CATALOG: CatalogItem[] = [
  {
    typeId: 'usbc_wallplate_tx',
    category: 'video',
    name: 'USB-C & HDMI 4K60 Wallplate Transmitter (60W PD)',
    ru: 0,
    poeWatts: 15,
    powerWatts: 15,
    price: 5400,
    resCap: '4K60',
    bwGbps: 0,
    inputs: [
      { name: 'USB-C BYOD In (60W PD)', type: 'USB' },
      { name: 'HDMI 2.0 In', type: 'HDMI' },
    ],
    outputs: [
      { name: 'HDBaseT 3.0 Out', type: 'HDBT' },
      { name: 'USB 2.0 Host Out', type: 'USB' },
    ],
    genericSpec: {
      genericTitle: '2-Gang 4K60 USB-C & HDMI Wallplate Auto-Switching Transmitter with HDBaseT 3.0',
      funcDesc:
        'The wallplate transmitter shall provide lectern or wall-mounted BYOD connectivity with automatic input switching and single-cable extension to the central AV rack.',
      perfSpec:
        'Shall support 4K60 4:4:4 uncompressed transmission up to 40m over Cat6A, USB-C DisplayPort Alt-Mode with not less than 60W USB Power Delivery, and bidirectional USB 2.0 pass-through.',
    },
  },
  {
    typeId: 'dante_stagebox_16x8',
    category: 'audio',
    name: '16x8 Dante Networked Stage Box (PoE / Dual Redundant)',
    ru: 2,
    poeWatts: 0,
    powerWatts: 35,
    price: 18500,
    resCap: 'N/A',
    bwGbps: 0.1,
    inputs: [
      { name: 'XLR Mic/Line In 1-8', type: 'AUDIO' },
      { name: 'XLR Mic/Line In 9-16', type: 'AUDIO' },
      { name: 'Dante Primary', type: 'DANTE' },
      { name: 'Dante Secondary', type: 'DANTE' },
    ],
    outputs: [
      { name: 'XLR Line Out 1-8', type: 'AUDIO' },
      { name: 'Dante Audio Out', type: 'DANTE' },
    ],
    genericSpec: {
      genericTitle: '16-Input x 8-Output Rackmount Dante / AES67 Digital Audio Stage Box',
      funcDesc:
        'The stage box shall provide remote-controllable microphone preamplifiers and balanced line outputs over standard Gigabit Ethernet.',
      perfSpec:
        'Shall support 24-bit/48kHz and 96kHz Dante/AES67 transport with Primary and Secondary RJ45 redundancy, per-channel +48V phantom power, and remote preamp gain control.',
    },
  },
  {
    typeId: 'ups_3000va_online',
    category: 'power',
    name: '3000VA / 2700W Rackmount Online Double-Conversion UPS (2U)',
    ru: 2,
    poeWatts: 0,
    powerWatts: 120,
    price: 16800,
    resCap: 'N/A',
    bwGbps: 0,
    isUps: true,
    upsVa: 3000,
    inputs: [{ name: 'SNMP Mgmt LAN', type: 'LAN' }],
    outputs: [{ name: 'RS-232 / Dry Contact', type: 'CONTROL_IO' }],
    genericSpec: {
      genericTitle: '3000VA / 2700W 2RU Rackmount Online Double-Conversion Uninterruptible Power Supply (UPS)',
      funcDesc:
        'The UPS shall supply clean, regulated pure sine-wave AC backup power and surge protection for mission-critical AV rack equipment.',
      perfSpec:
        'Shall feature online double-conversion topology, output power factor >= 0.9, hot-swappable battery pack, IEC C13/C19 outlets, and integrated SNMP/HTTP network management card.',
    },
  },
  {
    typeId: 'capture_recorder_dual',
    category: 'video',
    name: 'Dual-Channel 4K Lecture Capture & Streaming Recorder (1U)',
    ru: 1,
    poeWatts: 0,
    powerWatts: 45,
    price: 26500,
    resCap: '4K60',
    bwGbps: 0.2,
    inputs: [
      { name: 'HDMI In 1 (Presentation)', type: 'HDMI' },
      { name: '3G-SDI In 2 (Camera)', type: 'SDI' },
      { name: 'Balanced Audio In', type: 'AUDIO' },
      { name: 'Campus LAN / LMS Upload', type: 'LAN' },
    ],
    outputs: [
      { name: 'HDMI Confidence Out', type: 'HDMI' },
      { name: 'USB Archive Out', type: 'USB' },
    ],
    genericSpec: {
      genericTitle: 'Dual-Channel Hardware Lecture Capture, Recording & Live Streaming Appliance',
      funcDesc:
        'The appliance shall synchronously record presenter video, presentation content, and room audio with automated scheduling and LMS upload (Panopto / Echo360 / Kaltura compatible).',
      perfSpec:
        'Shall support dual-stream 1080p60 / 4K30 H.264/H.265 encoding, RTMP/SRT/HLS streaming, internal SSD storage of not less than 512GB, and REST API / RS-232 integration.',
    },
  },
];

export const DEFAULT_CATALOG: CatalogItem[] = [
  ...(rawLegacyCatalog as LegacyRawItem[]).map((item) => ({
    typeId: item.typeId,
    category: normalizeCategory(item.category, item.isUps),
    name: item.name,
    icon: item.icon,
    ru: Number(item.ru || 0),
    poeWatts: Number(item.poeWatts || 0),
    powerWatts: Number(item.powerWatts || 0),
    price: Number(item.price || 0),
    resCap: item.resCap || 'N/A',
    bwGbps: Number(item.bwGbps || 0),
    isSwitch: Boolean(item.isSwitch),
    totalPorts: item.totalPorts ? Number(item.totalPorts) : undefined,
    poeBudget: item.poeBudget ? Number(item.poeBudget) : undefined,
    isUps: Boolean(item.isUps),
    upsVa: item.upsVa ? Number(item.upsVa) : undefined,
    isRackAcc: Boolean(item.isRackAcc),
    inputs: normalizePorts(item.inputs),
    outputs: normalizePorts(item.outputs),
  })),
  ...V6_EXTRA_CATALOG,
];

export interface DynamicNodeSpec extends GenericSpecProfile {
  inputSpecText: string;
  outputSpecText: string;
  chassisSpecText: string;
  powerSpecText: string;
}

export function buildDynamicGenericSpecForNode(
  n: AVNodeInstance,
  catalogLookup?: Map<string, CatalogItem>
): DynamicNodeSpec {
  const rawName = (n.name || '').toLowerCase();
  const cat = (n.category || 'video').toLowerCase();
  const inCount = (n.inputs || []).length;
  const outCount = (n.outputs || []).length;

  const allPorts = [...(n.inputs || []), ...(n.outputs || [])];
  const hasDante = allPorts.some(
    (p) => p.type === 'DANTE' || (p.name || '').toLowerCase().includes('dante')
  );
  const hasFiber = allPorts.some(
    (p) => p.type === 'FIBER' || (p.name || '').toLowerCase().includes('sfp')
  );
  const hasSdi = allPorts.some(
    (p) => p.type === 'SDI' || (p.name || '').toLowerCase().includes('sdi')
  );
  const hasUsbc = allPorts.some(
    (p) =>
      p.type === 'USB' ||
      (p.name || '').toLowerCase().includes('usb-c') ||
      (p.name || '').toLowerCase().includes('usbc')
  );

  const catalogItem = catalogLookup?.get(n.typeId);
  const presetSpec = catalogItem?.genericSpec;

  let genericTitle = presetSpec?.genericTitle || 'Professional AV Signal Processing & Interface Unit';
  let funcDesc =
    presetSpec?.funcDesc ||
    'The unit shall be commercial-grade, continuous-duty equipment designed for 24/7 institutional operation in university teaching venues and collaborative learning spaces.';
  let perfSpec = presetSpec?.perfSpec || '';

  if (!presetSpec) {
    if (
      n.isSwitch ||
      cat === 'network' ||
      ((rawName.includes('switch') || rawName.includes('m4250') || rawName.includes('m4350')) &&
        !rawName.includes('switcher') &&
        !rawName.includes('swt3') &&
        !rawName.includes('sw-620') &&
        !rawName.includes('vp-529'))
    ) {
      const ports = n.totalPorts || Math.max(10, inCount + outCount);
      const poeB = n.poeBudget || 240;
      genericTitle = `Managed AV-over-IP L2+/L3 Gigabit Ethernet Switch (${ports}-Port, PoE+ ${poeB}W)`;
      funcDesc =
        'The switch shall be purpose-built for converged Pro-AV multicast video (AV-over-IP) and networked audio (Dante/AES67) deployment with pre-configured AV VLAN profiles.';
      perfSpec = `Shall provide not less than ${ports} Gigabit Ethernet ports${
        hasFiber ? ' with 1G/10G SFP+ optical fiber uplink slots' : ''
      }, delivering a total IEEE 802.3at/bt PoE+ power budget of not less than ${poeB}W. Must support IGMP Snooping v2/v3, IGMP Fast-Leave, IGMP Querier, PTPv2 transparent clock, and Strict Priority DSCP QoS queues.`;
    } else if (
      rawName.includes('nvx') ||
      rawName.includes('avoip') ||
      rawName.includes('nhd-') ||
      rawName.includes('kds-') ||
      rawName.includes('nav ')
    ) {
      const isTransceiver =
        rawName.includes('363') ||
        rawName.includes('360') ||
        rawName.includes('350') ||
        rawName.includes('351') ||
        rawName.includes('384') ||
        rawName.includes('transceiver');
      const isDec =
        rawName.includes('-d30') ||
        rawName.includes('-d80') ||
        rawName.includes('-rx') ||
        rawName.includes('dec');
      const roleWord = isTransceiver
        ? 'Configurable Encoder/Decoder Transceiver'
        : isDec
          ? 'Scaling Decoder'
          : 'Encoder';
      genericTitle = `4K60 4:4:4 AV-over-IP ${roleWord}${hasDante ? ' with Networked Audio' : ''}`;
      funcDesc =
        'The unit shall transmit or receive visually lossless, ultra-low-latency 4K60 4:4:4 video and multi-channel audio over a standard 1Gbps Gigabit Ethernet network.';
      perfSpec = `Shall support video resolution of not less than ${
        n.resCap || '4K60'
      } (4:4:4 color space), HDR10, HDCP 2.2/2.3 compliance, auto-scaling, and integrated EDID management${
        hasDante ? ', with native Dante / AES67 networked audio embedding and de-embedding' : ''
      }.`;
    } else if (
      rawName.includes('matrix') ||
      rawName.includes('crosspoint') ||
      rawName.includes('dtp84') ||
      rawName.includes('vs-88') ||
      rawName.includes('mx-')
    ) {
      genericTitle = `${inCount}x${outCount} 4K60 Digital Matrix Switcher & Signal Distribution Unit`;
      funcDesc =
        'The unit shall function as a high-speed, seamless digital video and audio matrix switcher with integrated signal extension and control routing.';
      perfSpec = `Shall support video resolutions up to ${
        n.resCap || '4K60'
      } 4:4:4, HDCP 2.2/2.3, independent EDID management per input, and balanced audio de-embedding.`;
    } else if (
      rawName.includes('switcher') ||
      rawName.includes('in1808') ||
      rawName.includes('vp-529') ||
      rawName.includes('sw-620') ||
      rawName.includes('swt3')
    ) {
      genericTitle = `${inCount}-Input x ${outCount}-Output 4K60 Presentation Switcher & Scaler${
        hasUsbc ? ' with USB-C BYOD' : ''
      }`;
      funcDesc =
        'The unit shall provide multi-format video switching, scaling, and audio embedding/de-embedding for lectern and meeting table sources.';
      perfSpec = `Shall support not less than ${
        n.resCap || '4K60'
      } resolution, automatic input switching${
        hasUsbc ? ', USB-C DisplayPort Alt-Mode input with PD charging support,' : ''
      } and RS-232/Ethernet control integration.`;
    } else if (
      rawName.includes('airmedia') ||
      rawName.includes('am-3200') ||
      rawName.includes('wireless')
    ) {
      genericTitle = 'Enterprise Wireless BYOD Presentation & Conferencing Gateway';
      funcDesc =
        'The unit shall enable secure wireless screen sharing from Windows, macOS, iOS, and Android devices without requiring proprietary dongles.';
      perfSpec =
        'Shall support 4K60 HDMI output, dual-network LAN isolation (Campus Guest Wi-Fi vs AV VLAN), AirPlay, Miracast, and enterprise 802.1X security.';
    } else if (
      rawName.includes('vx1000') ||
      rawName.includes('sending box') ||
      rawName.includes('led ')
    ) {
      if (
        rawName.includes('wall') ||
        rawName.includes('顯示屏') ||
        rawName.includes('cabinet')
      ) {
        const sizeMatch = n.name.match(/\d+\s*["吋]|165|138|110/);
        genericTitle = `Direct-View Fine-Pitch Indoor LED Video Wall System${
          sizeMatch ? ` (${sizeMatch[0]} Diagonal Class)` : ''
        }`;
        funcDesc =
          'The display system shall consist of seamless front-serviceable SMD/COB fine-pitch LED cabinets with high refresh rate for lecture hall visual presentation.';
        perfSpec =
          'Shall support native resolution of not less than 1920x1080 / 3840x2160, refresh rate not less than 3840Hz, brightness not less than 600 nits, and redundant data loop-through.';
      } else {
        genericTitle = 'All-in-One 4K LED Video Wall Controller & Sending Processor';
        funcDesc =
          'The processor shall drive fine-pitch LED video wall cabinets with pixel-to-pixel scaling and multi-layer windowing.';
        perfSpec = `Shall provide not less than ${Math.max(
          outCount,
          4
        )} Gigabit LED Ethernet output ports supporting up to 6.5 million pixels and primary/backup loop redundancy.`;
      }
    } else if (rawName.includes('projector') || rawName.includes('投影機')) {
      genericTitle = 'High-Brightness WUXGA / 4K Laser Phosphor Installation Projector';
      funcDesc =
        'The projector shall utilize a maintenance-free laser light source rated for not less than 20,000 hours of operation.';
      perfSpec =
        'Shall support 4K60 signal input, motorized lens shift/zoom/focus, HDBaseT/LAN control, and instant laser power on/off.';
    } else if (
      rawName.includes('display') ||
      rawName.includes('tv') ||
      rawName.includes('電視') ||
      rawName.includes('觸控')
    ) {
      const inchMatch = n.name.match(/(\d{2,3})\s*["吋]/);
      const sizePrefix = inchMatch ? `${inchMatch[1]}-Inch ` : 'Large-Format ';
      const isTouch =
        rawName.includes('touch') ||
        rawName.includes('觸控') ||
        rawName.includes('interactive');
      genericTitle = `${sizePrefix}4K UHD Commercial ${
        isTouch ? 'Interactive Touch ' : ''
      }Digital Display`;
      funcDesc = `The display shall be a commercial-grade 16/7 or 24/7 panel with anti-glare coating${
        isTouch ? ' and multi-point infrared/capacitive touch overlay' : ''
      }.`;
      perfSpec =
        'Shall support native 3840x2160 (4K60) resolution, brightness not less than 400 cd/m², RS-232C and LAN IP control.';
    } else if (rawName.includes('cam') || rawName.includes('ptz')) {
      genericTitle = '4K60 Professional PoE+ PTZ Conferencing & Lecture Capture Camera';
      funcDesc =
        'The camera shall provide smooth pan-tilt-zoom mechanical operation with optical zoom for lecture capture and hybrid conferencing.';
      perfSpec =
        'Shall support 4K60 video output, not less than 12x/20x optical zoom, PoE+ single-cable powering, and VISCA-over-IP / RS-232 control.';
    } else if (
      rawName.includes('pc') ||
      rawName.includes('電腦') ||
      rawName.includes('laptop')
    ) {
      genericTitle = rawName.includes('laptop')
        ? 'BYOD Mobile Workstation / Lectern Laptop Interface'
        : 'Small-Form-Factor Institutional Lectern Workstation PC';
      funcDesc = 'Shall serve as the primary local presentation and unified communications source.';
      perfSpec =
        'Shall support 4K60 digital video output and balanced/unbalanced stereo audio output.';
    } else if (
      rawName.includes('dsp') ||
      rawName.includes('p300') ||
      rawName.includes('dmp') ||
      rawName.includes('afm') ||
      rawName.includes('q-sys') ||
      rawName.includes('core')
    ) {
      genericTitle =
        'Digital Audio Signal Processor (DSP) with Acoustic Echo Cancellation & Networked Audio';
      funcDesc =
        'The unit shall provide multi-channel digital audio matrix mixing, parametric EQ, automatic gain control (AGC), and acoustic echo cancellation (AEC).';
      perfSpec =
        'Shall provide native Dante / AES67 networked audio interfacing, analog mic/line inputs with +48V phantom power, and low-latency DSP architecture.';
    } else if (
      rawName.includes('mxa920') ||
      rawName.includes('tcc2') ||
      rawName.includes('tccm') ||
      (rawName.includes('天花') && !rawName.includes('喇叭') && !rawName.includes('speaker') && !rawName.includes('mxn5'))
    ) {
      genericTitle = 'Beamforming Ceiling Microphone Array with Networked Audio & PoE';
      funcDesc =
        'The ceiling-mounted microphone array shall provide automatic multi-lobe steerable coverage for voice lift and hybrid lecture capture.';
      perfSpec =
        'Shall operate over a single Cat6A cable supporting PoE and Dante/AES67 networked audio output, with integrated digital signal processing and mute status LED.';
    } else if (
      rawName.includes('mxa710') ||
      rawName.includes('mxa310') ||
      rawName.includes('boundary')
    ) {
      genericTitle = 'Multi-Capsule Steerable Array Microphone (Table / Linear Wall Mount)';
      funcDesc =
        'The array microphone shall capture speech with configurable polar patterns and Dante PoE network connectivity.';
      perfSpec =
        'Shall support PoE powering, Dante networked audio output, and programmable capacitive mute control.';
    } else if (
      rawName.includes('ulxd') ||
      rawName.includes('ew-dx') ||
      rawName.includes('receiver') ||
      rawName.includes('接收機')
    ) {
      genericTitle = 'Multi-Channel Digital Wireless Microphone Receiver System with Dante';
      funcDesc =
        'The receiver shall operate in the UHF band with digital 24-bit/48kHz audio transmission and RF cascade/diversity reception.';
      perfSpec =
        'Shall provide dual-redundant Dante networked audio ports, independent balanced XLR mic/line outputs, AES-256 encryption, and Ethernet monitoring.';
    } else if (
      rawName.includes('handheld') ||
      rawName.includes('beltpack') ||
      rawName.includes('skm') ||
      rawName.includes('手持咪') ||
      rawName.includes('腰包')
    ) {
      genericTitle =
        'Digital Wireless Microphone Transmitter (Handheld / Bodypack with Rechargeable Battery)';
      funcDesc = 'The wireless transmitter shall pair with the digital receiver system for presenter mobility.';
      perfSpec =
        'Shall provide 20Hz–20kHz flat frequency response, rugged metal housing, and lithium-ion rechargeable battery runtime of not less than 8 hours.';
    } else if (rawName.includes('sbc') || rawName.includes('chg') || rawName.includes('充電座')) {
      genericTitle = 'Networked Multi-Bay Wireless Microphone Charging Station';
      funcDesc =
        'The charging dock shall recharge wireless microphone transmitters and report real-time battery health over Ethernet.';
      perfSpec = 'Shall provide network monitoring port (LAN) for remote battery percentage tracking.';
    } else if (rawName.includes('ua844') || rawName.includes('asa') || rawName.includes('天線分配')) {
      genericTitle = 'Active UHF Wireless Antenna Distribution System & Directional Paddles';
      funcDesc =
        'The antenna splitter shall amplify and distribute RF signals from diversity directional antennas to multiple wireless receivers.';
      perfSpec =
        'Shall include 1 pair of active directional log-periodic paddle antennas and low-loss coaxial distribution outputs.';
    } else if (rawName.includes('amp') || rawName.includes('功放') || rawName.includes('擴大機')) {
      genericTitle = 'Multi-Channel Commercial Power Amplifier';
      funcDesc =
        'The power amplifier shall drive the room loudspeaker system with high thermal efficiency and protection circuitry.';
      perfSpec = `Shall support Low-Z (4/8 Ohm) and 70V/100V constant-voltage operation with balanced analog${
        hasDante ? ' and Dante networked' : ''
      } audio inputs.`;
    } else if (rawName.includes('speaker') || rawName.includes('喇叭') || rawName.includes('mxn5')) {
      genericTitle =
        n.poeWatts > 0
          ? 'PoE+ Networked Dante Ceiling Loudspeaker'
          : 'Commercial Surface / Ceiling Loudspeaker System';
      funcDesc =
        'The loudspeaker system shall deliver uniform speech intelligibility and program audio coverage across the room.';
      perfSpec =
        n.poeWatts > 0
          ? 'Shall receive power (PoE+) and digital audio (Dante) over a single network cable.'
          : 'Shall provide wide dispersion angle and fire-rated backcan enclosure.';
    } else if (rawName.includes('di box') || rawName.includes('di_box')) {
      genericTitle = 'Passive Stereo Direct Injection (DI) Audio Isolator Box';
      funcDesc =
        'Shall convert unbalanced stereo line audio into balanced low-impedance XLR signals with transformer isolation to eliminate 50Hz ground loop hum.';
      perfSpec = 'Shall require no external power and include a ground-lift switch.';
    } else if (
      rawName.includes('cp4') ||
      rawName.includes('rmc4') ||
      rawName.includes('ipcp') ||
      rawName.includes('sl-280') ||
      rawName.includes('中控')
    ) {
      genericTitle = 'Enterprise AV Central Control Processor with Dedicated Control Subnet';
      funcDesc =
        'The control processor shall orchestrate all room AV equipment, power sequencing, and environmental interfaces.';
      perfSpec =
        'Shall provide bidirectional RS-232/422/485 serial ports, IR/relay/digital I/O ports, and Gigabit Ethernet with isolated AV control subnet support.';
    } else if (
      rawName.includes('ts-1070') ||
      rawName.includes('tsw-') ||
      rawName.includes('tlp') ||
      rawName.includes('kt-') ||
      rawName.includes('tp10') ||
      rawName.includes('觸控屏')
    ) {
      genericTitle = 'High-Resolution Capacitive PoE Touch Screen Control Panel';
      funcDesc =
        'The tabletop or wall-mounted touch panel shall provide an intuitive graphical user interface (GUI) for one-touch room control.';
      perfSpec =
        'Shall operate via single-cable PoE Ethernet connection with proximity wake sensor and high-brightness IPS display.';
    } else if (n.isUps || rawName.includes('ups')) {
      genericTitle = 'Rackmount Line-Interactive / Online Uninterruptible Power Supply (UPS)';
      funcDesc =
        'The UPS shall provide surge protection, voltage regulation, and battery backup for critical AV/IT rack equipment.';
      perfSpec = 'Shall provide pure sine-wave output and network management card support.';
    } else if (n.isRackAcc) {
      genericTitle = `Standard 19-Inch EIA Equipment Rack Infrastructure Accessory (${n.ru}RU)`;
      funcDesc =
        'Shall be installed within the 19-inch AV equipment rack for power distribution, cable patching, or thermal/mechanical management.';
      perfSpec = 'Heavy-duty cold-rolled steel construction compliant with EIA-310-D standards.';
    } else {
      const catMap: Record<string, string> = {
        video: `Professional ${inCount}-Input x ${outCount}-Output ${
          n.resCap && n.resCap !== 'N/A' ? `${n.resCap} ` : ''
        }Multi-Format Video Processing & Distribution Unit`,
        audio: `Professional ${inCount}-Input x ${outCount}-Output Audio Signal Interface & Processing Unit${
          hasDante ? ' with Dante AoIP' : ''
        }`,
        network: `Managed ${inCount + outCount}-Port AV Network Interface & Switching Unit`,
        control: `Programmable AV Control & Automation Interface Unit (${inCount} In / ${outCount} Out)`,
        power: 'Institutional AV Rack Power Conditioning & Distribution Unit',
      };
      genericTitle =
        catMap[cat] || `Custom AV/IT System Hardware Unit (${inCount}-In x ${outCount}-Out)`;
      perfSpec = `Shall support continuous institutional operation${
        n.resCap && n.resCap !== 'N/A' ? `, video signal processing up to ${n.resCap}` : ''
      }${hasDante ? ', Dante/AES67 networked audio transport' : ''}${
        hasSdi ? ', 12G/3G-SDI broadcast interfacing' : ''
      }.`;
    }
  }

  // Apply user per-node overrides if set
  if (n.customGenericSpec?.genericTitle) genericTitle = n.customGenericSpec.genericTitle;
  if (n.customGenericSpec?.funcDesc) funcDesc = n.customGenericSpec.funcDesc;
  if (n.customGenericSpec?.perfSpec) perfSpec = n.customGenericSpec.perfSpec;

  const describePortArray = (ports: PortDef[], directionWord: string) => {
    if (!ports || ports.length === 0) {
      return `No dedicated physical ${directionWord} ports required (internal/wireless/passive interface)`;
    }
    const typeNames: Record<string, string> = {
      HDMI: 'HDMI / Digital Video',
      SDI: '12G/3G-SDI Coaxial Video',
      HDBT: 'HDBaseT / DTP Twisted Pair Video',
      USB: 'USB-C / USB 3.2 Data & Video',
      LAN: 'RJ45 Gigabit Ethernet / Cat6A LAN',
      DANTE: 'Dante / AES67 Networked Audio (RJ45)',
      AUDIO: 'Balanced / Unbalanced Analog Audio',
      SPEAKER: 'Loudspeaker Output (Low-Z / 70V-100V)',
      RF: 'UHF RF Antenna Coaxial (BNC)',
      RS232: 'RS-232 / RS-422 Serial Control',
      CONTROL_IO: 'Relay / Dry Contact / IR Control I/O',
      FIBER: 'SFP / SFP+ Optical Fiber',
    };
    const grouped: Record<string, string[]> = {};
    ports.forEach((p) => {
      const t = (p.type || 'LAN').toUpperCase();
      if (!grouped[t]) grouped[t] = [];
      grouped[t].push(p.name || t);
    });
    const parts = Object.entries(grouped).map(([t, names]) => {
      const readable = typeNames[t] || t;
      return `not less than ${names.length} x ${readable} port(s) [${names.join(', ')}]`;
    });
    return `Not less than ${ports.length} physical ${directionWord} port(s) in total (${parts.join('; and ')})`;
  };

  const chassisSpecText =
    n.ru > 0
      ? `19-inch EIA-310 rack-mountable chassis occupying not more than ${n.ru} RU (Allocated to ${
          n.rackId === 'RACK_2'
            ? 'Rack 2 - Lectern/Sub Rack'
            : n.rackId === 'RACK_3'
              ? 'Rack 3 - Auxiliary Rack'
              : 'Rack 1 - Main AV Rack'
        })`
      : 'Compact surface-mount, under-table, ceiling, or wall-mount form factor (0 RU rack space)';

  const powerSpecText =
    n.poeWatts > 0
      ? `Shall support IEEE 802.3af/at/bt PoE powering (requiring not less than ${n.poeWatts}W PoE budget per unit; thermal rating approx. ${
          n.powerWatts || n.poeWatts
        }W)`
      : `AC 220V 50Hz mains or external power supply (rated power consumption approx. ${
          n.powerWatts || 0
        }W)`;

  return {
    genericTitle,
    funcDesc,
    perfSpec,
    complianceNotes: n.customGenericSpec?.complianceNotes || presetSpec?.complianceNotes,
    inputSpecText: describePortArray(n.inputs, 'input'),
    outputSpecText: describePortArray(n.outputs, 'output'),
    chassisSpecText,
    powerSpecText,
  };
}
