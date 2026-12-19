// Both displays use the server's slot order. Streets are landmarks, never spread rules.
// Coding, data, ML and ops keep their silhouettes and distinct shades within each status.
const ink = [
  ['#2ed494','#53eabc','#8ce78a','#22baa1'],
  ['#ffcb57','#ffda86','#ffaf48','#efb644'],
  ['#88a39f','#97b8bd','#b1c2ab','#829a9a'],
  ['#ff3758','#ff3758','#ff3758','#ff3758'],
];
const line = (g, points, color, width, close = false) => {
  g.beginPath();
  points.forEach(([x,y], i) => i ? g.lineTo(x,y) : g.moveTo(x,y));
  if (close) g.closePath();
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
};

function terrain(city) {
  const canvas = document.createElement('canvas');
  canvas.width = 2000;
  canvas.height = 1200;
  const g = canvas.getContext('2d');
  g.scale(2,2);
  const { ground, street, accent } = city.palette;
  g.fillStyle = ground;
  g.fillRect(0,0,1000,600);
  g.lineJoin = g.lineCap = 'round';
  if (city.id === 'sf') {
    // Bay, ferry wake, piers and cable-car tracks.
    for (let i = 0; i < 26; i++) {
      const x = (i * 137) % 1000, y = 10 + i * 23;
      line(g, [[x,y],[x+40,y-4],[x+76,y]],street+'80',1.5);
    }
    for (let y = 146; y < 285; y += 23) {
      line(g, [[876,y],[920+(y%31),y-9]],street,9);
      line(g, [[876,y],[920+(y%31),y-9]],accent+'99',1.5);
    }
    g.setLineDash([6,9]);
    line(g, [[904,220],[971,120],[985,34]],accent+'99',2);
    g.setLineDash([]);
    for (const y of [291,296]) line(g, [[17,y],[893,y]],accent+'9c',1.8);
    for (const x of [205,374,543,712]) {
      line(g, [[x,58],[x,560]],street,3);
      g.fillStyle = accent;
      g.fillRect(x-4,289,8,9);
    }
  } else if (city.id === 'ubud') {
    // One intake forks at the upper terraces and rejoins below the fields.
    const stream = [[570,0],[577,82],[564,159],[535,198],[530,284],[541,341],[570,382],[578,456],[563,539],[584,600]];
    line(g, stream,'#10525a',24);
    line(g, stream,'#3ed3d0',3.5);
    line(g, [[571,0],[573,15],[559,17],[561,23],[595,23],[594,15],[583,15]],accent,3);
    for (const branch of [
      [[535,198],[475,204],[393,210],[301,202],[250,182],[120,187],[15,201]],
      [[540,191],[633,176],[724,187],[810,206],[900,207],[983,190]],
      [[564,374],[518,363],[410,385],[310,361],[186,342],[52,366]],
      [[557,364],[627,350],[700,354],[793,379],[891,391],[980,370]],
    ]) line(g, branch,'#3ed3d0a0',3);
    for (const y of [250,272,294]) line(g, [[509,y],[557,y-4]],accent,4);
  } else if (city.id === 'marrakech') {
    // The medina wall, its gates, and striped souk awnings along the middle lane.
    g.beginPath(); g.ellipse(500,300,478,282,0,0,Math.PI*2); g.strokeStyle = street; g.lineWidth = 10; g.stroke();
    g.setLineDash([4,10]); g.strokeStyle = accent+'88'; g.lineWidth = 3; g.stroke(); g.setLineDash([]);
    for (const [x,y] of [[22,300],[500,18],[978,300],[500,582]]) { g.fillStyle = accent; g.fillRect(x-9,y-9,18,18); }
    for (let x = 80; x < 930; x += 26) { g.fillStyle = (x/26)%2 < 1 ? accent+'55' : street+'66'; g.fillRect(x,293,18,14); }
  } else if (city.id === 'rio') {
    // Hills inland, the bay and Sugarloaf to the east, and the parade avenue across the middle.
    g.fillStyle = '#0e3b2c';
    g.beginPath(); g.moveTo(0,0); for (let x = 0; x <= 1000; x += 50) g.lineTo(x, 50 + 25*Math.sin(x/90)); g.lineTo(1000,0); g.fill();
    g.fillStyle = '#0b3a5e';
    g.beginPath(); g.moveTo(0,600); for (let x = 0; x <= 1000; x += 20) g.lineTo(x, 560 - 40*Math.sin((x-60)/150) - (x > 700 ? 30 : 0)); g.lineTo(1000,600); g.fill();
    g.fillStyle = '#3a5a3a'; g.beginPath(); g.ellipse(975,515,24,52,0,Math.PI,0); g.fill();
    g.setLineDash([2,6]); line(g, [[0,300],[1000,300]], accent, 6); g.setLineDash([]);
    for (let x = 30; x < 1000; x += 60) { g.fillStyle = ['#ffd23f','#2ed494','#ff637b'][(x/60|0)%3]; g.beginPath(); g.arc(x,300,4,0,Math.PI*2); g.fill(); }
  } else if (city.id === 'ahmedabad') {
    // The Sabarmati between the walled old city and the new; bridges, the old wall, mill chimneys.
    g.fillStyle = '#0f3a4a'; g.fillRect(468,0,74,600);
    line(g, [[505,0],[500,150],[510,300],[498,450],[505,600]], '#5fd3c6', 2);
    for (const y of [150,300,450]) { line(g, [[462,y],[548,y]], street, 7); line(g, [[462,y],[548,y]], accent+'aa', 2); }
    g.setLineDash([12,6]); line(g, [[18,40],[18,560],[464,560]], street, 6); line(g, [[18,40],[464,40]], street, 6); g.setLineDash([]);
    for (const x of [725,760,795]) { g.fillStyle = street; g.fillRect(x-5,10,10,40); g.fillStyle = accent+'66'; g.fillRect(x-5,6,10,6); }
  }
  for (const d of city.map.districts) {
    line(g, d.poly,street,3,true);
    g.fillStyle = ground;
    g.fill();
    g.fillStyle = street + (d.squad % 2 ? '35' : '20');
    g.fill();
    for (const road of d.streets) line(g, road,street+'b0',2);
  }
  return canvas;
}

