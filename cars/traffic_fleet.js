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
    const S3D = global.CarSculpt3D;
    return {
      mat: S3D ? S3D.makePaintMaterial(THREE, colorHex, { roughness: 0.24, metalness: 0.55, clearcoat: 0.9, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.28, metalness: 0.52, envMapIntensity: 1.25 }),
      trimMat: new THREE.MeshStandardMaterial({ color: 0x1e2026, roughness: 0.72, metalness: 0.25 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xe2e8ee, roughness: 0.16, metalness: 0.9 }),
      glass: THREE.MeshPhysicalMaterial ? new THREE.MeshPhysicalMaterial({ color: 0x111926, roughness: 0.08, metalness: 0.15, clearcoat: 1.0, transparent: true, opacity: 0.54, envMapIntensity: 1.5 }) : new THREE.MeshStandardMaterial({ color: 0x111926, roughness: 0.10, metalness: 0.85, envMapIntensity: 1.4 }),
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

  // 1. Sleek 80s Low-Slung Sports Coupe (3D Lofted + Tapered Greenhouse)
  function buildSports(colorHex = 0xe63946, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const S3D = global.CarSculpt3D;
    const m = createTrafficMaterials(THREE, colorHex);
    const g = new THREE.Group();

    const w = 1.92, h = 1.26, len = 4.46, value = 42000, mass = 0.95;

    const bodyMesh = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.23, yBot: 0.28, yMid: 0.46, yTop: 0.54, crown: 0.56, wBot: 0.76, wMid: 0.84, wTop: 0.73 },
      { z: -1.72, yBot: 0.26, yMid: 0.58, yTop: 0.71, crown: 0.74, wBot: 0.89, wMid: 0.96, wTop: 0.86 },
      { z: -0.90, yBot: 0.25, yMid: 0.64, yTop: 0.79, crown: 0.82, wBot: 0.88, wMid: 0.95, wTop: 0.86 },
      { z:  0.40, yBot: 0.25, yMid: 0.66, yTop: 0.81, crown: 0.84, wBot: 0.88, wMid: 0.95, wTop: 0.86 },
      { z:  1.34, yBot: 0.27, yMid: 0.70, yTop: 0.86, crown: 0.88, wBot: 0.92, wMid: 0.99, wTop: 0.89 },
      { z:  2.23, yBot: 0.30, yMid: 0.62, yTop: 0.79, crown: 0.81, wBot: 0.80, wMid: 0.90, wTop: 0.80 }
    ], m.mat) : hlp.makeSideProfileMesh([
      [-2.23, 0.28], [-2.18, 0.56], [-1.72, 0.72], [-0.90, 0.80],
      [1.24, 0.86], [2.14, 0.82], [2.23, 0.58], [2.18, 0.28]
    ], 1.84, 0.05, m.mat);
    g.add(bodyMesh);

    if (S3D) {
      g.add(S3D.makeSculptedGreenhouse(THREE, {
        zFrontBase: -0.92, zRoofFront: -0.34, zRoofRear: 0.52, zRearBase: 1.72,
        yBelt: 0.78, yRoof: 1.24, wBelt: 0.84, wRoof: 0.65, fastback: true, chromeMat: m.chromeMat
      }, m.mat, m.glass, m.trimMat));
    }

    // Pop-up headlight housings & front chin splitter
    [-0.62, 0.62].forEach(px => {
      const pod = new THREE.Mesh(hlp.boxGeo(0.32, 0.10, 0.22), m.trimMat);
      pod.position.set(px, 0.62, -2.02); g.add(pod);
    });
    const splitter = new THREE.Mesh(hlp.boxGeo(1.82, 0.06, 0.22), m.trimMat);
    splitter.position.set(0, 0.24, -2.20); g.add(splitter);

    // Rear louvers & lip spoiler
    for (let i = 0; i < 4; i++) {
      const slat = new THREE.Mesh(hlp.boxGeo(1.26, 0.03, 0.14), m.trimMat);
      slat.position.set(0, 1.14 - i * 0.06, 0.68 + i * 0.20);
      slat.rotation.x = 0.28; g.add(slat);
    }
    const wing = new THREE.Mesh(hlp.boxGeo(1.76, 0.08, 0.22), m.trimMat);
    wing.position.set(0, 0.90, 2.08); wing.rotation.x = -0.22; g.add(wing);

    const wheelCoords = [[-0.94, -1.34], [0.94, -1.34], [-0.94, 1.34], [0.94, 1.34]];
    return finalizeTraffic(THREE, g, w, h, len, value, mass, 'sports', 0.35, 0.26, wheelCoords, m, hlp);
  }

  // 2. Classic 4x4 SUV with Roof Rack & Rear-Mounted Spare Tire (3D Lofted + Tapered Greenhouse)
  function buildSUV(colorHex = 0x3b6e52, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const S3D = global.CarSculpt3D;
    const m = createTrafficMaterials(THREE, colorHex);
    const g = new THREE.Group();

    const w = 2.04, h = 1.88, len = 4.78, value = 36000, mass = 1.55;

    const bodyMesh = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.39, yBot: 0.40, yMid: 0.80, yTop: 0.98, crown: 1.01, wBot: 0.86, wMid: 0.94, wTop: 0.86 },
      { z: -1.80, yBot: 0.38, yMid: 0.86, yTop: 1.10, crown: 1.13, wBot: 0.94, wMid: 1.01, wTop: 0.93 },
      { z: -0.96, yBot: 0.38, yMid: 0.88, yTop: 1.14, crown: 1.16, wBot: 0.94, wMid: 1.01, wTop: 0.94 },
      { z:  1.42, yBot: 0.38, yMid: 0.88, yTop: 1.14, crown: 1.16, wBot: 0.94, wMid: 1.01, wTop: 0.94 },
      { z:  2.39, yBot: 0.42, yMid: 0.84, yTop: 1.10, crown: 1.12, wBot: 0.88, wMid: 0.96, wTop: 0.88 }
    ], m.mat) : hlp.makeSideProfileMesh([
      [-2.39, 0.40], [-2.35, 0.98], [-2.08, 1.12], [-1.02, 1.16], [2.36, 1.16], [2.39, 0.40]
    ], 1.94, 0.06, m.mat);
    g.add(bodyMesh);

    if (S3D) {
      g.add(S3D.makeSculptedGreenhouse(THREE, {
        zFrontBase: -1.00, zRoofFront: -0.68, zRoofRear: 2.08, zRearBase: 2.34,
        yBelt: 1.12, yRoof: 1.82, wBelt: 0.92, wRoof: 0.78, fastback: false, chromeMat: m.chromeMat
      }, m.mat, m.glass, m.trimMat));
    }

    // Roof rack rails & crossbars
    [-0.68, 0.68].forEach(rx => {
      const rail = new THREE.Mesh(hlp.boxGeo(0.06, 0.08, 2.35), m.trimMat);
      rail.position.set(rx, 1.90, 0.72); g.add(rail);
    });
    [-0.20, 0.60, 1.40].forEach(rz => {
      const bar = new THREE.Mesh(hlp.boxGeo(1.42, 0.05, 0.08), m.trimMat);
      bar.position.set(0, 1.91, rz); g.add(bar);
    });

    // Rugged bumpers & grille
    const fB = new THREE.Mesh(hlp.boxGeo(1.94, 0.18, 0.22), m.trimMat);
    fB.position.set(0, 0.46, -2.44); g.add(fB);
    const rB = new THREE.Mesh(hlp.boxGeo(1.94, 0.18, 0.22), m.trimMat);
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

  // 3. Retro 70s/80s Highway Patrol Cruiser (3D Lofted + Tapered Greenhouse)
  function buildPolice(colorHex = 0x16181e, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const hlp = resolveHelpers(THREE, helpersArg);
    const S3D = global.CarSculpt3D;
    const m = createTrafficMaterials(THREE, colorHex);
    const whiteMat = S3D ? S3D.makePaintMaterial(THREE, 0xf4f5f7, { roughness: 0.24, metalness: 0.35, clearcoat: 0.9 }) : new THREE.MeshStandardMaterial({ color: 0xf4f5f7, roughness: 0.26, metalness: 0.35, envMapIntensity: 1.2 });
    const redBeaconMat = new THREE.MeshBasicMaterial({ color: 0xff2b2b });
    const blueBeaconMat = new THREE.MeshBasicMaterial({ color: 0x2b7bff });
    const g = new THREE.Group();

    const w = 1.98, h = 1.44, len = 4.92, value = 48000, mass = 1.25;

    const bodyMesh = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.46, yBot: 0.34, yMid: 0.62, yTop: 0.78, crown: 0.81, wBot: 0.82, wMid: 0.90, wTop: 0.80 },
      { z: -1.80, yBot: 0.32, yMid: 0.70, yTop: 0.88, crown: 0.91, wBot: 0.92, wMid: 0.99, wTop: 0.89 },
      { z: -1.04, yBot: 0.32, yMid: 0.72, yTop: 0.90, crown: 0.93, wBot: 0.91, wMid: 0.98, wTop: 0.89 },
      { z:  1.30, yBot: 0.32, yMid: 0.72, yTop: 0.91, crown: 0.94, wBot: 0.92, wMid: 0.99, wTop: 0.89 },
      { z:  2.46, yBot: 0.36, yMid: 0.66, yTop: 0.84, crown: 0.86, wBot: 0.84, wMid: 0.92, wTop: 0.82 }
    ], m.mat) : hlp.makeSideProfileMesh([
      [-2.46, 0.34], [-2.40, 0.74], [-2.12, 0.86], [2.28, 0.86], [2.46, 0.66], [2.42, 0.34]
    ], 1.88, 0.06, m.mat);
    g.add(bodyMesh);

    if (S3D) {
      g.add(S3D.makeSculptedGreenhouse(THREE, {
        zFrontBase: -1.06, zRoofFront: -0.50, zRoofRear: 0.70, zRearBase: 1.48,
        yBelt: 0.89, yRoof: 1.38, wBelt: 0.88, wRoof: 0.70, fastback: false, chromeMat: m.chromeMat
      }, whiteMat, m.glass, m.trimMat));
    }

    // Two-tone white doors
    const whiteDoors = new THREE.Mesh(hlp.boxGeo(1.94, 0.44, 1.54), whiteMat);
    whiteDoors.position.set(0, 0.62, 0.06); g.add(whiteDoors);

    // Chrome bumpers + heavy front pushbar
    const fB = new THREE.Mesh(hlp.boxGeo(1.90, 0.15, 0.18), m.chromeMat);
    fB.position.set(0, 0.42, -2.52); g.add(fB);
    const rB = new THREE.Mesh(hlp.boxGeo(1.90, 0.15, 0.18), m.chromeMat);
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
    const barMount = new THREE.Mesh(hlp.boxGeo(1.28, 0.05, 0.24), m.trimMat);
    barMount.position.set(0, 1.44, 0.06); g.add(barMount);
    const redPod = new THREE.Mesh(hlp.boxGeo(0.48, 0.12, 0.22), redBeaconMat);
    redPod.position.set(-0.38, 1.51, 0.06); g.add(redPod);
    const bluePod = new THREE.Mesh(hlp.boxGeo(0.48, 0.12, 0.22), blueBeaconMat);
    bluePod.position.set(0.38, 1.51, 0.06); g.add(bluePod);
    const speaker = new THREE.Mesh(hlp.boxGeo(0.26, 0.13, 0.24), m.chromeMat);
    speaker.position.set(0, 1.51, 0.06); g.add(speaker);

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
