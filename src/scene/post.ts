import * as THREE from 'three';

// shader source keeps its lines as written.
/* eslint-disable hard/max-len, @stylistic/max-len */
import { stage } from './stage';
import { clamp } from '../sim/util';

// living-diorama finish
// The scene renders into a target with a depth texture, then two full-screen passes: (1) ambient
// occlusion from depth and a per-mode colour grade, (2) miniature depth of field focused on the
// orbit target, FXAA, vignette and fine grain
const POST_LOOK: Record<string, any> = {
  garden: {
    lift: [0.012, 0.008, 0],
    gain: [1.04, 1.0, 0.93],
    sat: 1.1,
    vig: 0.3,
    aoR: 0.3,
    aoK: 0.55,
    blur: 1,
    band: 1,
  },
  aquarium: {
    lift: [0, 0.012, 0.022],
    gain: [0.95, 1.01, 1.05],
    sat: 1.06,
    vig: 0.42,
    aoR: 0.25,
    aoK: 0.45,
    blur: 0.8,
    band: 1,
  },
  pasture: {
    lift: [0.028, 0.027, 0.03],
    gain: [1.03, 1.0, 0.94],
    sat: 1.0,
    vig: 0.26,
    aoR: 0.5,
    aoK: 0.5,
    blur: 0.75,
    band: 1.9,
  },
};

