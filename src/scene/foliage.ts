import * as THREE from 'three';

import { vmat } from './geometry';
import { UT } from './stage';
import { canvasTex } from './texture';

let leafTex: any = null;
const veinTexture = () =>
  leafTex ||
  (leafTex = canvasTex(128, 256, (x: any, W: number, H: number) => {
    x.fillStyle = '#ffffff';
    x.fillRect(0, 0, W, H);
    const g = x.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(60,70,30,0.22)');
    g.addColorStop(0.2, 'rgba(0,0,0,0)');
    g.addColorStop(0.8, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(60,70,30,0.22)');
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.strokeStyle = 'rgba(255,255,225,0.85)';
    x.lineWidth = 4;
    x.beginPath();
    x.moveTo(W / 2, H);
    x.lineTo(W / 2, 0);
    x.stroke();
    x.lineWidth = 2;
    x.strokeStyle = 'rgba(255,255,215,0.55)';
    for (let i = 1; i < 10; i++) {
      const y = H - (i * H) / 10;
      [1, -1].forEach(sg => {
        x.beginPath();
        x.moveTo(W / 2, y);
        x.quadraticCurveTo(
          W / 2 + sg * W * 0.22,
          y - H * 0.04,
          W / 2 + sg * W * 0.46,
          y - H * 0.09,
        );
        x.stroke();
      });
    }
  }));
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
function leafTexture(shape: string) {
  if (leafTexCache[shape]) return leafTexCache[shape];
  const W = 128,
    H = 256;
  const t = canvasTex(W, H, (x: any) => {
    x.clearRect(0, 0, W, H);
    const cx = W / 2;
    x.fillStyle = '#e6e6e6';
    x.beginPath();
    const outline = (fw: any) => {
      x.moveTo(cx, H);
      for (let i = 0; i <= 40; i++) {
        const v = i / 40,
          y = H - v * H;
        x.lineTo(cx + fw(v) * W * 0.5, y);
      }
      for (let i = 40; i >= 0; i--) {
        const v = i / 40,
          y = H - v * H;
        x.lineTo(cx - fw(v) * W * 0.5, y);
      }
    };
    const ovate = (v: any) => Math.sin(Math.PI * Math.pow(v, 0.7)) * 0.96;
    if (shape === 'palmate') {
      x.moveTo(cx, H);
      for (let k = 0; k <= 5; k++) {
        const a = -Math.PI * 0.95 + ((k * Math.PI * 0.95) / 2.5) * 0.95;
      }
      const lobes = 5;
      for (let k = 0; k < lobes; k++) {
        const a = -Math.PI / 2 + (k - (lobes - 1) / 2) * 0.62;
        const r1 = H * (k === 2 ? 0.98 : k === 1 || k === 3 ? 0.86 : 0.62);
        const ax = cx + Math.cos(a) * r1 * 0.62,
          ay = H + Math.sin(a) * r1;
        const am = a - 0.3,
          ap = a + 0.3;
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
      for (let i = 1; i < 14; i++) {
        const y = H - (i * H) / 14.5,
          len = W * 0.46 * Math.sin(Math.PI * (i / 14));
        [1, -1].forEach(sg => {
          x.lineWidth = 7 - i * 0.3;
          x.beginPath();
          x.moveTo(cx, y + 6);
          x.quadraticCurveTo(cx + sg * len * 0.5, y - 4, cx + sg * len, y - 14);
          x.stroke();
          for (let k = 1; k < 4; k++) {
            const fx = cx + (sg * len * k) / 4,
              fy = y + 6 - k * 5;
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
    const g = x.createLinearGradient(0, 0, W, 0);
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
      for (let i = 1; i < 11; i++) {
        const y = H - (i * H) / 11;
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
) {
  const m = vmat({ ...opts, ...(veins ? { map: leafTexture(shape) } : {}) });
  const H = Math.max(0.05, h);
  m.onBeforeCompile = sh => {
    sh.uniforms.uT = UT;
    sh.vertexShader =
      'uniform float uT;\nattribute float aLeaf;\nvarying float vLeaf;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vLeaf=aLeaf; float swH=clamp(position.y/${H.toFixed(3)},0.0,1.6); float swW=swH*swH; float swP=modelMatrix[3][0]*0.37+modelMatrix[3][2]*0.21;
      float swM=sin(uT*${freq.toFixed(3)}+swP)+0.4*sin(uT*${(freq * 2.1).toFixed(3)}+swP*1.7);
      transformed.x+=(swM*${amp.toFixed(4)}+${bias.toFixed(4)})*swW; transformed.z+=0.6*cos(uT*${(freq * 0.8).toFixed(3)}+swP)*${amp.toFixed(4)}*swW;
      transformed+=normal*sin(uT*${(freq * 5.5).toFixed(3)}+swP+position.y*9.0)*${(0.006 * flutter * H).toFixed(4)}*swW;`,
      );
    sh.fragmentShader =
      'varying float vLeaf;\n' +
      sh.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          `vec3 normal=normalize(vNormal); if(vLeaf<=0.0){ normal*=(float(gl_FrontFacing)*2.0-1.0); } vec3 geometryNormal=normal;`,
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
  m.customProgramCacheKey = () => 'fol3' + H.toFixed(3) + amp + freq + bias + flutter + veins;
  return m;
}
