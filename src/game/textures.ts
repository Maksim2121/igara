import * as THREE from 'three';

/** Make a THREE.CanvasTexture from a draw callback. */
function makeTexture(size: number, draw: (ctx: CanvasRenderingContext2D, s: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function noise(ctx: CanvasRenderingContext2D, s: number, count: number, alpha: number, dark: boolean) {
  for (let i = 0; i < count; i++) {
    const x = Math.random() * s;
    const y = Math.random() * s;
    const r = Math.random() * 3 + 0.5;
    ctx.fillStyle = dark
      ? `rgba(0,0,0,${Math.random() * alpha})`
      : `rgba(255,255,255,${Math.random() * alpha})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function cracks(ctx: CanvasRenderingContext2D, s: number, count: number, color: string) {
  ctx.strokeStyle = color;
  for (let i = 0; i < count; i++) {
    let x = Math.random() * s;
    let y = Math.random() * s;
    ctx.lineWidth = 0.5 + Math.random() * 1.2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    const segs = 4 + Math.floor(Math.random() * 5);
    for (let j = 0; j < segs; j++) {
      x += (Math.random() - 0.5) * 40;
      y += (Math.random() - 0.5) * 40;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

/** Scorched wasteland ground: dirt with grass patches, dust and cracks. */
export function groundTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const map = makeTexture(512, (ctx, s) => {
    ctx.fillStyle = '#4a3b2a';
    ctx.fillRect(0, 0, s, s);
    // large soft variation blobs
    for (let i = 0; i < 40; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 30 + Math.random() * 80;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const tone = Math.random();
      if (tone < 0.35) {
        g.addColorStop(0, 'rgba(70,90,45,0.55)'); // grass patch
        g.addColorStop(1, 'rgba(70,90,45,0)');
      } else if (tone < 0.6) {
        g.addColorStop(0, 'rgba(120,100,70,0.5)'); // dust
        g.addColorStop(1, 'rgba(120,100,70,0)');
      } else {
        g.addColorStop(0, 'rgba(40,30,22,0.5)'); // scorched
        g.addColorStop(1, 'rgba(40,30,22,0)');
      }
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // grass tufts
    for (let i = 0; i < 700; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.strokeStyle = `rgba(${60 + Math.random() * 40},${90 + Math.random() * 60},40,${0.25 + Math.random() * 0.4})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + (Math.random() - 0.5) * 4, y - 2 - Math.random() * 4);
      ctx.stroke();
    }
    noise(ctx, s, 1500, 0.08, true);
    noise(ctx, s, 900, 0.05, false);
    cracks(ctx, s, 12, 'rgba(25,18,12,0.35)');
  });

  const bump = makeTexture(256, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 4000, 0.25, false);
    noise(ctx, s, 4000, 0.25, true);
    cracks(ctx, s, 14, 'rgba(40,40,40,0.5)');
  });

  return { map, bump };
}

/** Asphalt road with lane marking; tile is a straight road segment. */
export function asphaltTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const map = makeTexture(256, (ctx, s) => {
    ctx.fillStyle = '#2b2b2e';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 2200, 0.09, true);
    noise(ctx, s, 1400, 0.06, false);
    // dust over asphalt
    for (let i = 0; i < 14; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const r = 10 + Math.random() * 30;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(90,80,60,0.25)');
      g.addColorStop(1, 'rgba(90,80,60,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // center dashed line
    ctx.fillStyle = 'rgba(210,190,120,0.85)';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(s / 2 - 3, i * (s / 4) + 8, 6, s / 8 - 12);
    }
    // edge lines
    ctx.fillStyle = 'rgba(180,180,180,0.5)';
    ctx.fillRect(6, 0, 3, s);
    ctx.fillRect(s - 9, 0, 3, s);
  });
  const bump = makeTexture(128, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 2500, 0.2, false);
    noise(ctx, s, 2500, 0.2, true);
  });
  return { map, bump };
}

