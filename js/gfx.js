// Rendering core: shared shader wiring, cascaded soft shadows, height fog, HDRI sky, planar reflection and the post stack.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { ObjVel } from './fx.js';
import { BEAM } from './lamps.js';
const C = THREE.ShaderChunk, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// uniforms every wired material shares
export const W = { gLive: { value: null }, gLiveP: { value: new THREE.Vector4(0, 0, 0, 0) }, gHL: { value: new THREE.Vector4(0, 0, 0, 0) }, gBlk: { value: new THREE.Vector4(0, 0, 1, 0) }, gSnow: { value: 0 }, gTrc: { value: new THREE.Vector4(0, 0, 60, 1 / 128) }, gKn: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, gKb: { value: [0, 0, 0, 0, 0, 0] }, gSun: { value: V3(0, 1, 0) }, gSunC: { value: new THREE.Color(4, 4, 4) }, gFog: { value: new THREE.Vector4(.0011, 38, 0, 0) }, gFogC: { value: new THREE.Color(.5, .6, .7) }, gFogS: { value: new THREE.Color(1, .8, .5) }, gRefl: { value: null }, gReflM: { value: new THREE.Matrix4() }, gReflOn: { value: 0 }, gNz: { value: null }, gAm: { value: new THREE.Color(.4, .5, .6) }, gFx: { value: new THREE.Vector4(1, 1, 1, 1) }, gT: { value: 0 }, gSv: { value: null }, gSvB: { value: new THREE.Vector4(0, 0, 1, 1) }, gCity: { value: new THREE.Color(0, 0, 0) }, gFar: { value: 380 }, gRim: { value: 1 }, gCaus: { value: 1 }, gSt: { value: new THREE.Vector4(0, 0, 0, 1) }, gSu: { value: new THREE.Vector4(13, 30, 1, 0) }, gBx: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, 0, 0)) }, gBa: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 1, 1.4, 0)) }, gBc: { value: Array.from({ length: 6 }, () => new THREE.Color(0, 0, 0)) }, gFx2: { value: new THREE.Vector4(1, 1, 1, 1) }, gFx3: { value: new THREE.Vector4(1, 0, 1, 0) }, gRip: { value: null }, gRipB: { value: new THREE.Vector4(0, 0, 1, 0) } };

{ const n = 128, d = new Uint8Array(n * n * 4); let r = 7; for (let i = 0; i < d.length; i++) { r = Math.imul(r ^ r >>> 15, 0x2c1b3c6d) + 0x9e3779b9 | 0; d[i] = (r >>> 13) & 255; } const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; W.gNz.value = t; }
export const NOISE = `
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hh2(vec2 p){float n=hh(p);return vec2(n,hh(p+n+7.31));}
#ifdef LITE
uniform sampler2D gNz;
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return textureLod(gNz,(i+f+.5)*.0078125,0.).r;}
float fbm(vec2 p){return vn(p)*.62+vn(mat2(1.6,1.2,-1.2,1.6)*p*1.7+3.7)*.31;}
#else
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,s=.5;for(int i=0;i<4;i++){a+=s*vn(p);p=mat2(1.6,1.2,-1.2,1.6)*p+3.7;s*=.5;}return a;}
#endif
`;

