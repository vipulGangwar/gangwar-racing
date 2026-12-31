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

    const makeDetailedWheel = h.makeDetailedWheel || function (radius, width, tireMat, chromeMat, darkMat, caliperMat = null) {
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
        const hub = new THREE.Mesh(cylGeo(0.075, 0.085, 0.06, 10), chromeMat);
        hub.rotation.z = Math.PI / 2; hub.position.x = sx + (sx > 0 ? 0.014 : -0.014); wMesh.add(hub);
      });
      if (caliperMat) {
        const disc = new THREE.Mesh(cylGeo(radius * 0.5, radius * 0.5, 0.05, 16), chromeMat);
        disc.rotation.z = Math.PI / 2; wMesh.add(disc);
        const hat = new THREE.Mesh(cylGeo(radius * 0.24, radius * 0.24, 0.07, 12), darkMat);
        hat.rotation.z = Math.PI / 2; wMesh.add(hat);
      }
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

  function createSharedMaterials(THREE, bodyHex, stripeHex) {
    const S3D = global.CarSculpt3D;
    return {
      paintMat: S3D ? S3D.makePaintMaterial(THREE, bodyHex, { metalness: 0.65, roughness: 0.19, clearcoat: 1.0, clearcoatRoughness: 0.05 }) : new THREE.MeshStandardMaterial({ color: bodyHex, metalness: 0.65, roughness: 0.19, envMapIntensity: 1.48 }),
      stripeMat: S3D ? S3D.makePaintMaterial(THREE, stripeHex, { metalness: 0.25, roughness: 0.26, clearcoat: 0.85, clearcoatRoughness: 0.08 }) : new THREE.MeshStandardMaterial({ color: stripeHex, metalness: 0.25, roughness: 0.28, envMapIntensity: 1.15 }),
      chromeMat: new THREE.MeshStandardMaterial({ color: 0xe6ebf0, metalness: 0.94, roughness: 0.12, envMapIntensity: 1.65 }),
      trimMat: new THREE.MeshStandardMaterial({ color: 0x1b1d22, metalness: 0.35, roughness: 0.60 }),
      glassMat: THREE.MeshPhysicalMaterial ? new THREE.MeshPhysicalMaterial({ color: 0x0f1928, metalness: 0.15, roughness: 0.06, clearcoat: 1.0, transparent: true, opacity: 0.52, envMapIntensity: 1.6 }) : new THREE.MeshStandardMaterial({ color: 0x0f1724, metalness: 0.88, roughness: 0.08, transparent: true, opacity: 0.55, envMapIntensity: 1.5 }),
      tireMat: new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.90 }),
      turnLMat: new THREE.MeshBasicMaterial({ color: 0x553308 }),
      turnRMat: new THREE.MeshBasicMaterial({ color: 0x553308 }),
      reverseMat: new THREE.MeshBasicMaterial({ color: 0x3a3d42 }),
      plateMat: new THREE.MeshBasicMaterial({ color: 0xf4e3b2 }),
      tailMat: new THREE.MeshBasicMaterial({ color: 0xcc2222 }),
      headMat: new THREE.MeshBasicMaterial({ color: 0xfff6cf }),
      caliperMat: new THREE.MeshStandardMaterial({ color: 0xd63031, roughness: 0.38 })
    };
  }

  function makeBackfirePair(THREE, body, positions, rotX) {
    const bfOuterMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const bfCoreMat = new THREE.MeshBasicMaterial({ color: 0x8ef7ff, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    const bfOuterGeo = new THREE.ConeGeometry(0.095, 0.58, 10);
    const bfCoreGeo = new THREE.ConeGeometry(0.048, 0.34, 8);
    const makeFlame = (x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.x = rotX;
      const outer = new THREE.Mesh(bfOuterGeo, bfOuterMat); outer.position.y = 0.29; g.add(outer);
      const core = new THREE.Mesh(bfCoreGeo, bfCoreMat); core.position.y = 0.17; g.add(core);
      g.visible = false;
      body.add(g);
      return g;
    };
    return [
      makeFlame(positions[0][0], positions[0][1], positions[0][2]),
      makeFlame(positions[1][0], positions[1][1], positions[1][2])
    ];
  }

  function makeHeadlightCones(THREE, root, spreadX = 0.65, zPos = -10.8) {
    const headlightCones = new THREE.Group();
    const coneMat = new THREE.MeshBasicMaterial({ color: 0xfff5c0, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    [-spreadX, spreadX].forEach(cx => {
      const cone = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 17), coneMat);
      cone.rotation.x = -Math.PI / 2;
      cone.position.set(cx, 0.09, zPos);
      headlightCones.add(cone);
    });
    headlightCones.visible = false;
    root.add(headlightCones);
    return headlightCones;
  }

  function makeWipers(THREE, cabin, boxGeo, cylGeo, trimMat, posY, posZ, slopeX) {
    const wiperMount = new THREE.Group();
    wiperMount.position.set(0, posY, posZ);
    wiperMount.rotation.x = slopeX;
    const makeWiper = (pivotX) => {
      const piv = new THREE.Group();
      piv.position.set(pivotX, 0.025, -0.26);
      const baseCap = new THREE.Mesh(cylGeo(0.026, 0.030, 0.03, 8), trimMat);
      piv.add(baseCap);
      const arm = new THREE.Mesh(boxGeo(0.40, 0.016, 0.022), trimMat);
      arm.position.set(0.19, 0.012, 0.02);
      arm.rotation.y = -0.10;
      piv.add(arm);
      const blade = new THREE.Mesh(boxGeo(0.54, 0.022, 0.018), trimMat);
      blade.position.set(0.30, 0.004, 0.045);
      piv.add(blade);
      return piv;
    };
    const wiperL = makeWiper(-0.54);
    const wiperR = makeWiper(0.04);
    wiperL.rotation.y = 0.08;
    wiperR.rotation.y = 0.08;
    wiperMount.add(wiperL, wiperR);
    cabin.add(wiperMount);
    return { wiperL, wiperR };
  }

  function makeShadow(THREE, root, getAOTexture, w, len) {
    const tex = getAOTexture();
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(w, len),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.72, depthWrite: false })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.04;
    root.add(shadow);
  }

  function captureHingeMeta(partsMap) {
    const meta = {};
    Object.keys(partsMap).forEach(k => {
      const obj = partsMap[k];
      meta[k] = {
        pos: [obj.position.x, obj.position.y, obj.position.z],
        rot: [obj.rotation.x, obj.rotation.y, obj.rotation.z]
      };
    });
    return meta;
  }

  // =========================================================================
  // 1. APEX WEDGE '82 — Low-slung 1980s Italian Wedge Supercar
  // =========================================================================
  function buildWedge82(bodyHex = 0xf4b41a, stripeHex = 0x17191f, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const { boxGeo, cylGeo, makeSideProfileMesh, makeDetailedWheel, getAOTexture } = resolveHelpers(THREE, helpersArg);
    const m = createSharedMaterials(THREE, bodyHex, stripeHex);
    const alloyMat = new THREE.MeshStandardMaterial({ color: 0xd0d6de, metalness: 0.88, roughness: 0.18, envMapIntensity: 1.5 });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    // True 3D Lofted Sharp Wedge Supercar Body (razor nose, pinched waist, wide rear haunches)
    const S3D = global.CarSculpt3D;
    const chassis = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.34, yBot: 0.24, yMid: 0.38, yTop: 0.45, crown: 0.46, wBot: 0.78, wMid: 0.86, wTop: 0.74 },
      { z: -1.95, yBot: 0.23, yMid: 0.48, yTop: 0.60, crown: 0.62, wBot: 0.90, wMid: 0.98, wTop: 0.88 },
      { z: -1.38, yBot: 0.22, yMid: 0.56, yTop: 0.70, crown: 0.72, wBot: 0.94, wMid: 1.02, wTop: 0.92 },
      { z: -0.82, yBot: 0.21, yMid: 0.60, yTop: 0.75, crown: 0.77, wBot: 0.92, wMid: 0.98, wTop: 0.90 },
      { z:  0.30, yBot: 0.21, yMid: 0.64, yTop: 0.79, crown: 0.81, wBot: 0.93, wMid: 1.00, wTop: 0.91 },
      { z:  1.28, yBot: 0.24, yMid: 0.68, yTop: 0.86, crown: 0.87, wBot: 0.98, wMid: 1.07, wTop: 0.96 },
      { z:  2.18, yBot: 0.27, yMid: 0.66, yTop: 0.84, crown: 0.85, wBot: 0.92, wMid: 1.01, wTop: 0.91 },
      { z:  2.34, yBot: 0.30, yMid: 0.58, yTop: 0.76, crown: 0.77, wBot: 0.84, wMid: 0.94, wTop: 0.84 }
    ], m.paintMat) : makeSideProfileMesh([
      [-2.34, 0.24], [-2.28, 0.44], [-1.85, 0.62], [-0.95, 0.74],
      [0.42, 0.78], [1.22, 0.86], [2.22, 0.84], [2.34, 0.56], [2.28, 0.26]
    ], 1.98, 0.05, m.paintMat);
    chassis.castShadow = true; chassis.receiveShadow = true;
    body.add(chassis);

    // Ground-effect underbody splitter & rear venturi diffuser
    const underPan = new THREE.Mesh(boxGeo(1.88, 0.10, 4.30), m.trimMat);
    underPan.position.set(0, 0.21, 0); body.add(underPan);
    const splitter = new THREE.Mesh(boxGeo(1.94, 0.05, 0.34), m.trimMat);
    splitter.position.set(0, 0.19, -2.24); body.add(splitter);
    [-0.44, -0.15, 0.15, 0.44].forEach(fx => {
      const fin = new THREE.Mesh(boxGeo(0.04, 0.16, 0.32), m.trimMat);
      fin.position.set(fx, 0.24, 2.24); body.add(fin);
    });

    // Side NACA cooling intakes
    [-0.99, 0.99].forEach(sx => {
      const intake = new THREE.Mesh(boxGeo(0.08, 0.22, 0.56), m.trimMat);
      intake.position.set(sx + (sx > 0 ? 0.02 : -0.02), 0.62, 0.72); body.add(intake);
    });

    // Wheel-well liners & sharp angular arch flares
    [
      { x: -1.03, z: -1.38, r: 0.43 }, { x: 1.03, z: -1.38, r: 0.43 },
      { x: -1.07, z: 1.36, r: 0.46 }, { x: 1.07, z: 1.36, r: 0.46 }
    ].forEach(wa => {
      const well = new THREE.Mesh(cylGeo(wa.r - 0.01, wa.r - 0.01, 0.36, 16), m.trimMat);
      well.rotation.z = Math.PI / 2; well.position.set(wa.x * 0.88, 0.38, wa.z); body.add(well);
      const flare = new THREE.Mesh(new THREE.TorusGeometry(wa.r, 0.046, 8, 18, Math.PI), m.paintMat);
      flare.rotation.y = Math.PI / 2; flare.position.set(wa.x, 0.39, wa.z); body.add(flare);
    });

    // Ultra-low cab-forward 3D tapered wedge cabin + visible cockpit
    const cabin = S3D ? S3D.makeSculptedGreenhouse(THREE, {
      zFrontBase: -1.06,
      zRoofFront: -0.34,
      zRoofRear: 0.48,
      zRearBase: 1.82,
      yBelt: 0.72,
      yRoof: 1.16,
      wBelt: 0.88,
      wRoof: 0.68,
      fastback: true,
      chromeMat: m.chromeMat
    }, m.paintMat, m.glassMat, m.trimMat) : new THREE.Group();

    // Rear mid-engine matte black louvers
    for (let i = 0; i < 6; i++) {
      const slat = new THREE.Mesh(boxGeo(1.38, 0.03, 0.14), m.trimMat);
      slat.position.set(0, 1.08 - i * 0.045, 0.68 + i * 0.20);
      slat.rotation.x = 0.22; cabin.add(slat);
    }
    // Center wedge accent stripe on roof
    const sRoof = new THREE.Mesh(boxGeo(0.38, 0.024, 0.88), m.stripeMat);
    sRoof.position.set(0, 1.175, 0.06); cabin.add(sRoof);

    const { wiperL, wiperR } = makeWipers(THREE, cabin, boxGeo, cylGeo, m.trimMat, 0.94, -0.68, -0.50);
    body.add(cabin);

    // Twin-turbo V8 bay details (visible when hood/cover lifts)
    const engBay = new THREE.Mesh(boxGeo(1.36, 0.18, 1.08), m.trimMat);
    engBay.position.set(0, 0.56, -1.42); body.add(engBay);
    const intercooler = new THREE.Mesh(boxGeo(0.92, 0.14, 0.42), alloyMat);
    intercooler.position.set(0, 0.63, -1.52); body.add(intercooler);
    [-0.36, 0.36].forEach(tx => {
      const turbo = new THREE.Mesh(cylGeo(0.11, 0.11, 0.18, 12), m.chromeMat);
      turbo.rotation.z = Math.PI / 2; turbo.position.set(tx, 0.64, -1.26); body.add(turbo);
    });

    // Detachable & Hinge-Pivoted Wedge Nose Hood
    const hoodGroup = new THREE.Group();
    hoodGroup.name = 'hood';
    hoodGroup.position.set(0, 0.72, -0.96);
    const hoodBase = new THREE.Mesh(boxGeo(1.74, 0.07, 1.32), m.paintMat);
    hoodBase.position.set(0, -0.11, -0.66); hoodBase.rotation.x = 0.18; hoodGroup.add(hoodBase);
    const hoodVent = new THREE.Mesh(boxGeo(0.84, 0.05, 0.28), m.trimMat);
    hoodVent.position.set(0, -0.06, -0.52); hoodVent.rotation.x = 0.18; hoodGroup.add(hoodVent);
    const hoodStripe = new THREE.Mesh(boxGeo(0.38, 0.024, 1.28), m.stripeMat);
    hoodStripe.position.set(0, -0.065, -0.66); hoodStripe.rotation.x = 0.18; hoodGroup.add(hoodStripe);
    body.add(hoodGroup);

    // Pop-up / slotted headlight pod grille
    const grille = new THREE.Group();
    grille.name = 'grille';
    grille.position.set(0, 0.46, -2.28);
    const gSlot = new THREE.Mesh(boxGeo(1.76, 0.16, 0.12), m.trimMat);
    grille.add(gSlot);
    [-0.64, 0.64].forEach(px => {
      const pod = new THREE.Mesh(boxGeo(0.38, 0.14, 0.22), m.paintMat);
      pod.position.set(px, 0.06, 0.14); pod.rotation.x = -0.16; grille.add(pod);
      const lens = new THREE.Mesh(boxGeo(0.32, 0.09, 0.05), m.headMat);
      lens.position.set(px, 0.05, 0.03); grille.add(lens);
    });
    body.add(grille);

    // Front & Rear Detachable Bumpers
    const fBumper = new THREE.Group();
    fBumper.name = 'fBumper';
    fBumper.position.set(0, 0.28, -2.35);
    const fBar = new THREE.Mesh(boxGeo(2.04, 0.14, 0.18), m.trimMat);
    fBumper.add(fBar);
    const fLip = new THREE.Mesh(boxGeo(1.96, 0.06, 0.22), m.paintMat);
    fLip.position.y = 0.06; fBumper.add(fLip);
    body.add(fBumper);

    const rBumper = new THREE.Group();
    rBumper.name = 'rBumper';
    rBumper.position.set(0, 0.34, 2.34);
    const rBar = new THREE.Mesh(boxGeo(2.08, 0.18, 0.16), m.trimMat);
    rBumper.add(rBar);
    body.add(rBumper);

    // Turn signals, rear wide tail bar & reverse lights
    [[-0.78, m.turnLMat], [0.78, m.turnRMat]].forEach(([ax, mat]) => {
      const fInd = new THREE.Mesh(boxGeo(0.22, 0.06, 0.06), mat);
      fInd.position.set(ax, 0.34, -2.34); body.add(fInd);
      const rInd = new THREE.Mesh(boxGeo(0.14, 0.12, 0.06), mat);
      rInd.position.set(ax * 1.12, 0.72, 2.34); body.add(rInd);
    });
    const rPanel = new THREE.Mesh(boxGeo(1.94, 0.22, 0.08), m.trimMat);
    rPanel.position.set(0, 0.72, 2.31); body.add(rPanel);
    [-0.64, -0.44, 0.44, 0.64].forEach(tx => {
      const tl = new THREE.Mesh(boxGeo(0.16, 0.12, 0.06), m.tailMat);
      tl.position.set(tx, 0.72, 2.34); body.add(tl);
    });
    [-0.22, 0.22].forEach(rx => {
      const rev = new THREE.Mesh(boxGeo(0.12, 0.10, 0.06), m.reverseMat);
      rev.position.set(rx, 0.72, 2.34); body.add(rev);
    });
    const plate = new THREE.Mesh(boxGeo(0.42, 0.16, 0.05), m.plateMat);
    plate.position.set(0, 0.50, 2.36); body.add(plate);

    // Detachable Pedestal GT Wing with Endplates
    const wing = new THREE.Group();
    wing.name = 'wing';
    wing.position.set(0, 1.06, 2.12);
    const blade = new THREE.Mesh(boxGeo(2.04, 0.06, 0.34), m.paintMat);
    blade.rotation.x = -0.14; wing.add(blade);
    [-1.02, 1.02].forEach(ex => {
      const ep = new THREE.Mesh(boxGeo(0.04, 0.22, 0.42), m.trimMat);
      ep.position.set(ex, -0.02, 0.02); wing.add(ep);
    });
    [-0.52, 0.52].forEach(sx => {
      const strut = new THREE.Mesh(boxGeo(0.05, 0.24, 0.14), m.trimMat);
      strut.position.set(sx, -0.14, 0.02); wing.add(strut);
    });
    body.add(wing);

    // Detachable Hinged Doors
    const doorL = new THREE.Group(); doorL.name = 'doorL';
    doorL.position.set(-1.02, 0.54, -0.80);
    const dMeshL = new THREE.Mesh(boxGeo(0.08, 0.40, 1.42), m.paintMat); dMeshL.position.z = 0.71; doorL.add(dMeshL);
    const dStrL = new THREE.Mesh(boxGeo(0.10, 0.05, 1.38), m.stripeMat); dStrL.position.set(0, -0.10, 0.71); doorL.add(dStrL);
    body.add(doorL);

    const doorR = new THREE.Group(); doorR.name = 'doorR';
    doorR.position.set(1.02, 0.54, -0.80);
    const dMeshR = new THREE.Mesh(boxGeo(0.08, 0.40, 1.42), m.paintMat); dMeshR.position.z = 0.71; doorR.add(dMeshR);
    const dStrR = new THREE.Mesh(boxGeo(0.10, 0.05, 1.38), m.stripeMat); dStrR.position.set(0, -0.10, 0.71); doorR.add(dStrR);
    body.add(doorR);

    // Detachable Aero Wedge Mirrors
    const mirrorL = new THREE.Group(); mirrorL.name = 'mirrorL';
    mirrorL.position.set(-1.04, 0.80, -0.58);
    mirrorL.add(new THREE.Mesh(boxGeo(0.16, 0.06, 0.12), m.paintMat));
    body.add(mirrorL);

    const mirrorR = new THREE.Group(); mirrorR.name = 'mirrorR';
    mirrorR.position.set(1.04, 0.80, -0.58);
    mirrorR.add(new THREE.Mesh(boxGeo(0.16, 0.06, 0.12), m.paintMat));
    body.add(mirrorR);

    // Quad Center Exhausts + Backfire
    [-0.24, -0.09, 0.09, 0.24].forEach(ex => {
      const pipe = new THREE.Mesh(cylGeo(0.048, 0.048, 0.28, 10), m.chromeMat);
      pipe.rotation.x = Math.PI / 2; pipe.position.set(ex, 0.26, 2.34); body.add(pipe);
    });
    const [backfireL, backfireR] = makeBackfirePair(THREE, body, [[-0.16, 0.26, 2.50], [0.16, 0.26, 2.50]], Math.PI / 2);

    const headlightCones = makeHeadlightCones(THREE, root, 0.64, -10.5);

    // Deep-dish turbine / 5-spoke staggered wheels
    const wheels = [], frontPivots = [], wheelPivots = [];
    [
      { x: -1.01, z: -1.38, front: true, r: 0.36, w: 0.27 },
      { x: 1.01, z: -1.38, front: true, r: 0.36, w: 0.27 },
      { x: -1.05, z: 1.36, front: false, r: 0.39, w: 0.34 },
      { x: 1.05, z: 1.36, front: false, r: 0.39, w: 0.34 }
    ].forEach(wc => {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, wc.r, wc.z);
      const wMesh = makeDetailedWheel(wc.r, wc.w, m.tireMat, alloyMat, m.trimMat, m.caliperMat);
      pivot.add(wMesh);
      const caliper = new THREE.Mesh(boxGeo(0.11, 0.20, 0.14), m.caliperMat);
      caliper.position.set(wc.x < 0 ? -0.05 : 0.05, 0.04, wc.front ? 0.14 : -0.14);
      pivot.add(caliper);
      root.add(pivot);
      wheels.push(wMesh); wheelPivots.push(pivot);
      if (wc.front) frontPivots.push(pivot);
    });

    makeShadow(THREE, root, getAOTexture, 2.85, 5.45);

    const hingeMeta = captureHingeMeta({ fBumper, rBumper, wing, hoodGroup, doorL, doorR, mirrorL, mirrorR, grille });

    return {
      root, body, chassis, cabin, hoodGroup, fBumper, rBumper, wing, grille,
      doorL, doorR, mirrorL, mirrorR,
      backfireL, backfireR, turnLMat: m.turnLMat, turnRMat: m.turnRMat, reverseMat: m.reverseMat,
      wiperL, wiperR,
      wheels, frontPivots, wheelPivots,
      paintMat: m.paintMat, stripeMat: m.stripeMat, tailMat: m.tailMat, headMat: m.headMat,
      headlightCones,
      parts: { fBumper: true, rBumper: true, wing: true, hood: true, doorL: true, doorR: true, mirrorL: true, mirrorR: true },
      hingeMeta
    };
  }

  // =========================================================================
  // 2. BAJA INTERCEPTOR '78 — Lifted Wide-Body Rally Coupe
  // =========================================================================
  function buildRally78(bodyHex = 0x1e6fb8, stripeHex = 0xffcf33, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const { boxGeo, cylGeo, makeSideProfileMesh, makeDetailedWheel, getAOTexture } = resolveHelpers(THREE, helpersArg);
    const m = createSharedMaterials(THREE, bodyHex, stripeHex);
    const skidMat = new THREE.MeshStandardMaterial({ color: 0xbec5cc, metalness: 0.72, roughness: 0.34, envMapIntensity: 1.2 });
    const rallyGoldMat = new THREE.MeshStandardMaterial({ color: 0xd4a438, metalness: 0.78, roughness: 0.25, envMapIntensity: 1.4 });
    const mudflapMat = new THREE.MeshStandardMaterial({ color: 0xc0392b, roughness: 0.85 });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    // Lifted rally coupe lower body (higher ground clearance y=0.42)
    const S3D = global.CarSculpt3D;
    const chassis = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.30, yBot: 0.44, yMid: 0.72, yTop: 0.88, crown: 0.91, wBot: 0.80, wMid: 0.90, wTop: 0.79 },
      { z: -1.96, yBot: 0.42, yMid: 0.78, yTop: 0.96, crown: 0.99, wBot: 0.90, wMid: 0.99, wTop: 0.88 },
      { z: -1.40, yBot: 0.40, yMid: 0.80, yTop: 1.00, crown: 1.03, wBot: 0.94, wMid: 1.02, wTop: 0.92 },
      { z: -0.75, yBot: 0.40, yMid: 0.80, yTop: 1.01, crown: 1.04, wBot: 0.92, wMid: 0.99, wTop: 0.90 },
      { z:  0.40, yBot: 0.40, yMid: 0.82, yTop: 1.02, crown: 1.05, wBot: 0.92, wMid: 0.99, wTop: 0.90 },
      { z:  1.38, yBot: 0.42, yMid: 0.85, yTop: 1.06, crown: 1.09, wBot: 0.96, wMid: 1.04, wTop: 0.93 },
      { z:  2.22, yBot: 0.45, yMid: 0.80, yTop: 0.98, crown: 1.01, wBot: 0.88, wMid: 0.96, wTop: 0.86 },
      { z:  2.30, yBot: 0.48, yMid: 0.76, yTop: 0.92, crown: 0.95, wBot: 0.82, wMid: 0.91, wTop: 0.82 }
    ], m.paintMat) : makeSideProfileMesh([
      [-2.30, 0.44], [-2.26, 0.78], [-2.06, 0.96], [-0.92, 1.02],
      [0.42, 1.02], [1.28, 1.08], [2.18, 1.04], [2.30, 0.74], [2.24, 0.44]
    ], 1.94, 0.065, m.paintMat);
    chassis.castShadow = true; chassis.receiveShadow = true;
    body.add(chassis);

    // Front aluminum skid plate & dark underbody guard
    const underPan = new THREE.Mesh(boxGeo(1.80, 0.14, 4.10), m.trimMat);
    underPan.position.set(0, 0.40, 0); body.add(underPan);
    const skidPlate = new THREE.Mesh(boxGeo(1.38, 0.07, 0.62), skidMat);
    skidPlate.position.set(0, 0.35, -2.08); skidPlate.rotation.x = 0.36; body.add(skidPlate);

    // Bolted wide-body rally fender flares + mudflaps
    [
      { x: -1.03, z: -1.40, r: 0.48 }, { x: 1.03, z: -1.40, r: 0.48 },
      { x: -1.03, z: 1.38, r: 0.48 }, { x: 1.03, z: 1.38, r: 0.48 }
    ].forEach(wa => {
      const well = new THREE.Mesh(cylGeo(wa.r - 0.02, wa.r - 0.02, 0.34, 16), m.trimMat);
      well.rotation.z = Math.PI / 2; well.position.set(wa.x * 0.88, 0.46, wa.z); body.add(well);
      const flare = new THREE.Mesh(new THREE.TorusGeometry(wa.r, 0.062, 8, 18, Math.PI), m.trimMat);
      flare.rotation.y = Math.PI / 2; flare.position.set(wa.x, 0.47, wa.z); body.add(flare);
      const flap = new THREE.Mesh(boxGeo(0.28, 0.24, 0.04), mudflapMat);
      flap.position.set(wa.x, 0.24, wa.z + 0.44); body.add(flap);
    });

    // Rally 3D tapered cabin + 4-lamp roof light pod
    const cabin = S3D ? S3D.makeSculptedGreenhouse(THREE, {
      zFrontBase: -0.92,
      zRoofFront: -0.40,
      zRoofRear: 0.54,
      zRearBase: 1.58,
      yBelt: 1.00,
      yRoof: 1.49,
      wBelt: 0.88,
      wRoof: 0.68,
      fastback: true,
      chromeMat: m.chromeMat
    }, m.paintMat, m.glassMat, m.trimMat) : new THREE.Group();

    // Roof Rally Light Pod (4 high-intensity lamps)
    const lightPod = new THREE.Mesh(boxGeo(1.26, 0.11, 0.24), m.trimMat);
    lightPod.position.set(0, 1.53, -0.18); cabin.add(lightPod);
    [-0.44, -0.15, 0.15, 0.44].forEach(lx => {
      const lamp = new THREE.Mesh(cylGeo(0.085, 0.085, 0.08, 12), m.headMat);
      lamp.rotation.x = Math.PI / 2; lamp.position.set(lx, 1.53, -0.29); cabin.add(lamp);
    });

    // Twin rally stripes on roof
    [-0.22, 0.22].forEach(sx => {
      const sr = new THREE.Mesh(boxGeo(0.20, 0.024, 0.92), m.stripeMat);
      sr.position.set(sx, 1.525, 0.12); cabin.add(sr);
    });

    const { wiperL, wiperR } = makeWipers(THREE, cabin, boxGeo, cylGeo, m.trimMat, 1.24, -0.64, -0.68);
    body.add(cabin);

    // Engine bay under hood
    const engBay = new THREE.Mesh(boxGeo(1.36, 0.22, 1.08), m.trimMat);
    engBay.position.set(0, 0.88, -1.46); body.add(engBay);
    const engBlock = new THREE.Mesh(boxGeo(0.56, 0.18, 0.70), rallyGoldMat);
    engBlock.position.set(0, 0.98, -1.46); body.add(engBlock);

    // Detachable & Hinged Rally Hood with twin intake scoops & hood pins
    const hoodGroup = new THREE.Group();
    hoodGroup.name = 'hood';
    hoodGroup.position.set(0, 1.04, -0.82);
    const hoodBase = new THREE.Mesh(boxGeo(1.74, 0.08, 1.38), m.paintMat);
    hoodBase.position.set(0, 0, -0.69); hoodBase.rotation.x = 0.04; hoodGroup.add(hoodBase);
    [-0.32, 0.32].forEach(sx => {
      const scoop = new THREE.Mesh(boxGeo(0.32, 0.07, 0.44), m.trimMat);
      scoop.position.set(sx, 0.06, -0.62); hoodGroup.add(scoop);
      const st = new THREE.Mesh(boxGeo(0.20, 0.024, 1.34), m.stripeMat);
      st.position.set(sx * 0.7, 0.05, -0.69); st.rotation.x = 0.04; hoodGroup.add(st);
    });
    body.add(hoodGroup);

    // Tubular Steel Bullbar Front Bumper
    const fBumper = new THREE.Group();
    fBumper.name = 'fBumper';
    fBumper.position.set(0, 0.56, -2.36);
    const fMain = new THREE.Mesh(boxGeo(1.96, 0.12, 0.16), m.trimMat); fBumper.add(fMain);
    const fTopBar = new THREE.Mesh(cylGeo(0.036, 0.036, 1.32, 10), m.trimMat);
    fTopBar.rotation.z = Math.PI / 2; fTopBar.position.set(0, 0.22, -0.06); fBumper.add(fTopBar);
    [-0.58, 0.58].forEach(bx => {
      const upright = new THREE.Mesh(boxGeo(0.07, 0.28, 0.10), m.trimMat);
      upright.position.set(bx, 0.12, -0.04); fBumper.add(upright);
    });
    [-0.24, 0.24].forEach(fx => {
      const fog = new THREE.Mesh(cylGeo(0.095, 0.095, 0.08, 12), m.headMat);
      fog.rotation.x = Math.PI / 2; fog.position.set(fx, 0.12, -0.06); fBumper.add(fog);
    });
    body.add(fBumper);

    const rBumper = new THREE.Group();
    rBumper.name = 'rBumper';
    rBumper.position.set(0, 0.54, 2.34);
    rBumper.add(new THREE.Mesh(boxGeo(1.96, 0.14, 0.18), m.trimMat));
    body.add(rBumper);

    // Rally Grille & Quad Headlights
    const grille = new THREE.Group();
    grille.name = 'grille';
    grille.position.set(0, 0.78, -2.28);
    grille.add(new THREE.Mesh(boxGeo(1.70, 0.24, 0.10), m.trimMat));
    [-0.68, -0.46, 0.46, 0.68].forEach(hx => {
      const hl = new THREE.Mesh(cylGeo(0.095, 0.095, 0.09, 12), m.headMat);
      hl.rotation.x = Math.PI / 2; hl.position.set(hx, 0, -0.04); grille.add(hl);
    });
    body.add(grille);

    [[-0.72, m.turnLMat], [0.72, m.turnRMat]].forEach(([ax, mat]) => {
      const fInd = new THREE.Mesh(boxGeo(0.22, 0.08, 0.06), mat);
      fInd.position.set(ax, 0.50, -2.28); body.add(fInd);
      const rInd = new THREE.Mesh(boxGeo(0.10, 0.16, 0.06), mat);
      rInd.position.set(ax * 1.15, 0.80, 2.32); body.add(rInd);
    });

    const rPanel = new THREE.Mesh(boxGeo(1.82, 0.26, 0.08), m.trimMat);
    rPanel.position.set(0, 0.80, 2.29); body.add(rPanel);
    [-0.62, -0.44, 0.44, 0.62].forEach(tx => {
      const tl = new THREE.Mesh(boxGeo(0.14, 0.18, 0.06), m.tailMat);
      tl.position.set(tx, 0.80, 2.32); body.add(tl);
    });
    [-0.22, 0.22].forEach(rx => {
      const rev = new THREE.Mesh(boxGeo(0.12, 0.11, 0.06), m.reverseMat);
      rev.position.set(rx, 0.80, 2.32); body.add(rev);
    });
    const plate = new THREE.Mesh(boxGeo(0.42, 0.18, 0.05), m.plateMat);
    plate.position.set(0, 0.58, 2.38); body.add(plate);

    // Detachable Rear Rally Wing
    const wing = new THREE.Group();
    wing.name = 'wing';
    wing.position.set(0, 1.24, 2.10);
    const wBlade = new THREE.Mesh(boxGeo(1.86, 0.07, 0.28), m.paintMat);
    wBlade.rotation.x = -0.18; wing.add(wBlade);
    [-0.78, 0.78].forEach(wx => {
      const st = new THREE.Mesh(boxGeo(0.06, 0.20, 0.18), m.trimMat);
      st.position.set(wx, -0.12, 0); wing.add(st);
    });
    body.add(wing);

    // Detachable Hinged Doors
    const doorL = new THREE.Group(); doorL.name = 'doorL';
    doorL.position.set(-1.01, 0.76, -0.76);
    const dMeshL = new THREE.Mesh(boxGeo(0.09, 0.52, 1.40), m.paintMat); dMeshL.position.z = 0.70; doorL.add(dMeshL);
    const dNumL = new THREE.Mesh(boxGeo(0.11, 0.30, 0.44), m.stripeMat); dNumL.position.set(0, 0.02, 0.70); doorL.add(dNumL);
    body.add(doorL);

    const doorR = new THREE.Group(); doorR.name = 'doorR';
    doorR.position.set(1.01, 0.76, -0.76);
    const dMeshR = new THREE.Mesh(boxGeo(0.09, 0.52, 1.40), m.paintMat); dMeshR.position.z = 0.70; doorR.add(dMeshR);
    const dNumR = new THREE.Mesh(boxGeo(0.11, 0.30, 0.44), m.stripeMat); dNumR.position.set(0, 0.02, 0.70); doorR.add(dNumR);
    body.add(doorR);

    // Detachable Mirrors
    const mirrorL = new THREE.Group(); mirrorL.name = 'mirrorL';
    mirrorL.position.set(-1.06, 1.08, -0.48);
    mirrorL.add(new THREE.Mesh(boxGeo(0.16, 0.10, 0.08), m.trimMat));
    body.add(mirrorL);

    const mirrorR = new THREE.Group(); mirrorR.name = 'mirrorR';
    mirrorR.position.set(1.06, 1.08, -0.48);
    mirrorR.add(new THREE.Mesh(boxGeo(0.16, 0.10, 0.08), m.trimMat));
    body.add(mirrorR);

    // Twin High-Exit Rally Exhausts + Backfire
    [-0.52, 0.52].forEach(ex => {
      const pipe = new THREE.Mesh(cylGeo(0.065, 0.065, 0.34, 10), m.chromeMat);
      pipe.rotation.x = Math.PI / 2 - 0.18; pipe.position.set(ex, 0.44, 2.34); body.add(pipe);
    });
    const [backfireL, backfireR] = makeBackfirePair(THREE, body, [[-0.52, 0.47, 2.52], [0.52, 0.47, 2.52]], Math.PI / 2 - 0.18);

    const headlightCones = makeHeadlightCones(THREE, root, 0.64, -10.8);

    // Rugged Rally Wheels
    const wheels = [], frontPivots = [], wheelPivots = [];
    [
      { x: -1.03, z: -1.40, front: true, r: 0.41, w: 0.30 },
      { x: 1.03, z: -1.40, front: true, r: 0.41, w: 0.30 },
      { x: -1.03, z: 1.38, front: false, r: 0.41, w: 0.32 },
      { x: 1.03, z: 1.38, front: false, r: 0.41, w: 0.32 }
    ].forEach(wc => {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, wc.r, wc.z);
      const wMesh = makeDetailedWheel(wc.r, wc.w, m.tireMat, rallyGoldMat, m.trimMat, m.caliperMat);
      pivot.add(wMesh);
      const caliper = new THREE.Mesh(boxGeo(0.11, 0.21, 0.14), m.caliperMat);
      caliper.position.set(wc.x < 0 ? -0.05 : 0.05, 0.04, wc.front ? 0.15 : -0.15);
      pivot.add(caliper);
      root.add(pivot);
      wheels.push(wMesh); wheelPivots.push(pivot);
      if (wc.front) frontPivots.push(pivot);
    });

    makeShadow(THREE, root, getAOTexture, 2.85, 5.40);

    const hingeMeta = captureHingeMeta({ fBumper, rBumper, wing, hoodGroup, doorL, doorR, mirrorL, mirrorR, grille });

    return {
      root, body, chassis, cabin, hoodGroup, fBumper, rBumper, wing, grille,
      doorL, doorR, mirrorL, mirrorR,
      backfireL, backfireR, turnLMat: m.turnLMat, turnRMat: m.turnRMat, reverseMat: m.reverseMat,
      wiperL, wiperR,
      wheels, frontPivots, wheelPivots,
      paintMat: m.paintMat, stripeMat: m.stripeMat, tailMat: m.tailMat, headMat: m.headMat,
      headlightCones,
      parts: { fBumper: true, rBumper: true, wing: true, hood: true, doorL: true, doorR: true, mirrorL: true, mirrorR: true },
      hingeMeta
    };
  }

  // =========================================================================
  // 3. V8 PURSUIT '71 — Heavy Menacing Muscle Interceptor
  // =========================================================================
  function buildInterceptor71(bodyHex = 0x1c1f26, stripeHex = 0xd63031, THREEArg, helpersArg) {
    const THREE = THREEArg || global.THREE;
    const { boxGeo, cylGeo, makeSideProfileMesh, makeDetailedWheel, getAOTexture } = resolveHelpers(THREE, helpersArg);
    const m = createSharedMaterials(THREE, bodyHex, stripeHex);
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x262930, metalness: 0.72, roughness: 0.36 });
    const scoopRedMat = new THREE.MeshStandardMaterial({ color: 0xc0292b, roughness: 0.38, metalness: 0.25 });

    const root = new THREE.Group();
    const body = new THREE.Group();
    root.add(body);

    // Long aggressive 1971 muscle fastback profile (X = z: -2.52 front -> +2.52 rear)
    const S3D = global.CarSculpt3D;
    const chassis = S3D ? S3D.makeLoftedBody(THREE, [
      { z: -2.52, yBot: 0.34, yMid: 0.64, yTop: 0.80, crown: 0.83, wBot: 0.80, wMid: 0.90, wTop: 0.79 },
      { z: -2.20, yBot: 0.32, yMid: 0.70, yTop: 0.89, crown: 0.93, wBot: 0.90, wMid: 0.99, wTop: 0.88 },
      { z: -1.56, yBot: 0.30, yMid: 0.72, yTop: 0.92, crown: 0.96, wBot: 0.95, wMid: 1.03, wTop: 0.92 },
      { z: -0.82, yBot: 0.29, yMid: 0.72, yTop: 0.93, crown: 0.96, wBot: 0.92, wMid: 0.99, wTop: 0.90 },
      { z:  0.40, yBot: 0.29, yMid: 0.73, yTop: 0.94, crown: 0.97, wBot: 0.92, wMid: 1.00, wTop: 0.90 },
      { z:  1.48, yBot: 0.32, yMid: 0.77, yTop: 1.01, crown: 1.03, wBot: 0.97, wMid: 1.06, wTop: 0.94 },
      { z:  2.36, yBot: 0.35, yMid: 0.72, yTop: 0.93, crown: 0.96, wBot: 0.90, wMid: 0.99, wTop: 0.88 },
      { z:  2.52, yBot: 0.38, yMid: 0.66, yTop: 0.86, crown: 0.89, wBot: 0.82, wMid: 0.93, wTop: 0.82 }
    ], m.paintMat) : makeSideProfileMesh([
      [-2.52, 0.34], [-2.46, 0.70], [-2.26, 0.88], [-0.90, 0.94],
      [0.44, 0.94], [1.22, 1.02], [2.40, 0.96], [2.52, 0.66], [2.44, 0.34]
    ], 1.96, 0.075, m.paintMat);
    chassis.castShadow = true; chassis.receiveShadow = true;
    body.add(chassis);

    const underPan = new THREE.Mesh(boxGeo(1.82, 0.14, 4.55), m.trimMat);
    underPan.position.set(0, 0.30, 0); body.add(underPan);

    // Side-exit interceptor exhaust pipes along rockers
    [-1.01, 1.01].forEach(sx => {
      const sidePipe = new THREE.Mesh(cylGeo(0.055, 0.055, 1.48, 10), m.chromeMat);
      sidePipe.rotation.x = Math.PI / 2;
      sidePipe.position.set(sx, 0.28, 0.14); body.add(sidePipe);
    });

    // Flared muscle wheel arches
    [
      { x: -1.02, z: -1.56, r: 0.44 }, { x: 1.02, z: -1.56, r: 0.44 },
      { x: -1.06, z: 1.48, r: 0.48 }, { x: 1.06, z: 1.48, r: 0.48 }
    ].forEach(wa => {
      const well = new THREE.Mesh(cylGeo(wa.r - 0.01, wa.r - 0.01, 0.38, 16), m.trimMat);
      well.rotation.z = Math.PI / 2; well.position.set(wa.x * 0.88, 0.41, wa.z); body.add(well);
      const flare = new THREE.Mesh(new THREE.TorusGeometry(wa.r, 0.052, 8, 18, Math.PI), m.paintMat);
      flare.rotation.y = Math.PI / 2; flare.position.set(wa.x, 0.42, wa.z); body.add(flare);
    });

    // Menacing chopped 3D fastback cabin + visible cockpit
    const cabin = S3D ? S3D.makeSculptedGreenhouse(THREE, {
      zFrontBase: -0.90,
      zRoofFront: -0.34,
      zRoofRear: 0.62,
      zRearBase: 1.98,
      yBelt: 0.91,
      yRoof: 1.39,
      wBelt: 0.88,
      wRoof: 0.67,
      fastback: true,
      chromeMat: m.chromeMat
    }, m.paintMat, m.glassMat, m.trimMat) : new THREE.Group();

    // Pursuit side stripe across roof
    const sRoof = new THREE.Mesh(boxGeo(0.32, 0.024, 1.02), m.stripeMat);
    sRoof.position.set(0, 1.425, 0.12); cabin.add(sRoof);

    const { wiperL, wiperR } = makeWipers(THREE, cabin, boxGeo, cylGeo, m.trimMat, 1.15, -0.59, -0.68);
    body.add(cabin);

    // Massive V8 + Chrome Supercharger Blower & Triple Butterfly Scoop (stays on engine when hood pops!)
    const engBay = new THREE.Mesh(boxGeo(1.44, 0.22, 1.24), m.trimMat);
    engBay.position.set(0, 0.78, -1.58); body.add(engBay);
    const engBlock = new THREE.Mesh(boxGeo(0.62, 0.20, 0.82), scoopRedMat);
    engBlock.position.set(0, 0.88, -1.58); body.add(engBlock);
    const blower = new THREE.Mesh(boxGeo(0.42, 0.24, 0.56), m.chromeMat);
    blower.position.set(0, 1.06, -1.54); body.add(blower);
    const bugCatcher = new THREE.Mesh(boxGeo(0.46, 0.14, 0.34), m.chromeMat);
    bugCatcher.position.set(0, 1.22, -1.50); body.add(bugCatcher);
    [-0.12, 0, 0.12].forEach(bx => {
      const bf = new THREE.Mesh(cylGeo(0.052, 0.052, 0.04, 10), scoopRedMat);
      bf.rotation.x = Math.PI / 2; bf.position.set(bx, 1.22, -1.68); body.add(bf);
    });

    // Detachable & Hinged Long Muscle Hood (with blower cutout collar)
    const hoodGroup = new THREE.Group();
    hoodGroup.name = 'hood';
    hoodGroup.position.set(0, 0.955, -0.82);
    const hoodBase = new THREE.Mesh(boxGeo(1.80, 0.08, 1.56), m.paintMat);
    hoodBase.position.set(0, 0, -0.78); hoodBase.rotation.x = 0.03; hoodGroup.add(hoodBase);
    const collar = new THREE.Mesh(boxGeo(0.56, 0.09, 0.68), m.trimMat);
    collar.position.set(0, 0.04, -0.74); hoodGroup.add(collar);
    const hStripe = new THREE.Mesh(boxGeo(0.32, 0.024, 1.50), m.stripeMat);
    hStripe.position.set(0, 0.055, -0.78); hStripe.rotation.x = 0.03; hoodGroup.add(hStripe);
    body.add(hoodGroup);

    // Reinforced Steel Pushbar Front Bumper
    const fBumper = new THREE.Group();
    fBumper.name = 'fBumper';
    fBumper.position.set(0, 0.46, -2.58);
    fBumper.add(new THREE.Mesh(boxGeo(2.08, 0.16, 0.22), steelMat));
    [-0.48, 0.48].forEach(px => {
      const upright = new THREE.Mesh(boxGeo(0.11, 0.38, 0.16), steelMat);
      upright.position.set(px, 0.14, -0.06); fBumper.add(upright);
    });
    const crossBar = new THREE.Mesh(boxGeo(1.08, 0.08, 0.10), steelMat);
    crossBar.position.set(0, 0.26, -0.08); fBumper.add(crossBar);
    body.add(fBumper);

    const rBumper = new THREE.Group();
    rBumper.name = 'rBumper';
    rBumper.position.set(0, 0.44, 2.56);
    rBumper.add(new THREE.Mesh(boxGeo(2.08, 0.16, 0.20), steelMat));
    body.add(rBumper);

    // Menacing Recessed Quad-Round Grille
    const grille = new THREE.Group();
    grille.name = 'grille';
    grille.position.set(0, 0.68, -2.52);
    grille.add(new THREE.Mesh(boxGeo(1.80, 0.28, 0.10), m.trimMat));
    [-0.72, -0.50, 0.50, 0.72].forEach(hx => {
      const hl = new THREE.Mesh(cylGeo(0.098, 0.098, 0.09, 12), m.headMat);
      hl.rotation.x = Math.PI / 2; hl.position.set(hx, 0, -0.04); grille.add(hl);
    });
    body.add(grille);

    [[-0.74, m.turnLMat], [0.74, m.turnRMat]].forEach(([ax, mat]) => {
      const fInd = new THREE.Mesh(boxGeo(0.24, 0.08, 0.06), mat);
      fInd.position.set(ax, 0.36, -2.50); body.add(fInd);
      const rInd = new THREE.Mesh(boxGeo(0.10, 0.18, 0.06), mat);
      rInd.position.set(ax * 1.15, 0.72, 2.55); body.add(rInd);
    });

    const rPanel = new THREE.Mesh(boxGeo(1.88, 0.30, 0.08), m.trimMat);
    rPanel.position.set(0, 0.72, 2.51); body.add(rPanel);
    [-0.68, -0.46, 0.46, 0.68].forEach(tx => {
      const tl = new THREE.Mesh(boxGeo(0.14, 0.20, 0.06), m.tailMat);
      tl.position.set(tx, 0.72, 2.55); body.add(tl);
    });
    [-0.22, 0.22].forEach(rx => {
      const rev = new THREE.Mesh(boxGeo(0.12, 0.12, 0.06), m.reverseMat);
      rev.position.set(rx, 0.72, 2.55); body.add(rev);
    });
    const plate = new THREE.Mesh(boxGeo(0.42, 0.18, 0.05), m.plateMat);
    plate.position.set(0, 0.48, 2.59); body.add(plate);

    // Detachable Drag Spoiler Wing
    const wing = new THREE.Group();
    wing.name = 'wing';
    wing.position.set(0, 1.06, 2.38);
    const wLip = new THREE.Mesh(boxGeo(1.94, 0.16, 0.24), m.trimMat);
    wLip.rotation.x = -0.34; wing.add(wLip);
    body.add(wing);

    // Detachable Hinged Doors
    const doorL = new THREE.Group(); doorL.name = 'doorL';
    doorL.position.set(-1.02, 0.66, -0.82);
    const dMeshL = new THREE.Mesh(boxGeo(0.09, 0.54, 1.50), m.paintMat); dMeshL.position.z = 0.75; doorL.add(dMeshL);
    const dStrL = new THREE.Mesh(boxGeo(0.11, 0.08, 1.46), m.stripeMat); dStrL.position.set(0, 0.08, 0.75); doorL.add(dStrL);
    body.add(doorL);

    const doorR = new THREE.Group(); doorR.name = 'doorR';
    doorR.position.set(1.02, 0.66, -0.82);
    const dMeshR = new THREE.Mesh(boxGeo(0.09, 0.54, 1.50), m.paintMat); dMeshR.position.z = 0.75; doorR.add(dMeshR);
    const dStrR = new THREE.Mesh(boxGeo(0.11, 0.08, 1.46), m.stripeMat); dStrR.position.set(0, 0.08, 0.75); doorR.add(dStrR);
    body.add(doorR);

    // Detachable Mirrors
    const mirrorL = new THREE.Group(); mirrorL.name = 'mirrorL';
    mirrorL.position.set(-1.08, 0.99, -0.52);
    mirrorL.add(new THREE.Mesh(boxGeo(0.16, 0.08, 0.10), steelMat));
    body.add(mirrorL);

    const mirrorR = new THREE.Group(); mirrorR.name = 'mirrorR';
    mirrorR.position.set(1.08, 0.99, -0.52);
    mirrorR.add(new THREE.Mesh(boxGeo(0.16, 0.08, 0.10), steelMat));
    body.add(mirrorR);

    // Twin Rear Exhausts + Backfire
    [-0.58, 0.58].forEach(ex => {
      const pipe = new THREE.Mesh(cylGeo(0.068, 0.068, 0.36, 10), m.chromeMat);
      pipe.rotation.x = Math.PI / 2 - 0.10; pipe.position.set(ex, 0.30, 2.56); body.add(pipe);
    });
    const [backfireL, backfireR] = makeBackfirePair(THREE, body, [[-0.58, 0.32, 2.74], [0.58, 0.32, 2.74]], Math.PI / 2 - 0.10);

    const headlightCones = makeHeadlightCones(THREE, root, 0.65, -11.0);

    // Wide Rear Drag Slicks + Front Runners
    const wheels = [], frontPivots = [], wheelPivots = [];
    [
      { x: -1.01, z: -1.56, front: true, r: 0.37, w: 0.26 },
      { x: 1.01, z: -1.56, front: true, r: 0.37, w: 0.26 },
      { x: -1.04, z: 1.48, front: false, r: 0.41, w: 0.36 },
      { x: 1.04, z: 1.48, front: false, r: 0.41, w: 0.36 }
    ].forEach(wc => {
      const pivot = new THREE.Group();
      pivot.position.set(wc.x, wc.r, wc.z);
      const wMesh = makeDetailedWheel(wc.r, wc.w, m.tireMat, m.chromeMat, m.trimMat, m.caliperMat);
      pivot.add(wMesh);
      const caliper = new THREE.Mesh(boxGeo(0.11, 0.21, 0.14), m.caliperMat);
      caliper.position.set(wc.x < 0 ? -0.05 : 0.05, 0.04, wc.front ? 0.15 : -0.15);
      pivot.add(caliper);
      root.add(pivot);
      wheels.push(wMesh); wheelPivots.push(pivot);
      if (wc.front) frontPivots.push(pivot);
    });

    makeShadow(THREE, root, getAOTexture, 2.90, 5.80);

    const hingeMeta = captureHingeMeta({ fBumper, rBumper, wing, hoodGroup, doorL, doorR, mirrorL, mirrorR, grille });

    return {
      root, body, chassis, cabin, hoodGroup, fBumper, rBumper, wing, grille,
      doorL, doorR, mirrorL, mirrorR,
      backfireL, backfireR, turnLMat: m.turnLMat, turnRMat: m.turnRMat, reverseMat: m.reverseMat,
      wiperL, wiperR,
      wheels, frontPivots, wheelPivots,
      paintMat: m.paintMat, stripeMat: m.stripeMat, tailMat: m.tailMat, headMat: m.headMat,
      headlightCones,
      parts: { fBumper: true, rBumper: true, wing: true, hood: true, doorL: true, doorR: true, mirrorL: true, mirrorR: true },
      hingeMeta
    };
  }

  const builders = {
    wedge82: buildWedge82,
    rally78: buildRally78,
    interceptor71: buildInterceptor71
  };

  function build(id, bodyHex, stripeHex, THREEArg, helpersArg) {
    const fn = builders[id];
    if (!fn) throw new Error(`Unknown CarFleet vehicle id: ${id}`);
    return fn(bodyHex, stripeHex, THREEArg, helpersArg);
  }

  global.CarFleet = {
    buildWedge82,
    buildRally78,
    buildInterceptor71,
    build,
    builders
  };
})(typeof window !== 'undefined' ? window : globalThis);
