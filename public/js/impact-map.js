// public/js/impact-map.js
// Draws SRCA projects on a Leaflet map and handles the pillar filters.
(function () {
  'use strict';

  // One color per pillar. They differ in lightness too, not just hue,
  // so they can be told apart by people with color blindness.
  const PILLAR_COLORS = {
    'education':   '#0B4F5C', // dark teal
    'basic-needs': '#2E8B57', // mid green
    'jobs':        '#E3A33B'  // light gold
  };

  // Center on the Solomon Islands.
  const map = L.map('impact-map', { scrollWheelZoom: false }).setView([-9.0, 159.5], 7);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 14,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
  }).addTo(map);

  const markersById = {};   // project_id -> marker, used by "Show on map"
  let allProjects = [];

  // Build popup content with DOM methods instead of an HTML string.
  // Stories are typed by field staff, so this prevents any HTML/script
  // in a note from running on the public site (XSS protection).
  function buildPopup(p) {
    const box = document.createElement('div');
    box.className = 'im-popup';

    if (p.photo_url) {
      const img = document.createElement('img');
      img.src = p.photo_url;
      img.alt = p.project_name;
      img.loading = 'lazy'; // only download the photo when the popup opens
      box.appendChild(img);
    }

    const title = document.createElement('strong');
    title.textContent = p.project_name;
    box.appendChild(title);

    const meta = document.createElement('p');
    meta.className = 'im-meta';
    meta.textContent = p.pillar_name + ' · ' + [p.village_name, p.province].filter(Boolean).join(', ');
    box.appendChild(meta);

    if (p.latest_story) {
      const story = document.createElement('p');
      story.textContent = p.latest_story;
      box.appendChild(story);
    }

    const stats = document.createElement('p');
    stats.className = 'im-meta';
    const updated = p.last_update ? new Date(p.last_update).toLocaleDateString() : 'n/a';
    stats.textContent = p.people_served + ' people served · updated ' + updated;
    box.appendChild(stats);

    return box;
  }

  function drawMarkers(projects) {
    projects.forEach(function (p) {
      // circleMarker is drawn in code, so no marker images to download.
      const marker = L.circleMarker([p.lat, p.lng], {
        radius: p.is_business ? 10 : 8,
        color: '#FFFFFF',
        weight: 2,
        fillColor: PILLAR_COLORS[p.pillar_slug] || '#555555',
        fillOpacity: 0.95
      }).bindPopup(buildPopup(p));

      marker.pillar = p.pillar_slug;
      marker.addTo(map);
      markersById[p.project_id] = marker;
    });

    // Zoom so every pin fits on screen.
    const points = projects.map(function (p) { return [p.lat, p.lng]; });
    if (points.length) map.fitBounds(points, { padding: [30, 30] });
  }

  // Filter on the client: data is already loaded, so switching
  // pillars costs no extra requests on a slow connection.
  function applyFilter(pillar) {
    Object.values(markersById).forEach(function (m) {
      const show = pillar === 'all' || m.pillar === pillar;
      if (show && !map.hasLayer(m)) m.addTo(map);
      if (!show && map.hasLayer(m)) map.removeLayer(m);
    });

    document.querySelectorAll('.im-card').forEach(function (card) {
      card.hidden = !(pillar === 'all' || card.dataset.pillar === pillar);
    });

    document.querySelectorAll('.im-filter').forEach(function (btn) {
      const active = btn.dataset.pillar === pillar;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-pressed', String(active));
    });

    const count = pillar === 'all'
      ? allProjects.length
      : allProjects.filter(function (p) { return p.pillar_slug === pillar; }).length;
    document.getElementById('im-asof').textContent =
      'Showing ' + count + ' projects from approved field entries.';
  }

  document.querySelectorAll('.im-filter').forEach(function (btn) {
    btn.addEventListener('click', function () { applyFilter(btn.dataset.pillar); });
  });

  // "Show on map" buttons in the list open that project's popup.
  document.getElementById('im-list').addEventListener('click', function (e) {
    const btn = e.target.closest('.im-show');
    if (!btn) return;
    const marker = markersById[btn.dataset.id];
    if (!marker) return;
    map.setView(marker.getLatLng(), 10);
    marker.openPopup();
    document.getElementById('impact-map').scrollIntoView({ behavior: 'smooth' });
  });

  fetch('/api/map-projects')
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      allProjects = data.projects;
      drawMarkers(allProjects);
      const asOf = new Date(data.asOf).toLocaleDateString();
      document.getElementById('im-asof').textContent =
        'Showing ' + allProjects.length + ' projects from approved field entries · as of ' + asOf;
    })
    .catch(function (err) {
      console.error('Could not load map data:', err);
      document.getElementById('im-asof').textContent =
        'The map could not load right now. The project list below is still available.';
    });
})();