// ------------------------------------------------------------------ chunk overrides (once, before anything compiles)
C.common += '\nuniform vec4 gFx,gFx2,gFx3;uniform float gRim,gCaus;'; // switches: noise, normal maps, roughness maps, subsurface
C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace('float getShadow( sampler2D shadowMap', `
#ifndef SHQ
#define SHQ 1
#endif
#if NUM_DIR_LIGHT_SHADOWS > 0
#if NUM_DIR_LIGHT_SHADOWS > 1
#define FRN directionalLightShadows[1].shadowRadius
#else
#define FRN 0.
#endif
float ign(vec2 p){return fract(52.9829189*fract(dot(p+FRN*5.588238,vec2(.06711056,.00583715))));}
float sCmp(sampler2D m,vec2 uv,float z){vec4 e=textureLod(m,uv,0.);return step(z,unpackRGBAToDepth(e));}
float sBil(sampler2D m,vec2 uv,float z,vec2 sz){vec2 t=uv*sz-.5,f=fract(t),b=(floor(t)+.5)/sz,d=1./sz;return mix(mix(sCmp(m,b,z),sCmp(m,b+vec2(d.x,0.),z),f.x),mix(sCmp(m,b+vec2(0.,d.y),z),sCmp(m,b+d,z),f.x),f.y);}
#ifdef LITE
float sOne(sampler2D m,vec3 c,vec2 sz){vec2 o=vec2(ign(gl_FragCoord.xy),ign(gl_FragCoord.yx+31.))-.5;return sCmp(m,c.xy+o*2.2/sz,c.z);}
#endif
float sunNear(){vec3 c=vDirectionalShadowCoord[0].xyz;c.z+=directionalLightShadows[0].shadowBias;vec2 sz=directionalLightShadows[0].shadowMapSize;
#ifdef LITE
return sOne(directionalShadowMap[0],c,sz);
#else
float R=directionalLightShadows[0].shadowRadius; // R: metres across the map
#if SHQ==0
return sBil(directionalShadowMap[0],c.xy,c.z,sz);
#else
float a=ign(gl_FragCoord.xy)*6.2831853;vec2 px=1.6/sz;
#if SHQ>1
float bz=0.,bn=0.;for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.),t=float(i)*2.3999632+a;float d=unpackRGBAToDepth(textureLod(directionalShadowMap[0],c.xy+vec2(cos(t),sin(t))*r*(.62/R),0.));if(d<c.z){bz+=d;bn+=1.;}}
if(bn<.5)return 1.;vec2 rad=max(px,vec2(clamp((c.z-bz/bn)*SHRANGE*.030,.0,.62)/R));
const int N=14;
#else
vec2 rad=px*1.5;const int N=7;
#endif
float s=0.;for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N)),t=float(i)*2.3999632+a;s+=sCmp(directionalShadowMap[0],c.xy+vec2(cos(t),sin(t))*r*rad,c.z);}return s/float(N);
#endif
#endif
}
#if NUM_DIR_LIGHT_SHADOWS > 2
float sunTight(){vec3 c=vDirectionalShadowCoord[2].xyz;c.z+=directionalLightShadows[2].shadowBias;vec2 sz=directionalLightShadows[2].shadowMapSize;float R=directionalLightShadows[2].shadowRadius; // R: metres across the map
#if SHQ==0
return sBil(directionalShadowMap[2],c.xy,c.z,sz);
#else
float a=ign(gl_FragCoord.xy)*6.2831853;vec2 px=1.6/sz;
#if SHQ>1
float bz=0.,bn=0.;for(int i=0;i<8;i++){float r=sqrt((float(i)+.5)/8.),t=float(i)*2.3999632+a;float d=unpackRGBAToDepth(textureLod(directionalShadowMap[2],c.xy+vec2(cos(t),sin(t))*r*(.62/R),0.));if(d<c.z){bz+=d;bn+=1.;}}
if(bn<.5)return 1.;vec2 rad=max(px,vec2(clamp((c.z-bz/bn)*SHRANGE*.030,.0,.62)/R));
const int N=14;
#else
vec2 rad=px*1.5;const int N=7;
#endif
float s=0.;for(int i=0;i<N;i++){float r=sqrt((float(i)+.5)/float(N)),t=float(i)*2.3999632+a;s+=sCmp(directionalShadowMap[2],c.xy+vec2(cos(t),sin(t))*r*rad,c.z);}return s/float(N);
#endif
}
#endif
float sunShadow(){float s=1.;
#if NUM_DIR_LIGHT_SHADOWS > 2
vec2 e2=abs(vDirectionalShadowCoord[2].xy-.5);float m2=max(e2.x,e2.y);if(m2<.42)return sunTight();
#endif
#if NUM_DIR_LIGHT_SHADOWS > 1
vec3 c1=vDirectionalShadowCoord[1].xyz;vec2 e1=abs(c1.xy-.5);float m1=max(e1.x,e1.y);vec2 e0=abs(vDirectionalShadowCoord[0].xy-.5);float m0=max(e0.x,e0.y);
#ifdef LITE
if(m0<.49)return sunNear();if(m1<.49&&c1.z<1.)return sCmp(directionalShadowMap[1],c1.xy,c1.z+directionalLightShadows[1].shadowBias);return 1.;
#endif
if(m0>.44&&m1<.5&&c1.z<1.)s=mix(sBil(directionalShadowMap[1],c1.xy,c1.z+directionalLightShadows[1].shadowBias,directionalLightShadows[1].shadowMapSize),1.,smoothstep(.43,.5,m1));
if(m0<.5)s=mix(sunNear(),s,smoothstep(.44,.5,m0));
#if NUM_DIR_LIGHT_SHADOWS > 2
if(m2<.5)s=mix(sunTight(),s,smoothstep(.42,.5,m2));
#endif
#else
vec2 e0=abs(vDirectionalShadowCoord[0].xy-.5);if(max(e0.x,e0.y)<.5)s=sunNear();
#endif
return s;}
#endif
float getShadow( sampler2D shadowMap`).replaceAll('SHRANGE', '795.');
{
  const a = C.lights_fragment_begin.indexOf('directionalLightShadow = directionalLightShadows[ i ];'), b = C.lights_fragment_begin.indexOf('#pragma unroll_loop_end', a);
  C.lights_fragment_begin = C.lights_fragment_begin.slice(0, a) + `
#if UNROLLED_LOOP_INDEX == 0
gSh = ( directLight.visible && receiveShadow ) ? sunShadow() : 1.0;
#ifdef GWIRE
gSh=min(gSh,mix(1.,smoothstep(.34,.66,gSV),smoothstep(gFar*.86,gFar,distance(vFogW.xz,cameraPosition.xz))));
#endif
#ifdef POM
gSh*=gPs;
#endif
directLight.color *= gSh;
#endif
#endif
#if ( UNROLLED_LOOP_INDEX == 0 )
RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
#endif
}
` + C.lights_fragment_begin.slice(b);
  C.lights_fragment_begin = `float gSh = 1.0;
#ifdef GWIRE
float gHh;float gSV=skyView(vFogW,gHh);
#endif
` + C.lights_fragment_begin;
}
// your own headlights: two lamps, each with a low beam that stops at a sharp line just below eye height, and a high beam that doesn't. (gHL: high beam 0..1, left lamp, right lamp, half the distance between them)
C.lights_pars_begin = C.lights_pars_begin.replace('void getSpotLightInfo(', BEAM + 'void getSpotLightInfo(').replace('float angleCos = dot( light.direction, spotLight.direction );', `float angleCos = dot( light.direction, spotLight.direction );
if(gHL.w>0.){float Ld=length(lVector);light.color=vec3(0.);light.visible=false;if(Ld<spotLight.distance&&angleCos>.35){vec3 fw=-spotLight.direction,rt=normalize(cross(fw,(viewMatrix*vec4(0.,1.,0.,0.)).xyz)),up=cross(rt,fw);float z=-dot(lVector,fw);if(z>.05){vec2 p=vec2(-dot(lVector,rt),-dot(lVector,up));float s=gHL.y*hlBeam(vec2(p.x+gHL.w,p.y)/z)+gHL.z*hlBeam(vec2(p.x-gHL.w,p.y)/z);s=s/(1.+s*.55);s*=clamp(z*.8,0.,1.)*(1.-smoothstep(spotLight.distance*.55,spotLight.distance,Ld))/(1.+z*z*.0032);light.color=spotLight.color*s;light.direction=normalize(light.direction+up*.16);light.visible=s>.0005;}}return;}`);
// light passing through leaves, blades and awnings; street canyons see less sky and more of each other
C.lights_fragment_end += `
#ifdef GWIRE
reflectedLight.indirectDiffuse*=mix(.60,1.,gSV);reflectedLight.indirectSpecular*=mix(.6,1.,gSV);
reflectedLight.indirectDiffuse+=diffuseColor.rgb*((1.-gSV)*gSunC*.082+gCity*(.25+.75*exp(-gHh*.035))*(1.15-gSV));
#endif
#if defined(RIM) && defined(GWIRE)
{float rm=1.-saturate(dot(geometryNormal,geometryViewDir));rm*=rm*rm;float bk=.30+.70*pow(saturate(dot(-geometryViewDir,gSun)*.5+.5),2.);reflectedLight.indirectSpecular+=gRim*rm*bk*(gSunC*.075*mix(gSh,1.,.35)+gFogC*.26);} // Fresnel rim: a bright edge where the surface turns away
#endif
#if defined(SSS) && NUM_DIR_LIGHTS > 0
{vec3 Ld=directionalLights[0].direction;float back=pow(saturate(dot(geometryViewDir,-normalize(Ld+geometryNormal*.25))),3.5),thru=saturate(-dot(geometryNormal,Ld))*.5+.18;
#ifdef LEAFY
if(gFx3.z>.5){float lm=dot(diffuseColor.rgb,vec3(.3,.6,.1)),hue=max(max(diffuseColor.r,diffuseColor.g),max(diffuseColor.b,.01)),th=1.-smoothstep(.015,.17,lm); // thick ribs and folded blades hold the light back, thin ones glow with the leaf's own colour
vec3 tr=exp(-vec3(1.5,.62,3.6)*mix(.35,1.5,th))*pow(diffuseColor.rgb/hue,vec3(1.25))*vec3(1.05,1.1,.8);float wr=saturate(-dot(geometryNormal,Ld)*.55+.45),fw=pow(saturate(dot(geometryViewDir,-normalize(Ld+geometryNormal*.22))),5.);
reflectedLight.directDiffuse+=directionalLights[0].color*mix(gSh,1.,.10)*tr*(wr*.20+fw*.62)*SSS*.3183*gFx.w;}else
#endif
reflectedLight.directDiffuse+=directionalLights[0].color*mix(gSh,1.,.12)*(back*.62+thru*.42)*diffuseColor.rgb*vec3(1.12,1.22,.55)*SSS*.3183*gFx.w;}
#endif`;
// What bodywork mirrors: the street it is actually in. Rays are met with the road, the two rows of buildings and the gaps at
// cross streets, fixed in the world, so the reflections run along the paint as the car moves.
C.envmap_physical_pars_fragment = `
#if defined(STREET) && defined(GWIRE) && (!defined(LITE) || defined(HERO))
uniform vec4 gSt,gSu;
#ifndef LITE
uniform vec4 gBx[6],gBa[6];uniform vec3 gBc[6];
#endif
#if defined(HERO) && defined(LIVEENV)
uniform samplerCube gLive;uniform vec4 gLiveP;
#endif
float sh1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
vec3 streetR(vec3 p,vec3 r,float ro,vec3 sky){
vec2 ax=gSt.zw,pr=vec2(ax.y,-ax.x),q=p.xz-gSt.xy;float v=clamp(dot(q,pr),-gSu.x+1.5,gSu.x-1.5),u=dot(p.xz,ax),ru=dot(r.xz,ax),rv=dot(r.xz,pr);
float ph=clamp(p.y-gSu.w,.12,2.6),nt=step(.001,gCity.r),fd=exp(-ro*5.);vec3 amb=gFogC*.62+gCity*2.4;
float sd=rv<0.?-1.:1.,t=(sd*gSu.x-v)/(abs(rv)<.012?sd*.012:rv),y=ph+r.y*t,a=u+ru*t;
float bl=floor(a/27.),h1=sh1(vec2(bl,sd*3.+7.)),H=gSu.y*(.62+.95*h1),gp=smoothstep(0.,1.5+ro*8.,abs(mod(a,92.)-46.)-9.);
float ed=(.25+ro*.9)*max(t,2.)*.22,m=smoothstep(-ed,ed,H-y)*mix(1.,gp,.92)*(1.-smoothstep(140.,330.,t));
vec3 wall=h1<.34?vec3(.30,.145,.10):h1<.62?vec3(.42,.36,.28):h1<.8?vec3(.52,.50,.45):vec3(.16,.19,.22);vec2 g=vec2(a/3.1,y/3.55);vec2 w=abs(fract(g)-.5);float aw=fwidth(g.x)+fwidth(g.y),wn=(1.-smoothstep(.24,.30,w.x))*(1.-smoothstep(.30,.36,w.y))*step(4.6,y);wn=mix(.34,wn,fd*(1.-smoothstep(.35,1.1,aw)));
vec3 n=vec3(-sd*pr.x,0.,-sd*pr.y);float lit=max(dot(n,gSun),0.)*smoothstep(H*.22,H*.55,y);vec3 fc=wall*(gSunC*lit*.30+amb*(.34+.42*smoothstep(0.,H,y)));
vec3 wc=mix(amb*.16,sky*.42,.55)+nt*vec3(1.,.72,.42)*step(.62,sh1(floor(g)+bl))*.55;fc=mix(fc,wc,wn*.8);
float sp=smoothstep(.5,.9,y)*(1.-smoothstep(3.4,3.9,y))*(.35+.65*step(.22,abs(fract(a/5.2)-.5)));fc=mix(fc,vec3(1.,.86,.66)*(.42+nt*1.5)*(.6+.6*sh1(vec2(floor(a/5.2),sd))),sp*.8);
vec3 low=mix(vec3(.10,.12,.05),vec3(.30,.20,.07),h1)*(amb*.8+gSunC*.05);float lm=smoothstep(-ed,ed,(4.5+4.*sh1(vec2(floor(a/7.),sd)))-y)*(1.-smoothstep(90.,200.,t));
vec3 c=mix(sky,low,lm*gSu.z*.85);c=mix(c,fc,m*(1.-gSu.z));
float gr=smoothstep(.02+ro*.35,-.02-ro*.35,r.y);if(gr>0.){float tg=ph/max(-r.y,.012);vec2 o=r.xz*tg;float d=length(o),ga=v+rv*tg;float lane=(1.-smoothstep(.07,.16,abs(abs(ga)-3.4)))*step(.5,fract((u+ru*tg)/9.))*fd;vec3 rd=vec3(.092,.090,.088)*(gSunC*gSun.y*.20+amb*1.05);rd=mix(rd,rd*4.5,lane*.7);rd*=.22+.78*smoothstep(.1,2.0,d);rd=mix(rd,gFogC*.5+gCity,smoothstep(40.,260.,d));if(tg<t||gSu.z>.5||y<0.)c=mix(c,rd,gr);else c=mix(c,rd,gr*.5);}
#ifndef LITE
// the cars around you, traced as shaped boxes: paint below, dark glass above, a shadow underneath
{float gt=r.y<-.004?ph/-r.y:1e4,bt=1e4;vec3 bc=vec3(0.);for(int i=0;i<6;i++){vec4 b=gBx[i];if(b.z<=0.)continue;vec4 e=gBa[i];vec2 o=p.xz-b.xy;vec3 lo=vec3(o.x*e.y-o.y*e.x,p.y-e.w,o.x*e.x+o.y*e.y),ld=vec3(r.x*e.y-r.z*e.x,r.y,r.x*e.x+r.z*e.y);ld+=vec3(1e-5);vec3 hs=vec3(b.w,e.z*.5,b.z),a=(vec3(0.,e.z*.5,0.)-lo-hs)/ld,d=(vec3(0.,e.z*.5,0.)-lo+hs)/ld,m0=min(a,d),m1=max(a,d);float t0=max(max(m0.x,m0.y),m0.z),t1=min(min(m1.x,m1.y),m1.z);if(t1>max(t0,.05)&&t0>.02&&t0<bt&&t0<gt){vec3 h=lo+ld*t0;float yy=h.y/e.z,gls=smoothstep(.60,.64,yy)*(1.-smoothstep(.94,.98,yy))*step(abs(h.z),hs.z*.72);if(yy>.62&&abs(h.z)>hs.z*(1.55-yy*.85))continue;vec3 N=m0.x>m0.y&&m0.x>m0.z?vec3(-sign(ld.x),0.,0.):m0.y>m0.z?vec3(0.,1.,0.):vec3(0.,0.,-sign(ld.z));vec3 wn=vec3(N.x*e.y+N.z*e.x,N.y,N.z*e.y-N.x*e.x);bt=t0;bc=mix(gBc[i],sky*.25+vec3(.01),gls)*(gSunC*max(dot(wn,gSun),0.)*.26+amb*(.45+.4*N.y+.2*yy))+sky*.05;bc*=smoothstep(.02,.22,yy);}}if(bt<1e3)c=mix(c,bc,1.-smoothstep(18.,34.,bt));
#if defined(HERO) && defined(LIVEENV)
// the real street, filmed around the car a few times a second. The ray is first carried to what it hits, so the picture slides over the paint smoothly between two takes
if(gLiveP.w>0.){float tl=r.y<-.004?min(ph/-r.y,1e4):1e4;tl=min(tl,y>0.&&y<H&&gSu.z<.5&&gp>.5?max(t,.5):260.);tl=min(tl,bt);vec3 k=min(textureLod(gLive,p+r*tl-gLiveP.xyz,ro*7.),vec4(14.)).rgb;k*=mix(1.,.45+.55*smoothstep(.1,1.4,tl),step(r.y,-.004));c=mix(k,c,smoothstep(.55,.85,ro));}
#endif
}
#endif
return c;}
#endif
` + C.envmap_physical_pars_fragment.replace('return envMapColor.rgb * envMapIntensity;', `
#if defined(STREET) && defined(GWIRE) && (!defined(LITE) || defined(HERO))
return streetR(vFogW,reflectVec,roughness,envMapColor.rgb*envMapIntensity);
#elif defined(STREET)
return envMapColor.rgb*envMapIntensity*.70;
#else
return envMapColor.rgb * envMapIntensity;
#endif`);
for (const k of ['standard', 'physical']) { const L = THREE.ShaderLib[k]; L.fragmentShader = L.fragmentShader.replace('#include <fog_pars_fragment>', '').replace('#include <envmap_physical_pars_fragment>', '#include <fog_pars_fragment>\n#include <envmap_physical_pars_fragment>'); }
C.opaque_fragment += `
#if defined(BLURRY)
gl_FragColor=vec4(outgoingLight*diffuseColor.a,diffuseColor.a);
#elif defined(GLASSY)
gl_FragColor=vec4(outgoingLight,clamp(diffuseColor.a+dot(outgoingLight,vec3(.2126,.7152,.0722))*.12,0.,1.));
#elif defined(HERO)
gl_FragColor.a=0.;
#endif`;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogW;\n#endif'; C.fog_vertex = `
#ifdef USE_FOG
{vec4 fw=vec4(transformed,1.);
#ifdef USE_INSTANCING
fw=instanceMatrix*fw;
#endif
vFogW=(modelMatrix*fw).xyz;}
#endif`;
C.fog_pars_fragment = `#ifdef USE_FOG
uniform vec3 fogColor;uniform float fogNear,fogFar;varying vec3 vFogW;
#ifdef GWIRE
uniform vec3 gSun,gSunC,gFogC,gFogS,gCity;uniform vec4 gFog,gSvB;uniform sampler2D gSv;uniform float gFar;
float skyView(vec3 w,out float h){vec2 u=(w.xz-gSvB.xy)*gSvB.zw;vec4 q=texture2D(gSv,u);h=max(w.y-q.g*81.6,0.);float o=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);return mix(1.,mix(q.r,1.,1.-exp(-h*.020)),o);}
vec3 airlight(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);vec3 n=v/max(d,1e-3);float k=gFog.x*exp(-max(cameraPosition.y,0.)/gFog.y),t=n.y/gFog.y,o=k*(abs(t)>1e-5?(1.-exp(-clamp(d*t,-20.,20.)))/t:d);float f=1.-exp(-o),mu=dot(n,gSun),m=max(mu,0.);vec3 hz=gFogC+gFogS*(pow(m,6.)*.45+pow(m,40.)*.55);
#ifdef LITE
return mix(c,hz,f);
#else
if(gFx2.w<.5)return mix(c,hz,f);
vec3 tr=vec3(5.8,13.5,33.1)*1e-6*3.2*(abs(n.y)>1e-4?(1.-exp(-clamp(n.y*d/8000.,-8.,8.)))*8000./n.y:d);float ph=.0597*(1.+mu*mu);vec3 T=exp(-tr);vec3 ray=(gSunC*ph*3.4+gFogC*vec3(.55,.80,1.15)*.62)*(1.-T);return mix(c*T+ray,hz,f*.82);
#endif
}
#endif
#endif`;
C.fog_fragment = `#ifdef USE_FOG
#ifdef GWIRE
gl_FragColor.rgb=airlight(gl_FragColor.rgb,vFogW);
#endif
#endif`;

