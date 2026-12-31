// Planar reflection, SSAO, sun shafts, motion blur, colour grading, SSS, dust
window.CineFX = (function () {
  const V = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }';
  const F = `
  uniform sampler2D tCol, tDepth; uniform vec2 px, sun; uniform float blur, rays, ao, near, far, time;
  uniform vec3 tint; varying vec2 vUv;
  float iz(vec2 u){ float d=texture2D(tDepth,u).x; return (far-d*(far-near))/(near*far); } // 1/viewZ
  void main(){
    vec3 c=texture2D(tCol,vUv).rgb;
    // radial motion blur, centre stays sharp
    vec2 d=(vUv-vec2(.5,.45)); float k=blur*smoothstep(.12,.7,length(d));
    if(k>0.001){ for(int i=1;i<8;i++) c+=texture2D(tCol,vUv-d*k*float(i)/8.).rgb; c/=8.; }
    // ambient occlusion from opposite depth pairs
    if(ao>0.){ float w=iz(vUv), z=1./w, o=0.;
      for(int i=0;i<4;i++){ float a=float(i)*.785; vec2 s=vec2(cos(a),sin(a))*px*7.;
        float r=((iz(vUv+s)+iz(vUv-s))*.5-w)*z; o+=clamp(r*40.,0.,1.)*step(r,.12); }
      c*=1.-ao*o*.25*(1.-smoothstep(60.,140.,z)); }
    // volumetric sun shafts
    if(rays>0.){ vec2 st=(sun-vUv)/24., u=vUv; float a=0., w=1.;
      for(int i=0;i<24;i++){ u+=st; a+=max(dot(texture2D(tCol,u).rgb,vec3(.33))-.72,0.)*w; w*=.93; }
      c+=vec3(1.,.72,.42)*a*rays*.22*(1.-smoothstep(.1,.9,length(sun-vUv))); }
    // grade: contrast, saturation, split tone, vignette, grain
    c=mix(c,c*c*(3.-2.*c),.22);
    float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12);
    c*=mix(vec3(.93,.99,1.08),tint,smoothstep(.1,.8,l));
    c*=1.-.32*smoothstep(.35,.85,length(vUv-.5));
    c+=(fract(sin(dot(vUv+fract(time),vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
    gl_FragColor=vec4(c,1.);
  }`;

  function noiseTex() { // tiling fBm value noise for roughness variation
    const N = 128, c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const vn = (x, y, p) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j;
      const a = h(i % p, j % p), b = h((i + 1) % p, j % p), c2 = h(i % p, (j + 1) % p), d = h((i + 1) % p, (j + 1) % p);
      return a + (b - a) * u + (c2 - a) * v + (a - b - c2 + d) * u * v; };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let n = 0; for (let o = 0; o < 4; o++) { const p = 4 << o; n += vn(x / N * p, y / N * p, p) / (2 << o); }
      const k = (y * N + x) * 4; img.data[k] = img.data[k + 1] = img.data[k + 2] = 120 + n * 135; img.data[k + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }

  function sss(mat, hex) { // back-lit translucency
    mat.onBeforeCompile = s => {
      s.uniforms.sssTint = { value: new THREE.Color(hex) };
      s.fragmentShader = 'uniform vec3 sssTint;\n' + s.fragmentShader.replace('#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        #if NUM_DIR_LIGHTS > 0
          vec3 L = directionalLights[0].direction;
          float back = pow(saturate(dot(geometry.viewDir, -L)), 3.0) * 0.8 + saturate(dot(-geometry.normal, L)) * 0.45;
          reflectedLight.directDiffuse += sssTint * directionalLights[0].color * back * 0.5;
        #endif`);
    };
    mat.customProgramCacheKey = () => 'sss';
    return mat;
  }

  function create(renderer, scene, camera) {
    let rt = null, mirrorRT = null, lastT = 0, speed = 0;
    const last = new THREE.Vector3(), size = new THREE.Vector2(), v = new THREE.Vector3(), dir = new THREE.Vector3();
    const u = { tCol: { value: null }, tDepth: { value: null }, px: { value: new THREE.Vector2() }, sun: { value: new THREE.Vector2() },
      blur: { value: 0 }, rays: { value: 0 }, ao: { value: 0 }, near: { value: camera.near }, far: { value: camera.far },
      time: { value: 0 }, tint: { value: new THREE.Color(1.07, 1.0, 0.92) } };
    const quad = new THREE.Scene(), qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: F, depthTest: false })));

    // planar reflection: mirrored camera drawn onto a wet-ground overlay
    const mCam = new THREE.PerspectiveCamera(), clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.08)];
    const mu = { tRef: { value: null }, mat: { value: new THREE.Matrix4() }, amt: { value: 0 } };
    const mirror = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.ShaderMaterial({
      uniforms: mu, transparent: true, depthWrite: false,
      vertexShader: 'uniform mat4 mat; varying vec4 p; varying vec3 w; void main(){ vec4 q=modelMatrix*vec4(position,1.); w=q.xyz; p=mat*q; gl_Position=projectionMatrix*viewMatrix*q; }',
      fragmentShader: `uniform sampler2D tRef; uniform float amt; varying vec4 p; varying vec3 w;
        void main(){ vec3 e=normalize(cameraPosition-w);
          vec2 rip=vec2(sin(w.x*3.1+w.z*1.7),sin(w.z*2.3-w.x))*.004;
          float fr=.12+.88*pow(1.-max(e.y,0.),4.);
          float fade=1.-smoothstep(35.,75.,distance(w.xz,cameraPosition.xz));
          gl_FragColor=vec4(texture2D(tRef,p.xy/p.w+rip).rgb, amt*fr*fade); }` }));
    mirror.rotation.x = -Math.PI / 2; mirror.position.y = 0.05; mirror.visible = false; scene.add(mirror);

    // tyre dust particles
    const N = 90, pos = new Float32Array(N * 3).fill(-50), life = new Float32Array(N);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dot = document.createElement('canvas'); dot.width = dot.height = 32;
    const dg = dot.getContext('2d'), gr = dg.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); dg.fillStyle = gr; dg.fillRect(0, 0, 32, 32);
    const dust = new THREE.Points(geo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dot), color: 0xc9a98a, size: 1.1, transparent: true, opacity: 0.22, depthWrite: false }));
    dust.frustumCulled = false; scene.add(dust);
    let next = 0;

    function render(level, wet, car, sunObj) {
      const now = performance.now() / 1000, dt = Math.min(0.05, now - lastT) || 0.016; lastT = now;
      const moved = car.position.distanceTo(last); last.copy(car.position);
      speed += ((moved < 5 ? moved / dt : 0) - speed) * Math.min(1, dt * 5);
      for (let i = 0; i < N; i++) { life[i] -= dt; pos[i * 3 + 1] += life[i] > 0 ? dt * 0.8 : -100; }
      if (speed > 12) { const i = next = (next + 1) % N; life[i] = 0.8;
        v.set((Math.random() - 0.5) * 1.9, 0.25, 2.1).applyQuaternion(car.quaternion).add(car.position); v.toArray(pos, i * 3); }
      geo.attributes.position.needsUpdate = true;

      if (level === 'low') { mirror.visible = dust.visible = false; renderer.setRenderTarget(null); renderer.render(scene, camera); return; }
      dust.visible = true;
      const high = level !== 'medium';
      renderer.getDrawingBufferSize(size);
      if (!rt || rt.width !== size.x || rt.height !== size.y) {
        if (rt) { rt.depthTexture.dispose(); rt.dispose(); mirrorRT.dispose(); }
        rt = new THREE.WebGLRenderTarget(size.x, size.y);
        rt.depthTexture = new THREE.DepthTexture(size.x, size.y, THREE.UnsignedIntType);
        mirrorRT = new THREE.WebGLRenderTarget(size.x >> 1, size.y >> 1);
      }
      const amt = high ? Math.min(0.75, wet) : 0;
      mirror.visible = false;
      if (amt > 0.03) {
        camera.updateMatrixWorld();
        camera.getWorldDirection(dir);
        mCam.position.copy(camera.position); mCam.position.y *= -1;
        mCam.up.set(0, 1, 0).applyQuaternion(camera.quaternion); mCam.up.y *= -1;
        dir.y *= -1; mCam.lookAt(v.copy(mCam.position).add(dir));
        mCam.projectionMatrix.copy(camera.projectionMatrix); mCam.updateMatrixWorld();
        mu.mat.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1)
          .multiply(mCam.projectionMatrix).multiply(mCam.matrixWorldInverse);
        dust.visible = false;
        renderer.clippingPlanes = clip; renderer.setRenderTarget(mirrorRT); renderer.render(scene, mCam);
        renderer.clippingPlanes = [];
        dust.visible = mirror.visible = true;
        mirror.position.x = car.position.x; mirror.position.z = car.position.z;
        mu.tRef.value = mirrorRT.texture; mu.amt.value = amt;
      }
      renderer.setRenderTarget(rt); renderer.render(scene, camera);
      v.copy(sunObj.position).project(camera);
      u.sun.value.set(v.x * 0.5 + 0.5, v.y * 0.5 + 0.5);
      u.rays.value = high && v.z < 1 ? Math.max(0, 1 - wet) : 0;
      u.blur.value = high ? Math.min(0.07, Math.max(0, speed - 18) * 0.0018) : 0;
      u.ao.value = high ? 0.55 : 0;
      u.tCol.value = rt.texture; u.tDepth.value = rt.depthTexture; u.px.value.set(1 / size.x, 1 / size.y); u.time.value = now;
      renderer.setRenderTarget(null); renderer.render(quad, qCam);
    }
    return { render };
  }
  return { create, sss, noiseTex };
})();
