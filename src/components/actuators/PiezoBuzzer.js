// src/components/actuators/PiezoBuzzer.js
import { BaseComponent } from '../BaseComponent.js';
import { bus } from '../../core/EventBus.js';

export class PiezoBuzzer extends BaseComponent {
  constructor(id, config = {}) {
    super(id, 'buzzer', config);
    // 2 columnas de separación (0 y 28)
    this.pins = [
      { name: 'POS', dx: 0, dy: 28, connectedNode: null },
      { name: 'NEG', dx: 28, dy: 28, connectedNode: null }
    ];
    this.audioCtx = null;
    this.oscillator = null;
    this.toneFreq = 0;

    bus.on('board:tone', ({ pin, frequency, active }) => {
      const posNode = this.pins[0].connectedNode;
      if (posNode && posNode.endsWith(`.${pin}`)) {
        this.toneFreq = active ? frequency : 0;
        this._syncAudio();
      }
    });

    bus.on('sim:stop', () => this._stopAudio());
  }

  evaluate(graph, netStates) {
    const vPos = this.getNetVoltage(graph, netStates, 0);
    const vNeg = this.getNetVoltage(graph, netStates, 1);
    const activeCircuit = vPos !== null && vNeg !== null && vPos - vNeg >= 2.0;

    if (activeCircuit || this.toneFreq > 0) {
      this._startAudio(this.toneFreq || 440);
    } else {
      this._stopAudio();
    }
  }

  _syncAudio() {
    if (this.toneFreq > 0) this._startAudio(this.toneFreq);
    else this._stopAudio();
  }

  _startAudio(freq) {
    try {
      if (!this.audioCtx) {
        this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (!this.oscillator) {
        this.oscillator = this.audioCtx.createOscillator();
        const gain = this.audioCtx.createGain();
        gain.gain.value = 0.08;
        this.oscillator.type = 'square';
        this.oscillator.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
        this.oscillator.connect(gain);
        gain.connect(this.audioCtx.destination);
        this.oscillator.start();
        this.el?.querySelector('.buzzer-ring')?.setAttribute('stroke', '#22c55e');
      } else {
        this.oscillator.frequency.setValueAtTime(freq, this.audioCtx.currentTime);
      }
    } catch (_) {}
  }

  _stopAudio() {
    if (this.oscillator) {
      try {
        this.oscillator.stop();
        this.oscillator.disconnect();
      } catch (_) {}
      this.oscillator = null;
      this.el?.querySelector('.buzzer-ring')?.setAttribute('stroke', '#475569');
    }
  }

  render(svgParent) {
    const ns = 'http://www.w3.org/2000/svg';
    const g = document.createElementNS(ns, 'g');
    g.setAttribute('transform', `translate(${this.x}, ${this.y}) rotate(${this.rotation})`);
    g.dataset.componentId = this.id;

    g.innerHTML = `
      <!-- Patas metálicas -->
      <line x1="0" y1="8" x2="0" y2="28" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <line x1="28" y1="8" x2="28" y2="28" stroke="#94a3b8" stroke-width="3" stroke-linecap="round" />
      <!-- Cuerpo cilíndrico -->
      <circle class="buzzer-ring" cx="14" cy="-2" r="19" fill="#0f172a" stroke="#475569" stroke-width="2.5" />
      <circle cx="14" cy="-2" r="5.5" fill="#334155" />
      <text x="-4" y="19" font-size="9" fill="#ef4444" font-weight="bold">+</text>
      <!-- Terminales -->
      <circle cx="0" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="0" />
      <circle cx="28" cy="28" r="2.6" fill="#475569" stroke="#cbd5e1" stroke-width="1" data-pin="1" />
    `;
    svgParent.appendChild(g);
    this.el = g;
    return g;
  }
}