C.lights_fragment_maps = C.lights_fragment_maps.replace('#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )', '#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular ) && defined( FLATENV )\n\tif(material.roughness>.55)radiance+=iblIrradiance*RECIPROCAL_PI;else radiance+=getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );\n#elif defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )');
C.lights_fragment_maps = C.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );', `
#if defined(LITE) && defined(GWIRE)
{vec3 wn=normalize((vec4(geometryNormal,0.)*viewMatrix).xyz);iblIrradiance+=1.75*gAm*mix(vec3(.46,.43,.40),vec3(1.),wn.y*.5+.5);}
#else
iblIrradiance += getIBLIrradiance( geometryNormal );
#endif`);
C.fog_pars_fragment = C.fog_pars_fragment.replace('uniform float gFar;', 'uniform float gFar;uniform vec3 gAm;');
let SHQ = 1, LT = false, LV = false; const wired = new Set();
export function wire(m, o = {}) { // attach the shared uniforms to a material, keeping any onBeforeCompile it has
  if (wired.has(m)) return m; wired.add(m); m.defines = { ...(m.defines || {}), GWIRE: '', SHQ, ...(LT ? { LITE: '' } : {}), ...(o.hero ? { HERO: '', ...(LV ? { LIVEENV: '' } : {}) } : {}), ...(o.sss ? { SSS: o.sss.toFixed(2) } : {}), ...(o.rim ? { RIM: '' } : {}), ...(o.leaf ? { LEAFY: '' } : {}), ...(o.pom ? { POM: '' } : {}), ...(o.win ? { WINS: '', ...(LV ? { LIVEENV: '' } : {}) } : {}), ...(o.live ? { LIVER: '', ...(LV ? { LIVEENV: '' } : {}) } : {}), ...(o.hero || o.street || o.leaf ? {} : { FLATENV: '' }), ...(o.hero || o.street ? { STREET: '' } : {}) };
  const f = m.onBeforeCompile, k = m.customProgramCacheKey?.bind(m); m.onBeforeCompile = (s, r) => { Object.assign(s.uniforms, W); f?.call(m, s, r); }; m.customProgramCacheKey = () => (k ? k() : '') + 'w'; return m;
}
export const unwire = m => wired.delete(m);
export function wireAll(root, o) { root.traverse(q => { if (q.material) for (const m of [].concat(q.material)) if (!m.isShaderMaterial) wire(m, o); }); }
export function liteShading(v) { if (LT === v) return; LT = v; for (const m of wired) { if (v) m.defines.LITE = ''; else delete m.defines.LITE; m.needsUpdate = true; } } // simpler light sums for a computer without a graphics card
export function liveShading(v) { if (LV === v) return; LV = v; for (const m of wired) if (m.defines.HERO !== undefined || m.defines.WINS !== undefined || m.defines.LIVER !== undefined) { if (v) m.defines.LIVEENV = ''; else delete m.defines.LIVEENV; m.needsUpdate = true; } } // your car mirrors the real street instead of a drawn one
export function shadowQuality(q) { SHQ = q; for (const m of wired) { m.defines.SHQ = q; m.needsUpdate = true; } }

// ------------------------------------------------------------------ sky
const loader = new THREE.ImageLoader(), cache = new Map();
const skyTex = n => { if (!cache.has(n)) cache.set(n, new Promise((ok, no) => loader.load('data/sky_' + n + '.jpg', i => { const t = new THREE.Texture(i); t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; ok(t); }, undefined, () => no(new Error('Could not load the sky'))))); return cache.get(n); };
export const SKYF = `
uniform sampler2D skyT,skyT2;uniform float skyK,flat_,skyA;uniform vec3 skyG,sunDir,sunDisk,sky2;
vec2 skyUv(vec3 d,float A){float cs=cos(A),sn=sin(A);d.xz=vec2(d.x*cs+d.z*sn,d.z*cs-d.x*sn);float el=asin(clamp(d.y,0.,1.));return vec2(atan(d.x,d.z)*.15915494+.5,clamp(sqrt(el*.63661977),.004,.999));}
vec3 skyRad(vec3 d){vec3 c=textureLod(skyT,skyUv(d,skyA),0.).rgb;c=c*c*c*skyK;if(sky2.x>0.){vec3 e=textureLod(skyT2,skyUv(d,sky2.y),0.).rgb;c=mix(c,e*e*e*sky2.z,sky2.x);}if(flat_>.5){vec3 h=texture2D(skyT,vec2(.12,.12)).rgb,z=texture2D(skyT,vec2(.12,.92)).rgb;c=mix(h*h*h,z*z*z,smoothstep(0.,.7,d.y))*skyK;}return c;}`;
export class Sky {
  constructor(scene) {
    this.u = { skyT: { value: null }, skyK: { value: 2.4 }, skyG: { value: new THREE.Color(.1, .1, .1) }, sunDir: { value: V3(0, 1, 0) }, sunDisk: { value: new THREE.Color(0, 0, 0) }, flat_: { value: 0 }, skyA: { value: 0 }, skyT2: { value: null }, sky2: { value: V3(0, 0, 1) } };
    const vs = 'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}';
    const mk = env => new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: vs, fragmentShader: 'varying vec3 d;' + SKYF + `void main(){vec3 v=normalize(d);vec3 c=skyRad(v);${env ? 'c=min(c,vec3(3.));c=mix(c,skyG,smoothstep(.0,-.06,v.y));' : 'float m=dot(v,sunDir);c+=sunDisk*(smoothstep(.99990,.99996,m)+.012*pow(max(m,0.),1800.));'}gl_FragColor=vec4(c,1.);}` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), mk(false)); this.mesh.frustumCulled = false; this.mesh.renderOrder = 10; this.mesh.material.depthFunc = THREE.LessEqualDepth; scene.add(this.mesh);
    // what the car's paint mirrors: the same sky above a street-level skyline of trees and houses, and asphalt below
    this.u.amb = { value: new THREE.Color(.4, .5, .6) }; this.u.sunC = { value: new THREE.Color(3, 3, 3) }; this.u.uNi = { value: 0 }; this.envH = new THREE.Scene(); this.envH.add(new THREE.Mesh(new THREE.SphereGeometry(80, 64, 48), new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: vs, fragmentShader: 'varying vec3 d;uniform vec3 amb,sunC;uniform float uNi;' + SKYF + NOISE + `void main(){vec3 v=normalize(d);vec3 c=min(skyRad(v),vec3(4.));float a=atan(v.x,v.z)*1.5915494;float side=abs(v.x)/max(length(v.xz),1e-3);float bx=floor(a*2.7),h=mix(.10,.55+.62*hh(vec2(bx,2.)),smoothstep(.22,.55,side))*mix(1.,.8,hh(vec2(bx,9.)));float l=clamp(dot(normalize(vec3(-v.x,.25,-v.z)),sunDir),0.,1.);vec3 ho=mix(vec3(.42,.38,.33),mix(vec3(.24,.13,.09),vec3(.12,.15,.17),step(.7,hh(vec2(bx,5.)))),step(.45,hh(vec2(bx,3.))))*(sunC*l*.32*smoothstep(.1,.5,v.y)+amb*(.30+.6*smoothstep(0.,.6,v.y)));vec2 wq=vec2(fract(a*2.7)*5.,v.y/max(length(v.xz),.05)*8.);vec2 wf=fract(wq);float wn=step(.25,wf.x)*step(wf.x,.75)*step(.25,wf.y)*step(wf.y,.8);ho=mix(ho,mix(ho*.45+amb*.05,vec3(1.5,1.05,.6)*step(.45,hh(floor(wq)+bx*7.)),uNi),wn);float t=.06+.13*vn(vec2(a*2.3+3.,1.))*step(.5,vn(vec2(a*1.7,7.)));vec3 tr=vec3(.05,.065,.035)*(sunC*l*.2+amb*.5);if(v.y<h)c=ho;if(v.y<t)c=tr;vec3 g=skyG*mix(.62,1.1,smoothstep(-.02,-.35,v.y));c=mix(c,g,smoothstep(.012,-.006,v.y));gl_FragColor=vec4(c,1.);}` })));
    this.env = new THREE.Scene(); this.env.add(new THREE.Mesh(new THREE.SphereGeometry(80, 48, 24), mk(true)));
  }
  load(n) { return skyTex(n); }
}

