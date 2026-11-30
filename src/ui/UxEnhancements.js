// src/ui/UxEnhancements.js
import { bus } from '../core/EventBus.js';

export class UxEnhancements {
    constructor({ workspace, clock, boardManager, breadboardManager, solver, wireManager, loadScene, exportProjectFn }) {
        this.workspace = workspace;
        this.clock = clock;
        this.boardManager = boardManager;
        this.breadboardManager = breadboardManager;
        this.solver = solver;
        this.wireManager = wireManager;
        this.loadScene = loadScene;
        this.exportProjectFn = exportProjectFn;

        this.history = [];
        this.isRestoring = false;

        this._injectStyles();
        this._createStatusBar();
        this._createHelpModal();
        this._bindTelemetry();
        this._bindShortcuts();
    }

    // Heurística 3: Guardar instantánea para Deshacer (Ctrl+Z)
    pushSnapshot() {
        if (this.isRestoring) return;
        const snap = this.exportProjectFn();
        if (this.history[this.history.length - 1] !== snap) {
            this.history.push(snap);
            if (this.history.length > 25) this.history.shift();
        }
    }

    undo() {
        if (this.history.length <= 1) {
            this.setHint('No hay más acciones para deshacer.');
            return;
        }
        this.history.pop(); // Quitar estado actual
        const previous = JSON.parse(this.history[this.history.length - 1]);
        this.isRestoring = true;
        this.loadScene(previous);
        this.isRestoring = false;
        this.setHint('↩ Acción deshecha.');
    }

    // Heurística 3 y 7: Centrar cámara en el circuito
    resetCamera() {
        this.workspace.viewBox = { x: 0, y: 0, w: 1100, h: 720 };
        this.workspace._updateViewBox();
        this.setHint('Vista centrada.');
    }

    // Heurística 2: Traducir IDs técnicos de pines a lenguaje natural
    formatPinLabel(nodeId) {
        if (!nodeId) return '';
        if (nodeId.startsWith('uno')) {
            const [board, pin] = nodeId.split('.');
            const map = {
                '5V': 'Alimentación 5V',
                '3.3V': 'Alimentación 3.3V',
                'GND1': 'Tierra (GND)',
                'GND2': 'Tierra (GND)',
                'GND3': 'Tierra (GND)'
            };
            return `${board.toUpperCase()} → ${map[pin] || `Pin ${pin}`}`;
        }
        if (nodeId.startsWith('bb')) {
            const [bb, hole, col] = nodeId.split('.');
            if (col) return `${bb.toUpperCase()} → Bus ${hole.includes('POS') ? '(+)' : '(-)'} Col ${col}`;
            return `${bb.toUpperCase()} → Agujero ${hole}`;
        }
        if (nodeId.includes('.pin')) {
            const [compId, pinIdx] = nodeId.split('.');
            const comp = this.solver.components.get(compId);
            const idx = Number(pinIdx.replace('pin', ''));
            const pinName = comp?.pins[idx]?.name || pinIdx;
            return `${comp?.type?.toUpperCase() || compId} → Terminal ${pinName}`;
        }
        return nodeId;
    }

    setHint(text) {
        if (this.hintEl) this.hintEl.textContent = text;
    }

