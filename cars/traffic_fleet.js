(function (global) {
  'use strict';

  function resolveHelpers(THREE, helpers) {
    const h = helpers || {};
    const localCache = {};

    const boxGeo = h.boxGeo || function (w, bh, d) {
      const k = `b_${w}_${bh}_${d}`;
      return localCache[k] || (localCache[k] = new THREE.BoxGeometry(w, bh, d));
    };

    const cylGeo = h.cylGeo || function (rt, rb, ch, s = 10) {
      const k = `c_${rt}_${rb}_${ch}_${s}`;
      return localCache[k] || (localCache[k] = new THREE.CylinderGeometry(rt, rb, ch, s));
    };

    const makeSideProfileMesh = h.makeSideProfileMesh || function (pts, width, bevelSize, mat, offsetX = 0) {
      const shape = new THREE.Shape();
      shape.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
      shape.closePath();
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: width,
        bevelEnabled: bevelSize > 0,
        bevelThickness: bevelSize,
        bevelSize: bevelSize,
        bevelSegments: 2,
        curveSegments: 8
      });
      geo.translate(0, 0, -width / 2);
      geo.rotateY(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.x = offsetX;
      return mesh;
    };

    const makeDetailedWheel = h.makeDetailedWheel || function (radius, width, tireMat, chromeMat, darkMat) {
      const wMesh = new THREE.Group();
      const tire = new THREE.Mesh(cylGeo(radius, radius, width, 20), tireMat);
      tire.rotation.z = Math.PI / 2;
      wMesh.add(tire);
      const sideR = radius * 0.94;
      [-width / 2 - 0.005, width / 2 + 0.005].forEach(sx => {
        const sw = new THREE.Mesh(cylGeo(sideR, sideR, 0.02, 18), tireMat);
        sw.rotation.z = Math.PI / 2; sw.position.x = sx; wMesh.add(sw);
        const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.62, 0.028, 8, 18), chromeMat);
        lip.rotation.y = Math.PI / 2; lip.position.x = sx + (sx > 0 ? 0.01 : -0.01); wMesh.add(lip);
        const barrel = new THREE.Mesh(cylGeo(radius * 0.56, radius * 0.56, 0.04, 14), darkMat);
        barrel.rotation.z = Math.PI / 2; barrel.position.x = sx; wMesh.add(barrel);
        for (let i = 0; i < 5; i++) {
          const a = (i / 5) * Math.PI * 2;
          const sp = new THREE.Mesh(boxGeo(0.032, radius * 0.96, 0.068), chromeMat);
          sp.position.x = sx + (sx > 0 ? 0.012 : -0.012);
          sp.rotation.x = a;
          wMesh.add(sp);
        }
      });
      return wMesh;
    };

    let _localAo = null;
    const getAOTexture = h.getAOTexture || function () {
      if (_localAo) return _localAo;
      if (typeof document === 'undefined') return null;
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const ctx = c.getContext('2d');
      const g = ctx.createRadialGradient(32, 32, 8, 32, 32, 32);
      g.addColorStop(0, 'rgba(0,0,0,0.52)');
      g.addColorStop(0.65, 'rgba(0,0,0,0.20)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 64, 64);
      _localAo = new THREE.CanvasTexture(c);
      return _localAo;
    };

    return { boxGeo, cylGeo, makeSideProfileMesh, makeDetailedWheel, getAOTexture };
  }

  function createTrafficMaterials(THREE, colorHex) {
    return {
      mat: new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.52, envMapIntensity: 1.25 }),
      trimMat: new THREE.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.72, metalness: 0.25 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8ee, roughness: 0.16, metalness: 0.9 }),
      glass: new THREE.MeshStandardMaterial({ color: 0x111926, roughness: 0.10, metalness: 0.85, envMapIntensity: 1.4 }),
      wheelMat: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.92 }),
      tailMat: new THREE.MeshBasicMaterial({ color: 0xbb2222 }),
      headMat: new THREE.MeshBasicMaterial({ color: 0xfff3bd })
    };
  }

  function finalizeTraffic(THREE, g, w, h, len, value, mass, kind, wheelR, wheelW, wheelCoords, m, hlp) {
    [-w * 0.34, w * 0.34].forEach(lx => {
      const hl = new THREE.Mesh(hlp.boxGeo(0.28, 0.16, 0.08), m.headMat);
      hl.position.set(lx, 0.64, -len / 2 - 0.02); g.add(hl);
      const tl = new THREE.Mesh(hlp.boxGeo(0.32, 0.16, 0.08), m.tailMat);
      tl.position.set(lx, 0.68, len / 2 + 0.02); g.add(tl);
    });

    wheelCoords.forEach(([wx, zp]) => {
      const wh = hlp.makeDetailedWheel(wheelR, wheelW, m.wheelMat, m.chromeMat, m.trimMat);
      wh.position.set(wx, wheelR, zp);
      g.add(wh);
    });

    const sh = new THREE.Mesh(
      new THREE.PlaneGeometry(w + 0.5, len + 0.5),
      new THREE.MeshBasicMaterial({ map: hlp.getAOTexture(), transparent: true, opacity: 0.62, depthWrite: false })
    );
    sh.rotation.x = -Math.PI / 2; sh.position.y = 0.03; g.add(sh);

    return { mesh: g, w, h, len, value, mass, kind, tailMat: m.tailMat };
  }

  // 1. Sleek 80s Low-Slung Sports Coupe
  function buildSports(colorHex = 0xe63946, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const m = createTrafficMaterials(THREE, colorHex);
    const g = new THREE.Group();

    const w = 1.92, h = 1.26, len = 4.46, value = 42000, mass = 0.95;

    const pts = [
      [-2.23, 0.28], [-2.18, 0.56], [-1.72, 0.72], [-0.90, 0.80],
      [-0.36, 1.24], [0.54, 1.24], [1.24, 0.86], [2.14, 0.82],
      [2.23, 0.58], [2.18, 0.28]
    ];
    const bodyMesh = hlp.makeSideProfileMesh(pts, 1.84, 0.05, m.mat);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; g.add(bodyMesh);

    const gl = new THREE.Mesh(hlp.boxGeo(1.68, 0.32, 1.32), m.glass);
    gl.position.set(0, 1.02, 0.10); g.add(gl);
    const fW = new THREE.Mesh(hlp.boxGeo(1.62, 0.04, 0.78), m.glass);
    fW.position.set(0, 1.02, -0.64); fW.rotation.x = 0.58; g.add(fW);

    // Pop-up headlight housings & front chin splitter
    [-0.62, 0.62].forEach(px => {
      const pod = new THREE.Mesh(hlp.boxGeo(0.32, 0.10, 0.22), m.trimMat);
      pod.position.set(px, 0.64, -2.06); g.add(pod);
    });
    const splitter = new THREE.Mesh(hlp.boxGeo(1.90, 0.06, 0.22), m.trimMat);
    splitter.position.set(0, 0.24, -2.22); g.add(splitter);

    // Rear louvers & lip spoiler
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(hlp.boxGeo(1.42, 0.03, 0.14), m.trimMat);
      slat.position.set(0, 1.14 - i * 0.06, 0.68 + i * 0.20);
      slat.rotation.x = 0.28; g.add(slat);
    }
    const wing = new THREE.Mesh(hlp.boxGeo(1.86, 0.08, 0.22), m.trimMat);
    wing.position.set(0, 0.92, 2.08); wing.rotation.x = -0.22; g.add(wing);

    const wheelCoords = [[-0.94, -1.34], [0.94, -1.34], [-0.94, 1.34], [0.94, 1.34]];
    return finalizeTraffic(THREE, g, w, h, len, value, mass, 'sports', 0.35, 0.26, wheelCoords, m, hlp);
  }

  // 2. Classic Boxy 4x4 SUV with Roof Rack & Rear-Mounted Spare Tire
  function buildSUV(colorHex = 0x3b6e52, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const m = createTrafficMaterials(THREE, colorHex);
    const g = new THREE.Group();

    const w = 2.04, h = 1.88, len = 4.78, value = 36000, mass = 1.55;

    const lowerPts = [
      [-2.39, 0.40], [-2.35, 0.98], [-2.08, 1.12], [-1.02, 1.16],
      [-0.72, 1.82], [2.16, 1.82], [2.36, 1.66], [2.39, 0.40]
    ];
    const bodyMesh = hlp.makeSideProfileMesh(lowerPts, 1.94, 0.06, m.mat);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; g.add(bodyMesh);

    // Greenhouse wrap-around windows
    const sideWin = new THREE.Mesh(hlp.boxGeo(2.02, 0.48, 2.84), m.glass);
    sideWin.position.set(0, 1.46, 0.64); g.add(sideWin);
    const fW = new THREE.Mesh(hlp.boxGeo(1.80, 0.04, 0.72), m.glass);
    fW.position.set(0, 1.46, -0.88); fW.rotation.x = 1.10; g.add(fW);

    // Roof rack rails & crossbars
    [-0.76, 0.76].forEach(rx => {
      const rail = new THREE.Mesh(hlp.boxGeo(0.06, 0.08, 2.45), m.trimMat);
      rail.position.set(rx, 1.90, 0.76); g.add(rail);
    });
    [-0.20, 0.60, 1.40].forEach(rz => {
      const bar = new THREE.Mesh(hlp.boxGeo(1.56, 0.05, 0.08), m.trimMat);
      bar.position.set(0, 1.91, rz); g.add(bar);
    });

    // Rugged bumpers & grille
    const fB = new THREE.Mesh(hlp.boxGeo(2.06, 0.18, 0.22), m.trimMat);
    fB.position.set(0, 0.46, -2.44); g.add(fB);
    const rB = new THREE.Mesh(hlp.boxGeo(2.06, 0.18, 0.22), m.trimMat);
    rB.position.set(0, 0.46, 2.44); g.add(rB);
    const gr = new THREE.Mesh(hlp.boxGeo(1.42, 0.28, 0.08), m.chromeMat);
    gr.position.set(0, 0.80, -2.39); g.add(gr);

    // Rear-mounted spare tire on tailgate
    const spare = new THREE.Mesh(hlp.cylGeo(0.40, 0.40, 0.24, 16), m.wheelMat);
    spare.rotation.x = Math.PI / 2;
    spare.position.set(0, 1.02, 2.52); g.add(spare);
    const spareHub = new THREE.Mesh(hlp.cylGeo(0.20, 0.20, 0.26, 12), m.chromeMat);
    spareHub.rotation.x = Math.PI / 2;
    spareHub.position.set(0, 1.02, 2.52); g.add(spareHub);

    const wheelCoords = [[-1.00, -1.46], [1.00, -1.46], [-1.00, 1.42], [1.00, 1.42]];
    return finalizeTraffic(THREE, g, w, h, len, value, mass, 'suv', 0.41, 0.28, wheelCoords, m, hlp);
  }

  // 3. Retro 70s/80s Highway Patrol Cruiser
  function buildPolice(colorHex = 0x16181e, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const m = createTrafficMaterials(THREE, colorHex);
    const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.26, metalness: 0.35, envMapIntensity: 1.2 });
    const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0x2b7bff });
    const g = new THREE.Group();

    const w = 1.98, h = 1.44, len = 4.92, value = 48000, mass = 1.25;

    const carPts = [
      [-2.46, 0.34], [-2.40, 0.74], [-2.12, 0.86], [-1.08, 0.90],
      [-0.50, 1.38], [0.70, 1.38], [1.30, 0.92], [2.28, 0.86],
      [2.46, 0.66], [2.42, 0.34]
    ];
    const bodyMesh = hlp.makeSideProfileMesh(carPts, 1.88, 0.06, m.mat);
    bodyMesh.castShadow = true; bodyMesh.receiveShadow = true; g.add(bodyMesh);

    // Two-tone white doors & white roof cap
    const whiteRoof = new THREE.Mesh(hlp.boxGeo(1.78, 0.05, 1.18), whiteMat);
    whiteRoof.position.set(0, 1.42, 0.10); g.add(whiteRoof);
    const whiteDoors = new THREE.Mesh(hlp.boxGeo(1.94, 0.48, 1.56), whiteMat);
    whiteDoors.position.set(0, 0.62, 0.06); g.add(whiteDoors);

    const gl = new THREE.Mesh(hlp.boxGeo(1.70, 0.36, 1.60), m.glass);
    gl.position.set(0, 1.14, 0.10); g.add(gl);
    const fW = new THREE.Mesh(hlp.boxGeo(1.66, 0.04, 0.70), m.glass);
    fW.position.set(0, 1.14, -0.78); fW.rotation.x = 0.72; g.add(fW);
    const rW = new THREE.Mesh(hlp.boxGeo(1.66, 0.04, 0.70), m.glass);
    rW.position.set(0, 1.14, 0.98); rW.rotation.x = -0.68; g.add(rW);

    // Chrome bumpers + heavy front pushbar
    const fB = new THREE.Mesh(hlp.boxGeo(2.00, 0.15, 0.18), m.chromeMat);
    fB.position.set(0, 0.42, -2.52); g.add(fB);
    const rB = new THREE.Mesh(hlp.boxGeo(2.00, 0.15, 0.18), m.chromeMat);
    rB.position.set(0, 0.42, 2.52); g.add(rB);
    [-0.42, 0.42].forEach(px => {
      const pb = new THREE.Mesh(hlp.boxGeo(0.09, 0.34, 0.14), m.trimMat);
      pb.position.set(px, 0.56, -2.58); g.add(pb);
    });
    const pbCross = new THREE.Mesh(hlp.boxGeo(0.94, 0.07, 0.08), m.trimMat);
    pbCross.position.set(0, 0.68, -2.58); g.add(pbCross);

    const gr = new THREE.Mesh(hlp.boxGeo(1.32, 0.22, 0.08), m.chromeMat);
    gr.position.set(0, 0.64, -2.47); g.add(gr);

    // Red/Blue Roof Lightbar with center speaker housing
    const barMount = new THREE.Mesh(hlp.boxGeo(1.36, 0.05, 0.24), m.trimMat);
    barMount.position.set(0, 1.46, 0.06); g.add(barMount);
    const redPod = new THREE.Mesh(hlp.boxGeo(0.52, 0.12, 0.22), redBeaconMat);
    redPod.position.set(-0.42, 1.53, 0.06); g.add(redPod);
    const bluePod = new THREE.Mesh(hlp.boxGeo(0.52, 0.12, 0.22), blueBeaconMat);
    bluePod.position.set(0.42, 1.53, 0.06); g.add(bluePod);
    const speaker = new THREE.Mesh(hlp.boxGeo(0.28, 0.13, 0.24), m.chromeMat);
    speaker.position.set(0, 1.53, 0.06); g.add(speaker);

    const wheelCoords = [[-0.97, -1.44], [0.97, -1.44], [-0.97, 1.44], [0.97, 1.44]];
    return finalizeTraffic(THREE, g, w, h, len, value, mass, 'police', 0.36, 0.26, wheelCoords, m, hlp);
  }

  const builders = {
    sports: buildSports,
    suv: buildSUV,
    police: buildPolice
  };

  function build(kind, colorHex, THREEArg, helpersArg) {
    const fn = builders[kind];
    if (!fn) throw new Error(`Unknown TrafficFleet vehicle kind: ${kind}`);
    return fn(colorHex, THREEArg, helpersArg);
  }

  global.TrafficFleet = {
    buildSports,
    buildSUV,
    buildPolice,
    build,
    builders
  };
})(typeof window !== 'undefined' ? window : globalThis);
