// src/components/sensors/Potentiometer.js
import { BaseComponent } from '../BaseComponent.js';
import { bus } from '../../core/EventBus.js';

export class Potentiometer extends BaseComponent {
  constructor(id, config = {}) {
    super(id, 'potentiometer', { ...config, props: { ratio: config.props?.ratio ?? 0.5 } });
    // 3 columnas contiguas exactas: 0, 14, 28
    this.pins = [
      { name: 'VCC', dx: 0, dy: 28, connectedNode: null },
      { name: 'SIG', dx: 14, dy: 28, connectedNode: null },
      { name: 'GND', dx: 28, dy: 28, connectedNode: null }
    ];
  }

  propagate(graph, netStates) {
    const vLeft = this.getNetVoltage(graph, netStates, 0);
    const vRight = this.getNetVoltage(graph, netStates, 2);

    if (vLeft !== null && vRight !== null && this.pins[1].connectedNode) {
      const ratio = Number(this.props.ratio) || 0;
      const outVoltage = vRight + (vLeft - vRight) * ratio;
      const wiperNet = graph.findNet(this.pins[1].connectedNode);
      netStates.set(wiperNet, { voltage: outVoltage, pwm: 0, sources: [] });
    }
  }

  render(svgParent) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${this.x}, ${this.y}) rotate(${this.rotation})`);
    g.dataset.componentId = this.id;

    const angle = -135 + this.props.ratio * 270;
    g.innerHTML = `
      <!-- Patas metálicas -->
      <line x1="0" y1="8" x2="0" y2="28" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="14" y1="8" x2="14" y2="28" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="28" y1="8" x2="28" y2="28" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <!-- Cuerpo azul y perilla -->
      <rect x="-3" y="-14" width="34" height="24" rx="4" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.5" />
      <circle cx="14" cy="-2" r="14" fill="#2563eb" stroke="#1e3a8a" stroke-width="1.5" />
      <circle cx="14" cy="-2" r="9" fill="#e2e8f0" />
      <line class="pot-dial" x1="14" y1="-2" x2="14" y2="-10" stroke="#0f172a" stroke-width="2.5" stroke-linecap="round" transform="rotate(${angle} 14 -2)" />
      <!-- Terminales -->
      <circle cx="0" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="0" />
      <circle cx="14" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="1" />
      <circle cx="28" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="2" />
    `;
    svgParent.appendChild(g);
    this.el = g;
    return g;
  }

  updateVisuals() {
    if (!this.el) return;
    const dial = this.el.querySelector('.pot-dial');
    const angle = -135 + (Number(this.props.ratio) || 0) * 270;
    dial?.setAttribute('transform', `rotate(${angle} 14 -2)`);
    bus.emit('circuit:changed');
  }

  getInspectorControls() {
    return [{ key: 'ratio', label: 'Perilla (0% - 100%)', type: 'range', min: 0, max: 1, step: 0.01 }];
  }
}