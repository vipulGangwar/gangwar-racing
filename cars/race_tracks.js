(function (global) {
  'use strict';

  /**
   * RaceTracks — Closed-loop Asphalt-style 3D racing circuits with FIA curbs,
   * guardrails, start/finish gantry, boost pads, jump ramps, and nitro pickups.
   */

  const TRACK_DEFS = [
    {
      id: 'beach',
      name: 'Sunset Coastline GP',
      laps: 2,
      roadWidth: 24,
      points: [
        [0, 0], [0, -170], [45, -260], [160, -290], [275, -230],
        [310, -110], [240, -10], [280, 110], [230, 220], [105, 250],
        [15, 190], [0, 95]
      ]
    },
    {
      id: 'neon',
      name: 'Neon Bay Expressway',
      laps: 2,
      roadWidth: 24,
      points: [
        [0, 0], [0, -190], [90, -270], [230, -250], [295, -140],
        [220, -45], [135, -15], [225, 85], [260, 210], [140, 275],
        [25, 220], [0, 110]
      ]
    },
    {
      id: 'canyon',
      name: 'Red Canyon Circuit',
      laps: 2,
      roadWidth: 23,
      points: [
        [0, 0], [0, -180], [-75, -265], [-210, -255], [-290, -145],
        [-230, -25], [-130, 25], [-240, 125], [-210, 245], [-85, 265],
        [-10, 175], [0, 90]
      ]
    },
    {
      id: 'dockyard',
      name: 'Dockyard Harbour Sprint',
      laps: 2,
      roadWidth: 23,
      points: [
        [0, 0], [0, -185], [85, -255], [235, -255], [295, -165],
        [295, 35], [225, 125], [265, 235], [150, 280], [25, 235],
        [0, 125]
      ]
    }
  ];

  function createCurbTexture(THREE) {
    const c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e63946';
    ctx.fillRect(0, 0, 64, 64);
    ctx.fillStyle = '#f8f9fa';
    ctx.fillRect(0, 64, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(1, 140);
    return tex;
  }

  function buildTrackSpline(THREE, worldIndex) {
    const def = TRACK_DEFS[worldIndex % TRACK_DEFS.length];
    const vecs = def.points.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const curve = new THREE.CatmullRomCurve3(vecs, true, 'catmullrom', 0.45);
    const N = 260;
    const pts = curve.getSpacedPoints(N);
    pts.pop(); // remove duplicate end point

    const samples = [];
    let totalLen = 0;
    for (let i = 0; i < N; i++) {
      const p0 = pts[i];
      const p1 = pts[(i + 1) % N];
      const pPrev = pts[(i - 1 + N) % N];
      const dx = p1.x - p0.x;
      const dz = p1.z - p0.z;
      const segLen = Math.hypot(dx, dz) || 1;
      const tx = dx / segLen;
      const tz = dz / segLen;
      const nx = -tz;
      const nz = tx;

      // Curvature estimate
      const v1x = p0.x - pPrev.x, v1z = p0.z - pPrev.z;
      const l1 = Math.hypot(v1x, v1z) || 1;
      const dot = Math.max(-1, Math.min(1, (v1x / l1) * tx + (v1z / l1) * tz));
      const turnAngle = Math.acos(dot);

      samples.push({
        idx: i,
        x: p0.x,
        z: p0.z,
        tx, tz,
        nx, nz,
        s: totalLen,
        turnAngle
      });
      totalLen += segLen;
    }

    return {
      id: def.id,
      name: def.name,
      laps: def.laps,
      roadWidth: def.roadWidth,
      halfWidth: def.roadWidth * 0.5,
      N,
      totalLen,
      samples,
      ramps: [],
      boostPads: [],
      pickups: []
    };
  }

  function getTrackSample(track, x, z, hintIdx = -1) {
    const samples = track.samples;
    const N = track.N;
    let bestIdx = 0;
    let bestD2 = Infinity;

    if (hintIdx >= 0 && hintIdx < N) {
      for (let off = -18; off <= 18; off++) {
        const i = (hintIdx + off + N) % N;
        const s = samples[i];
        const dx = x - s.x, dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
      if (bestD2 > 1600) {
        // Fallback full scan if teleported/far
        for (let i = 0; i < N; i++) {
          const s = samples[i];
          const dx = x - s.x, dz = z - s.z;
          const d2 = dx * dx + dz * dz;
          if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
        }
      }
    } else {
      for (let i = 0; i < N; i++) {
        const s = samples[i];
        const dx = x - s.x, dz = z - s.z;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) { bestD2 = d2; bestIdx = i; }
      }
    }

    const sp = samples[bestIdx];
    const rx = x - sp.x, rz = z - sp.z;
    const signedOffset = rx * sp.nx + rz * sp.nz;
    return {
      idx: bestIdx,
      s: sp.s,
      sample: sp,
      signedOffset,
      distFromCenter: Math.abs(signedOffset)
    };
  }

  function buildRibbonMesh(THREE, samples, halfW, yOffset, mat) {
    const N = samples.length;
    const pos = [];
    const uvs = [];
    const idx = [];
    let vAcc = 0;

    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      if (i > 0) {
        const prev = samples[(i - 1) % N];
        vAcc += Math.hypot(s.x - prev.x, s.z - prev.z) * 0.06;
      }
      pos.push(s.x - s.nx * halfW, yOffset, s.z - s.nz * halfW);
      pos.push(s.x + s.nx * halfW, yOffset, s.z + s.nz * halfW);
      uvs.push(0, vAcc, 1, vAcc);
    }

    for (let i = 0; i < N; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, b, c, b, d, c);
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildSideRibbon(THREE, samples, offsetStart, offsetEnd, yOffset, mat) {
    const N = samples.length;
    const pos = [];
    const uvs = [];
    const idx = [];
    let vAcc = 0;
    for (let i = 0; i <= N; i++) {
      const s = samples[i % N];
      if (i > 0) {
        const prev = samples[(i - 1) % N];
        vAcc += Math.hypot(s.x - prev.x, s.z - prev.z) * 0.14;
      }
      pos.push(s.x + s.nx * offsetStart, yOffset, s.z + s.nz * offsetStart);
      pos.push(s.x + s.nx * offsetEnd, yOffset, s.z + s.nz * offsetEnd);
      uvs.push(0, vAcc, 1, vAcc);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = i * 2 + 1, c = (i + 1) * 2, d = (i + 1) * 2 + 1;
      idx.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const mesh = new THREE.Mesh(geo, mat);
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildTrack(THREE, worldIndex, w, worldGroup, helpers) {
    const track = buildTrackSpline(THREE, worldIndex);
    const { roadMat, trimMat, chromeMat, boxGeo } = helpers;

    // 1. Main asphalt road ribbon
    const roadMesh = buildRibbonMesh(THREE, track.samples, track.halfWidth, 0.06, roadMat);
    worldGroup.add(roadMesh);

    // 2. FIA Red/White racing curbs along both sides
    const curbMat = new THREE.MeshStandardMaterial({ map: createCurbTexture(THREE), roughness: 0.72 });
    worldGroup.add(buildSideRibbon(THREE, track.samples, -track.halfWidth - 1.2, -track.halfWidth + 0.15, 0.075, curbMat));
    worldGroup.add(buildSideRibbon(THREE, track.samples, track.halfWidth - 0.15, track.halfWidth + 1.2, 0.075, curbMat));

    // 3. Outer safety guardrails (visual posts + continuous rail)
    const railMat = new THREE.MeshStandardMaterial({
      color: w.id === 'neon' ? 0x223355 : 0xcbd2d9,
      metalness: 0.7, roughness: 0.32
    });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x22252d, metalness: 0.5, roughness: 0.5 });
    const railOffset = track.halfWidth + 1.9;
    [-1, 1].forEach(side => {
      const railGeo = buildSideRibbon(THREE, track.samples, side * railOffset - 0.12, side * railOffset + 0.12, 0.78, railMat);
      worldGroup.add(railGeo);
      for (let i = 0; i < track.N; i += 4) {
        const s = track.samples[i];
        const post = new THREE.Mesh(boxGeo(0.22, 0.9, 0.22), postMat);
        post.position.set(s.x + s.nx * side * railOffset, 0.45, s.z + s.nz * side * railOffset);
        worldGroup.add(post);
      }
    });

    // 4. Start/Finish Checkered Gantry + Starting Grid Boxes
    const s0 = track.samples[0];
    const gantry = new THREE.Group();
    gantry.position.set(s0.x, 0, s0.z);
    gantry.rotation.y = Math.atan2(-s0.tx, -s0.tz);

    [-track.halfWidth - 1.2, track.halfWidth + 1.2].forEach(px => {
      const col = new THREE.Mesh(boxGeo(0.9, 7.6, 0.9), trimMat);
      col.position.set(px, 3.8, 0);
      col.castShadow = true;
      gantry.add(col);
    });
    const beam = new THREE.Mesh(boxGeo(track.roadWidth + 3.2, 1.35, 1.1), trimMat);
    beam.position.set(0, 7.3, 0);
    gantry.add(beam);

    // Checkered banner & tarmac start line
    const checkTex = (() => {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 32;
      const ctx = c.getContext('2d');
      for (let x = 0; x < 16; x++) {
        for (let y = 0; y < 2; y++) {
          ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111111';
          ctx.fillRect(x * 16, y * 16, 16, 16);
        }
      }
      return new THREE.CanvasTexture(c);
    })();
    const finishLine = new THREE.Mesh(
      new THREE.PlaneGeometry(track.roadWidth - 0.5, 2.8),
      new THREE.MeshBasicMaterial({ map: checkTex })
    );
    finishLine.rotation.x = -Math.PI / 2;
    finishLine.position.set(0, 0.085, 0);
    gantry.add(finishLine);

    const banner = new THREE.Mesh(
      new THREE.PlaneGeometry(track.roadWidth + 1.2, 1.1),
      new THREE.MeshBasicMaterial({ map: checkTex, side: THREE.DoubleSide })
    );
    banner.position.set(0, 7.3, 0.58);
    gantry.add(banner);
    worldGroup.add(gantry);

    // 5. Glowing Neon Boost Pads & Jump Ramps (Asphalt signature!)
    const boostMat = new THREE.MeshBasicMaterial({ color: 0x00f0ff, side: THREE.DoubleSide });
    const rampMat = new THREE.MeshStandardMaterial({ color: 0xff9f1c, roughness: 0.45, metalness: 0.35 });
    const rampStripeMat = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });

    const padIndices = [32, 92, 152, 212];
    padIndices.forEach((pi, idx) => {
      const s = track.samples[pi % track.N];
      const lat = (idx % 2 === 0 ? -4.2 : 4.2);
      const px = s.x + s.nx * lat;
      const pz = s.z + s.nz * lat;
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 7.5), boostMat);
      pad.rotation.x = -Math.PI / 2;
      pad.rotation.z = -Math.atan2(s.tx, s.tz);
      pad.position.set(px, 0.095, pz);
      worldGroup.add(pad);
      track.boostPads.push({ x: px, z: pz, r: 3.6 });
    });

    const rampIndices = [64, 184];
    rampIndices.forEach((ri, idx) => {
      const s = track.samples[ri % track.N];
      const lat = idx === 0 ? 4.5 : -4.5;
      const rx = s.x + s.nx * lat;
      const rz = s.z + s.nz * lat;
      const rg = new THREE.Group();
      rg.position.set(rx, 0, rz);
      rg.rotation.y = Math.atan2(-s.tx, -s.tz);
      const deck = new THREE.Mesh(boxGeo(4.6, 0.25, 8.5), rampMat);
      deck.position.set(0, 0.72, 0);
      deck.rotation.x = 0.19;
      rg.add(deck);
      const stripe = new THREE.Mesh(boxGeo(4.7, 0.06, 1.0), rampStripeMat);
      stripe.position.set(0, 1.48, -3.4);
      rg.add(stripe);
      worldGroup.add(rg);
      track.ramps.push({ x: rx, z: rz, tx: s.tx, tz: s.tz, r: 4.5 });
    });

    // 6. Floating Spinning Nitro Pickups (Blue = +25% nitro, Gold = +55% nitro)
    const blueNitroMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x0088cc, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.6 });
    const goldNitroMat = new THREE.MeshStandardMaterial({ color: 0xffd166, emissive: 0xd97706, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.7 });
    const bottleGeo = new THREE.CylinderGeometry(0.42, 0.42, 1.35, 10);

    for (let i = 18; i < track.N - 12; i += 24) {
      const s = track.samples[i];
      const isGold = i % 48 === 18;
      const lat = ((i / 24) % 3 - 1) * 4.8;
      const bx = s.x + s.nx * lat;
      const bz = s.z + s.nz * lat;
      const mesh = new THREE.Mesh(bottleGeo, isGold ? goldNitroMat : blueNitroMat);
      mesh.position.set(bx, 1.15, bz);
      mesh.rotation.z = 0.28;
      worldGroup.add(mesh);
      track.pickups.push({ x: bx, z: bz, mesh, amount: isGold ? 55 : 28, cooldown: 0 });
    }

    // 7. Neon Checkpoint Arches every ~65 samples
    const archMat = new THREE.MeshBasicMaterial({ color: w.id === 'neon' ? 0x2cf2ff : 0xffaa3b });
    [65, 130, 195].forEach(ai => {
      const s = track.samples[ai % track.N];
      const ag = new THREE.Group();
      ag.position.set(s.x, 0, s.z);
      ag.rotation.y = Math.atan2(-s.tx, -s.tz);
      [-track.halfWidth - 0.8, track.halfWidth + 0.8].forEach(px => {
        const p = new THREE.Mesh(boxGeo(0.45, 6.2, 0.45), trimMat);
        p.position.set(px, 3.1, 0); ag.add(p);
      });
      const topBar = new THREE.Mesh(boxGeo(track.roadWidth + 2.0, 0.38, 0.45), archMat);
      topBar.position.set(0, 6.2, 0); ag.add(topBar);
      worldGroup.add(ag);
    });

    return track;
  }

  global.RaceTracks = {
    TRACK_DEFS,
    buildTrackSpline,
    getTrackSample,
    buildTrack
  };
})(typeof window !== 'undefined' ? window : globalThis);
