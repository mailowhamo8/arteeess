// One-time preprocessor: Natural Earth GeoJSON -> data/world.js
// Run with tools/build-data.ps1 (PowerShell 7). Output is checked into the project so the game loads offline-fast.
using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.Linq;
using System.Text;
using System.Text.Json;

public static class Prep {
  const double DP_TOL = 0.025;      // Douglas-Peucker tolerance in degrees
  const double LAKE_MIN_KM2 = 400;   // smaller lakes are left as land
  const int GR = 4;                  // nav grid cells per degree
  const double LON0 = -190, LAT0 = 84, LON1 = 193, LAT1 = -60;
  static CultureInfo IC = CultureInfo.InvariantCulture;

  class Prov { public string name, region, a3, admin; public double lx, ly; public List<List<double[]>> rings = new List<List<double[]>>(); public double[] bb = {1e9,1e9,-1e9,-1e9}; public double area; public int country = -1; public int id; }

  static string S(JsonElement p, string k) { if (p.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.String) return v.GetString(); return null; }
  static double D(JsonElement p, string k, double def = 0) { if (p.TryGetProperty(k, out var v) && v.ValueKind == JsonValueKind.Number) return v.GetDouble(); return def; }

  static List<double[]> Simplify(List<double[]> pts, double tol) {
    int n = pts.Count; if (n < 5) return pts;
    var keep = new bool[n]; keep[0] = keep[n - 1] = true;
    var st = new Stack<(int, int)>(); st.Push((0, n - 1));
    while (st.Count > 0) {
      var (a, b) = st.Pop(); double ax = pts[a][0], ay = pts[a][1], bx = pts[b][0], by = pts[b][1];
      double dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy, md = -1; int mi = -1;
      for (int i = a + 1; i < b; i++) {
        double px = pts[i][0] - ax, py = pts[i][1] - ay, d;
        if (L == 0) d = px * px + py * py; else { double t = (px * dx + py * dy) / L; t = Math.Max(0, Math.Min(1, t)); double qx = px - t * dx, qy = py - t * dy; d = qx * qx + qy * qy; }
        if (d > md) { md = d; mi = i; }
      }
      if (mi >= 0 && md > tol * tol) { keep[mi] = true; st.Push((a, mi)); st.Push((mi, b)); }
    }
    var r = new List<double[]>(); for (int i = 0; i < n; i++) if (keep[i]) r.Add(pts[i]); return r;
  }
  static double RingArea(List<double[]> r) { double a = 0; for (int i = 0, j = r.Count - 1; i < r.Count; j = i++) a += (r[j][0] * r[i][1] - r[i][0] * r[j][1]); return Math.Abs(a / 2); }
  static bool Pip(Prov p, double x, double y) {
    if (x < p.bb[0] || x > p.bb[2] || y < p.bb[1] || y > p.bb[3]) return false; bool c = false;
    foreach (var r in p.rings) for (int i = 0, j = r.Count - 1; i < r.Count; j = i++) { double xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1]; if (((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) c = !c; }
    return c;
  }

  public static void Run(string dir, string outFile) {
    var swatch = System.Diagnostics.Stopwatch.StartNew();
    // ---------- countries ----------
    var cdoc = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(dir, "ne_50m_admin_0_countries.geojson")));
    var countries = new List<Dictionary<string, object>>(); var a3map = new Dictionary<string, int>();
    foreach (var f in cdoc.RootElement.GetProperty("features").EnumerateArray()) {
      var p = f.GetProperty("properties"); string admin = S(p, "ADMIN") ?? S(p, "NAME") ?? "Unknown", sov = S(p, "SOVEREIGNT") ?? admin;
      if (admin.Contains("Antarctic") || sov.Contains("Antarctic")) continue;
      string iso = S(p, "ISO_A2_EH"); if (iso == null || iso == "-99") iso = S(p, "ISO_A2"); if (iso == null || iso == "-99" || iso.Length != 2) iso = "";
      var a3s = new List<string>(); foreach (var k in new[] { "ADM0_A3", "ISO_A3", "SU_A3", "GU_A3", "BRK_A3" }) { var v = S(p, k); if (v != null && v != "-99" && !a3s.Contains(v)) a3s.Add(v); }
      double gdp = D(p, "GDP_MD", -1); if (gdp < 0) gdp = D(p, "GDP_MD_EST", 50);
      int idx = countries.Count;
      countries.Add(new Dictionary<string, object> { ["n"] = S(p, "NAME") ?? admin, ["a"] = admin, ["s"] = sov, ["i"] = iso, ["p"] = Math.Max(1000, D(p, "POP_EST", 1000)), ["g"] = Math.Max(50, gdp), ["k"] = S(p, "CONTINENT") ?? "" });
      foreach (var a in a3s) if (!a3map.ContainsKey(a)) a3map[a] = idx;
    }
    Console.WriteLine($"countries {countries.Count} {swatch.ElapsedMilliseconds}ms");

