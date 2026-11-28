import * as THREE from 'three';

// shader source keeps its lines as written.
/* eslint-disable hard/max-len, @stylistic/max-len */
import { vmat } from './geometry';
import { UT } from './stage';
import { canvasTex } from './texture';

// leaf cards: each crop's real leaf outline is cut from a texture (alpha-tested), the way SeedThree does foliage
export const LEAF_SHAPE: Record<string, any> = {
  tomato: 'serrated',
  potato: 'serrated',
  strawberry: 'serrated',
  raspberry: 'serrated',
  lettuce: 'ruffled',
  spinach: 'ovate',
  chard: 'ruffled',
  cabbage: 'lobed',
  kale: 'curly',
  broccoli: 'lobed',
  brussels: 'lobed',
  kohlrabi: 'lobed',
  turnip: 'lobed',
  radish: 'lobed',
  arugula: 'lobed',
  squash: 'palmate',
  zucchini: 'palmate',
  pumpkin: 'palmate',
  cucumber: 'palmate',
  melon: 'palmate',
  watermelon: 'palmate',
  carrot: 'pinnate',
  dill: 'pinnate',
  fennel: 'pinnate',
  parsley: 'pinnate',
  cilantro: 'pinnate',
  marigold: 'pinnate',
  yarrow: 'pinnate',
  cosmos: 'pinnate',
  corn: 'strap',
  onion: 'strap',
  leek: 'strap',
  garlic: 'strap',
  chives: 'strap',
  sunflower: 'heart',
  bean: 'heart',
  bushbean: 'heart',
  pea: 'ovate',
  nasturtium: 'round',
  vallis: 'strap',
  hairgrass: 'strap',
  sag: 'strap',
  moss: 'pinnate',
  hornwort: 'pinnate',
  cabomba: 'pinnate',
};
const leafTexCache: Record<string, any> = {};
function leafTexture(shape: string): any {
  if (leafTexCache[shape]) return leafTexCache[shape];
  const W: number = 128,
    H: number = 256;
  const t: THREE.CanvasTexture = canvasTex(W, H, (x: any) => {
    x.clearRect(0, 0, W, H);
    const cx: number = W / 2;
    x.fillStyle = '#e6e6e6';
    x.beginPath();
    const outline = (fw: any): void => {
      x.moveTo(cx, H);
      for (let i: number = 0; i <= 40; i++) {
        const v: number = i / 40,
          y: number = H - v * H;
        x.lineTo(cx + fw(v) * W * 0.5, y);
      }
      for (let i: number = 40; i >= 0; i--) {
        const v: number = i / 40,
          y: number = H - v * H;
        x.lineTo(cx - fw(v) * W * 0.5, y);
      }
    };
    const ovate = (v: any): number => Math.sin(Math.PI * Math.pow(v, 0.7)) * 0.96;
    if (shape === 'palmate') {
      x.moveTo(cx, H);
      const lobes: number = 5;
      for (let k: number = 0; k < lobes; k++) {
        const a: number = -Math.PI / 2 + (k - (lobes - 1) / 2) * 0.62;
        const r1: number = H * (k === 2 ? 0.98 : k === 1 || k === 3 ? 0.86 : 0.62);
        const ax: number = cx + Math.cos(a) * r1 * 0.62,
          ay: number = H + Math.sin(a) * r1;
        const am: number = a - 0.3,
          ap: number = a + 0.3;
        x.lineTo(cx + Math.cos(am) * r1 * 0.42, H + Math.sin(am) * r1 * 0.62);
        x.lineTo(ax, ay);
        x.lineTo(cx + Math.cos(ap) * r1 * 0.42, H + Math.sin(ap) * r1 * 0.62);
      }
      x.lineTo(cx, H);
    } else if (shape === 'pinnate') {
      x.fillStyle = 'rgba(0,0,0,0)';
    } else if (shape === 'strap')
      outline((v: any) => (v < 0.85 ? 0.92 : 0.92 * (1 - (v - 0.85) / 0.15) * 1.0));
    else if (shape === 'serrated')
      outline((v: any) => ovate(v) * (0.86 + 0.14 * Math.abs(Math.sin(v * 44))));
    else if (shape === 'ruffled')
      outline(
        (v: number) =>
          Math.min(1, Math.sin(Math.PI * Math.pow(v, 0.55)) * 1.05) *
          (0.88 + 0.12 * Math.sin(v * 70)),
      );
    else if (shape === 'lobed')
      outline(
        (v: number) => Math.sin(Math.PI * Math.pow(v, 0.6)) * (0.78 + 0.22 * Math.abs(Math.sin(v * 16))),
      );
    else if (shape === 'curly')
      outline(
        (v: number) =>
          Math.sin(Math.PI * Math.pow(v, 0.6)) *
          (0.7 + 0.3 * Math.abs(Math.sin(v * 38))) *
          (0.9 + 0.1 * Math.sin(v * 90)),
      );
    else if (shape === 'heart') outline((v: any) => Math.sin(Math.PI * Math.pow(v, 0.45)) * 0.98);
    else if (shape === 'round')
      outline((v: any) => Math.sqrt(Math.max(0, 1 - Math.pow(2 * v - 1, 2))) * 0.98);
    else outline(ovate);
    x.fill();
    if (shape === 'pinnate') {
      x.strokeStyle = '#e6e6e6';
      x.lineWidth = 5;
      x.beginPath();
      x.moveTo(cx, H);
      x.lineTo(cx, 0);
      x.stroke();
      for (let i: number = 1; i < 14; i++) {
        const y: number = H - (i * H) / 14.5,
          len: number = W * 0.46 * Math.sin(Math.PI * (i / 14));
        [1, -1].forEach(sg => {
          x.lineWidth = 7 - i * 0.3;
          x.beginPath();
          x.moveTo(cx, y + 6);
          x.quadraticCurveTo(cx + sg * len * 0.5, y - 4, cx + sg * len, y - 14);
          x.stroke();
          for (let k: number = 1; k < 4; k++) {
            const fx: number = cx + (sg * len * k) / 4,
              fy: number = y + 6 - k * 5;
            x.lineWidth = 3;
            x.beginPath();
            x.moveTo(fx, fy);
            x.lineTo(fx + sg * 6, fy - 12);
            x.stroke();
          }
        });
      }
    }
    // veins: pale midrib and laterals, darker rim
    x.globalCompositeOperation = 'source-atop';
    const g: any = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(40,50,20,0.35)');
    g.addColorStop(0.18, 'rgba(0,0,0,0)');
    g.addColorStop(0.82, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(40,50,20,0.35)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,235,0.9)';
    x.lineWidth = shape === 'strap' ? 2 : 4;
    x.beginPath();
    x.moveTo(cx, H);
    x.lineTo(cx, 0);
    x.stroke();
    if (shape !== 'strap' && shape !== 'pinnate') {
      x.lineWidth = 2;
      x.strokeStyle = 'rgba(255,255,230,0.6)';
      for (let i: number = 1; i < 11; i++) {
        const y: number = H - (i * H) / 11;
        [1, -1].forEach(sg => {
          x.beginPath();
          x.moveTo(cx, y);
          x.quadraticCurveTo(cx + sg * W * 0.2, y - H * 0.03, cx + sg * W * 0.45, y - H * 0.08);
          x.stroke();
        });
      }
    }
    x.globalCompositeOperation = 'source-over';
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  return (leafTexCache[shape] = t);
}
// foliage: two-level wind sway (whole-plant bend plus leaf flutter, phase from the plant's position), light through the backs of leaves, vein detail
export function foliageMat(
  h: any,
  { amp = 0.03, freq = 1.3, bias = 0, flutter = 1, veins = true, shape = 'ovate', ...opts }: any = {},
): THREE.MeshStandardMaterial {
  const m: THREE.MeshStandardMaterial = vmat({ ...opts, ...(veins ? { map: leafTexture(shape) } : {}) });
  const H: number = Math.max(0.05, h);
  m.onBeforeCompile = (sh): void => {
    sh.uniforms.uT = UT;
    sh.uniforms.uSw = { value: new THREE.Vector4(H, amp, freq, bias) };
    sh.uniforms.uFl = { value: 0.006 * flutter * H };
    sh.vertexShader =
      'uniform float uT;\nuniform vec4 uSw;\nuniform float uFl;\nattribute float aLeaf;\nvarying float vLeaf;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vLeaf=aLeaf; float swH=clamp(position.y/uSw.x,0.0,1.6); float swW=swH*swH; float swP=modelMatrix[3][0]*0.37+modelMatrix[3][2]*0.21;
      float swM=sin(uT*uSw.z+swP)+0.4*sin(uT*uSw.z*2.1+swP*1.7);
      transformed.x+=(swM*uSw.y+uSw.w)*swW; transformed.z+=0.6*cos(uT*uSw.z*0.8+swP)*uSw.y*swW;
      transformed+=normal*sin(uT*uSw.z*5.5+swP+position.y*9.0)*uFl*swW;`,
      );
    sh.fragmentShader =
      'varying float vLeaf;\n' +
      sh.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          'vec3 normal=normalize(vNormal); if(vLeaf<=0.0){ normal*=(float(gl_FrontFacing)*2.0-1.0); } vec3 geometryNormal=normal;',
        )
        .replace(
          '#include <map_fragment>',
          `#ifdef USE_MAP
        vec4 texelColor=texture2D(map,vUv); if(vLeaf>0.01){ if(texelColor.a<0.45) discard; texelColor=mapTexelToLinear(texelColor); diffuseColor.rgb*=texelColor.rgb; }
      #endif`,
        )
        .replace(
          '#include <output_fragment>',
          `float lf=max(vLeaf,0.0);
      #if NUM_DIR_LIGHTS > 0
        float bl=pow(clamp(dot(-normalize(vViewPosition),directionalLights[0].direction),0.0,1.0),3.0); outgoingLight+=diffuseColor.rgb*vec3(0.42,0.62,0.24)*directionalLights[0].color*(bl*0.9+0.1)*lf*0.7;
      #endif
      outgoingLight+=diffuseColor.rgb*vec3(0.3,0.42,0.12)*(gl_FrontFacing?0.03:0.14);
      #include <output_fragment>`,
        );
  };
  // the sway numbers are uniforms, so every plant shares one program
  m.customProgramCacheKey = (): string => 'fol4';
  return m;
}