/** Corrugated metal + wood defense wall. */
export function wallTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const map = makeTexture(256, (ctx, s) => {
    ctx.fillStyle = '#5a4632';
    ctx.fillRect(0, 0, s, s); // wood base
    // wood planks
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = `rgba(${60 + Math.random() * 30},${45 + Math.random() * 25},${28 + Math.random() * 15},1)`;
      ctx.fillRect(0, y, s, 30);
      ctx.strokeStyle = 'rgba(0,0,0,0.4)';
      ctx.lineWidth = 2;
      ctx.strokeRect(0, y, s, 30);
      // wood grain
      for (let i = 0; i < 6; i++) {
        ctx.strokeStyle = `rgba(40,28,16,${0.2 + Math.random() * 0.2})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(0, y + Math.random() * 30);
        ctx.bezierCurveTo(s / 3, y + Math.random() * 30, (s * 2) / 3, y + Math.random() * 30, s, y + Math.random() * 30);
        ctx.stroke();
      }
    }
    // metal patches
    for (let i = 0; i < 5; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      const w = 30 + Math.random() * 50;
      const h = 20 + Math.random() * 30;
      ctx.fillStyle = 'rgba(90,100,110,0.85)';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = 'rgba(50,58,66,0.9)';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);
      // rivets
      ctx.fillStyle = 'rgba(160,170,180,0.7)';
      for (let rx = x + 4; rx < x + w - 2; rx += 10) {
        ctx.fillRect(rx, y + 2, 2, 2);
        ctx.fillRect(rx, y + h - 4, 2, 2);
      }
      // rust streaks
      ctx.fillStyle = 'rgba(140,80,30,0.35)';
      ctx.fillRect(x + Math.random() * w, y + h, 3, 8 + Math.random() * 10);
    }
  });
  const bump = makeTexture(128, (ctx, s) => {
    ctx.fillStyle = '#909090';
    ctx.fillRect(0, 0, s, s);
    for (let y = 0; y < s; y += 32) {
      ctx.fillStyle = '#404040';
      ctx.fillRect(0, y + 30, s, 2);
    }
    noise(ctx, s, 1800, 0.3, false);
  });
  return { map, bump };
}

/** Simple rusty metal for buildings. */
export function metalTexture(base = '#6a7076'): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const map = makeTexture(256, (ctx, s) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 1600, 0.08, true);
    noise(ctx, s, 800, 0.05, false);
    // rust streaks
    for (let i = 0; i < 20; i++) {
      const x = Math.random() * s;
      const y = Math.random() * s;
      ctx.fillStyle = `rgba(150,80,25,${0.15 + Math.random() * 0.25})`;
      ctx.fillRect(x, y, 2 + Math.random() * 4, 8 + Math.random() * 30);
    }
    // panel seams
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(0, (s / 4) * i);
      ctx.lineTo(s, (s / 4) * i);
      ctx.stroke();
    }
  });
  const bump = makeTexture(128, (ctx, s) => {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, s, s);
    for (let i = 1; i < 4; i++) {
      ctx.fillStyle = '#c0c0c0';
      ctx.fillRect(0, (s / 4) * i - 1, s, 2);
    }
    noise(ctx, s, 2000, 0.2, false);
  });
  return { map, bump };
}

/** Glowing window grid for building facades (emissive map). */
export function windowsTexture(): THREE.CanvasTexture {
  return makeTexture(256, (ctx, s) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, s, s);
    const cols = 6;
    const rows = 6;
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        if (Math.random() < 0.55) continue;
        const warm = Math.random() < 0.7;
        ctx.fillStyle = warm ? `rgba(255,${180 + Math.random() * 50},${90 + Math.random() * 60},1)` : `rgba(140,${200 + Math.random() * 40},255,1)`;
        ctx.fillRect(i * (s / cols) + 6, j * (s / rows) + 6, s / cols - 12, s / rows - 14);
      }
    }
  });
}

/** Hazard / hazard-stripe concrete for pads. */
export function concretePadTexture(): { map: THREE.CanvasTexture; bump: THREE.CanvasTexture } {
  const map = makeTexture(256, (ctx, s) => {
    ctx.fillStyle = '#55534e';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 2000, 0.07, true);
    noise(ctx, s, 1200, 0.06, false);
    cracks(ctx, s, 8, 'rgba(30,28,25,0.4)');
    // hazard corner stripes
    ctx.save();
    ctx.translate(s, 0);
    ctx.rotate(Math.PI / 2);
    for (let i = -1; i < 8; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(200,160,30,0.75)' : 'rgba(35,35,35,0.75)';
      ctx.beginPath();
      ctx.moveTo(i * 32, 0);
      ctx.lineTo((i + 1) * 32, 0);
      ctx.lineTo((i + 1) * 32 - 14, 14);
      ctx.lineTo(i * 32 - 14, 14);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  });
  const bump = makeTexture(128, (ctx, s) => {
    ctx.fillStyle = '#8a8a8a';
    ctx.fillRect(0, 0, s, s);
    noise(ctx, s, 2500, 0.22, true);
  });
  return { map, bump };
}
