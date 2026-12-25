import * as T from 'three';
import { skin, surfaces } from './index.js';
import { studio } from './studio.js';

const scene = new T.Scene(), rows = Math.ceil(surfaces.length / 2);
const w = 24, h = rows * 3, camera = new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,100);
camera.position.z = 20;
const renderer = new T.WebGLRenderer({ antialias:true });
studio(renderer, scene);
renderer.setClearColor('#20182c');
const names = document.getElementById('names');
document.body.append(renderer.domElement);
const sun = new T.DirectionalLight('#fff5e3', 3);
sun.position.set(-5,6,4);
scene.add(sun, new T.HemisphereLight('#f2eaff','#795582',1.6));
const leaf = new T.PlaneGeometry(1.65, 2.5, 16, 20), pos = leaf.attributes.position;
for(let i=0;i<pos.count;i++) {
  const x = pos.getX(i), y = pos.getY(i);
  pos.setXYZ(i, x * Math.cos(y * 1.22) + .15 * y*y, y, -.34 * Math.abs(x) + .19 * y*y);
}
leaf.computeVertexNormals();
const shapes = [new T.SphereGeometry(1.05,56,32), new T.BoxGeometry(1.85,2.3,.18), leaf];
const tints = ['#c281ba','#87b859','#bb7855','#99b361','#487fc6','#df9b54','#b86645','#46a3ab','#d7e8fc','#ffbf66'];
surfaces.forEach((kind,i) => {
  const label = document.createElement('b');
  label.textContent = kind;
  names.append(label);
  shapes.forEach((geo,j) => {
    const part = new T.Mesh(geo, skin(kind, tints[i]));
    part.position.set(12*(i%2) - 8 + 3*j, h/2 - 1.5 - 3*Math.floor(i/2), 0);
    part.rotation.y = j === 1 ? -.22 : .25;
    scene.add(part);
  });
});
function fit() {
  const scale = Math.min(innerWidth/w,innerHeight/h);
  renderer.setSize(w*scale,h*scale);
  Object.assign(names.style, { width:w*scale+'px',height:h*scale+'px' });
  renderer.domElement.style.marginTop = (innerHeight-h*scale)/2+'px';
  renderer.render(scene,camera);
}
addEventListener('resize',fit);
addEventListener('pointermove',e => {
  sun.position.x = 14*(e.clientX/innerWidth-.5);
  renderer.render(scene,camera);
});
fit();
document.body.classList.add('ready');