    _createStatusBar() {
        const bar = document.createElement('footer');
        bar.className = 'status-hud';
        bar.innerHTML = `
      <div class="hud-left">
        <span id="hud-sim-badge" class="badge badge-idle">● Detenido</span>
        <span id="hud-pin-readout" class="hud-pin">Pasa el cursor sobre un pin para ver su nombre</span>
      </div>
      <div class="hud-center">
        <span id="hud-hint">Listo. Haz clic en un pin para trazar un cable.</span>
      </div>
      <div class="hud-right">
        <button id="hud-undo" class="btn-xs" title="Deshacer (Ctrl+Z)">↩ Deshacer</button>
        <button id="hud-center-view" class="btn-xs" title="Centrar tablero (C)">⌖ Centrar vista</button>
        <button id="hud-help" class="btn-xs btn-info" title="Guía rápida">? Ayuda</button>
      </div>
    `;
        document.body.appendChild(bar);

        this.badgeEl = bar.querySelector('#hud-sim-badge');
        this.pinEl = bar.querySelector('#hud-pin-readout');
        this.hintEl = bar.querySelector('#hud-hint');

        bar.querySelector('#hud-undo').addEventListener('click', () => this.undo());
        bar.querySelector('#hud-center-view').addEventListener('click', () => this.resetCamera());
        bar.querySelector('#hud-help').addEventListener('click', () => {
            this.modalEl.style.display = 'flex';
        });
    }

    // Heurística 10: Ayuda y documentación accesible
    _createHelpModal() {
        const modal = document.createElement('div');
        modal.className = 'oc-modal-backdrop';
        modal.style.display = 'none';
        modal.innerHTML = `
      <div class="oc-modal">
        <div class="oc-modal-header">
          <h3>Guía Rápida de OpenCircuit</h3>
          <button id="close-help" class="btn-xs">✕</button>
        </div>
        <div class="oc-modal-body">
          <h4>🔌 Conexiones y Cables</h4>
          <ul>
            <li><b>Crear cable:</b> Haz clic en un pin del Arduino o agujero de protoboard y luego en el destino.</li>
            <li><b>Cancelar cable:</b> Presiona <code>Esc</code> o haz clic en el fondo vacío.</li>
            <li><b>Borrar cable:</b> Haz <b>clic derecho</b> sobre el cable, o selecciónalo y presiona <code>Supr</code>.</li>
          </ul>
          <h4>🧩 Componentes y Placas</h4>
          <ul>
            <li><b>Insertar en protoboard:</b> Arrastra un componente; los círculos verdes indican dónde encajarán sus patas.</li>
            <li><b>Mover grupo:</b> Arrastra la protoboard para moverla junto con todos los componentes insertados en ella.</li>
            <li><b>Multi-Arduino:</b> Haz clic sobre una placa Arduino para editar su código propio en el panel derecho.</li>
          </ul>
          <h4>⌨️ Atajos de Teclado</h4>
          <ul>
            <li><code>R</code> : Rotar componente seleccionado 90°</li>
            <li><code>Supr</code> / <code>Backspace</code> : Eliminar elemento seleccionado</li>
            <li><code>Ctrl + Z</code> : Deshacer último cambio</li>
            <li><code>C</code> : Centrar la cámara en el tablero</li>
            <li><code>Rueda del ratón</code> : Zoom | <code>Arrastrar fondo</code> : Mover plano</li>
          </ul>
        </div>
      </div>
    `;
        document.body.appendChild(modal);
        this.modalEl = modal;

        modal.querySelector('#close-help').addEventListener('click', () => {
            modal.style.display = 'none';
        });
        modal.addEventListener('click', (e) => {
            if (e.target === modal) modal.style.display = 'none';
        });
    }

