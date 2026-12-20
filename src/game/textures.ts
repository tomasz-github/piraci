import * as THREE from 'three';
import type { MapTheme, ShipEmblem } from '../../shared/gameTypes';

let maxAnisotropy = 4;

export function setTextureMaxAnisotropy(val: number) {
  maxAnisotropy = Math.max(1, val);
}

function finalizeColorTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.needsUpdate = true;
  return tex;
}

export function createWoodDeckTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#9c6639';
  ctx.fillRect(0, 0, 256, 256);

  const plankH = 32;
  for (let y = 0; y < 256; y += plankH) {
    const shade = (Math.sin(y * 1.7) * 0.5 + 0.5) * 18 - 9;
    ctx.fillStyle = `rgb(${156 + shade}, ${102 + shade * 0.7}, ${58 + shade * 0.5})`;
    ctx.fillRect(0, y, 256, plankH - 2);
    // Plank seam
    ctx.fillStyle = '#5c381c';
    ctx.fillRect(0, y + plankH - 2, 256, 2);
    // Subtle wood grain lines
    ctx.strokeStyle = 'rgba(70,38,16,0.22)';
    ctx.lineWidth = 1;
    for (let g = 0; g < 4; g++) {
      ctx.beginPath();
      const gy = y + 5 + g * 6;
      ctx.moveTo(0, gy);
      ctx.bezierCurveTo(85, gy + (g % 2 ? 2 : -2), 170, gy + (g % 2 ? -2 : 2), 256, gy);
      ctx.stroke();
    }
    // Nail dots
    const joint = ((y / plankH) * 97) % 220 + 18;
    ctx.fillStyle = '#472a13';
    ctx.fillRect(joint, y + 6, 3, 3);
    ctx.fillRect(joint, y + 20, 3, 3);
  }
  return finalizeColorTex(c, 2, 2);
}

export function createStoneWallTexture(theme: MapTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = theme === 'greek' ? '#f5f2ea' : theme === 'medieval' ? '#8c9096' : '#c8a97e';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  if (theme === 'greek') {
    // Subtle stucco micro texture
    for (let i = 0; i < 650; i++) {
      const x = (i * 73) % 256;
      const y = (i * 137) % 256;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(215, 210, 198, 0.35)' : 'rgba(255, 255, 255, 0.45)';
      ctx.fillRect(x, y, 4, 4);
    }
  } else {
    // Ashlar stone blocks
    const bh = 32;
    const bw = 64;
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col < 5; col++) {
        const x = col * bw + offset;
        const y = row * bh;
        const delta = ((row * 17 + col * 31) % 20) - 10;
        if (theme === 'medieval') {
          ctx.fillStyle = `rgb(${132 + delta}, ${136 + delta}, ${142 + delta})`;
        } else {
          ctx.fillStyle = `rgb(${194 + delta}, ${160 + delta}, ${118 + delta})`;
        }
        ctx.fillRect(x + 2, y + 2, bw - 4, bh - 4);
        ctx.strokeStyle = 'rgba(40,42,48,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 1, y + 1, bw - 2, bh - 2);
      }
    }
  }
  return finalizeColorTex(c, 2, 2);
}

export function createRoofTexture(colorHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 128, 128);

  for (let y = 0; y < 128; y += 16) {
    for (let x = 0; x < 128; x += 24) {
      const ox = (y / 16) % 2 === 0 ? 0 : 12;
      ctx.strokeStyle = 'rgba(0,0,0,0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + ox + 12, y + 8, 11, 0, Math.PI, false);
      ctx.stroke();
    }
  }
  return finalizeColorTex(c, 2, 2);
}

