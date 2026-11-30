// src/canvas/WireManager.js
import { bus } from '../core/EventBus.js';

export class WireManager {
  constructor(workspace, graph) {
    this.workspace = workspace;
    this.graph = graph;
    this.wireEls = new Map();
    this.activeWire = null;
    this.selectedWireId = null;
    this.draggingHandle = null; // { wireId, pointIndex }
    this.currentColor = '#ef4444';

    this._bindEvents();
    bus.on('board:moved', ({ boardId }) => this.updateWiresForPrefix(`${boardId}.`));
    bus.on('wire:removeRequested', ({ wireId }) => this.removeWire(wireId));
  }

  setColor(hex) {
    this.currentColor = hex;
    if (this.selectedWireId) {
      this._recolorWire(this.selectedWireId, hex);
    }
  }

  selectWire(id) {
    if (this.selectedWireId && this.wireEls.has(this.selectedWireId)) {
      const prevEl = this.wireEls.get(this.selectedWireId);
      prevEl.style.filter = '';
      prevEl.querySelector('.wire-handles')?.remove();
    }
    this.selectedWireId = id;
    if (id && this.wireEls.has(id)) {
      const el = this.wireEls.get(id);
      el.style.filter = 'drop-shadow(0 0 6px #38bdf8)';
      this._renderHandles(id);
      bus.emit('ui:wireSelected', { wireId: id });
    }
  }

  deleteSelected() {
    if (this.selectedWireId) {
      this.removeWire(this.selectedWireId);
      this.selectedWireId = null;
    }
  }

  _recolorWire(id, hex) {
    const wire = this.graph.wires.get(id);
    const el = this.wireEls.get(id);
    if (!wire || !el) return;
    wire.color = hex;
    el.querySelector('.wire-main')?.setAttribute('stroke', hex);
    el.querySelectorAll('.wire-tip').forEach((tip) => tip.setAttribute('fill', hex));
    bus.emit('circuit:changed');
  }

