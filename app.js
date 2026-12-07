(function () {
  'use strict';
  const { Schedule, ParkingPlanner, WalkingRouteService, DAYS, parseSchedule } = ParkingCore;
  const { buildings, parkingAreas, nodes, edges } = CampusData;
  const STORAGE_KEY = 'hornet-park-schedule-v1';
  const buildingIds = buildings.map(building => building.id);
  const byId = new Map(nodes.map(node => [node.id, node]));
  const routes = new WalkingRouteService(nodes, edges);
  const planner = new ParkingPlanner(parkingAreas, routes);
  const $ = id => document.getElementById(id);
  let schedule = new Schedule(buildingIds);
  let editId = null, selectedParkingId = null, direction = 'outbound';
  let selectedDay = DAYS[(new Date().getDay() + 6) % 7];
  let recommendations = [];

  function element(tag, text, className) {
    const result = document.createElement(tag);
    if (text !== undefined) result.textContent = text;
    if (className) result.className = className;
    return result;
  }
  function svgElement(tag, attributes = {}, text) {
    const result = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attributes)) result.setAttribute(key, value);
    if (text !== undefined) result.textContent = text;
    return result;
  }
  function announce(message) { $('announcement').textContent = message; }
  function storageWarning(message) {
    $('storage-warning').textContent = message;
    $('storage-warning').hidden = !message;
  }
  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(schedule));
      storageWarning('');
    } catch {
      storageWarning('Your browser could not save this schedule. You can keep using the app, but export a copy before closing it.');
    }
  }
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) schedule = parseSchedule(saved, buildingIds);
  } catch {
    storageWarning('The saved schedule could not be loaded, or browser storage is unavailable. You can enter classes or import an exported schedule.');
  }
  const displayTime = value => {
    const [h, m] = value.split(':').map(Number);
    return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  };
  const distance = meters => `${meters.toLocaleString()} m`;

  for (const building of buildings) $('building').append(new Option(building.name, building.id));
  for (const day of DAYS) {
    $('class-day').append(new Option(day, day));
    $('plan-day').append(new Option(day, day));
  }
  $('class-day').value = selectedDay;
  $('plan-day').value = selectedDay;

  function resetForm() {
    editId = null;
    $('class-form').reset();
    $('class-day').value = selectedDay;
    $('submit-class').textContent = '+ Add class';
    $('cancel-edit').hidden = true;
    $('form-error').hidden = true;
  }

  function editClass(session) {
    editId = session.id;
    $('course').value = session.courseName;
    $('building').value = session.buildingId;
    $('class-day').value = session.day;
    $('start').value = session.startTime;
    $('end').value = session.endTime;
    $('submit-class').textContent = 'Save changes';
    $('cancel-edit').hidden = false;
    $('form-error').hidden = true;
    $('course').focus();
  }

  function renderSchedule() {
    const list = $('schedule-list'); list.replaceChildren();
    $('class-count').textContent = `${schedule.sessions.length} ${schedule.sessions.length === 1 ? 'class' : 'classes'}`;
    if (!schedule.sessions.length) list.append(element('p', 'Your week starts here. Add a class above, or try the demo schedule.', 'empty-schedule'));
    for (const day of DAYS) {
      for (const session of schedule.getClassesForDay(day)) {
        const card = element('article', undefined, 'class-item');
        card.append(element('h4', session.courseName));
        card.append(element('p', `${day} · ${displayTime(session.startTime)} – ${displayTime(session.endTime)}`, 'class-meta'));
        card.append(element('p', byId.get(session.buildingId).name, 'class-meta'));
        const actions = element('div', undefined, 'class-actions');
        const edit = element('button', 'Edit', 'text-button'); edit.type = 'button';
        edit.setAttribute('aria-label', `Edit ${session.courseName} on ${day}`);
        edit.addEventListener('click', () => editClass(session));
        const remove = element('button', 'Delete', 'text-button delete-button'); remove.type = 'button';
        remove.setAttribute('aria-label', `Delete ${session.courseName} on ${day}`);
        remove.addEventListener('click', () => {
          schedule.removeClass(session.id);
          if (editId === session.id) resetForm();
          save(); render();
          announce(`Deleted ${session.courseName}.`);
          $('course').focus();
        });
        actions.append(edit, remove); card.append(actions); list.append(card);
      }
    }
  }

  function summaryBox(label, session) {
    const box = element('div', undefined, 'summary-box');
    box.append(element('span', label, 'summary-label'));
    box.append(element('strong', byId.get(session.buildingId).name));
    box.append(element('small', `${session.courseName} · ${displayTime(label.startsWith('FIRST') ? session.startTime : session.endTime)}`));
    return box;
  }

  function renderRecommendations() {
    const list = $('recommendations'), summary = $('day-summary');
    list.replaceChildren(); summary.replaceChildren();
    const classes = schedule.getClassesForDay(selectedDay);
    recommendations = planner.recommendParking(schedule, selectedDay);
    if (!recommendations.some(item => item.parkingArea.id === selectedParkingId)) {
      selectedParkingId = recommendations[0]?.parkingArea.id ?? null;
    }
    if (!classes.length) {
      list.append(element('div', `No classes scheduled for ${selectedDay}. Add a class or choose another day.`, 'empty-state'));
      return;
    }
    summary.append(summaryBox('FIRST CLASS / ARRIVE', classes[0]), summaryBox('LAST CLASS / LEAVE', classes[classes.length - 1]));
    if (!recommendations.length) {
      list.append(element('div', 'No parking area has a connected walking route to both classes in this dataset.', 'empty-state'));
      return;
    }
    for (const recommendation of recommendations) {
      const { parkingArea, rank, totalDistance, distanceToFirstClass, distanceFromLastClass } = recommendation;
      const chosen = parkingArea.id === selectedParkingId;
      const card = element('article', undefined, `ranking-card${chosen ? ' selected' : ''}`);
      const name = element('div', undefined, 'rank-name');
      name.append(element('span', String(rank).padStart(2, '0'), 'rank-num'));
      const description = element('div');
      if (rank === 1) description.append(element('span', 'SHORTEST TOTAL WALK', 'best-tag'));
      description.append(element('h3', parkingArea.name));
      description.append(element('p', `${distance(distanceToFirstClass)} to class + ${distance(distanceFromLastClass)} back`, 'rank-distance'));
      name.append(description);
      const right = element('div', undefined, 'rank-right');
      right.append(element('strong', distance(totalDistance)), element('small', 'total sample walk'));
      const view = element('button', chosen ? 'Viewing route' : 'View route', 'secondary'); view.type = 'button';
      view.setAttribute('aria-label', `View route for ${parkingArea.name}`);
      view.setAttribute('aria-pressed', String(chosen));
      view.addEventListener('click', () => {
        selectedParkingId = parkingArea.id;
        renderRecommendations(); renderMap();
        // Rendering replaces these buttons. Restore keyboard focus to the selection.
        const buttons = list.querySelectorAll('button');
        const index = recommendations.findIndex(item => item.parkingArea.id === parkingArea.id);
        buttons[index]?.focus();
        announce(`Showing ${parkingArea.name}, ${distance(totalDistance)} total sample walking distance.`);
      });
      right.append(view); card.append(name, right); list.append(card);
    }
    list.append(element('p', 'Ranked by parking → first class + last class → parking. Walking between classes is the same for every parking choice, so it does not change this ranking. Equal distances share a rank.', 'formula-note'));
  }

  function renderMap() {
    const map = $('campus-map');
    // Keep the accessible SVG title/description, replace only the drawing.
    map.querySelector('[data-drawing]')?.remove();
    const drawing = svgElement('g', { 'data-drawing': 'true' });
    const recommendation = recommendations.find(item => item.parkingArea.id === selectedParkingId);
    const route = recommendation?.[direction];
    $('outbound').disabled = $('inbound').disabled = !route;
    $('outbound').setAttribute('aria-pressed', String(direction === 'outbound'));
    $('inbound').setAttribute('aria-pressed', String(direction === 'inbound'));
    for (const [fromId, toId] of edges) {
      const from = byId.get(fromId), to = byId.get(toId);
      drawing.append(svgElement('line', { x1: from.x, y1: from.y, x2: to.x, y2: to.y, stroke: '#d4ddcb', 'stroke-width': 10, 'stroke-linecap': 'round' }));
    }
    if (route) {
      drawing.append(svgElement('polyline', { points: route.path.map(id => `${byId.get(id).x},${byId.get(id).y}`).join(' '), fill: 'none', stroke: '#b78928', 'stroke-width': 11, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    }
    const routeIds = new Set(route?.path ?? []);
    for (const node of nodes) {
      const group = svgElement('g');
      group.append(svgElement('title', {}, node.name));
      if (parkingAreas.some(area => area.id === node.id)) {
        group.append(svgElement('rect', { x: node.x - 20, y: node.y - 20, width: 40, height: 40, rx: 8, fill: '#064c3e', stroke: selectedParkingId === node.id ? '#b78928' : '#064c3e', 'stroke-width': 4 }));
        group.append(svgElement('text', { x: node.x, y: node.y + 7, 'text-anchor': 'middle', fill: '#fff', 'font-size': 23, 'font-weight': 700 }, 'P'));
      } else {
        const building = buildings.some(item => item.id === node.id);
        group.append(svgElement('circle', { cx: node.x, cy: node.y, r: building ? 15 : 6, fill: routeIds.has(node.id) ? '#b78928' : '#d9e2d1', stroke: building ? '#829a7d' : '#bbcbb2', 'stroke-width': 2 }));
      }
      if (buildings.some(building => building.id === node.id) || parkingAreas.some(area => area.id === node.id)) {
        group.append(svgElement('text', { x: node.x, y: node.y - 34, 'text-anchor': 'middle', fill: '#244532', 'font-size': 19, 'font-family': 'system-ui, sans-serif', 'font-weight': 600, stroke: '#f4f6ef', 'stroke-width': 5, 'paint-order': 'stroke' }, node.name.replace('Parking Structure', 'Structure')));
      }
      drawing.append(group);
    }
    drawing.append(svgElement('text', { x: 40, y: 757, fill: '#72816c', 'font-size': 16 }, 'DEMONSTRATION NETWORK · NOT TO SCALE · NOT FOR NAVIGATION'));
    map.append(drawing);
    if (route) {
      const from = byId.get(route.path[0]), to = byId.get(route.path[route.path.length - 1]);
      $('route-caption').textContent = `${from.name} → ${to.name} · ${distance(route.distance)} sample distance`;
      $('route-steps').textContent = route.path.map(id => byId.get(id).name).join(' → ');
    } else {
      $('route-caption').textContent = 'Add a class for the selected day to preview its walking route.';
      $('route-steps').textContent = '';
    }
  }
  function render() { renderSchedule(); renderRecommendations(); renderMap(); }

  $('class-form').addEventListener('submit', event => {
    event.preventDefault();
    const wasEditing = Boolean(editId);
    const session = {
      id: editId || (globalThis.crypto?.randomUUID?.() ?? `class-${Date.now()}-${Math.random().toString(36).slice(2)}`),
      courseName: $('course').value,
      buildingId: $('building').value,
      day: $('class-day').value,
      startTime: $('start').value,
      endTime: $('end').value
    };
    try {
      if (!editId && schedule.sessions.length >= 200) throw new Error('This prototype supports up to 200 classes.');
      if (editId) schedule.updateClass(session); else schedule.addClass(session);
      selectedDay = session.day; selectedParkingId = null;
      $('plan-day').value = selectedDay;
      save(); resetForm(); render(); $('course').focus();
      announce(`${wasEditing ? 'Updated' : 'Added'} ${session.courseName}. Parking recommendations refreshed.`);
    } catch (error) {
      $('form-error').textContent = error.message;
      $('form-error').hidden = false;
    }
  });
  $('cancel-edit').addEventListener('click', resetForm);
  $('plan-day').addEventListener('change', () => {
    selectedDay = $('plan-day').value; selectedParkingId = null;
    if (!editId) $('class-day').value = selectedDay;
    renderRecommendations(); renderMap();
    announce(`Showing ${selectedDay}.`);
  });
  for (const value of ['outbound', 'inbound']) $(value).addEventListener('click', () => { direction = value; renderMap(); });
  $('load-demo').addEventListener('click', () => {
    if (schedule.sessions.length && !window.confirm('Replace your current classes with the demo schedule? Export your schedule first if you want to keep a copy.')) return;
    const sessions = [];
    for (const day of ['Monday', 'Wednesday', 'Friday']) {
      sessions.push({ id: `demo-${day}-1`, courseName: 'CSC 131', day, startTime: '09:00', endTime: '10:15', buildingId: 'riverside' });
      sessions.push({ id: `demo-${day}-2`, courseName: 'MATH 100', day, startTime: '13:00', endTime: '14:15', buildingId: 'mendocino' });
    }
    schedule = new Schedule(buildingIds, sessions);
    selectedDay = 'Monday'; $('plan-day').value = selectedDay; selectedParkingId = null;
    save(); resetForm(); render(); announce('Loaded a sample weekly schedule.');
  });
  $('export').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(schedule, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = element('a');
    link.href = url; link.download = 'hornet-park-schedule.json';
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce('Exported your schedule.');
  });
  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    try {
      if (file.size > 250000) throw new Error('Choose a schedule JSON file smaller than 250 KB.');
      const incoming = parseSchedule(await file.text(), buildingIds);
      if (schedule.sessions.length && !window.confirm('Replace your current schedule with the imported classes?')) return;
      schedule = incoming; selectedParkingId = null;
      if (schedule.sessions.length) selectedDay = schedule.sessions[0].day;
      $('plan-day').value = selectedDay;
      save(); resetForm(); render(); announce('Imported schedule successfully.');
    } catch (error) {
      $('form-error').textContent = `Could not import schedule: ${error.message}`;
      $('form-error').hidden = false;
    } finally { event.target.value = ''; }
  });
  render();
})();