// ------------------------------------------------------------------ planar reflection of the street plane
export class Mirror {
  constructor() { this.cam = new THREE.PerspectiveCamera(); this.rt = null; this.bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1); this.pl = new THREE.Plane(); this.cp = new THREE.Vector4(); this.q = new THREE.Vector4(); }
  size(w, h) { this.rt?.dispose(); this.rt = new THREE.WebGLRenderTarget(Math.max(64, w | 0), Math.max(64, h | 0), { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); W.gRefl.value = this.rt.texture; }
  render(r, scene, cam, y) {
    const c = this.cam; c.fov = cam.fov; c.aspect = cam.aspect; c.near = cam.near; c.far = 900; c.layers.set(0); const p = cam.position, f = V3(0, 0, -1).applyQuaternion(cam.quaternion), u = V3(0, 1, 0).applyQuaternion(cam.quaternion);
    c.position.set(p.x, 2 * y - p.y, p.z); c.up.set(u.x, -u.y, u.z); c.lookAt(c.position.x + f.x, c.position.y - f.y, c.position.z + f.z); c.updateMatrixWorld(); c.updateProjectionMatrix(); W.gReflM.value.copy(this.bias).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // clip everything below the plane
    this.pl.set(V3(0, 1, 0), -y - .02).applyMatrix4(c.matrixWorldInverse); const P = c.projectionMatrix, cp = this.cp.set(this.pl.normal.x, this.pl.normal.y, this.pl.normal.z, this.pl.constant), q = this.q; q.x = (Math.sign(cp.x) + P.elements[8]) / P.elements[0]; q.y = (Math.sign(cp.y) + P.elements[9]) / P.elements[5]; q.z = -1; q.w = (1 + P.elements[10]) / P.elements[14]; cp.multiplyScalar(2 / cp.dot(q)); P.elements[2] = cp.x; P.elements[6] = cp.y; P.elements[10] = cp.z + 1; P.elements[14] = cp.w; c.projectionMatrixInverse.copy(P).invert();
    const a = r.shadowMap.autoUpdate, t = r.getRenderTarget(), on = W.gReflOn.value; r.shadowMap.autoUpdate = false; W.gReflOn.value = 0; const keep = W.gRefl.value; W.gRefl.value = null; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(t); r.shadowMap.autoUpdate = a; W.gRefl.value = keep; W.gReflOn.value = on;
  }
}

