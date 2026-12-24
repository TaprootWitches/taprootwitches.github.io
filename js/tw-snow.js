(function () {
  var SHAPES = [
    ['#'],
    ['.#.', '###', '.#.'],
    ['#.#.#', '.###.', '##.##', '.###.', '#.#.#']
  ];
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  var canvas = document.createElement('canvas');
  var ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.className = 'tw-snow';
  canvas.setAttribute('aria-hidden', 'true');

  var flakes = [], sprites = [], width = 0, height = 0, ratio = 1, last = 0, frame = 0;

  function sprite(rows) {
    var px = Math.round(3 * ratio), edge = Math.max(1, Math.round(ratio));
    var c = document.createElement('canvas');
    c.width = c.height = rows.length * px + edge;
    var g = c.getContext('2d');
    [['rgba(62, 9, 73, .3)', edge], ['#ffffff', 0]].forEach(function (pass) {
      g.fillStyle = pass[0];
      rows.forEach(function (row, y) {
        for (var x = 0; x < row.length; x++) {
          if (row[x] === '#') g.fillRect(x * px + pass[1], y * px + pass[1], px, px);
        }
      });
    });
    return c;
  }

  function flake(y) {
    var roll = Math.random();
    var kind = roll < 0.6 ? 0 : roll < 0.9 ? 1 : 2;
    return {
      kind: kind,
      x: Math.random() * width,
      y: y,
      fall: 26 + kind * 12 + Math.random() * 18,
      sway: 6 + Math.random() * 14,
      rate: 0.4 + Math.random() * 0.6,
      turn: Math.random() * Math.PI * 2
    };
  }

  function resize() {
    var w = window.innerWidth, h = window.innerHeight, r = Math.min(window.devicePixelRatio || 1, 2);
    if (w === width && h === height && r === ratio && sprites.length) return;
    if (width) flakes.forEach(function (f) { f.x *= w / width; });
    if (r !== ratio || !sprites.length) {
      ratio = r;
      sprites = SHAPES.map(sprite);
    }
    width = w;
    height = h;
    canvas.width = Math.round(w * r);
    canvas.height = Math.round(h * r);
    var count = Math.min(90, Math.max(24, Math.round(w * h / 14000)));
    while (flakes.length < count) flakes.push(flake(Math.random() * h));
    flakes.length = count;
  }

  function draw(now) {
    var seconds = Math.min(0.1, (now - last) / 1000);
    last = now;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      f.y += f.fall * seconds;
      f.turn += f.rate * seconds;
      if (f.y > height) f = flakes[i] = flake(-16);
      ctx.drawImage(sprites[f.kind], Math.round((f.x + Math.sin(f.turn) * f.sway) * ratio), Math.round(f.y * ratio));
    }
    frame = requestAnimationFrame(draw);
  }

  function update() {
    cancelAnimationFrame(frame);
    if (reduced.matches) {
      canvas.remove();
      return;
    }
    document.body.appendChild(canvas);
    resize();
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }

  window.addEventListener('resize', function () { if (canvas.isConnected) resize(); });
  if (reduced.addEventListener) reduced.addEventListener('change', update);
  update();
})();