export function makePost(): any {
  if (
    !stage.renderer.capabilities.isWebGL2 &&
    !stage.renderer.extensions.get('WEBGL_depth_texture')
  )
    return null;
  const rt = (depth: boolean): THREE.WebGLRenderTarget => {
    const t: THREE.WebGLRenderTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
      stencilBuffer: false,
    });
    t.texture.encoding = THREE.sRGBEncoding;
    if (depth) {
      t.depthTexture = new THREE.DepthTexture(1, 1);
      t.depthTexture.type = THREE.UnsignedIntType;
    }
    return t;
  };
  const A: THREE.WebGLRenderTarget = rt(true),
    B: THREE.WebGLRenderTarget = rt(false),
    vs: string = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const common: string =
    '#include <packing>\nuniform sampler2D tC,tD; uniform vec2 res; uniform float near,far; '
  + 'varying vec2 vUv;\nfloat vz(vec2 uv){ return '
  + 'perspectiveDepthToViewZ(texture2D(tD,uv).x,near,far); }\n';
  const ao: THREE.ShaderMaterial = new THREE.ShaderMaterial({
    extensions: { derivatives: true },
    depthTest: false,
    depthWrite: false,
    vertexShader: vs,
    uniforms: {
      tC: { value: A.texture },
      tD: { value: A.depthTexture },
      res: { value: new THREE.Vector2() },
      near: { value: 0.1 },
      far: { value: 300 },
      tanF: { value: 0.34 },
      asp: { value: 1 },
      aoR: { value: 0.3 },
      aoK: { value: 0.5 },
      lift: { value: new THREE.Vector3() },
      gain: { value: new THREE.Vector3(1, 1, 1) },
      sat: { value: 1 },
    },
    fragmentShader:
      common +
      `uniform float tanF,asp,aoR,aoK,sat; uniform vec3 lift,gain;
        vec3 vp(vec2 uv){ float z=vz(uv); return vec3((uv*2.-1.)*vec2(tanF*asp,tanF)*(-z),z); }
        void main(){ vec3 c=texture2D(tC,vUv).rgb; float d=texture2D(tD,vUv).x, ao=1.;
          if(d<0.99999){ vec3 P=vp(vUv); vec3 N=normalize(cross(dFdx(P),dFdy(P))); if(dot(N,P)>0.) N=-N;
            float rpx=clamp(aoR/(-P.z*tanF*2.)*res.y,2.,res.y*0.05), occ=0., ang=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))*6.2832;
            for(int i=0;i<16;i++){ float t=(float(i)+0.5)/16., a=ang+float(i)*2.3999; vec2 s=vUv+vec2(cos(a),sin(a))*t*rpx/res; vec3 v=vp(s)-P; float vv=dot(v,v); occ+=max(0.,dot(v,N)-aoR*0.12)/(vv+aoR*aoR*0.02)*max(0.,1.-vv/(aoR*aoR*4.)); }
            ao=clamp(1.-aoK*aoR*occ/16.,0.35,1.); }
          c=max(c*gain+lift*(1.-c),0.); float l=dot(c,vec3(0.2126,0.7152,0.0722)); c=mix(vec3(l),c,sat);
          gl_FragColor=vec4(c,ao); }`,
  });
  const dof: THREE.ShaderMaterial = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    vertexShader: vs,
    uniforms: {
      tC: { value: B.texture },
      tD: { value: A.depthTexture },
      res: { value: new THREE.Vector2() },
      near: { value: 0.1 },
      far: { value: 300 },
      focusZ: { value: 16 },
      focusR: { value: 3 },
      maxC: { value: 5 },
      vig: { value: 0.3 },
      time: { value: 0 },
    },
    fragmentShader:
      common +
      `uniform float focusZ,focusR,maxC,vig,time;
        float coc(vec2 uv){ float z=-vz(uv); return clamp((abs(z-focusZ)-focusR*0.5)/focusR,0.,1.)*maxC; }
        vec3 fxaa(vec2 uv){ vec2 px=1./res; vec3 nw=texture2D(tC,uv+vec2(-1.,-1.)*px).rgb, ne=texture2D(tC,uv+vec2(1.,-1.)*px).rgb, sw=texture2D(tC,uv+vec2(-1.,1.)*px).rgb, se=texture2D(tC,uv+vec2(1.,1.)*px).rgb, m=texture2D(tC,uv).rgb;
          vec3 L=vec3(0.299,0.587,0.114); float a=dot(nw,L), b=dot(ne,L), c=dot(sw,L), d=dot(se,L), e=dot(m,L), lo=min(e,min(min(a,b),min(c,d))), hi=max(e,max(max(a,b),max(c,d)));
          vec2 dir=vec2(-((a+b)-(c+d)),(a+c)-(b+d)); float red=max((a+b+c+d)*0.03125,1./128.); dir=clamp(dir/(min(abs(dir.x),abs(dir.y))+red),-8.,8.)*px;
          vec3 A=0.5*(texture2D(tC,uv-dir/6.).rgb+texture2D(tC,uv+dir/6.).rgb), B=A*0.5+0.25*(texture2D(tC,uv-dir*0.5).rgb+texture2D(tC,uv+dir*0.5).rgb); float lb=dot(B,L); return (lb<lo||lb>hi)?A:B; }
        void main(){ float cc=coc(vUv); vec3 c=fxaa(vUv); vec2 px=1.5/res; float ao=0.25*(texture2D(tC,vUv+vec2(px.x,px.y)).a+texture2D(tC,vUv+vec2(-px.x,px.y)).a+texture2D(tC,vUv+vec2(px.x,-px.y)).a+texture2D(tC,vUv-px).a);
          if(cc>0.6){ vec3 acc=c; float w=1.; for(int i=0;i<20;i++){ float t=sqrt((float(i)+0.5)/20.), a=float(i)*2.3999; vec2 o=vec2(cos(a),sin(a))*t*cc; vec2 s=vUv+o/res; float sc=coc(s), k=clamp(sc-t*cc+1.,0.,1.); acc+=texture2D(tC,s).rgb*k; w+=k; } c=acc/w; }
          c*=mix(ao,1.,clamp(cc/maxC,0.,1.)); vec2 q=vUv-0.5; c*=1.-vig*smoothstep(0.25,0.85,length(q*vec2(res.x/res.y,1.))*1.15);
          c+=(fract(sin(dot(gl_FragCoord.xy+time,vec2(12.9898,78.233)))*43758.5453)-0.5)*0.014;
          gl_FragColor=vec4(c,1.); }`,
  });
  const quadScene: THREE.Scene = new THREE.Scene(),
    quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), ao);
  quad.frustumCulled = false;
  quadScene.add(quad);
  return { A, B, ao, dof, quad, quadScene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
}
export function sizePost(): void {
  if (!stage.post) return;
  const v: any = stage.renderer.getDrawingBufferSize(new THREE.Vector2());
  stage.post.A.setSize(v.x, v.y);
  stage.post.B.setSize(v.x, v.y);
  stage.post.ao.uniforms.res.value.copy(v);
  stage.post.dof.uniforms.res.value.copy(v);
}
export function renderPost(): void {
  const lk: any = POST_LOOK[stage.mode] || POST_LOOK.garden,
    u: any = stage.post.ao.uniforms,
    w: any = stage.post.dof.uniforms,
    pr: any = stage.renderer.getPixelRatio();
  stage.renderer.setRenderTarget(stage.post.A);
  stage.renderer.render(stage.scene, stage.camera);
  u.near.value = w.near.value = stage.camera.near;
  u.far.value = w.far.value = stage.camera.far;
  u.tanF.value = Math.tan((stage.camera.fov * Math.PI) / 360);
  u.asp.value = stage.camera.aspect;
  u.aoR.value = lk.aoR * clamp(stage.dist / 16, 0.5, 2.5);
  u.aoK.value = lk.aoK;
  u.lift.value.set(...lk.lift);
  u.gain.value.set(...lk.gain);
  u.sat.value = lk.sat;
  stage.post.quad.material = stage.post.ao;
  stage.renderer.setRenderTarget(stage.post.B);
  stage.renderer.render(stage.post.quadScene, stage.post.cam);
  const fz: any = stage.camera.position.distanceTo(stage.target);
  w.focusZ.value = fz;
  w.focusR.value = fz * 0.22 * lk.band;
  w.maxC.value = clamp(w.res.value.y * 0.006, 1.5 * pr, 6 * pr) * lk.blur;
  w.vig.value = lk.vig;
  w.time.value = (stage.frame % 240) * 1.7;
  stage.post.quad.material = stage.post.dof;
  stage.renderer.setRenderTarget(null);
  stage.renderer.render(stage.post.quadScene, stage.post.cam);
}