// Keep one pending selection. A slow response for a previous map cannot replace a new one.
export class CityView {
  constructor(change = () => {}) {
    this.change = change;
    this.id = null;
    this.city = null;
    this.version = 0;
  }
  async select(id) {
    id = id || null;
    if (id === this.id) return;
    const version = ++this.version;
    this.id = id;
    this.city = null;
    this.change(null, id ? 'Loading map…' : 'Waiting for the presenter to select a city.');
    if (!id) return;
    try {
      const response = await fetch('/api/cities/' + encodeURIComponent(id), {signal: AbortSignal.timeout(8000)});
      if (!response.ok) throw Error();
      const data = await response.json();
      if (version !== this.version) return;
      const city = data.city ?? data;
      if (city.id !== id || city.v !== 1 || city.slots?.length !== 1000) throw Error();
      this.background = terrain(city);
      this.city = city;
      this.change(city);
    } catch {
      if (version !== this.version) return;
      this.change(null, 'Map unavailable. Retrying…');
      setTimeout(() => {
        if (version !== this.version) return;
        this.id = null;
        this.select(id);
      }, 5000);
    }
  }

  draw(g, { base, infected, atype, live, infectAt, target }, now, reduced, board = false) {
    const city = this.city;
    const {width, height} = g.canvas;
    if (!city || !width || !height) return;
    const {ground, accent} = city.palette;
    const scale = Math.min(width / 1000, height / (board ? 726 : 600));
    g.save();
    g.fillStyle = ground;
    g.fillRect(0,0,width,height);
    g.translate((width - 1000 * scale)/2, (height - (board ? 655 : 600)*scale)/2);
    g.scale(scale,scale);
    g.drawImage(this.background,0,0,1000,600);
    g.textBaseline = 'middle';
    if (board) {
      g.textAlign = 'left';
      g.fillStyle = accent;
      g.font = '26px Anton, Impact, sans-serif';
      g.fillText(city.name.toUpperCase(),24,-11,370);
      g.font = 'bold 17px monospace';
      g.textAlign = 'right';
      g.fillText('OZ + ' + city.cohost.name.toUpperCase() + '  /  CITY ' + String(city.order).padStart(2,'0'),976,-11);
    }
    const counts = new Uint8Array(10);
    for (let i = 0; i < city.slots.length; i++) {
      const [x,y] = city.slots[i];
      const status = infected[i] ? 3 : base[i];
      if (status === 3) counts[Math.floor(i / 100)]++;
      const r = status === 3 ? 5 : board ? 3.7 : 4.35;
      g.fillStyle = g.strokeStyle = ink[status][atype[i]];
      g.beginPath();
      switch (atype[i]) {
        case 1: g.arc(x,y,r,0,Math.PI*2); break;
        case 2: g.moveTo(x,y-r-1); g.lineTo(x+r+1,y); g.lineTo(x,y+r+1); g.lineTo(x-r-1,y); g.closePath(); break;
        case 3:
          g.moveTo(x-r,y); g.lineTo(x-r/2,y-r); g.lineTo(x+r/2,y-r);
          g.lineTo(x+r,y); g.lineTo(x+r/2,y+r); g.lineTo(x-r/2,y+r); g.closePath(); break;
        default: g.rect(x-r,y-r,2*r,2*r);
      }
      if (status === 2) { g.lineWidth = 1.6; g.stroke(); } else g.fill();
      const age = now - infectAt[i];
      if (!reduced && status === 3 && age >= 0 && age < 600) {
        g.beginPath();
        g.arc(x,y,6 + age/38,0,Math.PI*2);
        g.lineWidth = 2;
        g.globalAlpha = 1 - age/600;
        g.stroke();
        g.globalAlpha = 1;
      }
    }
    for (const i of live) {
      const [x,y] = city.slots[i];
      g.strokeStyle = '#fff'; g.lineWidth = 2;
      g.strokeRect(x-6,y-6,12,12);
    }
    if (city.slots[target]) {
      const [x,y] = city.slots[target];
      g.beginPath(); g.arc(x,y,14,0,Math.PI*2);
      g.lineWidth = 4; g.strokeStyle = '#ffcf60'; g.stroke();
    }
    g.textAlign = 'center';
    for (const d of city.map.districts) {
      const [x,y] = d.label, hits = counts[d.squad];
      const num = String(d.squad+1).padStart(2,'0');
      g.fillStyle = hits ? '#ff8396' : accent;
      g.font = board ? 'bold 17px sans-serif' : 'bold 28px monospace';
      g.fillText(board ? d.name + (hits ? ' · ' + hits : '') : num,x,y,147);
    }
    g.restore();
  }
}

