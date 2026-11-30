# Antennensimulator (NEC-2 im Browser)

Einfach zu bedienender Antennensimulator à la EZNEC/4nec2, der komplett im Browser läuft.
Gerechnet wird mit **nec2c** (NEC-2, Momentenmethode für dünne Drähte), als WebAssembly übersetzt.
Kein Server, keine Installation: `index.html` öffnen und loslegen.

## Funktionen

- **Vorlagen mit Reglern:** Dipol/Inverted-V, OCF/Windom, EFHW, Vertikal mit Radials, Inverted-L, Yagi (2–8 Elemente), Moxon, Hex-Beam (G3TXQ-Breitband), Quad-/Delta-Loop, zwei phasengesteuerte Verticals
- **Auf Resonanz trimmen:** Hauptlänge wird variiert, bis X = 0
- **Freie Geometrie:** Draht-Editor (Koordinaten, Durchmesser, Segmente, Material), mehrere Quellen mit Phase, Lasten (Serie/Parallel-RLC, Traps, R+jX), Leitungen (TL)
- **Boden:** Freiraum, ideal, real (Sommerfeld-Norton oder schnelle Näherung) mit Bodenart-Presets
- **Ergebnisse:** Impedanz, SWR, Gewinn (dBi), Abstrahlwinkel, Vor/Rück, Öffnungswinkel, Wirkungsgrad, Elevations- und Azimutdiagramm (ARRL-Maßstab, Polarisation, Referenzkurve), 3D-Diagramm, Stromverteilung, SWR-/R-/X-Sweep, Smith-Diagramm, L-Glied-Anpassung
- **Import/Export:** NEC-Dateien (inkl. 4nec2-`SY`-Variablen; Austausch mit EZNEC, 4nec2, Antenna Magic u. a.), MMANA-GAL-Dateien (.maa, Import), Projekt-JSON, Teilen per Link, Modelle im Browser speichern
- **Mast & Haus:** Antenne per Knopfdruck auf Montagehöhe setzen, Mast optional als geerdetes Stahlrohr mitrechnen, Haus als Größenvergleich in der Geometrieansicht
- **Reichweite:** Abstrahlwinkel → Sprungentfernung (E- oder F2-Schicht, 1–3 Sprünge) als Karte und als Gewinn-über-Entfernung-Kurve
- **Vergleich:** bis zu 5 Antennen mit überlagerten Richtdiagrammen, SWR- und Entfernungskurven plus Kennwerttabelle

## Aufbau

| Pfad | Inhalt |
|---|---|
| `index.html` | fertige, eigenständige Seite (WASM eingebettet), z. B. für GitHub Pages |
| `web/index.src.html`, `web/app.js`, `web/worker.js` | Quellen der Oberfläche, WASI-Shim und Web-Worker |
| `nec2c/` | nec2c-Quellen (GPL v3) mit WASI-Anpassungen, siehe `nec2c/wasi.patch` |
| `build.sh` | übersetzt nec2c mit zig nach `wasm32-wasi` und baut `index.html` |

## Bauen

```bash
pip install ziglang   # liefert zig als C-Compiler für wasm32-wasi
./build.sh
```

## Grenzen (NEC-2)

Keine Drähte im/unter dem Boden (bodennahe Radials einige cm anheben), keine Drahtisolierung,
Segmente < 0,1 λ. Bodenverluste über realem Boden stecken im Gewinn, nicht im Wirkungsgrad.

## Lizenz und Herkunft

NEC-2: Lawrence Livermore National Laboratory (G. J. Burke, A. J. Poggio), gemeinfrei.
nec2c: Neoklis Kyriazis (5B4AZ), GNU GPL v3; Quelle: github.com/KJ7LNW/nec2c.
Da die Seite die GPL-Software nec2c enthält, gilt für das Gesamtwerk die GPL v3 (siehe `nec2c/COPYING`).
