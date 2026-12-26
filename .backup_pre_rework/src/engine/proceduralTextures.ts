import * as THREE from 'three';

export interface ProceduralTextureSet {
  terrainBump: THREE.CanvasTexture;
  woodAlbedo: THREE.CanvasTexture;
  woodBump: THREE.CanvasTexture;
  thatchAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  softPuff: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  // 1. Subtle terrain micro-grain bump map (linear)
  const [tbCanvas, tbCtx] = makeCanvas(256);
  tbCtx.fillStyle = '#808080';
  tbCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4200; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 100 + Math.floor(Math.random() * 60);
    const r = 1 + Math.random() * 2.5;
    tbCtx.fillStyle = `rgb(${v},${v},${v})`;
    tbCtx.fillRect(x, y, r, r);
  }
  const terrainBump = new THREE.CanvasTexture(tbCanvas);
  terrainBump.wrapS = THREE.RepeatWrapping;
  terrainBump.wrapT = THREE.RepeatWrapping;
  terrainBump.repeat.set(18, 18);
  terrainBump.anisotropy = Math.min(4, maxAnisotropy);

  // 2. Weathered tropical timber albedo + bump
  const [waCanvas, waCtx] = makeCanvas(256);
  const [wbCanvas, wbCtx] = makeCanvas(256);
  waCtx.fillStyle = '#7e5534';
  waCtx.fillRect(0, 0, 256, 256);
  wbCtx.fillStyle = '#787878';
  wbCtx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 32) {
    const tone = 115 + Math.floor(Math.random() * 22);
    waCtx.fillStyle = `rgb(${tone}, ${Math.floor(tone * 0.67)}, ${Math.floor(tone * 0.42)})`;
    waCtx.fillRect(0, y, 256, 30);
    waCtx.fillStyle = 'rgba(42, 24, 12, 0.55)';
    waCtx.fillRect(0, y + 30, 256, 2);

    wbCtx.fillStyle = '#383838';
    wbCtx.fillRect(0, y + 30, 256, 2);

    for (let s = 0; s < 14; s++) {
      const sy = y + Math.random() * 28;
      waCtx.fillStyle = Math.random() > 0.5 ? 'rgba(55,34,18,0.22)' : 'rgba(170,125,82,0.18)';
      waCtx.fillRect(0, sy, 256, 1 + Math.random() * 1.5);
      wbCtx.fillStyle = Math.random() > 0.5 ? '#666' : '#969696';
      wbCtx.fillRect(0, sy, 256, 1);
    }
  }
  const woodAlbedo = new THREE.CanvasTexture(waCanvas);
  woodAlbedo.colorSpace = THREE.SRGBColorSpace;
  woodAlbedo.wrapS = THREE.RepeatWrapping;
  woodAlbedo.wrapT = THREE.RepeatWrapping;
  woodAlbedo.anisotropy = Math.min(4, maxAnisotropy);

  const woodBump = new THREE.CanvasTexture(wbCanvas);
  woodBump.wrapS = THREE.RepeatWrapping;
  woodBump.wrapT = THREE.RepeatWrapping;
  woodBump.anisotropy = Math.min(4, maxAnisotropy);

  // 3. Palm thatch albedo
  const [thCanvas, thCtx] = makeCanvas(256);
  thCtx.fillStyle = '#8b7a3f';
  thCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 650; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const len = 18 + Math.random() * 34;
    const hue = Math.random() > 0.45 ? 'rgba(164, 146, 72, 0.55)' : 'rgba(104, 92, 42, 0.55)';
    thCtx.strokeStyle = hue;
    thCtx.lineWidth = 2 + Math.random() * 2;
    thCtx.beginPath();
    thCtx.moveTo(x, y);
    thCtx.lineTo(x + (Math.random() - 0.5) * 14, y + len);
    thCtx.stroke();
  }
  const thatchAlbedo = new THREE.CanvasTexture(thCanvas);
  thatchAlbedo.colorSpace = THREE.SRGBColorSpace;
  thatchAlbedo.wrapS = THREE.RepeatWrapping;
  thatchAlbedo.wrapT = THREE.RepeatWrapping;
  thatchAlbedo.anisotropy = Math.min(4, maxAnisotropy);

  // 4. Soft radial contact shadow
  const [csCanvas, csCtx] = makeCanvas(128);
  const grad = csCtx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 18, 16, 0.58)');
  grad.addColorStop(0.55, 'rgba(12, 18, 16, 0.25)');
  grad.addColorStop(1, 'rgba(12, 18, 16, 0)');
  csCtx.fillStyle = grad;
  csCtx.fillRect(0, 0, 128, 128);
  const contactShadow = new THREE.CanvasTexture(csCanvas);

  // 5. Soft smoke/spray/ember puff
  const [pfCanvas, pfCtx] = makeCanvas(64);
  const pGrad = pfCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  pGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  pGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0.45)');
  pGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  pfCtx.fillStyle = pGrad;
  pfCtx.fillRect(0, 0, 64, 64);
  const softPuff = new THREE.CanvasTexture(pfCanvas);
  softPuff.colorSpace = THREE.SRGBColorSpace;

  return {
    terrainBump,
    woodAlbedo,
    woodBump,
    thatchAlbedo,
    contactShadow,
    softPuff,
    dispose: () => {
      terrainBump.dispose();
      woodAlbedo.dispose();
      woodBump.dispose();
      thatchAlbedo.dispose();
      contactShadow.dispose();
      softPuff.dispose();
    },
  };
}
