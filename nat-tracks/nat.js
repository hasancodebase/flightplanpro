(async () => {
  const $ = (id) => document.getElementById(id);
  const el = (tag, text, parent) => { const n = document.createElement(tag); if (text) n.textContent = text; if (parent) parent.appendChild(n); return n; };
  let messages;
  try {
    const res = await fetch("/api/nat");
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    messages = data.messages;
  } catch (e) {
    $("nat-status").textContent = "Live NAT tracks could not be loaded. Try again in a few minutes, or check the official FAA NOTAM.";
    return;
  }
  $("nat-status").textContent = messages.length ? "" : "The FAA feed lists no active NAT track message right now.";
  const features = [];
  for (const m of messages) {
    el("h2", m.direction + " tracks (" + m.origin + ")", $("nat-tables"));
    el("p", "Valid " + m.from + " to " + m.to + " (UTC)", $("nat-tables"));
    const wrap = el("div", "", $("nat-tables")); wrap.style.overflowX = "auto";
    const table = el("table", "", wrap);
    const head = el("tr", "", table);
    ["Track", "Route", "Flight levels", "NAR"].forEach((h) => el("th", h, head));
    for (const t of m.tracks) {
      const row = el("tr", "", table);
      [t.letter, t.points.map((p) => p.raw).join(" "), [...t.east, ...t.west].join(" "), t.nar.join(" ")].forEach((v) => el("td", v || "-", row));
      const line = t.points.filter((p) => p.lat !== undefined).map((p) => [p.lon, p.lat]);
      if (line.length > 1) features.push({ type: "Feature", properties: { name: t.letter, color: m.direction === "Eastbound" ? "#c2187a" : "#1565c0" }, geometry: { type: "LineString", coordinates: line } });
    }
    if (m.remarks.length) { const d = el("details", "", $("nat-tables")); el("summary", "Remarks", d); el("pre", m.remarks.join("\n"), d).style.whiteSpace = "pre-wrap"; }
  }
  if (!features.length || !window.maplibregl) { $("nat-map").hidden = true; return; }
  const map = new maplibregl.Map({ container: "nat-map", style: "https://tiles.openfreemap.org/styles/liberty", center: [-35, 52], zoom: 2.3 });
  map.on("load", () => {
    map.addSource("nat", { type: "geojson", data: { type: "FeatureCollection", features } });
    map.addLayer({ id: "nat", type: "line", source: "nat", paint: { "line-color": ["get", "color"], "line-width": 2.5 } });
    for (const f of features) {
      const tag = el("b", f.properties.name);
      tag.style.cssText = "color:#fff;padding:1px 6px;border-radius:3px;background:" + f.properties.color;
      new maplibregl.Marker({ element: tag }).setLngLat(f.geometry.coordinates[0]).addTo(map);
    }
  });
})();