// Phone companion. EventSource sends a fresh state on every connection. A slower
// initial HTTP snapshot must never rewind an event that has already arrived.
export function followFleet(canvas, view, totals, status) {
  const g = canvas.getContext('2d');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fleet = {
    base: new Uint8Array(1000), infected: new Uint8Array(1000),
    atype: new Uint8Array(1000), live: [], infectAt: new Float64Array(1000).fill(-Infinity),
  };
  const pending = new Map();
  let frame = 0, animateUntil = 0, received = false, dirty = true;
  function redraw() {
    dirty = true;
    if (!frame) frame = requestAnimationFrame(paint);
  }
  function paint(now) {
    frame = 0;
    for (const [i,at] of pending) {
      if (!motion.matches && now < at) continue;
      fleet.infected[i] = 1;
      fleet.infectAt[i] = now;
      pending.delete(i);
      animateUntil = now + 600;
      dirty = true;
    }
    if (dirty || animateUntil) {
      if (dirty) {
        const counts = Array(10).fill(0);
        for (let i=0; i<1000; i++) counts[Math.floor(i/100)] += fleet.infected[i];
        totals(counts);
      }
      view.draw(g,fleet,now,motion.matches);
      dirty = false;
      if (motion.matches || now >= animateUntil) animateUntil = 0;
    }
    if (pending.size || animateUntil) frame = requestAnimationFrame(paint);
  }
  function snapshot(s) {
    view.select(s.map);
    const {cells,types,live} = s.fleet;
    fleet.live = live;
    for (let i=0; i<1000; i++) {
      fleet.atype[i] = Number(types[i]);
      if (cells[i] !== '3') {
        pending.delete(i);
        fleet.base[i] = Number(cells[i]);
        fleet.infected[i] = 0;
      } else if (!pending.has(i)) fleet.infected[i] = 1;
    }
    redraw();
  }
  const feed = new EventSource('/api/events');
  feed.onerror = () => { pending.clear(); status(false); };
  feed.onmessage = ({data}) => {
    const e = JSON.parse(data);
    received = true;
    if (e.type === 'state') { snapshot(e); status(true); return; }
    if (e.type === 'outbreak') {
      const now = performance.now();
      for (let k=0; k<e.order.length; k+=2) {
        const i = e.order[k];
        if (!fleet.infected[i] && !pending.has(i)) pending.set(i, now + 300 + e.order[k+1]*120);
      }
    } else if (e.type === 'recall') {
      for (const i of e.agents) { pending.delete(i); fleet.infected[i] = 0; }
    } else if (e.type === 'reset') {
      pending.clear();
      fleet.infected.fill(0);
      fleet.infectAt.fill(-Infinity);
      animateUntil = 0;
    } else return;
    redraw();
  };
  fetch('/api/state').then(r => r.json()).then(s => { if (!received) snapshot(s); })
    .catch(() => { if (!received) status(false); });
  return redraw;
}
