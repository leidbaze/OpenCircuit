// src/components/basic/Resistor.js
import { BaseComponent } from '../BaseComponent.js';

const DIGIT_COLORS = ['#000000', '#78350f', '#dc2626', '#f97316', '#eab308', '#16a34a', '#2563eb', '#9333ea', '#6b7280', '#ffffff'];
const MULTIPLIER_COLORS = {
  '-1': '#d97706', '0': '#000000', '1': '#78350f', '2': '#dc2626',
  '3': '#f97316', '4': '#eab308', '5': '#16a34a', '6': '#2563eb', '7': '#9333ea'
};

export class Resistor extends BaseComponent {
  constructor(id, config = {}) {
    super(id, 'resistor', {
      ...config,
      props: { ohms: Math.max(1, Math.min(100000000, Number(config.props?.ohms) || 220)) }
    });
    // 4 agujeros de separación exacta (4 * 14px = 56px)
    this.pins = [
      { name: 'T1', dx: -28, dy: 0, connectedNode: null },
      { name: 'T2', dx: 28, dy: 0, connectedNode: null }
    ];
  }

  propagate(graph, netStates) {
    const netA = this.getNetInfo(graph, netStates, 0);
    const netB = this.getNetInfo(graph, netStates, 1);

    if (netA && netA.voltage !== null && (!netB || netB.voltage === null)) {
      const targetNetId = graph.findNet(this.pins[1].connectedNode);
      netStates.set(targetNetId, { voltage: netA.voltage, pwm: netA.pwm, viaResistor: this.props.ohms, sources: netA.sources });
    } else if (netB && netB.voltage !== null && (!netA || netA.voltage === null)) {
      const targetNetId = graph.findNet(this.pins[0].connectedNode);
      netStates.set(targetNetId, { voltage: netB.voltage, pwm: netB.pwm, viaResistor: this.props.ohms, sources: netB.sources });
    }
  }

  _getBandColors() {
    const val = Math.max(1, Math.min(100000000, Number(this.props.ohms) || 220));
    const exp = Math.floor(Math.log10(val));
    const multiplier = exp - 1;
    const twoDigits = Math.round(val / Math.pow(10, multiplier));
    let d1 = Math.floor(twoDigits / 10);
    let d2 = twoDigits % 10;
    let mult = multiplier;
    if (d1 >= 10) { d1 = 1; d2 = 0; mult += 1; }
    return [DIGIT_COLORS[d1] || '#000', DIGIT_COLORS[d2] || '#000', MULTIPLIER_COLORS[String(mult)] || '#000', '#d97706'];
  }

  render(svgParent) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${this.x}, ${this.y}) rotate(${this.rotation})`);
    g.dataset.componentId = this.id;

    const bands = this._getBandColors();
    g.innerHTML = `
      <!-- Alambres metálicos con bisel -->
      <line x1="-28" y1="0" x2="28" y2="0" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="-28" y1="-0.7" x2="28" y2="-0.7" stroke="#e2e8f0" stroke-width="1" />
      <!-- Cuerpo cerámico -->
      <rect x="-17" y="-6.5" width="34" height="13" rx="4" fill="#fde68a" stroke="#b45309" stroke-width="1.5" />
      <rect class="res-band-1" x="-11" y="-6.5" width="3.5" height="13" fill="${bands[0]}" />
      <rect class="res-band-2" x="-4.5" y="-6.5" width="3.5" height="13" fill="${bands[1]}" />
      <rect class="res-band-3" x="2" y="-6.5" width="3.5" height="13" fill="${bands[2]}" />
      <rect class="res-band-4" x="9.5" y="-6.5" width="3" height="13" fill="${bands[3]}" />
      <!-- Puntas de inserción en agujeros -->
      <circle cx="-28" cy="0" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="0" />
      <circle cx="28" cy="0" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="1" />
    `;
    svgParent.appendChild(g);
    this.el = g;
    return g;
  }

  updateVisuals() {
    if (!this.el) return;
    const bands = this._getBandColors();
    this.el.querySelector('.res-band-1')?.setAttribute('fill', bands[0]);
    this.el.querySelector('.res-band-2')?.setAttribute('fill', bands[1]);
    this.el.querySelector('.res-band-3')?.setAttribute('fill', bands[2]);
    this.el.querySelector('.res-band-4')?.setAttribute('fill', bands[3]);
  }

  getInspectorControls() {
    return [{ key: 'ohms', label: 'Resistencia (1 Ω - 100 MΩ)', type: 'resistance', min: 1, max: 100000000 }];
  }
}