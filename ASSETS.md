# Assetek és licencek

Minden külső fájlt itt kell rögzíteni, mielőtt a `public` mappába kerül. Ebből készül a játék Készítők oldala.

**Tiltott:** CC BY-NC, CC BY-ND, „Editorial”, licenc nélküli fájl.

## Már a projektben

| Fájl | Forrás | Licenc | Megjegyzés |
| --- | --- | --- | --- |
| `public/audio/*.ogg` (33 db) | Saját szintézis: `tools/generate_audio.py` | Saját | Ideiglenes. A rádió dallama: Csendes éj, F. X. Gruber, 1818, közkincs |
| `public/basis/*` | A `three` 0.187.0 csomagból (Basis Universal) | Apache 2.0 | KTX2-dekóder |

## Beszerzendő modellek

**Poly Haven modell** (nincs `.glb`, a glTF formátum kell):

1. A modell oldalán: 2K, **glTF**, majd **ZIP**, és letöltés.
2. Csomagold ki egy olyan mappába, amelynek a neve a táblázat fájlneve `.glb` nélkül: `assets-src/models/armchair/`, `assets-src/models/dining_chair/`.
3. A `.gltf`, a `.bin` és a `textures` mappa maradjon együtt, ne nevezd át őket.
4. `npm run assets -- --webp` – ebből készül a `public/models/armchair.glb`. KTX-Software mellett a `-- --webp` elhagyható.

**Más forrásból származó `.glb`:** közvetlenül `assets-src/models/<fájlnév>.glb`.

| Kész fájl neve | Mi ez | Javasolt forrás | Szerző | Licenc | Letöltve | Módosítás |
| --- | --- | --- | --- | --- | --- | --- |
| `dining_chair.glb` | Étkezőszék (3×) | https://polyhaven.com/a/painted_wooden_chair_02 | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `armchair.glb` | Fotel | https://polyhaven.com/a/ArmChair_01 | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `dining_table.glb` | Étkezőasztal, kb. 1,8 × 0,9 m | https://polyhaven.com/a/painted_wooden_table | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `fireplace.glb` | Kandalló | keresendő | | | | |
| `firewood.glb` | Tűzifa | keresendő | | | | |
| `table_setting.glb` | Tányér, pohár, evőeszköz | keresendő | | | | |
| `pot.glb` | Lábas merőkanállal | keresendő | | | | |
| `radio.glb` | Régi rádió | keresendő | | | | |
| `wall_clock.glb` | Falióra | keresendő | | | | |
| `dresser.glb` | Komód | keresendő | | | | |
| `bed.glb` | Ágy | keresendő | | | | |
| `kitchen_cabinet.glb` | Konyhaszekrény | keresendő | | | | |
| `stove.glb` | Tűzhely | keresendő | | | | |
| `pantry_shelf.glb` | Kamrapolc | keresendő | | | | |
| `coat_rack.glb` | Fogas | keresendő | | | | |
| `dani_bust.glb` | Dani arca (Imréé is ebből készül) | https://github.com/microsoft/Microsoft-Rocketbox | Microsoft | MIT | | |

Az FBX fájlokat Blenderben kell `.glb`-re alakítani.

## Beszerzendő textúrák és HDRI

| Mappa | Mi kell | Forrás | Licenc |
| --- | --- | --- | --- |
| `assets-src/textures` | Fapadló, vakolat, csempe, hó, ajtófa | https://ambientcg.com, https://polyhaven.com | CC0 |
| `assets-src/hdri` | Éjszakai ég, meleg belső tér | https://polyhaven.com | CC0 |