    // ---------- provinces ----------
    var pdoc = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(dir, "ne_10m_admin_1_states_provinces.geojson")));
    var provs = new List<Prov>();
    foreach (var f in pdoc.RootElement.GetProperty("features").EnumerateArray()) {
      var p = f.GetProperty("properties"); var g = f.GetProperty("geometry"); if (g.ValueKind != JsonValueKind.Object) continue;
      string a3 = S(p, "adm0_a3") ?? ""; if (a3 == "ATA") continue;
      var pr = new Prov { name = S(p, "name") ?? S(p, "gn_name") ?? "Province", region = S(p, "region"), a3 = a3, admin = S(p, "admin") ?? a3, lx = D(p, "longitude"), ly = D(p, "latitude") };
      string type = g.GetProperty("type").GetString(); var polys = new List<JsonElement>();
      if (type == "Polygon") polys.Add(g.GetProperty("coordinates")); else if (type == "MultiPolygon") foreach (var x in g.GetProperty("coordinates").EnumerateArray()) polys.Add(x); else continue;
      var raw = new List<List<double[]>>();
      foreach (var poly in polys) foreach (var ring in poly.EnumerateArray()) { var r = new List<double[]>(); foreach (var pt in ring.EnumerateArray()) r.Add(new[] { pt[0].GetDouble(), pt[1].GetDouble() }); if (r.Count > 2) raw.Add(r); }
      if (raw.Count == 0) continue;
      // antimeridian: if the province spans > 300 degrees, shift minority-sign longitudes
      double mn = 999, mx = -999, sum = 0; int cnt = 0; foreach (var r in raw) foreach (var q in r) { mn = Math.Min(mn, q[0]); mx = Math.Max(mx, q[0]); sum += q[0]; cnt++; }
      if (mx - mn > 300) { int maj = sum >= 0 ? 1 : -1; foreach (var r in raw) foreach (var q in r) if (Math.Sign(q[0]) != maj && Math.Abs(q[0]) > 140) q[0] += 360 * maj; if (Math.Sign(pr.lx) != maj && Math.Abs(pr.lx) > 140) pr.lx += 360 * maj; }
      // simplify; keep largest ring always
      var simp = raw.Select(r => Simplify(r, DP_TOL)).ToList(); int big = 0; double ba = -1; for (int i = 0; i < raw.Count; i++) { double a = RingArea(raw[i]); if (a > ba) { ba = a; big = i; } }
      for (int i = 0; i < simp.Count; i++) {
        var r = simp[i]; if (r.Count < 4) { if (i == big) r = Simplify(raw[i], 0.004); if (r.Count < 4) { if (i == big) r = raw[i]; else continue; } }
        if (i != big && RingArea(r) < 0.0015) continue;
        pr.rings.Add(r);
      }
      foreach (var r in pr.rings) foreach (var q in r) { pr.bb[0] = Math.Min(pr.bb[0], q[0]); pr.bb[1] = Math.Min(pr.bb[1], q[1]); pr.bb[2] = Math.Max(pr.bb[2], q[0]); pr.bb[3] = Math.Max(pr.bb[3], q[1]); }
      double cl = Math.Cos((pr.bb[1] + pr.bb[3]) / 2 * Math.PI / 180); pr.area = raw.Sum(r => RingArea(r)) * 111.32 * 111.32 * cl;
      if (!a3map.TryGetValue(a3, out pr.country)) {
        // unknown territory: make a small country entry for it
        pr.country = countries.Count; a3map[a3] = pr.country;
        countries.Add(new Dictionary<string, object> { ["n"] = pr.admin, ["a"] = pr.admin, ["s"] = pr.admin, ["i"] = S(p, "iso_a2") is string ia && ia.Length == 2 ? ia : "", ["p"] = 50000.0, ["g"] = 100.0, ["k"] = "" });
      }
      provs.Add(pr);
    }
    Console.WriteLine($"provinces raw {provs.Count} {swatch.ElapsedMilliseconds}ms");

    // ---------- merge micro-provinces into their regions (UK districts, Slovenian municipalities, ...) ----------
    var merged = new List<Prov>();
    foreach (var grp in provs.GroupBy(p => p.a3)) {
      var l = grp.ToList(); double avg = l.Average(p => p.area);
      bool hasReg = l.All(p => !string.IsNullOrEmpty(p.region)); int nreg = hasReg ? l.Select(p => p.region).Distinct().Count() : 0;
      if (l.Count > 25 && avg < 2600 && hasReg && nreg >= 2 && nreg < l.Count) {
        foreach (var rg in l.GroupBy(p => p.region)) {
          var parts = rg.ToList(); var m = new Prov { name = rg.Key, region = rg.Key, a3 = grp.Key, admin = parts[0].admin, country = parts[0].country };
          foreach (var q in parts) { m.rings.AddRange(q.rings); m.area += q.area; for (int k = 0; k < 2; k++) m.bb[k] = Math.Min(m.bb[k], q.bb[k]); for (int k = 2; k < 4; k++) m.bb[k] = Math.Max(m.bb[k], q.bb[k]); }
          var bigp = parts.OrderByDescending(q => q.area).First(); double sx = 0, sy = 0, sw = 0; foreach (var q in parts) { sx += q.lx * q.area; sy += q.ly * q.area; sw += q.area; }
          m.lx = sx / sw; m.ly = sy / sw; if (!Pip(m, m.lx, m.ly)) { m.lx = bigp.lx; m.ly = bigp.ly; }
          merged.Add(m);
        }
        Console.WriteLine($"  merged {grp.Key}: {l.Count} -> {nreg}");
      } else merged.AddRange(l);
    }
    provs = merged; for (int i = 0; i < provs.Count; i++) provs[i].id = i;
    Console.WriteLine($"provinces {provs.Count}");

    // ---------- nav grid (cell centre -> province id, -1 = water) via scanline fill ----------
    int W = (int)((LON1 - LON0) * GR), H = (int)((LAT0 - LAT1) * GR); var grid = new int[W * H]; for (int i = 0; i < grid.Length; i++) grid[i] = -1;
    var xs = new List<double>();
    foreach (var p in provs) {
      int r0 = Math.Max(0, (int)Math.Floor((LAT0 - p.bb[3]) * GR)), r1 = Math.Min(H - 1, (int)Math.Ceiling((LAT0 - p.bb[1]) * GR));
      for (int row = r0; row <= r1; row++) {
        double y = LAT0 - (row + 0.5) / GR; xs.Clear();
        foreach (var r in p.rings) for (int i = 0, j = r.Count - 1; i < r.Count; j = i++) { double yi = r[i][1], yj = r[j][1]; if ((yi > y) != (yj > y)) xs.Add(r[i][0] + (y - yi) / (yj - yi) * (r[j][0] - r[i][0])); }
        xs.Sort();
        for (int k = 0; k + 1 < xs.Count; k += 2) {
          int c0 = (int)Math.Ceiling((xs[k] - LON0) * GR - 0.5), c1 = (int)Math.Floor((xs[k + 1] - LON0) * GR - 0.5);
          for (int c = Math.Max(0, c0); c <= Math.Min(W - 1, c1); c++) grid[row * W + c] = p.id;
        }
      }
    }
    // ---------- lakes: carve them out of the grid (water) and keep their outlines for drawing ----------
    var lakes = new List<List<List<double[]>>>();
    var ldoc = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(dir, "ne_10m_lakes.geojson")));
    foreach (var f in ldoc.RootElement.GetProperty("features").EnumerateArray()) {
      var g = f.GetProperty("geometry"); if (g.ValueKind != JsonValueKind.Object) continue;
      string type = g.GetProperty("type").GetString(); var polys = new List<JsonElement>();
      if (type == "Polygon") polys.Add(g.GetProperty("coordinates")); else if (type == "MultiPolygon") foreach (var x in g.GetProperty("coordinates").EnumerateArray()) polys.Add(x); else continue;
      foreach (var poly in polys) {
        var rings = new List<List<double[]>>(); int ri = 0;
        foreach (var ring in poly.EnumerateArray()) { var r = new List<double[]>(); foreach (var pt in ring.EnumerateArray()) r.Add(new[] { pt[0].GetDouble(), pt[1].GetDouble() });
          if (r.Count < 4) { ri++; continue; } double cl = Math.Cos(r[0][1] * Math.PI / 180), km2 = RingArea(r) * 111.32 * 111.32 * cl;
          if (ri == 0 ? km2 < LAKE_MIN_KM2 : km2 < 150) { if (ri == 0) break; ri++; continue; }   // outer ring too small: skip lake; tiny islands dropped
          var s = Simplify(r, DP_TOL); if (s.Count >= 4) rings.Add(s); ri++; }
        if (rings.Count > 0) lakes.Add(rings);
      }
    }
    int lakeCells = 0;
    foreach (var lk in lakes) {
      double y0 = lk[0].Min(q => q[1]), y1 = lk[0].Max(q => q[1]);
      int r0 = Math.Max(0, (int)Math.Floor((LAT0 - y1) * GR)), r1 = Math.Min(H - 1, (int)Math.Ceiling((LAT0 - y0) * GR));
      for (int row = r0; row <= r1; row++) {
        double y = LAT0 - (row + 0.5) / GR; xs.Clear();
        foreach (var r in lk) for (int i = 0, j = r.Count - 1; i < r.Count; j = i++) { double yi = r[i][1], yj = r[j][1]; if ((yi > y) != (yj > y)) xs.Add(r[i][0] + (y - yi) / (yj - yi) * (r[j][0] - r[i][0])); }
        xs.Sort();
        for (int k = 0; k + 1 < xs.Count; k += 2) {
          int c0 = (int)Math.Ceiling((xs[k] - LON0) * GR - 0.5), c1 = (int)Math.Floor((xs[k + 1] - LON0) * GR - 0.5);
          for (int c = Math.Max(0, c0); c <= Math.Min(W - 1, c1); c++) { if (grid[row * W + c] >= 0) lakeCells++; grid[row * W + c] = -1; }
        }
      }
    }
    Console.WriteLine($"lakes {lakes.Count} carved {lakeCells} cells {swatch.ElapsedMilliseconds}ms");
    // provinces too small to own a cell get the cell under their label point (if it is water)
    var hasCell = new bool[provs.Count]; foreach (var v in grid) if (v >= 0) hasCell[v] = true;
    foreach (var p in provs) if (!hasCell[p.id]) { int c = (int)((p.lx - LON0) * GR), r = (int)((LAT0 - p.ly) * GR); if (c >= 0 && c < W && r >= 0 && r < H && grid[r * W + c] < 0) grid[r * W + c] = p.id; }
    Console.WriteLine($"grid {W}x{H} {swatch.ElapsedMilliseconds}ms");

    // ---------- cities ----------
    var tdoc = JsonDocument.Parse(File.ReadAllBytes(Path.Combine(dir, "ne_10m_populated_places_simple.geojson")));
    var cities = new List<object[]>(); var provHasCity = new bool[provs.Count];
    var byA3 = provs.GroupBy(p => p.a3).ToDictionary(g => g.Key, g => g.ToList());
    foreach (var f in tdoc.RootElement.GetProperty("features").EnumerateArray()) {
      var p = f.GetProperty("properties"); double lon = D(p, "longitude", double.NaN), lat = D(p, "latitude", double.NaN);
      if (double.IsNaN(lon)) { var c = f.GetProperty("geometry").GetProperty("coordinates"); lon = c[0].GetDouble(); lat = c[1].GetDouble(); }
      if (lat < -60) continue;
      string a3 = S(p, "adm0_a3") ?? ""; Prov hit = null; double hx = lon;
      foreach (var off in new[] { 0.0, 360, -360 }) { double x = lon + off; foreach (var pr in (byA3.TryGetValue(a3, out var l0) ? l0 : provs)) if (Pip(pr, x, lat)) { hit = pr; hx = x; break; } if (hit != null) break; }
      if (hit == null) foreach (var off in new[] { 0.0, 360, -360 }) { double x = lon + off; foreach (var pr in provs) if (Pip(pr, x, lat)) { hit = pr; hx = x; break; } if (hit != null) break; }
      if (hit == null && byA3.TryGetValue(a3, out var l1)) { double bd = 1e9; foreach (var pr in l1) foreach (var off in new[] { 0.0, 360, -360 }) { double d = Math.Pow(pr.lx - lon - off, 2) + Math.Pow(pr.ly - lat, 2); if (d < bd) { bd = d; hit = pr; hx = lon + off; } } if (bd > 9) hit = null; }
      if (hit == null) continue;
      string fc = S(p, "featurecla") ?? ""; bool cap = fc.StartsWith("Admin-0 capital") && !fc.Contains("alt");
      double pop = Math.Max(1000, Math.Max(D(p, "pop_max"), D(p, "pop_min")));
      cities.Add(new object[] { S(p, "name") ?? S(p, "nameascii") ?? "City", hit.id, Math.Round(hx * 100), Math.Round(lat * 100), Math.Round(pop), cap ? 1 : 0 });
      provHasCity[hit.id] = true;
    }
    int synth = 0;
    foreach (var p in provs) if (!provHasCity[p.id]) { double x = p.lx, y = p.ly; if (!Pip(p, x, y)) { var r = p.rings.OrderByDescending(RingArea).First(); x = r.Average(q => q[0]); y = r.Average(q => q[1]); } cities.Add(new object[] { p.name, p.id, Math.Round(x * 100), Math.Round(y * 100), 15000.0, 0 }); synth++; }
    Console.WriteLine($"cities {cities.Count} (synthetic {synth}) {swatch.ElapsedMilliseconds}ms");

    // ---------- write ----------
    var sb = new StringBuilder(); sb.Append("'use strict';\n/* Generated by tools/build-data.ps1 from Natural Earth (public domain). Do not edit by hand. */\nconst WDATA={c:");
    sb.Append(JsonSerializer.Serialize(countries)); sb.Append(",\np:[");
    for (int i = 0; i < provs.Count; i++) {
      var p = provs[i]; if (i > 0) sb.Append(",\n");
      sb.Append("{n:").Append(JsonSerializer.Serialize(p.name)).Append(",c:").Append(p.country).Append(",l:[").Append(Math.Round(p.lx * 100).ToString(IC)).Append(',').Append(Math.Round(p.ly * 100).ToString(IC)).Append("],r:[");
      for (int k = 0; k < p.rings.Count; k++) {
        if (k > 0) sb.Append(','); sb.Append('['); long px = 0, py = 0;
        for (int m = 0; m < p.rings[k].Count; m++) { long x = (long)Math.Round(p.rings[k][m][0] * 100), y = (long)Math.Round(p.rings[k][m][1] * 100); if (m > 0) sb.Append(','); sb.Append(x - px).Append(',').Append(y - py); px = x; py = y; }
        sb.Append(']');
      }
      sb.Append("]}");
    }
    sb.Append("],\nk:[");
    for (int i = 0; i < lakes.Count; i++) {
      if (i > 0) sb.Append(",\n"); sb.Append('[');
      for (int k = 0; k < lakes[i].Count; k++) { if (k > 0) sb.Append(','); sb.Append('['); long px = 0, py = 0;
        for (int m = 0; m < lakes[i][k].Count; m++) { long x = (long)Math.Round(lakes[i][k][m][0] * 100), y = (long)Math.Round(lakes[i][k][m][1] * 100); if (m > 0) sb.Append(','); sb.Append(x - px).Append(',').Append(y - py); px = x; py = y; }
        sb.Append(']'); }
      sb.Append(']');
    }
    sb.Append("],\nt:"); sb.Append(JsonSerializer.Serialize(cities));
    // grid RLE: value,count pairs
    sb.Append(",\ng:{w:").Append(W).Append(",h:").Append(H).Append(",r:").Append(GR).Append(",lon0:").Append(LON0.ToString(IC)).Append(",lat0:").Append(LAT0.ToString(IC)).Append(",d:[");
    int prev = grid[0], run = 0; bool first = true;
    for (int i = 0; i <= grid.Length; i++) { if (i < grid.Length && grid[i] == prev) { run++; continue; } if (!first) sb.Append(','); first = false; sb.Append(prev).Append(',').Append(run); if (i < grid.Length) { prev = grid[i]; run = 1; } }
    sb.Append("]}};\n");
    File.WriteAllText(outFile, sb.ToString(), new UTF8Encoding(false));
    Console.WriteLine($"wrote {outFile} {new FileInfo(outFile).Length / 1024} KB {swatch.ElapsedMilliseconds}ms");
  }
}
