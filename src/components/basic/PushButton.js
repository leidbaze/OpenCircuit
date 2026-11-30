// src/components/basic/PushButton.js
import { BaseComponent } from '../BaseComponent.js';
import { bus } from '../../core/EventBus.js';

export class PushButton extends BaseComponent {
  constructor(id, config = {}) {
    super(id, 'pushbutton', config);
    // Cuadrícula exacta de 28px x 28px (2 x 2 agujeros de protoboard)
    this.pins = [
      { name: '1A', dx: 0, dy: 0, connectedNode: null },
      { name: '2A', dx: 28, dy: 0, connectedNode: null },
      { name: '1B', dx: 0, dy: 28, connectedNode: null },
      { name: '2B', dx: 28, dy: 28, connectedNode: null }
    ];
    this.state = { pressed: false };
  }

  propagate(graph, netStates) {
    // Internamente 1A-1B están unidos siempre, y 2A-2B están unidos siempre
    this._bridgePair(graph, netStates, 0, 2);
    this._bridgePair(graph, netStates, 1, 3);

    // Al presionar, se unen ambos lados (0-1 y 2-3)
    if (this.state.pressed) {
      this._bridgePair(graph, netStates, 0, 1);
      this._bridgePair(graph, netStates, 2, 3);
    }
  }

  _bridgePair(graph, netStates, idxA, idxB) {
    const netA = this.getNetInfo(graph, netStates, idxA);
    const netB = this.getNetInfo(graph, netStates, idxB);
    if (netA && netA.voltage !== null && (!netB || netB.voltage === null) && this.pins[idxB].connectedNode) {
      netStates.set(graph.findNet(this.pins[idxB].connectedNode), { ...netA });
    } else if (netB && netB.voltage !== null && (!netA || netA.voltage === null) && this.pins[idxA].connectedNode) {
      netStates.set(graph.findNet(this.pins[idxA].connectedNode), { ...netB });
    }
  }

  render(svgParent) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${this.x}, ${this.y}) rotate(${this.rotation})`);
    g.dataset.componentId = this.id;

    g.innerHTML = `
      <!-- 4 Patas metálicas laterales -->
      <line x1="0" y1="0" x2="28" y2="0" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round" />
      <line x1="0" y1="28" x2="28" y2="28" stroke="#94a3b8" stroke-width="3.5" stroke-linecap="round" />
      <!-- Carcasa -->
      <rect x="3" y="-2" width="22" height="32" rx="3" fill="#334155" stroke="#0f172a" stroke-width="1.5" />
      <circle cx="6" cy="2" r="1.5" fill="#94a3b8" />
      <circle cx="22" cy="2" r="1.5" fill="#94a3b8" />
      <circle cx="6" cy="26" r="1.5" fill="#94a3b8" />
      <circle cx="22" cy="26" r="1.5" fill="#94a3b8" />
      <!-- Actuador central -->
      <circle class="btn-cap" cx="14" cy="14" r="8.5" fill="#1e293b" stroke="#64748b" stroke-width="1.5" style="cursor:pointer;" />
      <!-- Terminales -->
      <circle cx="0" cy="0" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="0" />
      <circle cx="28" cy="0" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="1" />
      <circle cx="0" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="2" />
      <circle cx="28" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="3" />
    `;

    const cap = g.querySelector('.btn-cap');
    cap.addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.state.pressed = true;
      cap.setAttribute('fill', '#ef4444');
      bus.emit('circuit:changed');
    });

    window.addEventListener('pointerup', () => {
      if (this.state.pressed) {
        this.state.pressed = false;
        cap.setAttribute('fill', '#1e293b');
        bus.emit('circuit:changed');
      }
    });

    svgParent.appendChild(g);
    this.el = g;
    return g;
  }
}