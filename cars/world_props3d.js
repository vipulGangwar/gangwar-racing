(function (global) {
  'use strict';

  /**
   * WorldProps3D — Real-shape 3D architectural, natural, industrial & trackside prop builders.
   * Replaces plain boxes/cylinders with multi-part sculpted 3D silhouettes using shared geometries.
   */

  function createPropsKit(THREE, w, mats) {
    const { trimMat, chromeMat, bldgMat, lampBulbMat } = mats;

    // Shared geometries to keep draw calls & memory lean
    const geo = {
      palmSeg: new THREE.CylinderGeometry(0.24, 0.30, 1.45, 7),
      palmCap: new THREE.SphereGeometry(0.36, 7, 5),
      frond: (() => {
        const s = new THREE.Shape();
        s.moveTo(0, 0);
        s.quadraticCurveTo(1.2, 0.45, 2.8, -0.35);
        s.quadraticCurveTo(1.3, 0.15, 0, -0.08);
        s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false, curveSegments: 6 });
        g.translate(0, 0, -0.16);
        return g;
      })(),
      lampPole: new THREE.CylinderGeometry(0.09, 0.16, 6.4, 8),
      lampArm: new THREE.CylinderGeometry(0.06, 0.07, 1.8, 6),
      lampHood: new THREE.CylinderGeometry(0.22, 0.34, 0.18, 8),
      boulder: new THREE.DodecahedronGeometry(1.0, 0),
      hvac: new THREE.BoxGeometry(2.4, 1.2, 2.4),
      waterTank: new THREE.CylinderGeometry(1.1, 1.1, 2.1, 10),
      tankCone: new THREE.ConeGeometry(1.25, 0.7, 10)
    };

    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x70482b, roughness: 0.92 });
    const frondMat = new THREE.MeshStandardMaterial({ color: 0x2a7c45, roughness: 0.72, side: THREE.DoubleSide });
    if (window.CineFX) window.CineFX.sss(frondMat, 0x8fd45a);
    const coconutMat = new THREE.MeshStandardMaterial({ color: 0x4a2e16, roughness: 0.85 });
    const mesaBaseMat = new THREE.MeshStandardMaterial({ color: 0x8d3d24, roughness: 0.94 });
    const mesaMidMat = new THREE.MeshStandardMaterial({ color: 0xa84d2e, roughness: 0.90 });
    const mesaCapMat = new THREE.MeshStandardMaterial({ color: 0xc2653c, roughness: 0.88 });
    const roofTrimMat = new THREE.MeshStandardMaterial({ color: 0x2b2f3a, roughness: 0.6, metalness: 0.35 });
    const craneMat = new THREE.MeshStandardMaterial({ color: 0xd98a1c, roughness: 0.5, metalness: 0.45 });
    const craneDarkMat = new THREE.MeshStandardMaterial({ color: 0x9e5e10, roughness: 0.55, metalness: 0.4 });
    const containerPalette = [0xc0392b, 0x2980b9, 0x27ae60, 0xd35400, 0x34495e].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.65, metalness: 0.25 })
    );
    const neonMats = [0x2cf2ff, 0xff3698, 0xffb703].map(
      c => new THREE.MeshBasicMaterial({ color: c })
    );

    // 1. Curved Multi-Segment Palm Tree with 7 Arched 3D Fronds & Coconuts
    function makePalmTree(x, z, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = seed * 1.7;
      const lean = 0.06 + (seed % 3) * 0.02;
      let curY = 0.65, curX = 0;
      for (let i = 0; i < 6; i++) {
        const seg = new THREE.Mesh(geo.palmSeg, trunkMat);
        const sScale = 1.08 - i * 0.08;
        seg.scale.set(sScale, 1, sScale);
        seg.position.set(curX, curY, 0);
        seg.rotation.z = -lean * (i + 1) * 0.45;
        seg.castShadow = true;
        g.add(seg);
        curX += Math.sin(lean * (i + 1) * 0.45) * 1.28;
        curY += 1.32;
      }
      // Coconut cluster
      for (let c = 0; c < 3; c++) {
        const nut = new THREE.Mesh(geo.palmCap, coconutMat);
        nut.scale.setScalar(0.52);
        const a = (c / 3) * Math.PI * 2;
        nut.position.set(curX + Math.cos(a) * 0.28, curY - 0.15, Math.sin(a) * 0.28);
        g.add(nut);
      }
      // 7 Arched 3D fronds
      for (let f = 0; f < 7; f++) {
        const frond = new THREE.Mesh(geo.frond, frondMat);
        frond.position.set(curX, curY, 0);
        frond.rotation.y = (f / 7) * Math.PI * 2 + (seed % 5) * 0.2;
        frond.rotation.z = -0.12 - (f % 2) * 0.12;
        frond.scale.set(1.15, 1, 1.3);
        frond.castShadow = true;
        g.add(frond);
      }
      return g;
    }

    // 2. Stepped Multi-Tier Building with Penthouse, Rooftop HVAC/Water Tower & Neon Trim
    function makeDetailedBuilding(x, z, bw, bh, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = (seed % 4) * (Math.PI / 2);

      // Podium base
      const podiumH = Math.min(7, bh * 0.24);
      const podium = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.08, podiumH, bw * 1.08), bldgMat);
      podium.position.y = podiumH * 0.5;
      podium.castShadow = true; podium.receiveShadow = true;
      g.add(podium);

      // Main tower shaft
      const mainH = bh * 0.64;
      const main = new THREE.Mesh(new THREE.BoxGeometry(bw, mainH, bw), bldgMat);
      main.position.y = podiumH + mainH * 0.5;
      main.castShadow = true; main.receiveShadow = true;
      g.add(main);

      // Upper setback penthouse
      const topH = bh * 0.18;
      const topW = bw * 0.72;
      const top = new THREE.Mesh(new THREE.BoxGeometry(topW, topH, topW), bldgMat);
      top.position.y = podiumH + mainH + topH * 0.5;
      top.castShadow = true;
      g.add(top);

      const roofY = podiumH + mainH + topH;
      // Roof parapet rim
      const rim = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.6, 0.55, topW + 0.6), roofTrimMat);
      rim.position.y = roofY + 0.25;
      g.add(rim);

      // Rooftop HVAC unit or water tower
      if (seed % 2 === 0) {
        const ac = new THREE.Mesh(geo.hvac, roofTrimMat);
        ac.position.set(topW * 0.18, roofY + 0.85, -topW * 0.15);
        g.add(ac);
      } else {
        const tank = new THREE.Mesh(geo.waterTank, roofTrimMat);
        tank.position.set(-topW * 0.2, roofY + 1.35, topW * 0.15);
        g.add(tank);
        const cap = new THREE.Mesh(geo.tankCone, roofTrimMat);
        cap.position.set(-topW * 0.2, roofY + 2.7, topW * 0.15);
        g.add(cap);
      }

      // Ground-floor shopfront awning & wrap-around upper balconies
      const awningMat = neonMats[seed % neonMats.length];
      const awning = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.14, 0.35, bw * 1.14), roofTrimMat);
      awning.position.y = Math.min(4.2, podiumH * 0.72);
      g.add(awning);
      if (bh > 20) {
        for (let by = podiumH + 4.5; by < podiumH + mainH - 2; by += 5.5) {
          const balc = new THREE.Mesh(new THREE.BoxGeometry(bw * 1.07, 0.35, bw * 1.07), roofTrimMat);
          balc.position.y = by;
          balc.castShadow = true;
          g.add(balc);
        }
      }

      // Glowing neon crown band on Neon Bay or tall towers
      if (w.id === 'neon' || seed % 3 === 0) {
        const band = new THREE.Mesh(new THREE.BoxGeometry(topW + 0.7, 0.45, topW + 0.7), awningMat);
        band.position.y = roofY - 0.1;
        g.add(band);
      }
      return g;
    }

    // 3. Stratified Sculpted Canyon Mesa + Boulders
    function makeCanyonMesa(x, z, mw, mh, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = seed * 0.9;

      const t1 = new THREE.Mesh(new THREE.CylinderGeometry(mw * 0.48, mw * 0.64, mh * 0.36, 7), mesaBaseMat);
      t1.position.y = mh * 0.18 - 0.2; t1.castShadow = true; t1.receiveShadow = true; g.add(t1);

      const t2 = new THREE.Mesh(new THREE.CylinderGeometry(mw * 0.38, mw * 0.47, mh * 0.38, 7), mesaMidMat);
      t2.position.set(mw * 0.03, mh * 0.54, -mw * 0.02); t2.castShadow = true; g.add(t2);

      const t3 = new THREE.Mesh(new THREE.CylinderGeometry(mw * 0.30, mw * 0.36, mh * 0.26, 7), mesaCapMat);
      t3.position.set(mw * 0.04, mh * 0.85, 0); t3.castShadow = true; g.add(t3);

      // Base boulders
      for (let b = 0; b < 3; b++) {
        const rk = new THREE.Mesh(geo.boulder, mesaBaseMat);
        const a = (b / 3) * Math.PI * 2 + seed;
        const r = mw * 0.58;
        rk.scale.set(1.8 + (b % 2) * 0.9, 1.1 + b * 0.3, 1.6);
        rk.position.set(Math.cos(a) * r, 0.7, Math.sin(a) * r);
        g.add(rk);
      }
      return g;
    }

    // 4. Industrial Dockyard Gantry Crane & Stacked Shipping Containers
    function makeDockyardStructure(x, z, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = (seed % 4) * (Math.PI / 2);

      if (seed % 2 === 0) {
        // Gantry Crane with angled A-frame legs, truss boom & hoist trolley
        [-7, 7].forEach(lx => {
          [-4, 4].forEach(lz => {
            const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, 19, 6), craneDarkMat);
            leg.position.set(lx, 9.5, lz);
            leg.rotation.x = lz > 0 ? 0.12 : -0.12;
            leg.castShadow = true;
            g.add(leg);
          });
        });
        const girder = new THREE.Mesh(new THREE.BoxGeometry(24, 1.6, 2.4), craneMat);
        girder.position.set(0, 18.8, 0); girder.castShadow = true; g.add(girder);
        const boom = new THREE.Mesh(new THREE.BoxGeometry(32, 1.1, 1.6), craneMat);
        boom.position.set(2, 20.1, 0); g.add(boom);
        const cab = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.4, 2.4), roofTrimMat);
        cab.position.set(-4, 17.0, 1.8); g.add(cab);
      } else {
        // Stacked corrugated shipping containers
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 2; col++) {
            const mat = containerPalette[(seed + row + col) % containerPalette.length];
            const c = new THREE.Mesh(new THREE.BoxGeometry(12.2, 2.8, 2.8), mat);
            c.position.set(0, 1.4 + row * 2.85, (col - 0.5) * 3.1);
            c.castShadow = true; c.receiveShadow = true;
            g.add(c);
          }
        }
      }
      return g;
    }

    // 5. Tapered Gooseneck Streetlight
    function makeStreetLight(x, z, nx, nz, side) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-nx * side, -nz * side);

      const pole = new THREE.Mesh(geo.lampPole, trimMat);
      pole.position.y = 3.2;
      g.add(pole);

      const arm = new THREE.Mesh(geo.lampArm, trimMat);
      arm.rotation.x = Math.PI / 2 - 0.25;
      arm.position.set(0, 6.45, 0.85);
      g.add(arm);

      const hood = new THREE.Mesh(geo.lampHood, trimMat);
      hood.position.set(0, 6.62, 1.75);
      g.add(hood);

      const bulb = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.08, 8), lampBulbMat);
      bulb.position.set(0, 6.51, 1.75);
      g.add(bulb);
      return g;
    }

    // 6. Sculpted Race Grandstand with Tiered Bleachers, Support Columns & Cantilevered Canopy
    function makeGrandstand(x, z, yaw) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = yaw;

      const seatMats = [
        new THREE.MeshStandardMaterial({ color: 0xd93829, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0xe9eef2, roughness: 0.7 }),
        new THREE.MeshStandardMaterial({ color: 0x1e6fb8, roughness: 0.7 })
      ];
      for (let tier = 0; tier < 5; tier++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 36), seatMats[tier % seatMats.length]);
        step.position.set(tier * 1.9, 0.5 + tier * 0.9, 0);
        step.castShadow = true; step.receiveShadow = true;
        g.add(step);
      }
      // Rear steel support columns
      [-16, -6, 6, 16].forEach(cz => {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 8.2, 8), chromeMat);
        col.position.set(8.8, 4.1, cz);
        g.add(col);
      });
      // Angled cantilevered canopy roof
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.35, 38), roofTrimMat);
      canopy.position.set(4.5, 8.3, 0);
      canopy.rotation.z = 0.14;
      canopy.castShadow = true;
      g.add(canopy);
      return g;
    }

    // 7. Decorative Promenade Planter Box with Tropical Foliage & Flowers
    const planterMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.85 });
    const flowerMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.65 });
    function makePlanterBox(x, z, yaw = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = yaw;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 2.4), planterMat);
      box.position.y = 0.28; box.castShadow = true; box.receiveShadow = true; g.add(box);
      [-0.6, 0, 0.6].forEach((fz, idx) => {
        const bush = new THREE.Mesh(geo.palmCap, frondMat);
        bush.scale.set(1.1, 0.9, 1.1);
        bush.position.set(0, 0.72, fz); g.add(bush);
        if (idx === 1) {
          const fl = new THREE.Mesh(geo.palmCap, flowerMat);
          fl.scale.setScalar(0.5); fl.position.set(0, 0.98, fz); g.add(fl);
        }
      });
      return g;
    }

    // 8. Articulated 3D Walking Pedestrian NPC (casts long golden-hour shadow)
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xd9a78b, roughness: 0.75 });
    const shirtPalette = [0xf4f1de, 0xe76f51, 0x2a9d8f, 0xe9c46a, 0x457b9d, 0xffffff].map(
      c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 })
    );
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x262936, roughness: 0.85 });
    const pedHeadGeo = new THREE.SphereGeometry(0.14, 8, 6);
    const pedTorsoGeo = new THREE.BoxGeometry(0.38, 0.54, 0.22);
    const pedLimbGeo = new THREE.BoxGeometry(0.13, 0.58, 0.14);

    function makePedestrian(x, z, tx, tz, seed = 0) {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(tx, tz);

      const torso = new THREE.Mesh(pedTorsoGeo, shirtPalette[seed % shirtPalette.length]);
      torso.position.y = 1.08; torso.castShadow = true; g.add(torso);

      const head = new THREE.Mesh(pedHeadGeo, skinMat);
      head.position.y = 1.50; head.castShadow = true; g.add(head);

      const legL = new THREE.Mesh(pedLimbGeo, pantsMat);
      legL.position.set(-0.10, 0.45, 0); legL.castShadow = true; g.add(legL);
      const legR = new THREE.Mesh(pedLimbGeo, pantsMat);
      legR.position.set(0.10, 0.45, 0); legR.castShadow = true; g.add(legR);

      const armL = new THREE.Mesh(pedLimbGeo, shirtPalette[seed % shirtPalette.length]);
      armL.scale.set(0.75, 0.82, 0.75);
      armL.position.set(-0.26, 1.02, 0); g.add(armL);
      const armR = new THREE.Mesh(pedLimbGeo, shirtPalette[seed % shirtPalette.length]);
      armR.scale.set(0.75, 0.82, 0.75);
      armR.position.set(0.26, 1.02, 0); g.add(armR);

      return {
        mesh: g, legL, legR, armL, armR,
        originX: x, originZ: z, tx, tz,
        speed: 1.35 + (seed % 4) * 0.25,
        phase: seed * 1.3,
        dist: 0,
        dir: (seed % 2 === 0 ? 1 : -1),
        maxDist: 16
      };
    }

    return {
      makePalmTree,
      makeDetailedBuilding,
      makeCanyonMesa,
      makeDockyardStructure,
      makeStreetLight,
      makeGrandstand,
      makePlanterBox,
      makePedestrian
    };
  }

  global.WorldProps3D = { createPropsKit };
})(typeof window !== 'undefined' ? window : globalThis);