// ------------------------------------------------------------------ post stack
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', quad = (fs, un, def, vs) => { const m = new THREE.ShaderMaterial({ uniforms: un, vertexShader: vs || VS, fragmentShader: 'precision highp float;varying vec2 u;\n#define T0(s,p) textureLod(s,p,0.)\n' + fs, depthTest: false, depthWrite: false, defines: def || {} }), q = new FullScreenQuad(m); q.u = m.uniforms; return q; };
const DEP = `uniform sampler2D tD;uniform mat4 iP;vec3 vp(vec2 p){float d=T0(tD,p).x;vec4 c=iP*vec4(vec3(p,d)*2.-1.,1.);return c.xyz/c.w;}uniform float fr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+fr*5.588238,vec2(.06711056,.00583715))));}`;
const UPK = `const vec4 UF=(255./256.)/vec4(256.*256.*256.,256.*256.,256.,1.);float upk(vec4 v){return dot(v,1./vec4(1.,256.,65536.,16777216.));}`;
export class Post {
  constructor(r) {
    this.r = r; this.opt = { ao: true, vol: true, mb: true, bloom: true }; const v = x => ({ value: x }), M4 = () => v(new THREE.Matrix4());
    this.prev = new THREE.Matrix4(); this.obj = new ObjVel(); this.first = true; this.tmp = new THREE.Matrix4();
    // screen-space ambient occlusion, normals rebuilt from depth
    this.ao = quad(DEP + `uniform vec2 px;uniform float R,k;
void main(){vec3 p=vp(u);if(-p.z>240.){gl_FragColor=vec4(1.);return;}vec3 r=vp(u+vec2(px.x,0.)),l=vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y)),b=vp(u-vec2(0.,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=cross(dx,dy);n/=max(length(n),1e-12);
float rad=R*(1.+.03*-p.z),s=rad*k/-p.z,a=ign(gl_FragCoord.xy)*6.2831853,o=0.;s=min(s,.22);for(int i=0;i<10;i++){float q=(float(i)+.6)/10.,an=a+float(i)*2.3999632;vec2 d=vec2(cos(an),sin(an))*q*q*s;d.x*=px.x/px.y;vec3 v=vp(u+d)-p;float vv=dot(v,v),vn=dot(v,n)-(.012+.0016*-p.z);o+=max(0.,1.-vv/(rad*rad))*max(0.,vn)/(sqrt(vv)+1e-3);}
gl_FragColor=vec4(clamp(1.-o*.24,0.,1.),0.,0.,1.);}`, { fr: v(0), tD: v(null), iP: M4(), px: v(new THREE.Vector2()), R: v(.85), k: v(1) });
    // bounce light: what every spot on screen gets from the lit things around it. Signs colour the pavement, brake lights redden the car behind, sunny walls warm the shade across from them
    this.gi = quad(DEP + `uniform sampler2D t;uniform vec2 px;uniform float k;
void main(){vec3 p=vp(u);if(-p.z>260.||T0(t,u).a<.5&&-p.z<.9){gl_FragColor=vec4(0.);return;}vec3 r=vp(u+vec2(px.x,0.)),l=vp(u-vec2(px.x,0.)),tt=vp(u+vec2(0.,px.y)),b=vp(u-vec2(0.,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(tt.z-p.z)<abs(p.z-b.z)?tt-p:p-b;vec3 n=cross(dx,dy);n/=max(length(n),1e-12);
float a=ign(gl_FragCoord.xy)*6.2831853,j=fract(ign(gl_FragCoord.yx+17.)+fr*.618034);vec3 E=vec3(0.);const int N=22;for(int i=0;i<N;i++){float q=(float(i)+j)/float(N),an=a+float(i)*2.3999632,ru=.62*q*q;vec2 o=vec2(cos(an),sin(an))*ru,e=u+vec2(o.x*px.x/px.y,o.y);if(e.x<0.||e.x>1.||e.y<0.||e.y>1.)continue;vec3 v=vp(e)-p;float z=p.z+v.z;if(-z>900.)continue;float d2=dot(v,v),cs=dot(n,v)/sqrt(d2+1e-4)-.03;if(cs<=0.)continue;float m=-z/k;E+=min(T0(t,e).rgb,vec3(7.))*cs*min(.55*12.566*.62*.62*.5*q*q*q/float(N)*m*m/(d2+.06),.35);}
gl_FragColor=vec4(E*.3183,1.);}`, { fr: v(0), tD: v(null), iP: M4(), px: v(new THREE.Vector2()), t: v(null), k: v(1) });
    this.giB = quad(DEP + `uniform sampler2D t;uniform vec2 px;void main(){float z=vp(u).z,w=0.;vec3 s=vec3(0.);for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=u+vec2(float(x),float(y))*px;float k=exp(-abs(vp(q).z-z)/(.20+.03*-z)-float(x*x+y*y)*.18);s+=T0(t,q).rgb*k;w+=k;}gl_FragColor=vec4(s/max(w,1e-4),1.);}`, { tD: v(null), iP: M4(), t: v(null), px: v(new THREE.Vector2()) });
    // light shafts: march the view ray through both shadow cascades
    this.vol = quad(DEP + `uniform sampler2D s0,s1;uniform mat4 m0,m1,iV;uniform vec3 cam,sun;uniform vec2 dens;uniform float on1;float upk(vec4 v){return dot(v,1./vec4(1.,256.,65536.,16777216.));}
float lit(vec3 w){vec3 c=(m0*vec4(w,1.)).xyz;vec2 e=abs(c.xy-.5);if(max(e.x,e.y)<.49)return step(c.z-.0012,upk(T0(s0,c.xy)));if(on1<.5)return 1.;c=(m1*vec4(w,1.)).xyz;e=abs(c.xy-.5);if(max(e.x,e.y)<.49)return step(c.z-.003,upk(T0(s1,c.xy)));return 1.;}
void main(){vec3 p=vp(u);float L=length(p);vec3 w=(iV*vec4(p,1.)).xyz,d=(w-cam)/L;float E=min(L,150.),j=ign(gl_FragCoord.xy),a=0.;const int N=16;for(int i=0;i<N;i++){float t0=(float(i)+j)/float(N),t=E*t0*t0,dt=E*2.*t0/float(N);vec3 q=cam+d*t;a+=lit(q)*exp(-max(q.y,0.)/dens.y)*dt*exp(-t*.006);}
float mu=dot(d,sun),g=.72,h=(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)*.25+.06;gl_FragColor=vec4(1.-exp(-a*dens.x),h*.25,0.,1.);}`, { fr: v(0), tD: v(null), iP: M4(), iV: M4(), s0: v(null), s1: v(null), m0: M4(), m1: M4(), cam: v(V3()), sun: v(V3()), dens: v(new THREE.Vector2(.004, 14)), on1: v(1) });
    this.blur = quad(DEP + `uniform sampler2D t;uniform vec2 px;void main(){float z=vp(u).z,w=0.;vec2 s=vec2(0.);for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){vec2 q=u+(vec2(float(x),float(y))+.5)*px;float k=exp(-abs(vp(q).z-z)/(.25+.03*-z));s+=T0(t,q).rg*k;w+=k;}gl_FragColor=vec4(w>1e-3?s/w:T0(t,u).rg,0.,1.);}`, { tD: v(null), iP: M4(), t: v(null), px: v(new THREE.Vector2()) });
    // crepuscular rays: look from each pixel towards the sun and count how much open sky lies on the way
    this.ray = quad(DEP + `uniform sampler2D t;uniform vec3 sp;uniform float asp;void main(){vec2 d=sp.xy-u;float a=0.,w=0.,j=ign(gl_FragCoord.xy),L=length(d*vec2(asp,1.));d*=min(1.,.75/max(L,1e-3));const int N=26;for(int i=0;i<N;i++){float k=(float(i)+j)/float(N);vec2 q=u+d*k;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)continue;float g=pow(.955,float(i));float sky=step(.99999,T0(tD,q).x);vec2 e=(q-sp.xy)*vec2(asp,1.);float glow=exp(-dot(e,e)*9.)+.18*exp(-dot(e,e)*2.);a+=sky*glow*g;w+=g;}gl_FragColor=vec4(a/max(w,1.)*sp.z,0.,0.,1.);}`, { fr: v(0), tD: v(null), iP: M4(), t: v(null), sp: v(V3()), asp: v(1.7) });
    // combine: occlusion, shafts and per-pixel motion blur from depth reprojection (the player's car is masked in alpha)
    this.comb = quad(DEP + `uniform sampler2D t,tA,tV,tR,tM,tS,tG;uniform float gi;uniform vec3 rc,cam;uniform mat4 re,iV;uniform vec3 vc;uniform vec4 on,hz[6],o2;uniform float hd[6],mb,asp,time,mir;uniform vec2 px,sx;
float hh(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hh(i),hh(i+vec2(1,0)),f.x),mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x),f.y);}
vec3 smp(vec2 q){vec3 c=T0(t,q).rgb;if(on.x>.5){float a=T0(tA,q).r;float l=dot(c,vec3(.3,.6,.1));c*=mix(a,1.,clamp(l*.10-.12,0.,.55));}return min(c,vec3(60.));}
void main(){vec2 p0=u;
// hot air bends the light: over exhausts, hoods, tires, steam vents, and low over sunlit asphalt far away
if(o2.x>.5){float z=-vp(u).z,hs=0.;for(int i=0;i<6;i++){vec4 h=hz[i];if(h.w<=0.)continue;vec2 d=(u-h.xy)*vec2(asp,1.)/h.z;d.y*=d.y>0.?.42:1.5;hs+=exp(-dot(d,d)*2.4)*h.w*step(hd[i]-.5,z);}
float mg=0.;if(mir>.01&&z>40.&&z<900.){vec3 w=(iV*vec4(vp(u),1.)).xyz;float gz=abs(w.y-cam.y)/z;mg=mir*smoothstep(45.,150.,z)*exp(-max(w.y-o2.y,0.)*.55)*smoothstep(.09,.012,gz);}
if(hs>.012){vec2 q=vec2(u.x*asp,u.y);float a=vn(q*42.-vec2(0.,time*3.4)),b=vn(q*42.+vec2(17.,-time*2.9)),c2=vn(q*105.-vec2(3.,time*6.5));p0+=vec2(a-.5+(c2-.5)*.5,(b-.5)*.8)*.006*min(hs,1.4)*vec2(1./asp,1.);}
if(mg>.01){vec2 q=vec2(u.x*asp*46.,u.y*150.);p0+=vec2((vn(q-vec2(0.,time*2.4))-.5)*.0010,(vn(q*1.3+vec2(5.,-time*3.1))-.5)*.0018)*mg;}if(T0(t,u).a<.5||T0(t,p0).a<.5)p0=u;p0=clamp(p0,px,1.-px);}
vec4 c0=T0(t,p0);vec3 c=smp(p0);float j=ign(gl_FragCoord.xy)-.5;vec4 ob=o2.z>0.?T0(tM,p0):vec4(0.);
if(mb>.001&&c0.a>.5&&ob.z<.75){float d=T0(tD,p0).x;vec4 w=re*vec4(vec3(p0,d)*2.-1.,1.);vec2 v=(p0-(w.xy/w.w*.5+.5))*mb;float l=length(v/px);if(l>.6){v*=min(1.,46./l);float n=1.;for(int i=0;i<9;i++){vec2 q=p0+v*((float(i)+.5+j)/9.-.5);float k=step(.5,T0(t,q).a);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)k=0.;c+=smp(q)*k;n+=k;}c/=n;}}
// each car smears along its own path: its pixels streak, and its edges bleed over what is behind it
if(ob.z>.2&&c0.a>.5){vec2 v=ob.xy*o2.z;float l=length(v/px);if(l>.8){v*=min(1.,64./l);float n=0.,m=0.;vec3 s=vec3(0.);for(int i=0;i<10;i++){vec2 q=p0+v*((float(i)+.5+j)/10.-.5);if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||T0(t,q).a<.5)continue;float o=step(.75,T0(tM,q).z);if(ob.z>.75){s+=smp(q);n+=1.;}else{s+=smp(q)*o;n+=o;}m+=1.;}if(ob.z>.75){if(n>0.)c=s/n;}else if(n>0.)c=mix(c,s/n,n/max(m,1.));}}
if(gi>0.){vec3 g=T0(tG,p0).rgb;float M=max(c.r,max(c.g,c.b));c+=g*gi*(c/(M+.002)*.30+.02)*smoothstep(0.,.03,M+.012);}
if(on.w>.5){vec4 s=T0(tS,p0)*.36+(T0(tS,p0+sx)+T0(tS,p0-sx)+T0(tS,p0+vec2(sx.x,-sx.y))+T0(tS,p0-vec2(sx.x,-sx.y)))*.16;c=c*(1.-min(s.a,1.))+s.rgb;}
if(on.y>.5){vec2 q=T0(tV,u).rg;c+=vc*q.r*q.g*4.;}if(on.z>.5){float r=T0(tR,u).r;c+=rc*r*(.22+.78*(1.-exp(vp(u).z*.018)));}gl_FragColor=vec4(c,T0(t,u).a);}`, { fr: v(0), tD: v(null), iP: M4(), iV: M4(), t: v(null), tA: v(null), tV: v(null), tR: v(null), tM: v(null), tS: v(null), tG: v(null), gi: v(0), rc: v(new THREE.Color()), cam: v(V3()), re: M4(), vc: v(new THREE.Color()), on: v(new THREE.Vector4()), o2: v(new THREE.Vector4()), hz: v(Array.from({ length: 6 }, () => new THREE.Vector4())), hd: v([0, 0, 0, 0, 0, 0]), mir: v(0), asp: v(1.7), time: v(0), mb: v(0), px: v(new THREE.Vector2()), sx: v(new THREE.Vector2()) });
    this.down = quad(`uniform sampler2D t;uniform vec2 px;uniform float f;vec3 g(vec2 o){vec3 c=T0(t,u+o*px).rgb;return f>.5?c/(1.+max(c.r,max(c.g,c.b))*.05):c;}void main(){vec3 a=g(vec2(0.))*4.+g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.));gl_FragColor=vec4(a/8.,1.);}`, { t: v(null), px: v(new THREE.Vector2()), f: v(0) });
    this.up = quad(`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 a=vec3(0.);a+=T0(t,u+vec2(-1.,0.)*px).rgb+T0(t,u+vec2(1.,0.)*px).rgb+T0(t,u+vec2(0.,1.)*px).rgb+T0(t,u+vec2(0.,-1.)*px).rgb;a=a*2.+T0(t,u+vec2(-1.,-1.)*px).rgb+T0(t,u+vec2(1.,-1.)*px).rgb+T0(t,u+vec2(-1.,1.)*px).rgb+T0(t,u+px).rgb+T0(t,u).rgb*4.;gl_FragColor=vec4(a/16.*k,1.);}`, { t: v(null), px: v(new THREE.Vector2()), k: v(1) }); this.up.material.blending = THREE.CustomBlending; this.up.material.blendSrc = this.up.material.blendDst = THREE.OneFactor; this.up.material.transparent = true;
    this.lum = quad(`uniform sampler2D t,o;uniform float dt,first;void main(){float a=0.,w=0.;for(int y=0;y<6;y++)for(int x=0;x<6;x++){vec2 q=(vec2(float(x),float(y))+.5)/6.;float k=1.-.7*length(q-vec2(.5,.42));vec3 c=T0(t,q).rgb;a+=k*log(max(dot(c,vec3(.2126,.7152,.0722)),1e-3));w+=k;}float n=a/w,p=T0(o,vec2(.5)).r;gl_FragColor=vec4(mix(p,n,first>.5?1.:1.-exp(-dt*1.5)),0.,0.,1.);}`, { t: v(null), o: v(null), dt: v(.016), first: v(1) });
    this.fin = quad(`uniform vec4 fl;uniform vec3 flC;varying float fv;
vec3 flare(){vec2 A=vec2(fl.w,1.),p=(u-fl.xy)*A;float r=length(p);vec3 F=flC*(.34*exp(-r*7.)+.09*exp(-r*2.1))+vec3(.55,.72,1.)*.34*exp(-abs(p.y)*70.)*exp(-abs(p.x)*2.2);vec2 x=vec2(.5)-fl.xy;for(int i=0;i<5;i++){float k=i==0?.62:i==1?1.28:i==2?1.52:i==3?1.86:2.35,R=i==0?.035:i==1?.022:i==2?.075:i==3?.045:.15;float d=length((u-fl.xy-x*k)*A)/R;vec3 T=i==0?vec3(1.,.55,.25):i==1?vec3(.4,1.,.55):i==2?vec3(.35,.55,1.):i==3?vec3(1.,.8,.45):vec3(.5,.4,1.);F+=T*(smoothstep(1.,.86,d)*(.35+.65*d*d))*(i==4?.085:.22);}return F;}
uniform sampler2D t,tB,tL;uniform float ex,bl,time,sat,con,grain,vig,ca,auto,key,rainK,film,loc,ev;uniform vec3 lift,gam,gain,shT,hiT;uniform vec2 px;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 Z(vec3 c){c=max(c,0.);return c/(1.+c);}
vec3 aces(vec3 v){v=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.4329510)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
// AgX: bright colours drift to white the way film does instead of clipping to a flat hue. Works on a log scale, comes out display ready
vec3 agx(vec3 c){c=mat3(.8566271533,.1373189729,.1118982130,.0951212405,.7612419906,.0767994186,.0482516061,.1014390365,.8113023684)*c;c=(clamp(log2(max(c,1e-10)),-12.47393,4.026069)+12.47393)/16.5;vec3 a=c*c,b=a*a;c=15.5*b*a-40.14*b*c+31.96*b-6.868*a*c+.4298*a+.1191*c-.00232;float l=dot(c,vec3(.2126,.7152,.0722));c=pow(max(c,0.),vec3(1.22));c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,1.32);c=mat3(1.1968790052,-.0528968517,-.0529716355,-.0980208811,1.1519031299,-.0980434501,-.0990297441,-.0989611768,1.1510736726)*c;return pow(clamp(c,0.,1.),vec3(2.2));}
// a camera curve: straight through the middle, a soft toe for the blacks, a long shoulder for lamps and sky
vec3 gt(vec3 x){{float M=max(x.r,max(x.g,x.b));x+=vec3(.052,.050,.030)*M*smoothstep(.7,4.,M);}const float P=1.,a=1.06,m=.22,l=.40,c=1.30;const float l0=(P-m)*l/a,S0=m+l0,S1=m+a*l0,C2=a*P/(P-S1);vec3 w0=1.-smoothstep(0.,m,x),w2=step(m+l0,x),w1=1.-w0-w2;return m*pow(x/m,vec3(c))*w0+(m+a*(x-m))*w1+(P-(P-S1)*exp(-C2*(x-S0)/P))*w2;}
vec3 soft(vec3 c){float l=dot(c,vec3(.2126,.7152,.0722)),t=l*(1.+l/9.)/(1.+l);vec3 a=c*t/max(l,1e-4),b=c*(1.+c/9.)/(1.+c);return clamp(mix(a,b,clamp(t,0.,1.)),0.,1.);}
void main(){vec2 c=u-.5;float r2=dot(c,c);vec3 s;vec2 o=c*r2*ca;s=vec3(T0(t,u+o).r,T0(t,u).g,T0(t,u-o).b);
{vec3 a=Z(T0(t,u+vec2(0.,px.y)).rgb),b=Z(T0(t,u-vec2(0.,px.y)).rgb),e=Z(T0(t,u+vec2(px.x,0.)).rgb),f=Z(T0(t,u-vec2(px.x,0.)).rgb),z=Z(s),lo=min(z,min(min(a,b),min(e,f))),hi=max(z,max(max(a,b),max(e,f)));z=clamp(z+(z-(a+b+e+f)*.25)*.22,lo,hi);s=z/(1.001-z);}
vec3 bb=T0(tB,u).rgb*.1667;s=mix(s,bb,bl);float L=exp(T0(tL,vec2(.5)).r);float e=ex*mix(1.,clamp(key/max(L,.002),.62,1.75),auto)*ev;
// local exposure: each part of the picture is metered on its own, so shaded streets open up and the sky keeps its colour
if(loc>0.){float A=max(dot(bb,vec3(.2126,.7152,.0722))*e,1e-3),k=pow(clamp(.30/A,.16,5.),.34);k=mix(1.,k,loc);e*=k;}
s=film>3.5?soft(s*e*1.25):film>2.5?gt(s*e*.92):film>1.5?agx(s*e*1.30):film>.5?aces(s*e*1.18):clamp(s*e*.62,0.,1.);s=pow(max(s*gain+lift*(1.-s),0.),1./gam);float l=dot(s,vec3(.2126,.7152,.0722));s=mix(vec3(l),s,sat);s*=mix(shT,hiT,smoothstep(.08,.78,l));s=mix(s,s*s*(3.-2.*s),con);
s*=1.-smoothstep(.16,.62,r2*1.6)*vig;s=pow(clamp(s,0.,1.),vec3(1./2.2));s+=(h(u*913.7+fract(time)*7.)-.5)/255.;if(fv>.004)s=1.-(1.-s)*(1.-clamp(flare()*fv,0.,1.));gl_FragColor=vec4(s,1.);}`, { tD: v(null), fl: v(new THREE.Vector4(0, 0, 0, 1)), flC: v(new THREE.Color(1, .86, .62)), t: v(null), tB: v(null), tL: v(null), ex: v(1), bl: v(.05), time: v(0), sat: v(1), con: v(.2), grain: v(.02), vig: v(.17), ca: v(.006), auto: v(.7), key: v(.24), rainK: v(0), film: v(1), loc: v(0), ev: v(1), lift: v(new THREE.Color(0, 0, 0)), gam: v(V3(1, 1, 1)), gain: v(new THREE.Color(1, 1, 1)), shT: v(new THREE.Color(1, 1, 1)), hiT: v(new THREE.Color(1, 1, 1)), px: v(new THREE.Vector2()) }, null, 'varying vec2 u;varying float fv;uniform sampler2D tD;uniform vec4 fl;void main(){u=uv;fv=0.;if(fl.z>0.){for(int i=0;i<9;i++){vec2 q=fl.xy+vec2(float(i%3-1),float(i/3-1))*.0075;fv+=step(.99995,textureLod(tD,clamp(q,0.001,.999),0.).x);}fv*=fl.z/9.;}gl_Position=vec4(position.xy,0.,1.);}');
    // edges: find the direction of each step in brightness and blend along it (run after tone mapping, where the eye sees them)
    this.aa = quad(`uniform sampler2D t;uniform vec2 px;float Y(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){vec3 m=T0(t,u).rgb;float M=Y(m),n=Y(T0(t,u+vec2(0.,px.y)).rgb),s=Y(T0(t,u-vec2(0.,px.y)).rgb),e=Y(T0(t,u+vec2(px.x,0.)).rgb),w=Y(T0(t,u-vec2(px.x,0.)).rgb);float hi=max(M,max(max(n,s),max(e,w))),lo=min(M,min(min(n,s),min(e,w))),r=hi-lo;if(r<max(.035,hi*.09)){gl_FragColor=vec4(m,1.);return;}
float ne=Y(T0(t,u+px).rgb),sw=Y(T0(t,u-px).rgb),nw=Y(T0(t,u+vec2(-px.x,px.y)).rgb),se=Y(T0(t,u+vec2(px.x,-px.y)).rgb);
float H=abs(nw+ne-2.*n)+2.*abs(w+e-2.*M)+abs(sw+se-2.*s),V=abs(nw+sw-2.*w)+2.*abs(n+s-2.*M)+abs(ne+se-2.*e);bool vert=H>V;float a=vert?w:s,b=vert?e:n,ga=abs(a-M),gb=abs(b-M);float L=vert?px.x:px.y;if(ga>=gb)L=-L;float mid=.5*(M+(ga>=gb?a:b)),g=max(ga,gb)*.25;vec2 st=vert?vec2(0.,px.y):vec2(px.x,0.),q=u+(vert?vec2(L*.5,0.):vec2(0.,L*.5)),p1=q-st,p2=q+st;
float d1=Y(T0(t,p1).rgb)-mid,d2=Y(T0(t,p2).rgb)-mid;bool o1=abs(d1)>=g,o2=abs(d2)>=g;for(int i=0;i<7;i++){if(o1&&o2)break;float k=i<3?1.5:i<5?2.5:5.;if(!o1){p1-=st*k;d1=Y(T0(t,p1).rgb)-mid;o1=abs(d1)>=g;}if(!o2){p2+=st*k;d2=Y(T0(t,p2).rgb)-mid;o2=abs(d2)>=g;}}
float l1=vert?u.y-p1.y:u.x-p1.x,l2=vert?p2.y-u.y:p2.x-u.x,T=l1+l2,near=l1<l2?d1:d2;float f=(near<0.)!=(M-mid<0.)?.5-min(l1,l2)/T:0.;float av=(2.*(n+s+e+w)+ne+nw+se+sw)/12.,sb=clamp(abs(av-M)/r,0.,1.);sb=sb*sb*(3.-2.*sb);f=max(f,sb*sb*.55);gl_FragColor=vec4(T0(t,vert?u+vec2(f*L,0.):u+vec2(0.,f*L)).rgb,1.);}`, { t: v(null), px: v(new THREE.Vector2()) });
    // temporal upscaling: the scene is drawn small with a tiny shift each frame, and the frames are gathered into a sharp full-size picture. Every pixel is followed back along its own path (camera, other cars, your car) and held to the colours around it, so nothing smears
    this.taa = quad(DEP + `uniform sampler2D t,tH,tM;uniform mat4 re,rc,rg,iw;uniform vec4 wh[4];uniform vec2 jit,sz,hz;uniform float on,ob,kr;
vec3 K(vec3 c){c=max(c,0.);return c/(1.+max(c.r,max(c.g,c.b)));}vec3 iK(vec3 c){c=max(c,0.);return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
vec3 toY(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0.,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 frY(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
vec3 cat(vec2 q){vec2 p=q*hz,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/hz,d=(c+2.)/hz,m=(c+w2/w)/hz;
float A=w.x*w0.y,B=w0.x*w.y,C=w.x*w.y,D=w3.x*w.y,E=w.x*w3.y;return max((T0(tH,vec2(m.x,a.y)).rgb*A+T0(tH,vec2(a.x,m.y)).rgb*B+T0(tH,m).rgb*C+T0(tH,vec2(d.x,m.y)).rgb*D+T0(tH,vec2(m.x,d.y)).rgb*E)/(A+B+C+D+E),0.);}
void main(){vec2 q=(u+jit)*sz;ivec2 b=ivec2(floor(q)),mx=ivec2(sz)-1,dt=b;vec2 f=q-vec2(b)-.5;vec3 s=vec3(0.),m1=s,m2=s,lo=vec3(9.),hi=vec3(-9.);float ws=0.,wm=0.,dn=2.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 p=clamp(b+ivec2(x,y),ivec2(0),mx);vec3 c=toY(K(texelFetch(t,p,0).rgb));vec2 o=vec2(x,y)-f;float w=exp(-dot(o,o)*kr);s+=c*w;ws+=w;wm=max(wm,w);m1+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);float d=texelFetch(tD,p,0).x;if(d<dn){dn=d;dt=p;}}
s/=ws;if(on<.5){gl_FragColor=vec4(iK(frY(s)),1.);return;}
vec2 uv=(vec2(dt)+.5)/sz;float car=T0(t,uv).a;vec4 cp=vec4(vec3(uv,dn)*2.-1.,1.),w=re*cp;if(car<.5){vec4 P=iw*cp;P.xyz/=P.w;bool wl=false;for(int i=0;i<4;i++)if(distance(P.xyz,wh[i].xyz)<wh[i].w)wl=true;w=(wl?rg:rc)*cp;}vec2 v=uv-jit-(w.xy/w.w*.5+.5);if(ob>.5&&car>.5){vec4 m=T0(tM,uv);if(m.z>.75)v=m.xy-jit;}
vec2 h=u-v;if(h.x<0.||h.y<0.||h.x>1.||h.y>1.){gl_FragColor=vec4(iK(frY(s)),1.);return;}
m1/=9.;vec3 sd=sqrt(max(m2/9.-m1*m1,0.)),e=sd*1.15+.0015,H=toY(K(cat(h)));vec3 d=H-m1,a=abs(d)/e;float k=max(a.x,max(a.y,a.z));if(k>1.)H=m1+d/k;H=clamp(H,lo-.002,hi+.002);
float mv=length(v*hz),al=mix(.045,.13,wm)+min(mv*.004,.06);gl_FragColor=vec4(iK(frY(mix(H,s,al))),1.);}`, { tD: v(null), iP: M4(), t: v(null), tH: v(null), tM: v(null), re: M4(), rc: M4(), rg: M4(), iw: M4(), wh: v(Array.from({ length: 4 }, () => new THREE.Vector4())), jit: v(new THREE.Vector2()), sz: v(new THREE.Vector2()), hz: v(new THREE.Vector2()), on: v(0), ob: v(0), kr: v(2.6) }); this.P0 = new THREE.Matrix4(); this.carP = new THREE.Matrix4(); this.grpP = new THREE.Matrix4(); this.fr = 0;
    // a real lens: what is in focus stays sharp, what is nearer or farther opens up into soft discs. For photos, replays, the free camera and the garage
    const COC = 'uniform float f,ap,mx;float coc(vec2 p){float z=-vp(p).z;return clamp(ap*(z-f)/(max(z,.05)*f),-mx,mx);}';
    this.dA = quad(DEP + COC + `uniform sampler2D t;uniform vec2 px;void main(){vec2 o=px*.5;vec3 s=vec3(0.);float w=0.,c0=coc(u),mc=c0;for(int i=0;i<4;i++){vec2 q=u+vec2(i%2==0?-o.x:o.x,i<2?-o.y:o.y);vec3 c=min(T0(t,q).rgb,vec3(40.));float c1=coc(q),k=1./(1.+max(c.r,max(c.g,c.b))*.10);s+=c*k;w+=k;if(c1<mc)mc=c1;}gl_FragColor=vec4(s/w,mc);}`, { fr: v(0), tD: v(null), iP: M4(), f: v(6), ap: v(0), mx: v(.016), t: v(null), px: v(new THREE.Vector2()) });
    this.dB = quad(`uniform sampler2D t;uniform vec2 px;uniform float R,fr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+fr*5.588238,vec2(.06711056,.00583715))));}
void main(){vec4 c0=T0(t,u);float cs=abs(c0.a)/px.y,j=ign(gl_FragCoord.xy)*6.2831853,far=max(c0.a,0.)/px.y;vec3 s=c0.rgb;float n=1.,al=0.;const int N=56;for(int i=0;i<N;i++){float r=R*sqrt((float(i)+.7)/float(N)),a=float(i)*2.3999632+j;vec4 c=T0(t,u+vec2(cos(a),sin(a))*r*px);float k=abs(c.a)/px.y;if(c.a>c0.a)k=min(k,cs*1.6+.5);float m=smoothstep(r-1.,r+1.,k);s+=mix(s/n,c.rgb,m);n+=1.;if(c.a<0.)al+=m;}
gl_FragColor=vec4(s/n,max(clamp(cs*.6-.35,0.,1.),clamp(al/float(N)*2.6,0.,1.)));}`, { t: v(null), px: v(new THREE.Vector2()), R: v(12), fr: v(0) });
    this.dC = quad(`uniform sampler2D t,b;uniform vec2 px;void main(){vec4 B=T0(b,u)*.28+(T0(b,u+px*vec2(1.,0.))+T0(b,u-px*vec2(1.,0.))+T0(b,u+px*vec2(0.,1.))+T0(b,u-px*vec2(0.,1.)))*.18;gl_FragColor=vec4(mix(T0(t,u).rgb,B.rgb,smoothstep(.02,.75,B.a)),1.);}`, { t: v(null), b: v(null), px: v(new THREE.Vector2()) });
    // to the screen: bicubic, held inside the range of the pixels around it so nothing rings, then a little local contrast back
    this.big = quad(`uniform sampler2D t;uniform vec2 px,sz;uniform float shp,time,grain;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
void main(){vec2 p=u*sz,c=floor(p-.5)+.5,f=p-c;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w12=w1+w2,t0=(c-1.)*px,t3=(c+2.)*px,t12=(c+w2/w12)*px;
vec3 s=T0(t,vec2(t12.x,t0.y)).rgb*w12.x*w0.y+T0(t,vec2(t0.x,t12.y)).rgb*w0.x*w12.y+T0(t,t12).rgb*w12.x*w12.y+T0(t,vec2(t3.x,t12.y)).rgb*w3.x*w12.y+T0(t,vec2(t12.x,t3.y)).rgb*w12.x*w3.y;s/=w12.x*w0.y+w0.x*w12.y+w12.x*w12.y+w3.x*w12.y+w12.x*w3.y;
vec3 a=T0(t,c*px).rgb,b=T0(t,(c+vec2(1.,0.))*px).rgb,d=T0(t,(c+vec2(0.,1.))*px).rgb,e=T0(t,(c+1.)*px).rgb,lo=min(min(a,b),min(d,e)),hi=max(max(a,b),max(d,e));vec3 av=(T0(t,u+vec2(0.,px.y)).rgb+T0(t,u-vec2(0.,px.y)).rgb+T0(t,u+vec2(px.x,0.)).rgb+T0(t,u-vec2(px.x,0.)).rgb)*.25;vec3 r=hi-lo;s=clamp(s+(s-av)*shp,lo-r*.08,hi+r*.08);s+=(h(gl_FragCoord.xy*.731+time)-.5)*grain;gl_FragColor=vec4(s,1.);}`, { t: v(null), px: v(new THREE.Vector2()), sz: v(new THREE.Vector2()), shp: v(.5), time: v(0), grain: v(.01) });
    this.rts = []; const l = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false }); this.L = [l(), l()];
  }
  size(w, h, msaa, tw = 0, th = 0) {
    for (const t of this.rts) t.dispose(); w = Math.max(16, w | 0); h = Math.max(16, h | 0); this.w = w; this.h = h; const mk = (a, b, o = {}) => { const t = new THREE.WebGLRenderTarget(Math.max(2, a | 0), Math.max(2, b | 0), { type: THREE.HalfFloatType, depthBuffer: false, ...o }); this.rts.push(t); return t; };
    this.rts = []; const dt = new THREE.DepthTexture(w, h, THREE.UnsignedIntType); dt.minFilter = dt.magFilter = THREE.NearestFilter; this.main = mk(w, h, { depthBuffer: true, samples: msaa, depthTexture: dt }); this.rts.push(dt); this.out = mk(w, h); const B = { type: THREE.UnsignedByteType }; this.tw = tw = tw ? Math.max(w, tw | 0) : 0; this.th = th = tw ? Math.max(h, th | 0) : 0; if (tw) { this.H = [mk(tw, th), mk(tw, th)]; this.ld = mk(tw, th, B); this.le = this.ld; } else { this.ld = mk(w, h, B); this.le = mk(w, h, B); } this.a0 = mk(w / 2, h / 2, B); this.a1 = mk(w / 2, h / 2, B); this.r0 = mk(w / 4, h / 4, B); this.r1 = mk(w / 4, h / 4, B); this.v0 = mk(w / 3, h / 3, B); this.v1 = mk(w / 3, h / 3, B); this.sm = mk(w / 2, h / 2); this.f0 = null; this.g0 = this.g1 = null; if (this.opt.gi) { this.g0 = mk(w / 2, h / 2); this.g1 = mk(w / 2, h / 2); } this.mv = mk(w / 2, h / 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.b = []; let a = w / 2, b = h / 2;  for (let i = 0; i < 6 && Math.min(a, b) > 6; i++) { this.b.push(mk(a, b)); a /= 2; b /= 2; } this.first = true;
  }
  go(q, t) { this.r.setRenderTarget(t); q.render(this.r); }
  render(scene, cam, o) {
    const r = this.r, op = this.opt, D = this.main.depthTexture, T = this.tw > 0, fr = this.fr = T ? (this.fr + 1) % 64 : 0; for (const q of [this.ao, this.vol, this.ray, this.comb]) if (q.u.fr) q.u.fr.value = fr;
    let jx = 0, jy = 0; if (T) { const hal = (i, b) => { let f = 1, r = 0; for (; i > 0; i = i / b | 0) { f /= b; r += f * (i % b); } return r; }, i = fr % 16 + 1; jx = (hal(i, 2) - .5) / this.w; jy = (hal(i, 3) - .5) / this.h; this.P0.copy(cam.projectionMatrix); this.vp0 = (this.vp0 || new THREE.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); const e = cam.projectionMatrix.elements; e[8] -= jx * 2; e[9] -= jy * 2; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); }
    r.setRenderTarget(this.main); r.clear(); r.render(scene, cam);
    const iP = cam.projectionMatrixInverse, vp = this.tmp.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    if (op.ao) { const x = this.ao.u; x.tD.value = D; x.iP.value.copy(iP); x.px.value.set(1 / this.w, 1 / this.h); x.k.value = cam.projectionMatrix.elements[5] * .5; this.go(this.ao, this.a0); const y = this.blur.u; y.tD.value = D; y.iP.value.copy(iP); y.t.value = this.a0.texture; y.px.value.set(2 / this.w, 2 / this.h); this.go(this.blur, this.a1); }
    const gi = op.gi && o.gi > 0; if (gi) { if (!this.g0) { const mk = () => { const t = new THREE.WebGLRenderTarget(this.w / 2 | 0, this.h / 2 | 0, { type: THREE.HalfFloatType, depthBuffer: false }); this.rts.push(t); return t; }; this.g0 = mk(); this.g1 = mk(); } const x = this.gi.u; x.tD.value = D; x.t.value = this.main.texture; x.iP.value.copy(iP); x.px.value.set(1 / this.w, 1 / this.h); x.k.value = cam.projectionMatrix.elements[5] * .5; x.fr.value = fr; this.go(this.gi, this.g0); const y = this.giB.u; y.tD.value = D; y.iP.value.copy(iP); for (const [a, b, s] of [[this.g0, this.g1, 2], [this.g1, this.g0, 7]]) { y.t.value = a.texture; y.px.value.set(s / this.w, s / this.h); this.go(this.giB, b); } }
    const vol = op.vol && o.vol && o.s0?.shadow.map; if (vol) { const x = this.vol.u; x.tD.value = D; x.iP.value.copy(iP); x.iV.value.copy(cam.matrixWorld); x.cam.value.copy(cam.position); x.sun.value.copy(W.gSun.value); x.s0.value = o.s0.shadow.map.texture; x.m0.value.copy(o.s0.shadow.matrix); x.on1.value = o.s1?.shadow.map ? 1 : 0; x.s1.value = (o.s1?.shadow.map || o.s0.shadow.map).texture; if (o.s1) x.m1.value.copy(o.s1.shadow.matrix); x.dens.value.set(o.vol[0], o.vol[1]); this.go(this.vol, this.v0); const y = this.blur.u; y.tD.value = D; y.iP.value.copy(iP); y.t.value = this.v0.texture; y.px.value.set(3 / this.w, 3 / this.h); this.go(this.blur, this.v1); }
    let rays = 0; if (op.crep && o.rayC) { const p = this.sp ??= V3(); p.copy(W.gSun.value).multiplyScalar(5000).add(cam.position).project(cam); const f = this.fw ??= V3(); cam.getWorldDirection(f); const k = f.dot(W.gSun.value), e = Math.max(Math.abs(p.x), Math.abs(p.y)); rays = k > .1 && p.z < 1 ? Math.min(1, (k - .1) * 4) * Math.min(1, Math.max(0, (2.2 - e) / .9)) : 0; if (rays > .01) { const x = this.ray.u; x.tD.value = D; x.sp.value.set(p.x * .5 + .5, p.y * .5 + .5, rays); x.asp.value = this.w / this.h; this.go(this.ray, this.r0); const y = this.blur.u; y.tD.value = D; y.iP.value.copy(iP); y.t.value = this.r0.texture; y.px.value.set(4 / this.w, 4 / this.h); this.go(this.blur, this.r1); this.comb.u.rc.value.copy(o.rayC); } else rays = 0; }
    const smk = o.smoke ? o.smoke.render(r, cam, this.sm, D) : false, ob = op.omb && !this.first && !o.cut && this.obj.g.instanceCount > 0; if (ob) this.obj.render(r, cam, this.mv, D, this.prev);
    { const x = this.comb.u; x.tM.value = this.mv.texture; x.gi.value = gi ? o.gi : 0; x.tG.value = gi ? this.g0.texture : null; x.tS.value = this.sm.texture; x.sx.value.set(1.1 / this.sm.width, 1.1 / this.sm.height); x.asp.value = this.w / this.h; x.time.value = o.time; x.iV.value.copy(cam.matrixWorld); x.cam.value.copy(cam.position); x.o2.value.set(op.haze ? 1 : 0, o.ground || 0, ob ? o.omb : 0, 0); x.mir.value = op.haze ? o.mir || 0 : 0; x.tR.value = this.r1.texture; x.tD.value = D; x.t.value = this.main.texture; x.tA.value = this.a1.texture; x.tV.value = this.v1.texture; x.on.value.set(op.ao ? 1 : 0, vol ? 1 : 0, rays ? 1 : 0, smk ? 1 : 0); x.iP.value.copy(iP); x.vc.value.copy(o.volC); x.px.value.set(1 / this.w, 1 / this.h); x.mb.value = op.mb && !this.first && !o.cut ? o.mb : 0; x.re.value.copy(vp).invert().premultiply(this.prev); this.go(this.comb, this.out); }
    let src = this.out; if (T) { const x = this.taa.u, on = !this.first && !o.cut; x.tD.value = D; x.t.value = this.out.texture; x.tH.value = this.H[0].texture; x.tM.value = this.mv.texture; x.ob.value = ob ? 1 : 0; x.on.value = on ? 1 : 0; x.jit.value.set(jx, jy); x.sz.value.set(this.w, this.h); x.hz.value.set(this.tw, this.th); const iv = this.iv ||= new THREE.Matrix4(); iv.copy(vp).invert(); x.re.value.multiplyMatrices(this.prev, iv); if (o.car) { const m = this.cm ||= new THREE.Matrix4(); m.copy(o.car).invert(); x.rc.value.copy(this.prev).multiply(this.carP).multiply(m).multiply(iv); this.carP.copy(o.car); m.copy(o.grp).invert(); x.rg.value.copy(this.prev).multiply(this.grpP).multiply(m).multiply(iv); this.grpP.copy(o.grp); x.iw.value.copy(iv); for (let i = 0; i < 4; i++) x.wh.value[i].copy(o.wh[i]); } else { x.rc.value.copy(x.re.value); x.rg.value.copy(x.re.value); } this.go(this.taa, this.H[1]); this.H.reverse(); src = this.H[0]; this.prev.copy(this.vp0); cam.projectionMatrix.copy(this.P0); cam.projectionMatrixInverse.copy(this.P0).invert(); } else this.prev.copy(vp); let pic = src;
    if (o.dof && o.dof.a > .001) { const w = pic.width, h = pic.height; if (!this.f0) { const mk = (a, b) => { const t = new THREE.WebGLRenderTarget(a | 0, b | 0, { type: THREE.HalfFloatType, depthBuffer: false }); this.rts.push(t); return t; }; this.f0 = mk(w / 2, h / 2); this.f1 = mk(w / 2, h / 2); this.f2 = mk(w, h); }
      const a = this.dA.u, b = this.dB.u, c = this.dC.u; a.tD.value = D; a.iP.value.copy(iP); a.t.value = pic.texture; a.px.value.set(1 / w, 1 / h); a.f.value = o.dof.z; a.ap.value = o.dof.a; a.mx.value = .017; this.go(this.dA, this.f0); b.t.value = this.f0.texture; b.px.value.set(1 / this.f0.width, 1 / this.f0.height); b.R.value = .017 * this.f0.height; b.fr.value = T ? fr : 0; this.go(this.dB, this.f1); c.t.value = pic.texture; c.b.value = this.f1.texture; c.px.value.set(1 / this.f1.width, 1 / this.f1.height); this.go(this.dC, this.f2); pic = src = this.f2; }
    const n = this.b.length; { const x = this.down.u; for (let i = 0; i < n; i++) { x.t.value = src.texture; x.px.value.set(1 / src.width, 1 / src.height); x.f.value = i ? 0 : 1; this.go(this.down, this.b[i]); src = this.b[i]; } }
    { const x = this.lum.u; x.t.value = this.b[n - 1].texture; x.o.value = this.L[0].texture; x.dt.value = o.dt; x.first.value = this.first ? 1 : 0; this.go(this.lum, this.L[1]); this.L.reverse(); }
    if (op.bloom) { const x = this.up.u, ac = r.autoClear; r.autoClear = false; for (let i = n - 1; i > 0; i--) { x.t.value = this.b[i].texture; x.px.value.set(1 / this.b[i].width, 1 / this.b[i].height); x.k.value = 1; this.go(this.up, this.b[i - 1]); } r.autoClear = ac; }
    const f = this.fin.u; f.tD.value = D; if (o.fl) f.fl.value.copy(o.fl); else f.fl.value.z = 0; f.t.value = pic.texture; f.tB.value = this.b[0].texture; f.tL.value = this.L[0].texture; f.px.value.set(1 / pic.width, 1 / pic.height); f.bl.value = op.bloom ? o.bloom : 0; f.time.value = o.time; this.go(this.fin, this.ld); if (!T) { const x = this.aa.u; x.t.value = this.ld.texture; x.px.value.set(1 / this.w, 1 / this.h); this.go(this.aa, this.le); } { const x = this.big.u; x.t.value = this.le.texture; x.px.value.set(1 / pic.width, 1 / pic.height); x.sz.value.set(pic.width, pic.height); x.shp.value = T ? .85 : .5; x.time.value = o.time; x.grain.value = f.grain.value; this.go(this.big, null); } this.first = false;
  }
}
