/* Ji Ke Han — interactive portfolio
   One rig (a 14-joint body skeleton), one lightbox, one reveal pass. */

(function () {
  'use strict';

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------------------------------------------ rig */

  var BONES = [[0,1],[1,2],[2,3],[3,4],[1,5],[5,6],[6,7],[1,8],[1,9],[8,9],[8,10],[10,12],[9,11],[11,13]];

  // viewBox 0 0 100 220. Joints: head, neck, l-shoulder, l-elbow, l-wrist,
  // r-shoulder, r-elbow, r-wrist, l-hip, r-hip, l-knee, r-knee, l-ankle, r-ankle.
  var BASE = [50,100, 44,100, 43,140, 42,180];
  function P(head,neck,lsh,lel,lwr,rsh,rel,rwr,lhip,rhip,lkn,rkn,lan,ran){
    return [head[0],head[1],neck[0],neck[1],lsh[0],lsh[1],lel[0],lel[1],lwr[0],lwr[1],
            rsh[0],rsh[1],rel[0],rel[1],rwr[0],rwr[1],lhip[0],lhip[1],rhip[0],rhip[1],
            lkn[0],lkn[1],rkn[0],rkn[1],lan[0],lan[1],ran[0],ran[1]];
  }
  var LEGS = [[44,100],[56,100],[43,140],[57,140],[42,180],[58,180]];

  var POSES = {
    neutral:  P([50,20],[50,36],[39,43],[35,68],[33,92],[61,43],[65,68],[67,92],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5]),
    // hands to the head — self-monitoring, the pressure that never stops
    obsession:P([50,22],[50,38],[38,45],[28,58],[40,28],[62,45],[72,58],[60,28],[44,102],[56,102],[43,142],[57,142],[42,182],[58,182]),
    // standing still, arms slightly open, head bowed — sediment
    fossils:  P([50,26],[50,42],[38,48],[30,72],[24,96],[62,48],[70,72],[76,96],[44,104],[56,104],[43,144],[57,144],[42,184],[58,184]),
    // one arm reaching toward the screen — performing for a delayed image
    delay:    P([50,20],[50,36],[39,43],[34,68],[32,92],[61,43],[74,52],[88,44],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5]),
    // one hand beside the head, head tilted — expression
    sound:    P([52,21],[50,37],[39,44],[34,68],[32,92],[61,44],[70,58],[66,30],[44,101],[56,101],[43,141],[57,141],[42,181],[58,181]),
    // the four gestures of Becoming Cat
    cat1:     P([50,20],[50,36],[38,43],[33,68],[30,93],[62,43],[67,68],[70,93],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5]),
    cat2:     P([50,20],[50,36],[38,43],[30,26],[28,6],[62,43],[70,26],[72,6],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5]),
    cat3:     P([50,20],[50,36],[38,43],[34,62],[46,52],[62,43],[66,62],[54,52],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5]),
    cat4:     P([50,20],[50,36],[38,43],[20,46],[8,48],[62,43],[80,46],[92,48],LEGS[0],LEGS[1],LEGS[2],LEGS[3],LEGS[4],LEGS[5])
  };

  var CAT_CYCLE = ['cat1','cat2','cat3','cat4'];
  var SVGNS = 'http://www.w3.org/2000/svg';

  function el(name, attrs){
    var n = document.createElementNS(SVGNS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function buildRig(host){
    var svg = el('svg', {viewBox:'0 0 100 220', preserveAspectRatio:'xMidYMid meet', 'aria-hidden':'true'});
    var ghost = el('g', {class:'ghost'});
    var body  = el('g', {class:'body'});
    var gl = [], gc = [], bl = [], bc = [];
    var i;
    for (i = 0; i < BONES.length; i++){
      gl.push(ghost.appendChild(el('line', {x1:0,y1:0,x2:0,y2:0})));
      bl.push(body.appendChild(el('line', {x1:0,y1:0,x2:0,y2:0})));
    }
    for (i = 0; i < 14; i++){
      gc.push(ghost.appendChild(el('circle', {r: i === 0 ? 0 : 1})));
      bc.push(body.appendChild(el('circle', {r: i === 0 ? 0 : 1.15})));
    }
    var ringG = ghost.appendChild(el('circle', {r:6.5, fill:'none', stroke:'currentColor', 'stroke-width':.5}));
    var ringB = body.appendChild(el('circle', {r:6.5, fill:'none', stroke:'currentColor', 'stroke-width':.5}));
    svg.appendChild(ghost); svg.appendChild(body);
    host.appendChild(svg);
    return {svg:svg, ghost:{lines:gl, dots:gc, ring:ringG, g:ghost}, body:{lines:bl, dots:bc, ring:ringB}};
  }

  function paint(part, j){
    for (var i = 0; i < BONES.length; i++){
      var a = BONES[i][0] * 2, b = BONES[i][1] * 2, ln = part.lines[i];
      ln.setAttribute('x1', j[a]);   ln.setAttribute('y1', j[a+1]);
      ln.setAttribute('x2', j[b]);   ln.setAttribute('y2', j[b+1]);
    }
    for (var k = 0; k < 14; k++){
      part.dots[k].setAttribute('cx', j[k*2]);
      part.dots[k].setAttribute('cy', j[k*2+1]);
    }
    part.ring.setAttribute('cx', j[0]);
    part.ring.setAttribute('cy', j[1]);
  }

  var rigs = [];
  var cur = POSES.neutral.slice();
  var from = POSES.neutral.slice(), to = POSES.neutral.slice();
  var t0 = 0, dur = 820;
  var target = 'neutral';
  var history = [];
  var catTimer = null, catStep = 0;

  function ease(t){ return t < .5 ? 4*t*t*t : 1 - Math.pow(-2*t + 2, 3)/2; }

  function setPose(name){
    if (!POSES[name]) return;
    target = name;
    from = cur.slice();
    to = POSES[name].slice();
    t0 = performance.now();
    if (reduce) { cur = to.slice(); draw(); }
  }

  function draw(){
    for (var i = 0; i < rigs.length; i++){
      paint(rigs[i].body, cur);
      if (rigs[i].showGhost) paint(rigs[i].ghost, ghostAt());
    }
  }

  function ghostAt(){
    var want = performance.now() - 2000;
    for (var i = history.length - 1; i >= 0; i--){
      if (history[i].t <= want) return history[i].j;
    }
    return history.length ? history[0].j : cur;
  }

  function frame(now){
    var k = dur <= 0 ? 1 : Math.min(1, (now - t0) / dur);
    var e = ease(k);
    for (var i = 0; i < cur.length; i++) cur[i] = from[i] + (to[i] - from[i]) * e;
    history.push({t: now, j: cur.slice()});
    while (history.length && history[0].t < now - 2600) history.shift();
    draw();
    requestAnimationFrame(frame);
  }

  function setGhost(on){
    for (var i = 0; i < rigs.length; i++){
      rigs[i].showGhost = on;
      rigs[i].ghost.g.style.display = on ? '' : 'none';
    }
  }

  function startCat(){
    stopCat();
    catStep = 0;
    setPose(CAT_CYCLE[0]);
    catTimer = setInterval(function(){
      catStep = (catStep + 1) % CAT_CYCLE.length;
      setPose(CAT_CYCLE[catStep]);
    }, 2600);
  }
  function stopCat(){ if (catTimer) { clearInterval(catTimer); catTimer = null; } }

  function go(name){
    if (name === 'cat') { startCat(); return; }
    stopCat();
    setGhost(name === 'delay');
    setPose(name);
  }

  document.querySelectorAll('[data-rig]').forEach(function(host){
    rigs.push(buildRig(host));
  });
  setGhost(false);
  draw();
  if (!reduce) requestAnimationFrame(frame); else { dur = 0; setPose('neutral'); }

  /* ---------------------------------------------------------- works index */

  var rows = Array.prototype.slice.call(document.querySelectorAll('.idx-row'));
  var shots = Array.prototype.slice.call(document.querySelectorAll('.idx-frame img'));
  var capT = document.querySelector('.idx-cap .t');
  var capM = document.querySelector('.idx-meta');
  var capGo = document.querySelector('.idx-cap .go');

  function showWork(i){
    rows.forEach(function(r, n){ r.classList.toggle('is-on', n === i); });
    shots.forEach(function(s, n){ s.classList.toggle('is-on', n === i); });
    var row = rows[i];
    if (!row) return;
    if (capT) capT.textContent = row.dataset.title;
    if (capM) capM.textContent = row.dataset.meta;
    if (capGo) capGo.setAttribute('href', row.querySelector('a').getAttribute('href'));
    go(row.dataset.pose);
  }

  rows.forEach(function(row, i){
    row.addEventListener('mouseenter', function(){ showWork(i); });
    row.addEventListener('focusin',  function(){ showWork(i); });
  });
  if (rows.length) showWork(0);

  /* --------------------------------------------------------- zone + nav */

  var zones = Array.prototype.slice.call(document.querySelectorAll('[data-zone]'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-links a'));
  var nav = document.querySelector('.nav');
  var lastZone = '';

  function onScroll(){
    var mid = window.innerHeight * .42;
    var z = 'hero';
    for (var i = 0; i < zones.length; i++){
      var r = zones[i].getBoundingClientRect();
      if (r.top <= mid) z = zones[i].dataset.zone;
    }
    if (z !== lastZone){
      lastZone = z;
      document.documentElement.setAttribute('data-zone', z);
      var key = (z === 'index' || z.indexOf('work-') === 0) ? 'works' : z;
      navLinks.forEach(function(a){
        a.classList.toggle('is-on', a.getAttribute('href') === '#' + key);
      });
    }
    if (nav) nav.classList.toggle('is-solid', window.scrollY > 48);
  }
  window.addEventListener('scroll', onScroll, {passive:true});
  onScroll();

  /* -------------------------------------------------------------- reveal */

  var rvs = Array.prototype.slice.call(document.querySelectorAll('[data-rv]'));
  if (reduce || !('IntersectionObserver' in window)){
    rvs.forEach(function(n){ n.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function(entries){
      entries.forEach(function(en){
        if (en.isIntersecting){ en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, {rootMargin:'0px 0px -12% 0px', threshold:.08});
    rvs.forEach(function(n){ io.observe(n); });
    // the hero is above the fold: play it as one load sequence instead of waiting for scroll
    var heroRvs = Array.prototype.slice.call(document.querySelectorAll('.hero [data-rv]'));
    setTimeout(function(){
      heroRvs.forEach(function(n){ n.classList.add('is-in'); io.unobserve(n); });
    }, 140);
  }

  /* ------------------------------------------------------------ lightbox */

  var shotsAll = Array.prototype.slice.call(document.querySelectorAll('img[data-lb]'));
  var lb = document.getElementById('lb');
  if (lb && shotsAll.length){
    var lbImg = lb.querySelector('.lb-stage img');
    var lbCap = lb.querySelector('.lb-cap');
    var lbCount = lb.querySelector('.lb-count');
    var idx = 0, opener = null;

    function captionOf(img){
      if (img.dataset.cap) return img.dataset.cap;
      var fc = img.closest('figure');
      var c = fc && fc.querySelector('figcaption');
      return c ? c.textContent.trim() : (img.getAttribute('alt') || '');
    }

    function render(i){
      idx = (i + shotsAll.length) % shotsAll.length;
      var src = shotsAll[idx];
      lbImg.src = src.currentSrc || src.src;
      lbImg.alt = src.getAttribute('alt') || '';
      lbCap.textContent = captionOf(src);
      lbCount.textContent = String(idx + 1).padStart(2,'0') + ' / ' + String(shotsAll.length).padStart(2,'0');
    }

    function open(i, from){
      opener = from || document.activeElement;
      render(i);
      lb.classList.add('is-open');
      lb.setAttribute('aria-hidden','false');
      document.body.style.overflow = 'hidden';
      var close = lb.querySelector('[data-lb-close]');
      if (close) close.focus();
    }
    function close(){
      lb.classList.remove('is-open');
      lb.setAttribute('aria-hidden','true');
      document.body.style.overflow = '';
      if (opener && opener.focus) opener.focus();
    }

    shotsAll.forEach(function(img, i){
      img.addEventListener('click', function(){ open(i, img); });
      img.setAttribute('tabindex','0');
      img.setAttribute('role','button');
      img.addEventListener('keydown', function(e){
        if (e.key === 'Enter' || e.key === ' '){ e.preventDefault(); open(i, img); }
      });
    });

    lb.querySelector('[data-lb-close]').addEventListener('click', close);
    lb.querySelector('[data-lb-prev]').addEventListener('click', function(){ render(idx - 1); });
    lb.querySelector('[data-lb-next]').addEventListener('click', function(){ render(idx + 1); });
    lb.addEventListener('click', function(e){
      if (e.target === lb || e.target.classList.contains('lb-stage')) close();
    });

    document.addEventListener('keydown', function(e){
      if (!lb.classList.contains('is-open')) return;
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowLeft') render(idx - 1);
      else if (e.key === 'ArrowRight') render(idx + 1);
    });
  }
})();
