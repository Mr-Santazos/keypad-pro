// Ilustración SVG de la placa (SparkFun Pro Micro RP2040) tal como se ve en el keypad:
// PCB negra con pads dorados en los laterales, USB-C arriba, dos pulsadores,
// el RP2040 girado 45° y la memoria flash.
const pads = (x) =>
  Array.from({ length: 12 }, (_, i) => {
    const y = 34 + i * 16.5;
    return `<rect x="${x}" y="${y}" width="9" height="10" rx="2" fill="url(#gold)"/>` +
      `<circle cx="${x + 4.5}" cy="${y + 5}" r="2.2" fill="#121212"/>`;
  }).join('');

const vias = [[30, 70], [70, 72], [26, 150], [74, 160], [34, 205], [66, 210], [50, 52], [46, 182], [58, 120]]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.6" fill="#8a7a3a"/>`).join('');

const passives = [[28, 95, 0], [72, 95, 0], [30, 175, 90], [70, 178, 90], [40, 222, 0], [62, 224, 0], [50, 163, 0]]
  .map(([x, y, r]) => `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 4}" y="${y - 2}" width="8" height="4" fill="#3b3b3b"/>` +
    `<rect x="${x - 4}" y="${y - 2}" width="2" height="4" fill="#c9c9c9"/><rect x="${x + 2}" y="${y - 2}" width="2" height="4" fill="#c9c9c9"/></g>`).join('');

export const PCB_SVG = `
<svg viewBox="0 0 100 250" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Placa Pro Micro RP2040">
  <defs>
    <linearGradient id="gold" x1="0" x2="1"><stop offset="0" stop-color="#e8c766"/><stop offset="1" stop-color="#a8862d"/></linearGradient>
    <linearGradient id="usb" x1="0" x2="1"><stop offset="0" stop-color="#9a9da3"/><stop offset=".5" stop-color="#eef0f2"/><stop offset="1" stop-color="#8c8f95"/></linearGradient>
    <linearGradient id="board" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2b2d31"/><stop offset="1" stop-color="#17181b"/></linearGradient>
  </defs>
  <!-- USB-C -->
  <rect x="34" y="0" width="32" height="30" rx="6" fill="url(#usb)"/>
  <rect x="39" y="4" width="22" height="10" rx="5" fill="#2a2a2a"/>
  <rect x="43" y="8" width="14" height="2.5" rx="1" fill="#777"/>
  <!-- PCB -->
  <rect x="4" y="22" width="92" height="224" rx="6" fill="url(#board)" stroke="#0c0c0d" stroke-width="1.5"/>
  ${pads(6)}${pads(85)}
  <!-- pulsadores BOOT / RESET -->
  <rect x="22" y="40" width="14" height="14" rx="1.5" fill="#d9d9d9"/><circle cx="29" cy="47" r="4" fill="#9a9a9a"/>
  <rect x="64" y="40" width="14" height="14" rx="1.5" fill="#d9d9d9"/><circle cx="71" cy="47" r="4" fill="#9a9a9a"/>
  <!-- memoria flash -->
  <rect x="40" y="36" width="20" height="22" rx="1.5" fill="#1d1d1f" stroke="#444" stroke-width=".8"/>
  <!-- LED y regulador -->
  <rect x="30" y="108" width="7" height="5" fill="#e8e8e8"/><rect x="62" y="104" width="12" height="9" rx="1" fill="#222" stroke="#555" stroke-width=".6"/>
  <!-- RP2040 -->
  <g transform="rotate(45 50 140)">
    <rect x="34" y="124" width="32" height="32" rx="2" fill="#1a1a1c" stroke="#5a5a5a" stroke-width="1"/>
    <circle cx="38" cy="128" r="1.4" fill="#444"/>
  </g>
  ${passives}${vias}
</svg>`;