    _bindTelemetry() {
        // Heurística 1: Visibilidad del estado de simulación y tiempo
        bus.on('sim:start', () => {
            this.badgeEl.className = 'badge badge-run';
            this.badgeEl.textContent = '▶ Simulando (0.0s)';
            this.setHint('Simulación activa. Puedes presionar pulsadores o mover potenciómetros.');
        });

        bus.on('sim:tick', ({ elapsed }) => {
            this.badgeEl.textContent = `▶ Simulando (${(elapsed / 1000).toFixed(1)}s)`;
        });

        bus.on('sim:stop', () => {
            this.badgeEl.className = 'badge badge-idle';
            this.badgeEl.textContent = '● Detenido';
            this.setHint('Simulación detenida.');
        });

        // Heurística 1 y 6: Lectura en vivo del pin bajo el cursor
        this.workspace.svg.addEventListener('pointermove', (e) => {
            const pt = this.workspace.clientToSvg(e.clientX, e.clientY);
            const nearest = this.workspace.findNearestPin(pt.x, pt.y, 11);
            if (nearest) {
                this.pinEl.textContent = `📍 ${this.formatPinLabel(nearest.nodeId)}`;
                this.pinEl.style.color = '#38bdf8';
            } else {
                this.pinEl.textContent = 'Pasa el cursor sobre un pin para ver su nombre';
                this.pinEl.style.color = '#94a3b8';
            }
        });

        // Heurística 6: Guías contextuales según selección
        bus.on('ui:componentSelected', ({ component }) => {
            if (component) {
                this.setHint(`Seleccionado: ${component.type.toUpperCase()}. Usa [R] para rotar o [Supr] para eliminar.`);
            }
        });

        bus.on('ui:wireSelected', ({ wireId }) => {
            if (wireId) {
                this.setHint('Cable seleccionado. Presiona [Supr] para borrarlo o elige un color arriba para pintarlo.');
            }
        });

        // Guardar historial automático cuando cambia el circuito
        bus.on('circuit:changed', () => {
            if (!this.clock.running) this.pushSnapshot();
        });
        bus.on('wire:draftStarted', () => {
            this.setHint('Haz clic en el plano para añadir codos, clic en un pin para conectar, o [Esc] para cancelar.');
        });
        bus.on('ui:wireSelected', ({ wireId }) => {
            if (wireId) {
                this.setHint('Cable seleccionado: haz doble clic para añadir un punto, arrastra los nodos blancos o [Supr] para borrar.');
            }
        });
    }

    _bindShortcuts() {
        window.addEventListener('keydown', (e) => {
            if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
                e.preventDefault();
                this.undo();
            } else if (e.key.toLowerCase() === 'c') {
                this.resetCamera();
            }
        });
    }

    _injectStyles() {
        const style = document.createElement('style');
        style.textContent = `
      .main-grid { height: calc(100vh - 80px) !important; }
      .status-hud {
        position: fixed; bottom: 0; left: 0; right: 0; height: 28px;
        background: #0f172a; border-top: 1px solid #334155;
        display: flex; align-items: center; justify-content: space-between;
        padding: 0 12px; font-size: 0.76rem; color: #cbd5e1; z-index: 50;
      }
      .hud-left, .hud-right { display: flex; align-items: center; gap: 10px; }
      .badge { padding: 2px 8px; border-radius: 99px; font-weight: 600; font-size: 0.72rem; }
      .badge-idle { background: #334155; color: #94a3b8; }
      .badge-run { background: rgba(22, 163, 74, 0.25); color: #4ade80; border: 1px solid #16a34a; }
      .hud-pin { font-family: monospace; }
      .btn-info { background: #0284c7 !important; color: #fff !important; }
      .oc-modal-backdrop {
        position: fixed; inset: 0; background: rgba(2, 6, 23, 0.75);
        display: flex; align-items: center; justify-content: center; z-index: 100;
      }
      .oc-modal {
        background: #1e293b; border: 1px solid #475569; border-radius: 10px;
        width: 520px; max-width: 92vw; box-shadow: 0 20px 40px rgba(0,0,0,0.5);
      }
      .oc-modal-header {
        display: flex; justify-content: space-between; align-items: center;
        padding: 12px 16px; border-bottom: 1px solid #334155;
      }
      .oc-modal-body { padding: 16px; font-size: 0.85rem; line-height: 1.55; color: #e2e8f0; }
      .oc-modal-body h4 { color: #38bdf8; margin: 10px 0 4px; }
      .oc-modal-body h4:first-child { margin-top: 0; }
      .oc-modal-body ul { padding-left: 18px; }
      .oc-modal-body code { background: #0f172a; padding: 1px 5px; border-radius: 4px; color: #facc15; }
    `;
        document.head.appendChild(style);
    }
}