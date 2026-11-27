// Use the scene player's own Three.js constructors so materials, shadows and
// water reflections are rendered in its existing WebGL pass.
import {
  B as Group, _t as Mesh, xt as StandardMaterial, f as BufferGeometry,
  F as FloatAttribute, u as BoxGeometry, xn as SphereGeometry,
  p as CanvasTexture, In as Vector3, l as Box3
} from '../assets/three.module-2bqCP62C.js';

const turn = Math.PI * 2;

function lathe(profile, sides = 48) {
  const positions = [], uv = [], indices = [];
  for (let row = 0; row < profile.length; row++) {
    const [radius, height] = profile[row];
    for (let i = 0; i <= sides; i++) {
      const angle = turn * i / sides;
      positions.push(radius * Math.sin(angle), height, radius * Math.cos(angle));
      uv.push(i / sides, row / (profile.length - 1));
      if (!row || !i) continue;
      const a = row * (sides + 1) + i;
      indices.push(a - sides - 2, a - sides - 1, a, a - sides - 2, a, a - 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new FloatAttribute(positions, 3));
  geo.setAttribute('uv', new FloatAttribute(uv, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function mineralTexture() {
  const surface = document.createElement('canvas');
  surface.width = 256;
  surface.height = 128;
  const context = surface.getContext('2d');
  const pixels = context.createImageData(surface.width, surface.height);
  let seed = 1847;
  for (let y = 0; y < surface.height; y++) {
    for (let x = 0; x < surface.width; x++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const angle = turn * x / surface.width;
      const band = y * .13 + 2.3 * Math.sin(angle + y * .024) + .7 * Math.sin(3 * angle + y * .036);
      const vein = Math.pow((1 + Math.cos(band)) / 2, 9);
      const shade = 229 - vein * 44 + 10 * Math.cos(band * .54) + 9 * (seed / 4294967296 - .5);
      const index = (y * surface.width + x) * 4;
      pixels.data.set([shade + 13, shade + 3, shade - 14, 255], index);
    }
  }
  context.putImageData(pixels, 0, 0);
  const texture = new CanvasTexture(surface);
  texture.colorSpace = 'srgb';
  return texture;
}

// Combine static components by finish. A row of detailed fixtures still takes
// just one draw call per material per terrace.
function weldByMaterial(parts) {
  const batches = new Map();
  for (const part of parts) {
    part.updateMatrix();
    const flat = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry.clone();
    flat.applyMatrix4(part.matrix);
    if (!batches.has(part.material)) batches.set(part.material, { position: [], normal: [], uv: [] });
    const attributes = batches.get(part.material);
    for (const key of Object.keys(attributes)) {
      for (const value of flat.attributes[key].array) attributes[key].push(value);
    }
    flat.dispose();
  }
  const group = new Group();
  for (const [material, attributes] of batches) {
    const geometry = new BufferGeometry();
    for (const [key, values] of Object.entries(attributes)) {
      geometry.setAttribute(key, new FloatAttribute(values, key === 'uv' ? 2 : 3));
    }
    geometry.computeBoundingSphere();
    const mesh = new Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

function lantern(m) {
  // A stepped limestone foot, applied brass collars, a veined alabaster
  // diffuser and eight narrow mullions under a vented lantern cap.
  const parts = [];
  function turned(profile, material, sides) {
    parts.push(new Mesh(lathe(profile, sides), material));
  }
  turned([[0,0],[.56,0],[.56,.12],[.5,.15],[.5,.27],[.38,.32],[.35,.77],[.39,.82],[0,.82]], m.stone);
  turned([[0,.81],[.41,.81],[.42,.88],[.34,.92],[.22,.97],[.16,1.08],[.16,1.18],[.31,1.22],[.36,1.29],[0,1.29]], m.bronze);
  turned([[0,1.28],[.292,1.28],[.335,1.95],[.32,2.04],[0,2.04]], m.alabaster, 64);
  turned([[0,2.025],[.38,2.025],[.405,2.075],[.337,2.11],[.19,2.22],[.13,2.29],[.08,2.30],[.07,2.39],[0,2.45]], m.bronze);
  for (const y of [.13,.80,1.25,2.04]) {
    const r = y < .2 ? .54 : y < 1 ? .39 : .35;
    turned([[r-.02,y],[r+.01,y],[r+.01,y+.023],[r-.02,y+.024]], m.gold);
  }
  for (let i = 0; i < 8; i++) {
    const angle = turn*i/8;
    const rib = new Mesh(new BoxGeometry(.028,.80,.035), m.gold);
    rib.position.set(.325*Math.sin(angle),1.66,.325*Math.cos(angle));
    rib.rotation.y = angle;
    parts.push(rib);
  }
  return weldByMaterial(parts);
}

function hoop(radius, thickness, material) {
  const profile = [];
  for (let i = 0; i <= 10; i++) {
    const a = turn*i/10;
    profile.push([radius + thickness*Math.cos(a), thickness*Math.sin(a)]);
  }
  return new Mesh(lathe(profile, 96), material);
}

function instrument(radius, m) {
  const frame = new Group();
  const graduated = [hoop(radius, radius*.022, m.bronze)];
  const tick = new BoxGeometry(radius*.014,radius*.016,radius*.085);
  for (let i = 0; i < 60; i++) {
    const a = turn*i/60;
    const mark = new Mesh(tick, m.gold);
    mark.rotation.y = a;
    mark.position.set(radius*.985*Math.sin(a),radius*.021,radius*.985*Math.cos(a));
    mark.scale.z = i % 5 === 0 ? 1 : .45;
    graduated.push(mark);
  }
  const equator = weldByMaterial(graduated);
  equator.rotation.set(.35,0,-.35);
  frame.add(equator);
  const meridian = hoop(radius*1.065,radius*.018,m.gold);
  meridian.rotation.set(1.17,0,.42);
  frame.add(meridian);
  const pivot = new SphereGeometry(radius*.055,20,12);
  for (const sign of [-1,1]) {
    const bearing = new Mesh(pivot,m.gold);
    bearing.position.x = sign*radius;
    equator.add(bearing);
  }
  return {frame, meridian};
}

function placeRow(prototype, placements, scale) {
  const pieces = [];
  for (const [x,y,z] of placements) {
    for (const source of prototype.children) {
      const piece = new Mesh(source.geometry,source.material);
      piece.position.set(x,y,z);
      piece.scale.setScalar(scale);
      pieces.push(piece);
    }
  }
  return weldByMaterial(pieces);
}

export function installDetails(experience) {
  const {world, sceneManager, camera} = experience;
  const model = world.model?.root;
  if (!model) return;

  const environment = world.activeEnvironment ?? world.envMap;
  const standard = (color, values) => new StandardMaterial({color, envMap:environment, ...values});
  const grain = mineralTexture();
  const materials = {
    stone: standard(0xc1ae91,{map:grain,roughness:.84,metalness:.02,bumpMap:grain,bumpScale:.022}),
    bronze: standard(0x795333,{metalness:.74,roughness:.34,envMapIntensity:1.45}),
    gold: standard(0xd5a76a,{metalness:.87,roughness:.22,envMapIntensity:1.55}),
    alabaster: standard(0xffdfad,{map:grain,roughness:.31,metalness:.02,emissive:0xffbb77,emissiveMap:grain,emissiveIntensity:.65})
  };

  const fixture = lantern(materials);
  const exhibits = [];
  function mount(name, group, position, range) {
    group.name = name;
    group.position.copy(position);
    sceneManager.scene.add(group);
    exhibits.push({group, range});
  }

  const entrance = model.getObjectByName('Water_Mesh_S_1');
  if (entrance) {
    const bounds = new Box3().setFromObject(entrance);
    const center = bounds.getCenter(new Vector3());
    center.y = bounds.max.y - .09;
    mount('AscelExplore · gate lanterns', placeRow(fixture,[[-3.65,0,1.35],[3.65,0,1.35]],1.04),center,105);
  }

  const walk = model.getObjectByName('Stage_Tiles_02_S_4');
  if (walk) {
    const bounds = new Box3().setFromObject(walk);
    const center = bounds.getCenter(new Vector3());
    const size = bounds.getSize(new Vector3());
    center.y = bounds.max.y - .02;
    const placements = [];
    for (const depth of [-.39,-.12,.15,.40]) {
      for (const side of [-1,1]) placements.push([side*size.x*.455,0,depth*size.z]);
    }
    mount('AscelExplore · promenade lanterns',placeRow(fixture,placements,1.55),center,225);
  }

  const orb = world.emblemMesh;
  let armillary;
  if (orb) {
    const bounds = new Box3().setFromObject(orb);
    const radius = bounds.getSize(new Vector3()).x*.595;
    armillary = instrument(radius,materials);
    mount('AscelExplore · celestial armillary',armillary.frame,bounds.getCenter(new Vector3()),190);
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  experience.time.on('tick', ({elapsed}) => {
    for (const {group,range} of exhibits) {
      group.visible = camera.instance.position.distanceToSquared(group.position) < range*range;
    }
    if (armillary && armillary.frame.visible && !motion.matches) {
      armillary.meridian.rotation.z = .42 + .24*Math.sin(elapsed*.16);
      armillary.frame.rotation.y = .18*Math.sin(elapsed*.13);
    }
    materials.alabaster.emissiveIntensity = experience.storyMode?.isOpen ? .28 : .65;
  });
}
