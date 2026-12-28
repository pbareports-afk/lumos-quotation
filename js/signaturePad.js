/**
 * Smooth HTML5 Canvas Signature Pad
 * Works seamlessly on PC (Mouse), Mobile (Touch), and iPad (Apple Pencil / Finger)
 */
export class SignaturePad {
  constructor(canvas, { onChange = () => {} } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange;
    this.drawing = false;
    this.hasStrokes = false;
    this.lastPoint = null;

    this._resize();
    this._bindEvents();
  }

  _resize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.max(window.devicePixelRatio || 1, 1);
    const width = Math.max(rect.width || 360, 260);
    const height = Math.max(rect.height || 150, 130);

    // Save existing drawing before resize
    const prevData = this.hasStrokes ? this.canvas.toDataURL('image/png') : null;

    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.lineCap = 'round';
    this.ctx.lineJoin = 'round';
    this.ctx.lineWidth = 2.2;
    this.ctx.strokeStyle = '#0D1B2A';

    if (prevData) {
      this.fromDataURL(prevData);
    }
  }

  _getPoint(e) {
    const rect = this.canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: clientX - rect.left,
      y: clientY - rect.top
    };
  }

  _bindEvents() {
    const start = (e) => {
      e.preventDefault();
      this.drawing = true;
      this.lastPoint = this._getPoint(e);
      this.ctx.beginPath();
      this.ctx.moveTo(this.lastPoint.x, this.lastPoint.y);
      this.ctx.lineTo(this.lastPoint.x + 0.1, this.lastPoint.y + 0.1);
      this.ctx.stroke();
      this.hasStrokes = true;
    };

    const move = (e) => {
      if (!this.drawing) return;
      e.preventDefault();
      const pt = this._getPoint(e);
      this.ctx.beginPath();
      this.ctx.moveTo(this.lastPoint.x, this.lastPoint.y);
      this.ctx.lineTo(pt.x, pt.y);
      this.ctx.stroke();
      this.lastPoint = pt;
    };

    const end = () => {
      if (!this.drawing) return;
      this.drawing = false;
      this.lastPoint = null;
      this.onChange(this.toDataURL());
    };

    this.canvas.addEventListener('pointerdown', start);
    this.canvas.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    this.canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  clear() {
    const rect = this.canvas.getBoundingClientRect();
    this.ctx.clearRect(0, 0, rect.width || this.canvas.width, rect.height || this.canvas.height);
    this.hasStrokes = false;
    this.onChange('');
  }

  isEmpty() {
    return !this.hasStrokes;
  }

  toDataURL() {
    return this.hasStrokes ? this.canvas.toDataURL('image/png') : '';
  }

  fromDataURL(dataUrl) {
    if (!dataUrl) {
      this.clear();
      return;
    }
    const img = new Image();
    img.onload = () => {
      const rect = this.canvas.getBoundingClientRect();
      this.ctx.clearRect(0, 0, rect.width || 360, rect.height || 150);
      this.ctx.drawImage(img, 0, 0, rect.width || 360, rect.height || 150);
      this.hasStrokes = true;
    };
    img.src = dataUrl;
  }

  refreshSize() {
    this._resize();
  }
}