  _bindEvents() {
    this.workspace.svg.addEventListener('pointerdown', (e) => {
      if (e.button === 2 && this.activeWire) {
        e.preventDefault();
        this.cancelDraft();
        return;
      }
      if (e.button !== 0) return;

      const pt = this.workspace.clientToSvg(e.clientX, e.clientY);
      const pin = this.workspace.findNearestPin(pt.x, pt.y, 11);

      // Si estamos dibujando un cable activo
      if (this.activeWire) {
        if (pin && this.activeWire.from.nodeId !== pin.nodeId) {
          // Clic en pin de destino: finalizar cable con todos sus puntos intermedios
          const id = `wire_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
          this.addWire(id, this.activeWire.from.nodeId, pin.nodeId, this.currentColor, this.activeWire.points);
          this.cancelDraft();
          this.selectWire(id);
        } else if (!pin) {
          // Clic en el vacío antes de llegar a un pin: agregar punto de anclaje intermedio
          const snapPt = { x: Math.round(pt.x / 7) * 7, y: Math.round(pt.y / 7) * 7 };
          this.activeWire.points.push(snapPt);
          this._updateDraftPreview(pt.x, pt.y);
        }
        return;
      }

      // Si no hay cable activo y hacemos clic en un pin: iniciar trazado
      if (pin) {
        this.selectWire(null);
        this._startDraft(pin);
      } else if (e.target.dataset.bg) {
        this.selectWire(null);
      }
    });

    this.workspace.svg.addEventListener('pointermove', (e) => {
      const pt = this.workspace.clientToSvg(e.clientX, e.clientY);

      // 1. Arrastrando manija de un cable existente
      if (this.draggingHandle) {
        const { wireId, pointIndex } = this.draggingHandle;
        const wire = this.graph.wires.get(wireId);
        if (wire && wire.points[pointIndex]) {
          wire.points[pointIndex] = {
            x: Math.round(pt.x / 7) * 7,
            y: Math.round(pt.y / 7) * 7
          };
          this._redrawWire(wireId);
        }
        return;
      }

      // 2. Previsualizando cable nuevo en construcción
      if (this.activeWire) {
        const nearest = this.workspace.findNearestPin(pt.x, pt.y, 11);
        const targetX = nearest ? nearest.x : pt.x;
        const targetY = nearest ? nearest.y : pt.y;
        this._updateDraftPreview(targetX, targetY);
      }
    });

    window.addEventListener('pointerup', () => {
      if (this.draggingHandle) {
        this.draggingHandle = null;
        bus.emit('circuit:changed');
      }
    });

    window.addEventListener('keydown', (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      if (e.key === 'Escape') this.cancelDraft();
      if ((e.key === 'Delete' || e.key === 'Backspace') && this.selectedWireId) {
        this.deleteSelected();
      }
    });
  }

  _startDraft(pin) {
    const g = document.createElementNS(this.workspace.ns, 'g');
    g.style.pointerEvents = 'none';

    const path = document.createElementNS(this.workspace.ns, 'path');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', this.currentColor);
    path.setAttribute('stroke-width', '3.5');
    path.setAttribute('stroke-linecap', 'round');
    path.setAttribute('stroke-linejoin', 'round');
    path.setAttribute('stroke-dasharray', '6 4');
    g.appendChild(path);

    const knots = document.createElementNS(this.workspace.ns, 'g');
    g.appendChild(knots);

    this.workspace.layers.overlay.appendChild(g);
    this.activeWire = { from: pin, points: [], groupEl: g, previewEl: path, knotsEl: knots };
    bus.emit('wire:draftStarted');
  }

  _updateDraftPreview(cursorX, cursorY) {
    if (!this.activeWire) return;
    const { from, points, previewEl, knotsEl } = this.activeWire;
    const allPts = [{ x: from.x, y: from.y }, ...points, { x: cursorX, y: cursorY }];
    previewEl.setAttribute('d', this._buildPathFromPoints(allPts));

    knotsEl.innerHTML = points
      .map((p) => `<circle cx="${p.x}" cy="${p.y}" r="4.5" fill="#ffffff" stroke="${this.currentColor}" stroke-width="2" />`)
      .join('');
  }

  cancelDraft() {
    if (this.activeWire) {
      this.activeWire.groupEl.remove();
      this.activeWire = null;
      bus.emit('wire:draftEnded');
    }
  }

  addWire(id, fromNode, toNode, color = '#ef4444', points = []) {
    const p1 = this.workspace.pinCoordinates.get(fromNode);
    const p2 = this.workspace.pinCoordinates.get(toNode);
    if (!p1 || !p2) return;

    this.graph.addWire(id, fromNode, toNode, color, points);

    const g = document.createElementNS(this.workspace.ns, 'g');
    g.dataset.wireId = id;
    g.style.cursor = 'pointer';

    const d = this._buildPathFromPoints([p1, ...points, p2]);
    g.innerHTML = `
      <path class="wire-hit" d="${d}" fill="none" stroke="transparent" stroke-width="14" stroke-linecap="round" stroke-linejoin="round" />
      <path class="wire-shadow" d="${d}" fill="none" stroke="rgba(0,0,0,0.4)" stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round" transform="translate(0,2)" />
      <path class="wire-main" d="${d}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" />
      <circle class="wire-tip" cx="${p1.x}" cy="${p1.y}" r="4.5" fill="${color}" stroke="#0f172a" stroke-width="1.5" />
      <circle class="wire-tip" cx="${p2.x}" cy="${p2.y}" r="4.5" fill="${color}" stroke="#0f172a" stroke-width="1.5" />
    `;

    // Clic izquierdo: seleccionar | Clic derecho: eliminar cable
    g.addEventListener('pointerdown', (e) => {
      if (e.target.dataset.handleIdx !== undefined) return;
      if (e.button === 0) {
        e.stopPropagation();
        this.selectWire(id);
      } else if (e.button === 2) {
        e.preventDefault();
        e.stopPropagation();
        this.removeWire(id);
      }
    });

    // Doble clic sobre el cable: insertar nuevo punto de anclaje en el segmento más cercano
    g.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      const pt = this.workspace.clientToSvg(e.clientX, e.clientY);
      const snapPt = { x: Math.round(pt.x / 7) * 7, y: Math.round(pt.y / 7) * 7 };
      this._insertPointAtBestSegment(id, snapPt);
    });

    this.workspace.layers.wires.appendChild(g);
    this.wireEls.set(id, g);
  }

  _insertPointAtBestSegment(wireId, newPt) {
    const wire = this.graph.wires.get(wireId);
    if (!wire) return;

    const p1 = this.workspace.pinCoordinates.get(wire.from);
    const p2 = this.workspace.pinCoordinates.get(wire.to);
    if (!p1 || !p2) return;

    const poly = [p1, ...wire.points, p2];
    let bestIdx = 0;
    let bestDist = Infinity;

    for (let i = 0; i < poly.length - 1; i++) {
      const dist = this._distToSegment(newPt, poly[i], poly[i + 1]);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }

    wire.points.splice(bestIdx, 0, newPt);
    this.selectWire(wireId);
    this._redrawWire(wireId);
    bus.emit('circuit:changed');
  }

  _renderHandles(wireId) {
    const wire = this.graph.wires.get(wireId);
    const g = this.wireEls.get(wireId);
    if (!wire || !g) return;

    g.querySelector('.wire-handles')?.remove();
    const handlesGroup = document.createElementNS(this.workspace.ns, 'g');
    handlesGroup.setAttribute('class', 'wire-handles');

    wire.points.forEach((pt, idx) => {
      const circle = document.createElementNS(this.workspace.ns, 'circle');
      circle.setAttribute('cx', pt.x);
      circle.setAttribute('cy', pt.y);
      circle.setAttribute('r', '5.5');
      circle.setAttribute('fill', '#ffffff');
      circle.setAttribute('stroke', '#0284c7');
      circle.setAttribute('stroke-width', '2.5');
      circle.dataset.handleIdx = String(idx);
      circle.style.cursor = 'move';

      circle.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        if (e.button === 0) {
          this.draggingHandle = { wireId, pointIndex: idx };
        } else if (e.button === 2) {
          // Clic derecho en el nodo: eliminar solo este punto de anclaje
          e.preventDefault();
          wire.points.splice(idx, 1);
          this._redrawWire(wireId);
          bus.emit('circuit:changed');
        }
      });

      handlesGroup.appendChild(circle);
    });

    g.appendChild(handlesGroup);
  }

  _redrawWire(id) {
    const wire = this.graph.wires.get(id);
    const el = this.wireEls.get(id);
    if (!wire || !el) return;

    const p1 = this.workspace.pinCoordinates.get(wire.from);
    const p2 = this.workspace.pinCoordinates.get(wire.to);
    if (!p1 || !p2) return;

    const d = this._buildPathFromPoints([p1, ...wire.points, p2]);
    el.querySelector('.wire-hit')?.setAttribute('d', d);
    el.querySelector('.wire-shadow')?.setAttribute('d', d);
    el.querySelector('.wire-main')?.setAttribute('d', d);

    const tips = el.querySelectorAll('.wire-tip');
    if (tips[0]) { tips[0].setAttribute('cx', p1.x); tips[0].setAttribute('cy', p1.y); }
    if (tips[1]) { tips[1].setAttribute('cx', p2.x); tips[1].setAttribute('cy', p2.y); }

    if (this.selectedWireId === id) {
      this._renderHandles(id);
    }
  }

  removeWire(id) {
    this.graph.removeWire(id);
    const el = this.wireEls.get(id);
    if (el) {
      el.remove();
      this.wireEls.delete(id);
    }
    if (this.selectedWireId === id) this.selectedWireId = null;
  }

  clearAll() {
    for (const id of [...this.wireEls.keys()]) {
      this.removeWire(id);
    }
  }

  updateWiresForPrefix(prefix) {
    for (const [id, wire] of this.graph.wires.entries()) {
      if (wire.from.startsWith(prefix) || wire.to.startsWith(prefix)) {
        this._redrawWire(id);
      }
    }
  }

  // Genera una curva suave cuando no hay puntos intermedios, o una polilínea con esquinas suavizadas cuando hay waypoints
  _buildPathFromPoints(pts) {
    if (pts.length === 2) {
      const [p1, p2] = pts;
      const sag = Math.min(85, Math.hypot(p2.x - p1.x, p2.y - p1.y) * 0.28 + 20);
      return `M ${p1.x} ${p1.y} C ${p1.x} ${p1.y + sag}, ${p2.x} ${p2.y + sag}, ${p2.x} ${p2.y}`;
    }

    let d = `M ${pts[0].x} ${pts[0].y}`;
    const radius = 12;

    for (let i = 1; i < pts.length - 1; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const next = pts[i + 1];

      const v1x = prev.x - curr.x;
      const v1y = prev.y - curr.y;
      const len1 = Math.hypot(v1x, v1y);

      const v2x = next.x - curr.x;
      const v2y = next.y - curr.y;
      const len2 = Math.hypot(v2x, v2y);

      const r = Math.min(radius, len1 * 0.4, len2 * 0.4);
      if (r < 2) {
        d += ` L ${curr.x} ${curr.y}`;
        continue;
      }

      const startX = curr.x + (v1x / len1) * r;
      const startY = curr.y + (v1y / len1) * r;
      const endX = curr.x + (v2x / len2) * r;
      const endY = curr.y + (v2y / len2) * r;

      d += ` L ${startX} ${startY} Q ${curr.x} ${curr.y}, ${endX} ${endY}`;
    }

    const last = pts[pts.length - 1];
    d += ` L ${last.x} ${last.y}`;
    return d;
  }

  _distToSegment(p, v, w) {
    const l2 = (v.x - w.x) ** 2 + (v.y - w.y) ** 2;
    if (l2 === 0) return Math.hypot(p.x - v.x, p.y - v.y);
    let t = ((p.x - v.x) * (w.x - v.x) + (p.y - v.y) * (w.y - v.y)) / l2;
    t = Math.max(0, Math.min(1, t));
    return Math.hypot(p.x - (v.x + t * (w.x - v.x)), p.y - (v.y + t * (w.y - v.y)));
  }
}