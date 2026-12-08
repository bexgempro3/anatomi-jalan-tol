import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { PALETTE } from "./palette.js";
import { lerp } from "./prng.js";

/**
 * Procedural Studio-Daylight IBL environment + morning directional shadow rig
 * + WebGL2 HDR EffectComposer (RenderPass -> GTAOPass -> OutputPass).
 */
export function createLightingAndComposer(renderer, scene, camera, { width = 1280, height = 720, enableGtao = true } = {}) {
  // 1. Procedural IBL room with warm morning zenith + cool architectural bounce
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xdfe9ef);

  const skyDomeGeo = new THREE.SphereGeometry(20, 24, 16);
  const skyDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(0xf0f4f5) },
      uMid: { value: new THREE.Color(0xd0e0ea) },
      uBot: { value: new THREE.Color(0x9a8f82) },
    },
    vertexShader: `varying vec3 vPos; void main(){ vPos = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uMid, uBot; varying vec3 vPos;
      void main(){
        float h = vPos.y;
        vec3 col = h > 0.0 ? mix(uMid, uTop, pow(h, 0.7)) : mix(uMid, uBot, pow(-h, 0.6));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyDomeGeo, skyDomeMat));

  // Warm softbox sun panel + cool fill panel for crisp metal/glass highlights
  const panelGeo = new THREE.PlaneGeometry(12, 8);
  const warmPanel = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0xfff0d6 }));
  warmPanel.position.set(-10, 12, 10);
  warmPanel.lookAt(0, 0, 0);
  envScene.add(warmPanel);

  const coolPanel = new THREE.Mesh(panelGeo, new THREE.MeshBasicMaterial({ color: 0xd0e6f7 }));
  coolPanel.position.set(12, 8, -10);
  coolPanel.lookAt(0, 0, 0);
  envScene.add(coolPanel);

  const envRT = pmrem.fromScene(envScene, 0.035);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.78;
  pmrem.dispose();

  // 2. Sky cyclorama dome in main scene (tracks camera or spans huge sphere)
  const bgDomeGeo = new THREE.SphereGeometry(195, 32, 20);
  const bgUniforms = {
    uZenith: { value: new THREE.Color(PALETTE.SKY_ZENITH) },
    uHorizon: { value: new THREE.Color(PALETTE.SKY_HORIZON) },
    uGround: { value: new THREE.Color(PALETTE.STUDIO_FLOOR) },
  };
  const bgDomeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: bgUniforms,
    vertexShader: `varying vec3 vWorld; void main(){ vec4 wp = modelMatrix * vec4(position,1.0); vWorld = wp.xyz; gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: `
      uniform vec3 uZenith, uHorizon, uGround; varying vec3 vWorld;
      void main(){
        float h = normalize(vWorld).y;
        vec3 c = h >= 0.0
          ? mix(uHorizon, uZenith, smoothstep(0.0, 0.55, h))
          : mix(uHorizon, uGround, smoothstep(0.0, 0.25, -h));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  const bgDome = new THREE.Mesh(bgDomeGeo, bgDomeMat);
  scene.add(bgDome);

  const fog = new THREE.FogExp2(PALETTE.FOG, 0.0042);
  scene.fog = fog;

  // 3. Lights: 1 crisp shadow-casting morning sun + cool hemisphere + warm rim
  const sunLight = new THREE.DirectionalLight(0xfff3e0, 2.55);
  sunLight.position.set(-28, 34, 24);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.bias = -0.0004;
  sunLight.shadow.normalBias = 0.025;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 140;
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 24;
  sunLight.shadow.camera.bottom = -24;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const hemiLight = new THREE.HemisphereLight(0xdcebf7, 0x8d8275, 0.62);
  scene.add(hemiLight);

  const rimLight = new THREE.DirectionalLight(0xffe7c2, 0.58);
  rimLight.position.set(22, 16, -24);
  scene.add(rimLight);

  // 4. HDR MSAA RenderTarget + EffectComposer
  const maxSamples = Math.min(4, renderer.capabilities.maxSamples || 0);
  const rt = new THREE.WebGLRenderTarget(width, height, {
    type: THREE.HalfFloatType,
    samples: maxSamples,
  });
  const composer = new EffectComposer(renderer, rt);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  let gtaoPass = null;
  if (enableGtao) {
    gtaoPass = new GTAOPass(scene, camera, width, height);
    gtaoPass.output = GTAOPass.OUTPUT.Default;
    gtaoPass.updateGtaoMaterial({
      radius: 0.42,
      distanceExponent: 1.6,
      thickness: 1.0,
      scale: 1.05,
      samples: 8,
      distanceFallOff: 1.0,
    });
    gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 4,
      rings: 2,
      samples: 8,
    });
    composer.addPass(gtaoPass);
  }

  composer.addPass(new OutputPass());

  // Helper colors for rain & thermal atmosphere interpolation
  const _cClearZen = new THREE.Color(PALETTE.SKY_ZENITH);
  const _cClearHor = new THREE.Color(PALETTE.SKY_HORIZON);
  const _cClearFog = new THREE.Color(PALETTE.FOG);
  const _cRainZen = new THREE.Color(PALETTE.RAIN_SKY_ZENITH);
  const _cRainHor = new THREE.Color(PALETTE.RAIN_SKY_HORIZON);
  const _cRainFog = new THREE.Color(PALETTE.RAIN_FOG);
  const _cSunMorning = new THREE.Color(0xfff3e0);
  const _cSunWarm = new THREE.Color(0xffdcb0);
  const _cSunRain = new THREE.Color(0xd9e3eb);

  function updateAtmosphere({
    rain = 0,
    warmth = 0,
    focusX = 0,
    focusY = 2,
    focusZ = 0,
    shadowRadius = 24,
    sunAzimuthShift = 0,
  } = {}) {
    bgDome.position.copy(camera.position);

    bgUniforms.uZenith.value.copy(_cClearZen).lerp(_cRainZen, rain);
    bgUniforms.uHorizon.value.copy(_cClearHor).lerp(_cRainHor, rain);
    fog.color.copy(_cClearFog).lerp(_cRainFog, rain);
    fog.density = lerp(0.0040, 0.0068, rain);

    sunLight.color.copy(_cSunMorning).lerp(_cSunWarm, warmth).lerp(_cSunRain, rain * 0.85);
    sunLight.intensity = lerp(2.55 + warmth * 0.35, 1.65, rain);
    hemiLight.intensity = lerp(0.62, 0.85, rain);

    // Tighten directional shadow frustum cleanly around active shot subject
    const ox = -26 + sunAzimuthShift * 12;
    const oy = 32 - warmth * 6;
    const oz = 22 - sunAzimuthShift * 6;
    sunLight.position.set(focusX + ox, focusY + oy, focusZ + oz);
    sunLight.target.position.set(focusX, focusY, focusZ);
    sunLight.target.updateMatrixWorld();

    const sc = sunLight.shadow.camera;
    sc.left = -shadowRadius;
    sc.right = shadowRadius;
    sc.top = shadowRadius;
    sc.bottom = -shadowRadius;
    sc.far = 120 + shadowRadius;
    sc.updateProjectionMatrix();
  }

  return { composer, gtaoPass, sunLight, updateAtmosphere };
}
