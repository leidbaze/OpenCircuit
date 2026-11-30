// src/components/sensors/LdrSensor.js
import { BaseComponent } from '../BaseComponent.js';
import { bus } from '../../core/EventBus.js';

export class LdrSensor extends BaseComponent {
  constructor(id, config = {}) {
    super(id, 'ldr', { ...config, props: { lightLevel: config.props?.lightLevel ?? 0.5 } });
    // 2 columnas contiguas exactas: 0 y 14
    this.pins = [
      { name: 'P1', dx: 0, dy: 28, connectedNode: null },
      { name: 'P2', dx: 14, dy: 28, connectedNode: null }
    ];
  }

  propagate(graph, netStates) {
    const net0 = this.getNetInfo(graph, netStates, 0);
    const net1 = this.getNetInfo(graph, netStates, 1);
    const factor = Number(this.props.lightLevel) || 0;

    if (net0 && net0.voltage !== null && (!net1 || net1.voltage === null)) {
      const target = graph.findNet(this.pins[1].connectedNode);
      netStates.set(target, { voltage: net0.voltage * factor, pwm: 0, sources: [] });
    } else if (net1 && net1.voltage !== null && (!net0 || net0.voltage === null)) {
      const target = graph.findNet(this.pins[0].connectedNode);
      netStates.set(target, { voltage: net1.voltage * factor, pwm: 0, sources: [] });
    }
  }

  render(svgParent) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${this.x}, ${this.y}) rotate(${this.rotation})`);
    g.dataset.componentId = this.id;

    g.innerHTML = `
      <!-- Patas metálicas -->
      <line x1="0" y1="6" x2="0" y2="28" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round" />
      <line x1="14" y1="6" x2="14" y2="28" stroke="#94a3b8" stroke-width="2.5" stroke-linecap="round" />
      <!-- Cápsula fotosensible -->
      <circle cx="7" cy="-2" r="12" fill="#d97706" stroke="#78350f" stroke-width="1.8" />
      <circle cx="7" cy="-2" r="9.5" fill="#fef3c7" fill-opacity="0.25" />
      <path d="M 0 -4 Q 3.5 -8 7 -4 T 14 -4 M 0 1 Q 3.5 -3 7 1 T 14 1" fill="none" stroke="#991b1b" stroke-width="1.8" stroke-linecap="round" />
      <!-- Terminales -->
      <circle cx="0" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="0" />
      <circle cx="14" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="1" />
    `;
    svgParent.appendChild(g);
    this.el = g;
    return g;
  }

  updateVisuals() {
    bus.emit('circuit:changed');
  }

  getInspectorControls() {
    return [{ key: 'lightLevel', label: 'Nivel de luz ambiental', type: 'range', min: 0, max: 1, step: 0.05 }];
  }
}