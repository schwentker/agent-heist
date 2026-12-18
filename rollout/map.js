// A schematic coastline for the fictional rollout network.
const mainland = [
  [.05,.17],[.11,.10],[.19,.09],[.24,.17],[.30,.12],[.32,.06],[.39,.10],[.42,.06],
  [.49,.09],[.50,.17],[.55,.14],[.58,.25],[.62,.21],[.65,.11],[.69,.13],[.69,.22],
  [.67,.33],[.63,.38],[.65,.47],[.75,.44],[.76,.34],[.72,.28],[.79,.16],[.84,.21],
  [.89,.34],[.86,.43],[.92,.44],[.95,.48],[.89,.51],[.85,.52],[.81,.57],[.77,.58],
  [.73,.66],[.71,.72],[.67,.73],[.65,.78],[.67,.86],[.63,.83],[.59,.77],[.54,.78],
  [.49,.79],[.48,.84],[.53,.90],[.60,.91],[.63,.94],[.68,.93],[.70,.96],[.67,.98],
  [.60,.96],[.53,.97],[.46,.93],[.41,.87],[.38,.80],[.33,.78],[.29,.72],[.26,.69],
  [.24,.58],[.20,.52],[.18,.44],[.20,.34],[.15,.31],[.12,.34],[.09,.33],[.06,.38],
  [.02,.40],[.03,.34],[.07,.29],[.04,.25],
];

export function attachMap(canvas) {
  const map = canvas.parentElement;
  const ctx = canvas.getContext('2d');
  let health = {};
  const edges = [['bank', 'reserve'], ['reserve', 'market'], ['bank', 'market'], ['market', 'merchant']];
  function paint() {
    const { width, height } = map.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.scale(ratio, ratio);
    const land = new Path2D();
    mainland.forEach(([x, y], i) => land[i ? 'lineTo' : 'moveTo'](x * width, y * height));
    land.closePath();
    ctx.fillStyle = '#20333b';
    ctx.fill(land);
    ctx.strokeStyle = '#37505b';
    ctx.stroke(land);
    ctx.save();
    ctx.clip(land);
    ctx.fillStyle = '#54707a';
    for (let y = 5; y < height; y += 8) {
      for (let x = 5; x < width; x += 8) {
        ctx.globalAlpha = .26 + ((x + y) % 23) / 80;
        ctx.fillRect(x, y, 1.55, 1.55);
      }
    }
    ctx.restore();
    const point = (id) => {
      const marker = map.querySelector(`[data-node="${id}"]`);
      return [marker.offsetLeft, marker.offsetTop];
    };
    for (const [from, to] of edges) {
      const [x, y] = point(from);
      const [tx, ty] = point(to);
      const status = health[to];
      ctx.strokeStyle = status === 'healthy' ? '#79efd1' : status === 'hold' ? '#ffca83' : '#779cb4';
      ctx.globalAlpha = status === 'healthy' || status === 'hold' ? .95 : .65;
      ctx.setLineDash(status === 'healthy' ? [] : [5, 5]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo((x + tx) / 2, (y + ty) / 2 - 34, tx, ty);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  new ResizeObserver(paint).observe(map);
  return (nextHealth) => {
    health = nextHealth;
    paint();
  };
}