export function createSailTexture(colorHex: string, accentHex: string, emblem: ShipEmblem): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  // Warm stitched sail canvas
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 256);

  // Horizontal bold pirate stripes at top & bottom
  ctx.fillStyle = colorHex;
  ctx.fillRect(0, 0, 256, 46);
  ctx.fillRect(0, 210, 256, 46);

  // Subtle vertical cloth seams
  ctx.strokeStyle = 'rgba(100, 80, 55, 0.16)';
  ctx.lineWidth = 2;
  for (let x = 32; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Central Emblem
  ctx.save();
  ctx.translate(128, 128);
  ctx.fillStyle = colorHex;
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (emblem === 'anchor') {
    ctx.beginPath();
    ctx.arc(0, -34, 11, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(0, 36);
    ctx.moveTo(-24, -8);
    ctx.lineTo(24, -8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 12, 28, 0.25, Math.PI - 0.25, false);
    ctx.stroke();
  } else if (emblem === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 44 : 20;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'crown') {
    ctx.beginPath();
    ctx.moveTo(-40, 26);
    ctx.lineTo(-42, -24);
    ctx.lineTo(-16, 2);
    ctx.lineTo(0, -34);
    ctx.lineTo(16, 2);
    ctx.lineTo(42, -24);
    ctx.lineTo(40, 26);
    ctx.closePath();
    ctx.fill();
  } else if (emblem === 'wave') {
    for (let row = -1; row <= 1; row++) {
      ctx.beginPath();
      const oy = row * 22;
      ctx.moveTo(-42, oy);
      ctx.quadraticCurveTo(-21, oy - 18, 0, oy);
      ctx.quadraticCurveTo(21, oy + 18, 42, oy);
      ctx.stroke();
    }
  } else if (emblem === 'sun') {
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 32, Math.sin(a) * 32);
      ctx.lineTo(Math.cos(a) * 46, Math.sin(a) * 46);
      ctx.stroke();
    }
  } else {
    // compass rose
    ctx.beginPath();
    ctx.arc(0, 0, 38, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -44);
    ctx.lineTo(12, 0);
    ctx.lineTo(0, 44);
    ctx.lineTo(-12, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
  return finalizeColorTex(c);
}

export function createNameplateTexture(name: string, colorHex: string, visited: number, total: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 72;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 72);

  // Clean high-contrast maritime plate
  ctx.fillStyle = 'rgba(11, 29, 46, 0.88)';
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 54, 14);
  ctx.fill();

  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(12, 8, 232, 54, 14);
  ctx.stroke();

  // Player color dot
  ctx.fillStyle = colorHex;
  ctx.beginPath();
  ctx.arc(38, 35, 10, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "DM Sans", sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  const shortName = name.length > 11 ? `${name.slice(0, 10)}…` : name;
  ctx.fillText(shortName, 58, 35);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${visited}/${total}`, 230, 36);

  return finalizeColorTex(c);
}

export function createPortBadgeTexture(index: number, visited: boolean, isTarget: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 128, 128);

  const bg = visited ? '#10b981' : isTarget ? '#f59e0b' : '#0f2942';
  const stroke = visited ? '#d1fae5' : isTarget ? '#fef3c7' : '#fde68a';

  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = stroke;
  ctx.lineWidth = 8;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if (visited) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(42, 65);
    ctx.lineTo(58, 82);
    ctx.lineTo(88, 46);
    ctx.stroke();
  } else {
    ctx.font = 'bold 48px "Bricolage Grotesque", sans-serif';
    ctx.fillText(String(index), 64, 67);
  }
  return finalizeColorTex(c);
}

export function createSandGrassTexture(theme: MapTheme): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const base = theme === 'tropical' ? '#4ca358' : theme === 'medieval' ? '#587846' : '#8fa05c';
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 900; i++) {
    const x = (i * 53) % 256;
    const y = (i * 97) % 256;
    const r = 3 + (i % 5);
    ctx.fillStyle =
      i % 3 === 0
        ? 'rgba(255,255,255,0.08)'
        : i % 3 === 1
          ? 'rgba(20,45,15,0.09)'
          : 'rgba(180,210,120,0.08)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeColorTex(c, 2, 2);
}

export function createFoamRingTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  const grad = ctx.createRadialGradient(128, 128, 72, 128, 128, 124);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(0.45, 'rgba(230,250,255,0.58)');
  grad.addColorStop(0.68, 'rgba(255,255,255,0.88)');
  grad.addColorStop(0.85, 'rgba(200,242,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();

  return finalizeColorTex(c);
}

export function createWhirlpoolTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  ctx.translate(128, 128);
  const bg = ctx.createRadialGradient(0, 0, 8, 0, 0, 120);
  bg.addColorStop(0, 'rgba(6, 36, 72, 0.85)');
  bg.addColorStop(0.45, 'rgba(14, 96, 148, 0.55)');
  bg.addColorStop(0.85, 'rgba(186, 238, 255, 0.25)');
  bg.addColorStop(1, 'rgba(186, 238, 255, 0)');
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI * 2);
  ctx.fill();

  // Spiral foam arms
  for (let arm = 0; arm < 5; arm++) {
    ctx.save();
    ctx.rotate((arm * Math.PI * 2) / 5);
    ctx.strokeStyle = 'rgba(235, 250, 255, 0.78)';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let t = 0; t <= 1; t += 0.04) {
      const r = 14 + t * 98;
      const a = t * 2.8;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (t === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
  return finalizeColorTex(c);
}

export function createSoftCircleTexture(colorRgba = 'rgba(255,255,255,0.85)'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, colorRgba);
  grad.addColorStop(0.55, colorRgba.replace(/[\d.]+\)$/, '0.4)'));
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(32, 32, 30, 0, Math.PI * 2);
  ctx.fill();
  return finalizeColorTex(c);
}

export function createCompassRoseTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);
  ctx.translate(256, 256);

  // Subtle nautical rings
  ctx.strokeStyle = 'rgba(255, 248, 220, 0.24)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 215, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 198, 0, Math.PI * 2);
  ctx.stroke();

  // Degree ticks
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI * 2) / 36;
    const major = i % 3 === 0;
    const r0 = major ? 186 : 194;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * 212, Math.sin(a) * 212);
    ctx.strokeStyle = major ? 'rgba(255, 232, 175, 0.34)' : 'rgba(255, 248, 220, 0.16)';
    ctx.lineWidth = major ? 3 : 1.5;
    ctx.stroke();
  }

  // Intercardinal points
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2);
    ctx.fillStyle = 'rgba(255, 248, 220, 0.18)';
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(22, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(245, 208, 120, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, -142);
    ctx.lineTo(-22, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Cardinal points
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI) / 2);
    ctx.fillStyle = i === 0 ? 'rgba(251, 191, 36, 0.42)' : 'rgba(255, 248, 220, 0.28)';
    ctx.beginPath();
    ctx.moveTo(0, -184);
    ctx.lineTo(26, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.moveTo(0, -184);
    ctx.lineTo(-26, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Cardinal letters N / E / S / W (Polish: N / E / S / W kept universal nautical)
  ctx.fillStyle = 'rgba(255, 240, 190, 0.46)';
  ctx.font = 'bold 34px "Bricolage Grotesque", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('N', 0, -234);
  ctx.fillText('S', 0, 234);
  ctx.fillText('E', 234, 0);
  ctx.fillText('W', -234, 0);

  return finalizeColorTex(c);
}

export function createLeadedWindowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 36);
  grad.addColorStop(0, '#fff5b8');
  grad.addColorStop(1, '#e59a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  ctx.strokeStyle = '#3b2412';
  ctx.lineWidth = 5;
  ctx.strokeRect(2, 2, 60, 60);
  ctx.beginPath();
  ctx.moveTo(32, 0);
  ctx.lineTo(32, 64);
  ctx.moveTo(0, 32);
  ctx.lineTo(64, 32);
  ctx.stroke();
  return finalizeColorTex(c);
}

