const FEED = "https://nms.aim.faa.gov/datanat/nat.json";

function point(t) {
  const m = t.match(/^(\d{2})(\d{2})?\/(\d{2})$/);
  if (!m) return { raw: t };
  return { raw: t, lat: +m[1] + (m[2] ? +m[2] / 60 : 0), lon: -m[3] };
}

export function parse(records) {
  const groups = {};
  for (const r of records) (groups[r.notam_number_formatted] ||= []).push(r);
  return Object.values(groups).map((g) => {
    g.sort((a, b) => a.part_no - b.part_no);
    const lines = g.map((r) => r.condition_message).join("\n").split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const tracks = [], remarks = [];
    let cur = null, inRemarks = false;
    for (const line of lines) {
      if (line.startsWith("REMARKS")) { inRemarks = true; continue; }
      if (line.startsWith("END OF PART")) continue;
      if (inRemarks) { remarks.push(line); continue; }
      const m = line.match(/^([A-Z])\s+([A-Z0-9/ ]+)$/);
      if (m) { cur = { letter: m[1], points: m[2].trim().split(/\s+/).map(point), east: [], west: [], nar: [] }; tracks.push(cur); continue; }
      if (!cur) continue;
      const list = (p) => line.slice(p.length).replace(/-$/, "").trim().split(/\s+/).filter((x) => x && x !== "NIL");
      if (line.startsWith("EAST LVLS")) cur.east = list("EAST LVLS");
      else if (line.startsWith("WEST LVLS")) cur.west = list("WEST LVLS");
      else if (line.startsWith("NAR")) cur.nar = list("NAR");
    }
    const direction = tracks.some((t) => t.east.length) ? "Eastbound" : tracks.some((t) => t.west.length) ? "Westbound" : "Other";
    return { origin: g[0].icao_id, from: g[0].start_datetime, to: g[0].end_datetime, direction, tracks, remarks };
  });
}

export async function onRequestGet({ request, waitUntil }) {
  const key = new Request(new URL("/api/nat", request.url));
  const hit = await caches.default.match(key);
  if (hit) return hit;
  try {
    const res = await fetch(FEED, { headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error("FAA feed status " + res.status);
    const out = Response.json({ messages: parse(await res.json()) }, { headers: { "Cache-Control": "public, max-age=900" } });
    waitUntil(caches.default.put(key, out.clone()));
    return out;
  } catch (e) {
    return Response.json({ error: String(e.message) }, { status: 502, headers: { "Cache-Control": "no-store" } });
  }
}
