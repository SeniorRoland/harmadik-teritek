# A harmadik teríték

Karácsony esti nyomozós thriller-horror, 1. fejezet. Three.js, TypeScript, Vite.

## Indítás

Node.js 22.12 vagy újabb kell.

```bash
npm install
npm run dev
```

Megnyitás: <http://localhost:5173>, hibakereső panellel: <http://localhost:5173/?debug=1>

A kapu előtt állsz, és bejárhatod a szürke házat meg az udvart. **Tárgyak, nyomok és hang még nincsenek, ezek az M2-ben és az M3-ban készülnek el.**

Irányítás: W A S D mozgás, egér nézelődés, E vagy bal gomb ajtó, Shift gyors séta, C guggolás, Esc szünet.

## Folytatás Claude Code-dal

Indítsd el a Claude Code-ot ebben a mappában, és add neki ezt:

> Olvasd el a CLAUDE.md, a README.md és a docs/SPEC.md fájlt. Az M1 kész. Valósítsd meg kizárólag az M2 mérföldkövet. Az elfogadási feltételeket futtatással igazold, utána állj meg.

## Állapot

| Mérföldkő | Állapot | Ami már megvan |
| --- | --- | --- |
| M0 Alap | **kész** | Renderelő, egérzár, szünet, hibakereső panel |
| M1 Bejárható ház | **kész** | Szürke ház és udvar, nyitható ajtók, ütközés, mozgás, célzópont |
| M2 Történet | részben | Történeti logika, szövegek, mentés ellenőrzése, tesztekkel. Hiányzik: tárgyak, napló, felirat, bekötés a játékba |
| M3 Hang és koppanás | nincs kész | Ideiglenes hangok, hanglista, a jelenet időzítése |
| M4 Fotóillesztés | nincs kész | Az illeszkedés számítása, tesztekkel |
| M5 Látvány | nincs kész | Modell-lista, tömörítő szkript |
| M6 Záró jelenet | nincs kész | – |
| M7 Csiszolás | nincs kész | – |

## Parancsok

| Parancs | Mit csinál |
| --- | --- |
| `npm run dev` | Fejlesztői szerver |
| `npm run build` | Típusellenőrzés és kész build a `dist` mappába |
| `npm test` | Logikai tesztek |
| `npm run test:e2e` | Böngészős teszt. Előtte egyszer: `npx playwright install chromium`, vagy a `CHROMIUM_PATH` változóban egy meglévő Chromium útvonala |
| `npm run assets` | Modellek tömörítése (`-- --webp`: KTX-Software nélkül) |

## Mappák

| Mappa | Tartalom |
| --- | --- |
| `docs` | Specifikáció és a teljes történet |
| `src/story` | Történeti logika, Three.js nélkül |
| `src/core`, `src/render` | Játékciklus, bemenet, mentés, megjelenítés |
| `src/world`, `player`, `interact`, `audio`, `sequences`, `ui`, `debug` | A specifikáció 3. fejezete szerint |
| `assets-src` | Ide mentsd a letöltött nyers fájlokat. Nem kerül gitbe |
| `public` | Amit a játék betölt: modellek, textúrák, hangok, KTX2-dekóder |
| `tools` | Hangkészítő és modelltömörítő |
| `tests` | Logikai és böngészős tesztek |

## Ismert dolgok

- Az `npm audit` közepes szintű figyelmeztetést ad a `@gltf-transform/cli` egyik függőségére. Ez csak fejlesztői eszköz, a játékba nem kerül be. **Ne futtasd az `npm audit fix --force` parancsot**, mert régi verzióra cserélné.
- A hangok ideiglenesek, számítógéppel előállítottak. Az M3-ban füllel kell ellenőrizni és hangolni őket.
