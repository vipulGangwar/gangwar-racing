(function (global) {
  'use strict';

  /**
   * CarSculpt3D — True 3D compound-curvature automotive geometry & detail builders.
   * Replaces flat 2D ExtrudeGeometry slabs with Z-lofted cross-sections, tumblehome
   * cabins, visible 3D interiors, recessed lighting clusters, and clearcoat paint.
   */

  function makePaintMaterial(THREE, colorHex, opts = {}) {
    if (THREE.MeshPhysicalMaterial) {
      return new THREE.MeshPhysicalMaterial({
        color: colorHex,
        metalness: opts.metalness !== undefined ? opts.metalness : 0.62,
        roughness: opts.roughness !== undefined ? opts.roughness : 0.22,
        clearcoat: opts.clearcoat !== undefined ? opts.clearcoat : 1.0,
        clearcoatRoughness: opts.clearcoatRoughness !== undefined ? opts.clearcoatRoughness : 0.06,
        envMapIntensity: opts.envMapIntensity !== undefined ? opts.envMapIntensity : 1.55
      });
    }
    return new THREE.MeshStandardMaterial({
      color: colorHex,
      metalness: opts.metalness !== undefined ? opts.metalness : 0.62,
      roughness: opts.roughness !== undefined ? opts.roughness : 0.20,
      envMapIntensity: opts.envMapIntensity !== undefined ? opts.envMapIntensity : 1.5
    });
  }

  /**
   * Builds a watertight 3D lofted body mesh from Z-cross-section slices.
   * Each slice: { z, yBot, yMid, yTop, wBot, wMid, wTop, crown }
   *   z     : longitudinal Z (-front to +rear)
   *   yBot  : lower sill / valance Y
   *   yMid  : beltline / shoulder crease Y
   *   yTop  : outer hood/deck shoulder Y
   *   crown : center-line hood/deck crown Y (defaults to yTop + 0.03)
   *   wBot  : half-width at yBot
   *   wMid  : half-width at yMid (widest shoulder)
   *   wTop  : half-width at yTop (tapered upper shoulder)
   */
  function makeLoftedBody(THREE, slices, mat) {
    const ringPts = 9; // 0:bot-center, 1:bot-R, 2:mid-R, 3:top-R, 4:crown-center, 5:top-L, 6:mid-L, 7:bot-L, 8:bot-center(wrap)
    const positions = [];
    const uvs = [];
    const indices = [];

    const zMin = slices[0].z;
    const zMax = slices[slices.length - 1].z;
    const zSpan = Math.max(0.001, zMax - zMin);

    for (let s = 0; s < slices.length; s++) {
      const sl = slices[s];
      const vCoord = (sl.z - zMin) / zSpan;
      const crown = sl.crown !== undefined ? sl.crown : sl.yTop + 0.025;
      const pts = [
        [0, sl.yBot],
        [sl.wBot, sl.yBot + 0.015],
        [sl.wMid, sl.yMid],
        [sl.wTop, sl.yTop],
        [0, crown],
        [-sl.wTop, sl.yTop],
        [-sl.wMid, sl.yMid],
        [-sl.wBot, sl.yBot + 0.015],
        [0, sl.yBot]
      ];
      for (let p = 0; p < ringPts; p++) {
        positions.push(pts[p][0], pts[p][1], sl.z);
        uvs.push(p / (ringPts - 1), vCoord);
      }
    }

    for (let s = 0; s < slices.length - 1; s++) {
      const rowA = s * ringPts;
      const rowB = (s + 1) * ringPts;
      for (let p = 0; p < ringPts - 1; p++) {
        const a = rowA + p;
        const b = rowA + p + 1;
        const c = rowB + p;
        const d = rowB + p + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    // Front cap (fan around center of slice 0)
    const frontCenterIdx = positions.length / 3;
    const s0 = slices[0];
    positions.push(0, (s0.yBot + s0.yTop) * 0.5, s0.z);
    uvs.push(0.5, 0);
    for (let p = 0; p < ringPts - 1; p++) {
      indices.push(frontCenterIdx, p, p + 1);
    }

    // Rear cap (fan around center of last slice)
    const rearCenterIdx = positions.length / 3;
    const sLast = slices[slices.length - 1];
    const lastRow = (slices.length - 1) * ringPts;
    positions.push(0, (sLast.yBot + sLast.yTop) * 0.5, sLast.z);
    uvs.push(0.5, 1);
    for (let p = 0; p < ringPts - 1; p++) {
      indices.push(rearCenterIdx, lastRow + p + 1, lastRow + p);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  /**
   * Builds a 3D tapered cabin greenhouse (with tumblehome) + visible 3D interior
   * (seats, headrests, dashboard, steering wheel, center console) + A/B/C pillars.
   */
  function makeSculptedGreenhouse(THREE, cfg, paintMat, glassMat, trimMat) {
    const cabin = new THREE.Group();
    const {
      zFrontBase = -0.96,
      zRoofFront = -0.40,
      zRoofRear = 0.58,
      zRearBase = 1.85,
      yBelt = 0.90,
      yRoof = 1.40,
      wBelt = 0.88,
      wRoof = 0.68,
      fastback = true,
      chromeMat = null
    } = cfg;

    // 1. Dark interior tub & 3D cockpit (visible through tinted translucent glass)
    const intMat = new THREE.MeshStandardMaterial({ color: 0x181a20, roughness: 0.85, metalness: 0.1 });
    const seatMat = new THREE.MeshStandardMaterial({ color: 0x262328, roughness: 0.78, metalness: 0.08 });
    const dashMat = new THREE.MeshStandardMaterial({ color: 0x14161a, roughness: 0.68, metalness: 0.18 });
    const gaugeMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });

    // Dashboard cowl
    const dash = new THREE.Mesh(new THREE.BoxGeometry(wBelt * 1.65, 0.22, 0.34), dashMat);
    dash.position.set(0, yBelt + 0.04, zFrontBase + 0.24);
    cabin.add(dash);

    // Instrument cluster binnacle + glowing classic gauges (driver left side)
    const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.13, 0.14), trimMat);
    binnacle.position.set(-wBelt * 0.42, yBelt + 0.14, zFrontBase + 0.30);
    cabin.add(binnacle);
    [-0.12, 0, 0.12].forEach(gx => {
      const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.02, 12), gaugeMat);
      dial.rotation.x = Math.PI / 2;
      dial.position.set(-wBelt * 0.42 + gx, yBelt + 0.14, zFrontBase + 0.37);
      cabin.add(dial);
    });

    // 3-Spoke Steering Wheel
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(-wBelt * 0.42, yBelt + 0.13, zFrontBase + 0.46);
    wheelGroup.rotation.x = -0.35;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.02, 8, 18), trimMat);
    wheelGroup.add(rim);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 10), chromeMat || trimMat);
    hub.rotation.x = Math.PI / 2;
    wheelGroup.add(hub);
    cabin.add(wheelGroup);

    // Center console
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 0.95), intMat);
    consoleMesh.position.set(0, yBelt - 0.04, (zRoofFront + zRoofRear) * 0.5);
    cabin.add(consoleMesh);

    // Sport bucket seats + headrests
    [-wBelt * 0.42, wBelt * 0.42].forEach(sx => {
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.12), seatMat);
      backrest.position.set(sx, yBelt + 0.12, zRoofRear - 0.22);
      backrest.rotation.x = -0.22;
      cabin.add(backrest);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.09), seatMat);
      headrest.position.set(sx, yBelt + 0.38, zRoofRear - 0.15);
      cabin.add(headrest);
    });

    // 2. Translucent tinted 3D glasshouse (lofted with tumblehome)
    const glassSlices = [
      { z: zFrontBase + 0.05, yBot: yBelt - 0.02, yMid: yBelt + 0.02, yTop: yBelt + 0.03, crown: yBelt + 0.04, wBot: wBelt * 0.92, wMid: wBelt * 0.92, wTop: wBelt * 0.88 },
      { z: zRoofFront + 0.03, yBot: yBelt - 0.02, yMid: (yBelt + yRoof) * 0.52, yTop: yRoof - 0.04, crown: yRoof - 0.02, wBot: wBelt * 0.90, wMid: (wBelt + wRoof) * 0.46, wTop: wRoof * 0.94 },
      { z: zRoofRear - 0.03, yBot: yBelt - 0.02, yMid: (yBelt + yRoof) * 0.52, yTop: yRoof - 0.04, crown: yRoof - 0.02, wBot: wBelt * 0.90, wMid: (wBelt + wRoof) * 0.46, wTop: wRoof * 0.94 },
      { z: zRearBase - 0.08, yBot: yBelt - 0.02, yMid: yBelt + 0.03, yTop: yBelt + 0.05, crown: yBelt + 0.06, wBot: wBelt * 0.88, wMid: wBelt * 0.88, wTop: wBelt * 0.82 }
    ];
    const glassShell = makeLoftedBody(THREE, glassSlices, glassMat);
    glassShell.castShadow = false;
    cabin.add(glassShell);

    // 3. Sculpted 3D roof cap with compound crown
    const roofCapSlices = [
      { z: zRoofFront - 0.02, yBot: yRoof - 0.045, yMid: yRoof - 0.02, yTop: yRoof, crown: yRoof + 0.035, wBot: wRoof + 0.03, wMid: wRoof + 0.025, wTop: wRoof },
      { z: (zRoofFront + zRoofRear) * 0.5, yBot: yRoof - 0.045, yMid: yRoof - 0.015, yTop: yRoof + 0.01, crown: yRoof + 0.045, wBot: wRoof + 0.04, wMid: wRoof + 0.035, wTop: wRoof + 0.01 },
      { z: zRoofRear + 0.04, yBot: yRoof - 0.045, yMid: yRoof - 0.02, yTop: yRoof, crown: yRoof + 0.03, wBot: wRoof + 0.03, wMid: wRoof + 0.025, wTop: wRoof }
    ];
    const roofCap = makeLoftedBody(THREE, roofCapSlices, paintMat);
    cabin.add(roofCap);

    // 4. Angled 3D A-Pillars, B-Pillars & C-Pillars connecting beltline to roof
    const addPillar = (xBot, zBot, xTop, zTop, thick, mat) => {
      const dx = xTop - xBot, dy = (yRoof - 0.03) - yBelt, dz = zTop - zBot;
      const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const p = new THREE.Mesh(new THREE.BoxGeometry(thick, len, thick * 1.15), mat);
      p.position.set((xBot + xTop) * 0.5, yBelt + dy * 0.5, (zBot + zTop) * 0.5);
      p.lookAt(xTop, yRoof - 0.03, zTop);
      p.rotateX(Math.PI / 2);
      cabin.add(p);
    };

    [-1, 1].forEach(side => {
      // A-pillar
      addPillar(side * wBelt * 0.92, zFrontBase + 0.06, side * wRoof * 0.96, zRoofFront + 0.02, 0.065, paintMat);
      // B-pillar
      const zB = (zRoofFront + zRoofRear) * 0.5 + 0.06;
      addPillar(side * wBelt * 0.93, zB, side * wRoof * 0.98, zB, 0.075, trimMat);
      // C-pillar (wider fastback buttress or upright)
      addPillar(side * wBelt * 0.91, fastback ? zRearBase - 0.06 : zRearBase - 0.14, side * wRoof * 0.96, zRoofRear - 0.02, fastback ? 0.13 : 0.095, paintMat);
    });

    return cabin;
  }

  /**
   * Realistic 3D recessed headlight cluster (housing + chrome reflector + lens + glass cover)
   */
  function makeHeadlightCluster(THREE, style, trimMat, chromeMat, headMat, glassMat) {
    const g = new THREE.Group();
    if (style === 'quad_round' || style === 'round_pair') {
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.20, 0.10), trimMat);
      g.add(bezel);
      [-0.105, 0.105].forEach(ox => {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.014, 8, 16), chromeMat);
        ring.position.set(ox, 0, -0.048);
        g.add(ring);
        const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.070, 0.055, 0.03, 14), headMat);
        bulb.rotation.x = Math.PI / 2;
        bulb.position.set(ox, 0, -0.038);
        g.add(bulb);
      });
    } else if (style === 'wedge_popup' || style === 'slit') {
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.16), trimMat);
      g.add(housing);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.04), headMat);
      lens.position.set(0, 0, -0.075);
      g.add(lens);
      const cover = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.02), glassMat);
      cover.position.set(0, 0, -0.088);
      g.add(cover);
    } else {
      // Single round / aero lamp
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.10), trimMat);
      g.add(housing);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.13, 0.04), headMat);
      lens.position.set(0, 0, -0.045);
      g.add(lens);
    }
    return g;
  }

  /**
   * Realistic 3D recessed taillight panel with chrome/dark bezel, ruby lenses, amber turns & reverse lights
   */
  function makeTaillightPanel(THREE, halfW, yPos, zPos, trimMat, chromeMat, tailMat, turnLMat, turnRMat, reverseMat) {
    const g = new THREE.Group();
    g.position.set(0, yPos, zPos);

    const fascia = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.02, 0.22, 0.08), trimMat);
    g.add(fascia);
    const chromeBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2.06, 0.24, 0.04), chromeMat);
    chromeBar.position.z = -0.015;
    g.add(chromeBar);

    [-1, 1].forEach(side => {
      const lx = side * (halfW * 0.66);
      // Triple segmented ruby tail lenses
      [-0.14, 0, 0.14].forEach(ox => {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.13, 0.05), tailMat);
        tl.position.set(lx + ox, 0.01, 0.032);
        g.add(tl);
      });
      // Outer amber turn signal
      const turn = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.055), side < 0 ? turnLMat : turnRMat);
      turn.position.set(side * (halfW * 0.90), -0.02, 0.034);
      g.add(turn);
      // Inner white reverse lens
      const rev = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.075, 0.055), reverseMat);
      rev.position.set(side * (halfW * 0.34), -0.02, 0.034);
      g.add(rev);
    });

    return g;
  }

  /**
   * 3D Sculpted Wheel with rounded sidewall profile, stepped deep-dish lip,
   * multi-spoke alloy/mag design, slotted brake rotor & painted brake caliper.
   */
  function makeSculptedWheel(THREE, radius, width, tireMat, rimMat, darkMat, caliperMat = null, spokes = 5) {
    const wMesh = new THREE.Group();

    // Main tread cylinder + rounded shoulder chamfers
    const coreW = width * 0.78;
    const tread = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, coreW, 24), tireMat);
    tread.rotation.z = Math.PI / 2;
    wMesh.add(tread);

    // Sidewall bulge rings (eliminates flat-cylinder toy look)
    [-1, 1].forEach(side => {
      const shoulder = new THREE.Mesh(
        new THREE.CylinderGeometry(side < 0 ? radius * 0.94 : radius, side < 0 ? radius : radius * 0.94, width * 0.13, 24),
        tireMat
      );
      shoulder.rotation.z = Math.PI / 2;
      shoulder.position.x = side * (coreW * 0.5 + width * 0.06);
      wMesh.add(shoulder);

      // Stepped deep-dish alloy rim lip
      const lip = new THREE.Mesh(new THREE.TorusGeometry(radius * 0.63, 0.030, 10, 22), rimMat);
      lip.rotation.y = Math.PI / 2;
      lip.position.x = side * (width * 0.49);
      wMesh.add(lip);

      // Recessed inner barrel
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.59, radius * 0.59, 0.05, 18), darkMat);
      barrel.rotation.z = Math.PI / 2;
      barrel.position.x = side * (width * 0.42);
      wMesh.add(barrel);

      // Sculpted spokes
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const sp = new THREE.Mesh(new THREE.BoxGeometry(0.034, radius * 1.02, 0.062), rimMat);
        sp.position.x = side * (width * 0.47);
        sp.rotation.x = a;
        wMesh.add(sp);
      }

      // Center hub + lug ring
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.088, 0.065, 12), rimMat);
      hub.rotation.z = Math.PI / 2;
      hub.position.x = side * (width * 0.49);
      wMesh.add(hub);
    });

    if (caliperMat) {
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.52, radius * 0.52, 0.045, 20), rimMat);
      disc.rotation.z = Math.PI / 2;
      wMesh.add(disc);
      const hat = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.25, radius * 0.25, 0.07, 14), darkMat);
      hat.rotation.z = Math.PI / 2;
      wMesh.add(hat);
      for (let s = 0; s < 4; s++) {
        const slot = new THREE.Mesh(new THREE.BoxGeometry(0.055, radius * 0.22, 0.022), darkMat);
        const ang = (s / 4) * Math.PI * 2;
        slot.position.set(0, Math.sin(ang) * radius * 0.36, Math.cos(ang) * radius * 0.36);
        slot.rotation.x = -ang;
        wMesh.add(slot);
      }
    }

    return wMesh;
  }

  global.CarSculpt3D = {
    makePaintMaterial,
    makeLoftedBody,
    makeSculptedGreenhouse,
    makeHeadlightCluster,
    makeTaillightPanel,
    makeSculptedWheel
  };
})(typeof window !== 'undefined' ? window : globalThis);
