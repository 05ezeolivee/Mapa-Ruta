(function () {
  'use strict';

  /* ================= Cambio de pantalla ================= */
  var track = document.getElementById('track');
  var tabs = document.querySelectorAll('#tabs button');
  var screens = document.querySelectorAll('.screen');
  var current = 0;

  function goTo(index) {
    current = index;
    track.classList.remove('dragging');
    track.style.transform = 'translateX(' + (-50 * index) + '%)';
    tabs.forEach(function (tab, i) {
      tab.classList.toggle('active', i === index);
      if (i === index) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    screens.forEach(function (screen, i) { screen.inert = i !== index; });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { goTo(i); });
  });

  // En el mapa, arrastrar mueve el mapa: por eso ahí solo se cambia de pantalla
  // desde el borde derecho, la lista de hoy o la barra inferior. En la tabla, desde cualquier lado.
  function enableSwipe(element) {
    var x0, y0, t0, dx, axis, active = false;

    element.addEventListener('touchstart', function (e) {
      active = e.touches.length === 1;
      if (!active) return;
      x0 = e.touches[0].clientX;
      y0 = e.touches[0].clientY;
      t0 = Date.now();
      dx = 0;
      axis = null;
    }, { passive: true });

    element.addEventListener('touchmove', function (e) {
      if (!active) return;
      dx = e.touches[0].clientX - x0;
      var dy = e.touches[0].clientY - y0;
      if (!axis && Math.abs(dx) + Math.abs(dy) > 8) {
        axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      }
      if (axis !== 'x') return;
      if (e.cancelable) e.preventDefault();
      var allowed = current === 0 ? Math.min(0, dx) : Math.max(0, dx);
      track.classList.add('dragging');
      track.style.transform =
        'translateX(' + (-current * window.innerWidth + allowed) + 'px)';
    }, { passive: false });

    function end() {
      if (!active || axis !== 'x') { active = false; return; }
      active = false;
      var fast = Math.abs(dx) > 30 && Date.now() - t0 < 300;
      var far = Math.abs(dx) > window.innerWidth * 0.25;
      var next = current;
      if (fast || far) next = dx < 0 ? 1 : 0;
      goTo(next);
    }
    element.addEventListener('touchend', end);
    element.addEventListener('touchcancel', end);
  }

  var edge = document.getElementById('edge');
  enableSwipe(edge);
  enableSwipe(document.getElementById('screen-table'));
  enableSwipe(document.getElementById('tabs'));
  goTo(0);

  /* =================== Locales de hoy =================== */
  // Lee la tabla semanal: así las actividades se editan en un solo lugar
  var DAYS = ['LUNES', 'MARTES', 'MIÉRCOLES', 'JUEVES', 'VIERNES', 'SÁBADO', 'DOMINGO'];

  function renderToday() {
    var day = (new Date().getDay() + 6) % 7; // 0 = lunes
    var week = document.querySelector('#screen-table table');
    var rows = week.tBodies[0].rows;
    var html = '';

    for (var i = 0; i < rows.length; i++) {
      var cell = rows[i].cells[day + 1];
      if (cell.className === 'no') continue;
      var name = rows[i].cells[0].textContent;
      var type = cell.className;
      var action = type === 'mix' ? 'LEVANTA / REPONE' : cell.textContent;
      html += '<tr><th scope="row">' + name + '</th><td><b class="' + type + '">' + action + '</b></td></tr>';
    }

    document.getElementById('today-day').textContent = DAYS[day];
    document.getElementById('today-rows').innerHTML =
      html || '<tr><th class="empty">Hoy no hay actividades</th></tr>';
  }

  renderToday();
  enableSwipe(document.getElementById('today'));
  // Si la app queda abierta, se actualiza al cambiar el día
  document.addEventListener('visibilitychange', renderToday);
  setInterval(renderToday, 60000);

  /* ======= Próximo local en levantar pedidos ======= */
  // Hora desde la que se empieza a levantar en cada local ('HH:MM').
  // El nombre debe coincidir con el de la tabla semanal.
  var PICKUP_START = {
    'DISCO 11':  '08:00',
    'CARRUSELL': '09:00',
    'OREFAL':    '10:00',
    'AGERAN':    '11:00',
    'TATA 318':  '13:00',
    'TATA 312':  '14:00'
  };

  var nextBox = document.getElementById('next-pickup');
  var nextHtml = '';

  // Locales que levantan hoy (según la tabla) y todavía no empezaron
  function nextPickup() {
    var now = new Date();
    var minutes = now.getHours() * 60 + now.getMinutes();
    var day = (now.getDay() + 6) % 7; // 0 = lunes
    var rows = document.querySelector('#screen-table table').tBodies[0].rows;
    var today = 0;
    var next = null;

    for (var i = 0; i < rows.length; i++) {
      var type = rows[i].cells[day + 1].className;
      if (type !== 'lev' && type !== 'mix') continue;
      var name = rows[i].cells[0].textContent;
      var time = PICKUP_START[name];
      if (!time) continue;
      today++;
      var parts = time.split(':');
      var start = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
      if (start > minutes && (!next || start < next.start)) {
        next = { name: name, time: time, start: start };
      }
    }
    return { today: today, next: next };
  }

  function renderNext() {
    var r = nextPickup();
    var html;
    if (r.next) {
      html = '<span>PRÓXIMO LEVANTE</span><b>' + r.next.name + ' · ' + r.next.time + '</b>';
    } else {
      html = '<span>PRÓXIMO LEVANTE</span><b>' +
        (r.today ? 'No quedan próximos horarios' : 'Hoy no hay locales para levantar') + '</b>';
    }
    nextBox.classList.toggle('done', !r.next);
    if (html !== nextHtml) {
      nextHtml = html;
      nextBox.innerHTML = html;
    }
  }

  renderNext();
  document.addEventListener('visibilitychange', renderNext);
  setInterval(renderNext, 10000);

  /* ======================== Mapa ======================== */
  var PLACES = [
    { name: 'CARRUSELL',          pos: [-34.8902534, -56.1524001] },
    { name: 'DISCO 11',     pos: [-34.8897045, -56.1607113] },
    { name: 'OREFAL',   pos: [-34.8856765, -56.1644267] },
    { name: 'AGERAN',          pos: [-34.890736,  -56.1575848] },
    { name: 'TATA 318',                 pos: [-34.8799189, -56.1485048] },
    { name: 'TATA 312',         pos: [-34.8779804, -56.1414683] }
  ];

  if (!window.L) {
    document.getElementById('map').innerHTML =
      '<p style="padding:24px;font-weight:700">No se pudo cargar el mapa. Revisá la conexión y recargá.</p>';
    return;
  }

  var map = L.map('map', { zoomControl: false, maxZoom: 19 });
  L.control.zoom({ position: 'topleft' }).addTo(map);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  }).addTo(map);

  function fitAll() {
    map.fitBounds(PLACES.map(function (p) { return p.pos; }), {
      paddingTopLeft: [45, 55],
      paddingBottomRight: [60, 55],
      animate: false
    });
  }
  fitAll();

  // Capa propia para los nombres, así se pueden acomodar sin que se pisen
  var layer = L.DomUtil.create('div', '', map.getContainer());
  layer.id = 'labels';
  var SVG = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(SVG, 'svg');
  layer.appendChild(svg);

  var selected = null;

  function select(place) {
    selected = place;
    PLACES.forEach(function (p) {
      var on = p === place;
      p.label.classList.toggle('active', on);
      p.marker.getElement().classList.toggle('active', on);
    });
  }

  PLACES.forEach(function (place) {
    var title = place.name.replace('\n', ' ');
    place.marker = L.marker(place.pos, {
      icon: L.divIcon({ className: 'dot', iconSize: [22, 22] }),
      title: title,
      alt: title
    }).addTo(map).on('click', function () { select(place); });

    place.label = L.DomUtil.create('button', 'label', layer);
    place.label.type = 'button';
    place.label.textContent = place.name;
    L.DomEvent.disableClickPropagation(place.label);
    place.label.addEventListener('click', function () { select(place); });

    place.line = document.createElementNS(SVG, 'line');
    svg.appendChild(place.line);
  });

  map.on('click', function () { select(null); });

  function overlap(a, b) {
    return Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
           Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  }

  function isVisible(pt, size) {
    return pt.x >= 0 && pt.y >= 0 && pt.x <= size.x && pt.y <= size.y;
  }

  // Busca para cada nombre el hueco libre más cercano a su marcador
  function layout() {
    var size = map.getSize();
    var points = PLACES.map(function (p) { return map.latLngToContainerPoint(p.pos); });

    // Zonas que ningún nombre puede tapar: marcadores, botones de zoom/ubicación y créditos
    var taken = points.map(function (p) { return { x: p.x - 13, y: p.y - 13, w: 26, h: 26 }; });
    taken.push({ x: 0, y: 0, w: 52, h: 124 });
    taken.push({ x: 0, y: size.y - 24, w: size.x, h: 24 });

    // Primero los marcadores con más vecinos
    var order = PLACES.map(function (_, i) { return i; }).sort(function (a, b) {
      function crowd(i) {
        return points.reduce(function (sum, q) { return sum + 1 / (40 + points[i].distanceTo(q)); }, 0);
      }
      return crowd(b) - crowd(a);
    });

    order.forEach(function (i) {
      var place = PLACES[i];
      var pt = points[i];
      var w = place.label.offsetWidth;
      var h = place.label.offsetHeight;
      var best = null;

      for (var gap = 16; gap <= 260; gap += 8) {
        for (var a = 0; a < 16; a++) {
          var angle = -Math.PI / 2 + a * Math.PI / 8;
          var cos = Math.cos(angle);
          var sin = Math.sin(angle);
          var box = {
            x: pt.x + cos * (gap + w / 2) - w / 2,
            y: pt.y + sin * (gap + h / 2) - h / 2,
            w: w,
            h: h
          };
          box.x = Math.max(4, Math.min(box.x, size.x - 34 - w));
          box.y = Math.max(4, Math.min(box.y, size.y - 28 - h));

          var padded = { x: box.x - 4, y: box.y - 4, w: w + 8, h: h + 8 };
          var hit = taken.reduce(function (sum, t) { return sum + overlap(padded, t); }, 0);
          var dist = Math.hypot(box.x + w / 2 - pt.x, box.y + h / 2 - pt.y);
          var score = hit * 1000 + dist;
          if (!best || score < best.score) best = { box: box, score: score };
        }
      }

      taken.push(best.box);
      place.offset = { x: best.box.x - pt.x, y: best.box.y - pt.y };
    });
    draw();
  }

  // Coloca nombres y líneas guía según la posición actual del mapa
  function draw() {
    var size = map.getSize();
    PLACES.forEach(function (place) {
      if (!place.offset) return;
      var pt = map.latLngToContainerPoint(place.pos);
      var show = isVisible(pt, size);
      place.label.style.display = show ? '' : 'none';
      place.line.style.display = show ? '' : 'none';
      if (!show) return;
      var x = Math.round(pt.x + place.offset.x);
      var y = Math.round(pt.y + place.offset.y);
      place.label.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      place.line.setAttribute('x1', pt.x);
      place.line.setAttribute('y1', pt.y);
      place.line.setAttribute('x2', x + place.label.offsetWidth / 2);
      place.line.setAttribute('y2', y + place.label.offsetHeight / 2);
    });
  }

  map.on('move', draw);
  map.on('moveend zoomend', layout);
  map.on('zoomstart', function () { map.getContainer().classList.add('zooming'); });
  map.on('zoomend', function () { map.getContainer().classList.remove('zooming'); });

  layout();

  /* ================ Ubicación del usuario ================ */
  var GEO_OPTIONS = { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 };
  var geoMsg = document.getElementById('geo-msg');
  var geoTimer = null;
  var watchId = null;
  var centerNext = false;   // centrar el mapa en la próxima posición recibida
  var resumeWatch = false;  // retomar el seguimiento al volver a la app
  var meLatLng = null;
  var me = null;            // { dot, circle }
  var locateBtn = null;

  function notify(text) {
    geoMsg.textContent = text;
    geoMsg.classList.add('show');
    clearTimeout(geoTimer);
    geoTimer = setTimeout(function () { geoMsg.classList.remove('show'); }, 4500);
  }

  function centerOnMe() {
    map.setView(meLatLng, Math.max(map.getZoom(), 16));
  }

  function onFix(pos) {
    meLatLng = [pos.coords.latitude, pos.coords.longitude];
    var radius = pos.coords.accuracy;

    if (!me) {
      me = {
        circle: L.circle(meLatLng, {
          radius: radius, interactive: false,
          weight: 1, color: '#2563eb', fillColor: '#2563eb', fillOpacity: 0.12
        }).addTo(map),
        dot: L.marker(meLatLng, {
          icon: L.divIcon({ className: 'me', iconSize: [18, 18] }),
          interactive: false, keyboard: false, zIndexOffset: 1000
        }).addTo(map)
      };
    } else {
      me.circle.setLatLng(meLatLng).setRadius(radius);
      me.dot.setLatLng(meLatLng);
    }

    if (centerNext) {
      centerNext = false;
      centerOnMe();
    }
  }

  function onError(err) {
    if (err.code === 1) { // permiso denegado
      stopWatch();
      centerNext = false;
      notify('Permiso de ubicación denegado. Habilitalo en los ajustes del navegador.');
    } else if (err.code === 3) {
      notify('Buscando tu ubicación… está tardando más de lo normal.');
    } else {
      notify('No se pudo obtener tu ubicación.');
    }
  }

  function startWatch(center) {
    if (!navigator.geolocation) {
      notify('Tu navegador no permite obtener la ubicación.');
      return;
    }
    if (center) centerNext = true;
    if (watchId !== null) return;
    watchId = navigator.geolocation.watchPosition(onFix, onError, GEO_OPTIONS);
    locateBtn.classList.add('on');
  }

  function stopWatch() {
    if (watchId !== null) navigator.geolocation.clearWatch(watchId);
    watchId = null;
    locateBtn.classList.remove('on');
  }

  // Primer toque: pide permiso y sigue la ubicación. Siguientes: vuelve a centrar
  function locate() {
    if (watchId === null) startWatch(true);
    else if (meLatLng) centerOnMe();
    else notify('Buscando tu ubicación…');
  }

  var Locate = L.Control.extend({
    options: { position: 'topleft' },
    onAdd: function () {
      var bar = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
      var btn = L.DomUtil.create('a', 'locate', bar);
      btn.href = '#';
      btn.title = 'Mi ubicación';
      btn.setAttribute('role', 'button');
      btn.setAttribute('aria-label', 'Mi ubicación');
      btn.innerHTML =
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/>' +
        '<path d="M12 1v4M12 19v4M1 12h4M19 12h4"/></svg>';
      L.DomEvent.disableClickPropagation(bar);
      L.DomEvent.on(btn, 'click', function (e) {
        L.DomEvent.preventDefault(e);
        locate();
      });
      locateBtn = btn;
      return bar;
    }
  });
  map.addControl(new Locate());

  // Si el permiso ya fue concedido, muestra la ubicación sin mover la vista
  if (navigator.permissions && navigator.permissions.query) {
    navigator.permissions.query({ name: 'geolocation' }).then(function (status) {
      if (status.state === 'granted') startWatch(false);
    }).catch(function () {});
  }

  // Ahorra batería: pausa el seguimiento con la app en segundo plano
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      resumeWatch = watchId !== null;
      if (resumeWatch) stopWatch();
    } else if (resumeWatch) {
      resumeWatch = false;
      startWatch(false);
    }
  });

  window.addEventListener('resize', function () { goTo(current); });

  // Reacomoda el mapa si cambia su alto (giro del celular o cambio de día)
  new ResizeObserver(function () {
    map.invalidateSize();
    layout();
  }).observe(document.getElementById('map-box'));
})();
