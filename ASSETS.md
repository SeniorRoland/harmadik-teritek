# Assetek és licencek

Minden külső fájlt itt kell rögzíteni, mielőtt a `public` mappába kerül. Ebből készül a játék Készítők oldala.

**Tiltott:** CC BY-NC, CC BY-ND, „Editorial”, licenc nélküli fájl.

## Már a projektben

A játék Készítők oldala ezekből a táblázatokból készül (`src/ui/credits.ts`), ezért az oszlopok sorrendje kötött.

| Fájl | Forrás | Licenc | Megjegyzés | A Készítők oldalon |
| --- | --- | --- | --- | --- |
| `public/audio/*.ogg` (128 db) | Saját szintézis: `tools/generate_audio.py` | Saját | Ideiglenes. A rádió zenéje is saját szerzemény | Saját készítés. A rádió zenéje is saját szerzemény |
| `public/audio/cough_*.ogg` (4 db) | https://freesound.org/people/Eelke/sounds/184871/ | CC0 | „coughing”, Eelke (Freesound), letöltve: 2027.01.02. Az eredeti helye `assets-src/audio/cough/`, a négy rohamot a `tools/generate_audio.py -- cough` vágja ki | Köhögés: Eelke (Freesound), CC0 |
| `public/textures/{floor,plaster,tile,walltile,snow,wood,brick,rug,bark,timber,planks,linen,iron,card,leather,rock,mud}_*.webp`, `footprint_*.webp`, `frost.webp`, `needles.webp`, `cobweb.webp` | Saját készítés: `tools/generate_textures.py` | Saját | Padló, vakolat, padlócsempe, falicsempe, hó, ajtófa, tégla, szőnyeg, fakéreg, lábnyom, jégvirág, fenyőág; a padláshoz öreg gerenda, deszka, vászon, rozsdás vas, karton, bőr, pókháló; a pincéhez kőzet, sár és sáros lábnyomok. Azonos nevű fájllal cserélhetők | Saját készítés: padló, vakolat, padlócsempe, falicsempe, hó, fa, tégla, szőnyeg, fakéreg, lábnyom, jégvirág, fenyőág |
| `public/textures/lightmap_*.webp` | Saját készítés: `tools/bake_lightmaps.mjs` (Blender Cycles) | Saját | A ház, az udvar, a padlás, a pince és a bányaüzem beégetett fénye | – |
| Berendezés: könyvek, képek, szőttesek, növények, élelmiszerek, karácsonyfa | Saját készítés: `src/world/decor/*`, `src/render/wallArt.ts` | Saját | Futás közben készül, külön fájl nélkül. Antal két arcképe az `antal_bust.glb` modellből | Saját készítés: berendezés, festmények, szőttesek, fényképek, karácsonyfa |
| Padlás: gerendák, ládák, ládika rúdlakattal, bőröndök, hordó, bölcső, zsákok, polc, pókhálók | Saját készítés: `src/world/atticPieces.ts`, `src/world/LockBox.ts`, `src/world/atticWebs.ts` | Saját | Futás közben készül, külön fájl nélkül. A félretett székek a `dining_chair.glb` másolatai | – |
| Pince és táró: lépcső, boltozat, befőttespolc, ládák, sűrítettlevegő-cső, kibontott fal, ácsolat, sínek, víz, pihenőfülke paddal, karbidos dobozzal és kendővel, sámli pokróccal, krétavonások, tábla, rács lakattal, Antal szemüvege | Saját készítés: `src/world/Cellar.ts`, `src/world/cellar*.ts`, `src/world/tunnelShell.ts`, `src/world/glasses.ts` | Saját | Futás közben készül, külön fájl nélkül | – |
| Udvar: melléképület, pad, kút, tuskó, madáretető, pincelejáró, hó a kerítésen | Saját készítés: `src/world/yardObjects.ts` | Saját | Futás közben készül, külön fájl nélkül | – |
| `public/basis/*` | A `three` 0.187.0 csomagból (Basis Universal) | Apache 2.0 | KTX2-dekóder | – |

## Beszerzendő modellek

**Poly Haven modell** (nincs `.glb`, a glTF formátum kell):

1. A modell oldalán: 2K, **glTF**, majd **ZIP**, és letöltés.
2. Csomagold ki egy olyan mappába, amelynek a neve a táblázat fájlneve `.glb` nélkül: `assets-src/models/armchair/`, `assets-src/models/dining_chair/`.
3. A `.gltf`, a `.bin` és a `textures` mappa maradjon együtt, ne nevezd át őket.
4. `npm run assets -- --webp` – ebből készül a `public/models/armchair.glb`. KTX-Software mellett a `-- --webp` elhagyható.

**Más forrásból származó `.glb`:** közvetlenül `assets-src/models/<fájlnév>.glb`.

**Arcok (Microsoft Rocketbox):** nincs `.glb`, az `.fbx` és a `.tga` fájlok kellenek. A fájl oldalán a „Download raw file” gomb tölti le őket.

| Mappa | Az `Export` mappából | A `Textures` mappából |
| --- | --- | --- |
| `assets-src/models/dani_bust/` | `Male_Adult_20.fbx` | `m027_head_color.tga`, `m027_head_normal.tga`, `m027_head_specular.tga`, `m027_body_color.tga`, `m027_body_normal.tga` |
| `assets-src/models/antal_bust/` | `Male_Adult_13.fbx` | `m010_head_color.tga`, `m010_head_normal.tga`, `m010_head_specular.tga`, `m010_body_color.tga`, `m010_body_normal.tga` |

Utána: `blender -b --factory-startup -P tools/convert_avatars.py`, majd `npm run assets -- --webp dani_bust antal_bust`.

**Szereplők (Microsoft Rocketbox, MIT), 2. fejezet.** Minden fájl egy mappába: `assets-src/models/marci/`. A linken a „Download raw file” gomb tölti le. Ne nevezd át és ne alakítsd át őket.

| Mi ez | Fájl | MB |
| --- | --- | --- |
| Alak | [Male_Adult_03.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Export/Male_Adult_03.fbx) | 0,5 |
| Textúra | [m004_head_color.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Textures/m004_head_color.tga) | 12,6 |
| Textúra | [m004_head_normal.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Textures/m004_head_normal.tga) | 12,6 |
| Textúra | [m004_body_color.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Textures/m004_body_color.tga) | 12,6 |
| Textúra | [m004_body_normal.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Textures/m004_body_normal.tga) | 12,6 |
| Textúra | [m004_opacity_color.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Adults/Male_Adult_03/Textures/m004_opacity_color.tga) | 8,4 |
| Állás | [m_idle_neutral_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_idle_neutral_01.max.fbx) | 2,4 |
| Állás, körülnéz | [m_idle_look_around_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_idle_look_around_01.max.fbx) | 1,7 |
| Beszéd | [m_gestic_talk_neutral_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_gestic_talk_neutral_01.max.fbx) | 6,0 |
| Beszéd, nyugodt | [m_gestic_talk_relaxed_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_gestic_talk_relaxed_01.max.fbx) | 5,5 |
| Séta | [m_walk_slow_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_xy/m_walk_slow_01.max.fbx) | 1,1 |
| Futás | `m_run_fast_01.max.fbx`, Gábor mappájából, lent | – |

Utána: `blender -b --factory-startup -P tools/convert_characters.py -- marci`, majd `npm run assets -- --webp marci`. A karbidlámpa nem fájl, a `src/world/characters/CarbideLamp.ts` építi fel. Az álarcos alak ugyanezekből a fájlokból készül, nem kell hozzá letölteni semmit: `blender -b --factory-startup -P tools/convert_characters.py -- masked`, majd `npm run assets -- --webp masked`.

**Rácz Gábor (Microsoft Rocketbox, MIT), 2. fejezet.** Ugyanúgy, mint Marci bácsi, egy mappába: `assets-src/models/gabor/`.

| Mi ez | Fájl | MB |
| --- | --- | --- |
| Alak | [Business_Male_07.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Professions/Business_Male_07/Export/Business_Male_07.fbx) | 0,5 |
| Textúra | [m018_head_color.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Professions/Business_Male_07/Textures/m018_head_color.tga) | 12,6 |
| Textúra | [m018_head_normal.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Professions/Business_Male_07/Textures/m018_head_normal.tga) | 12,6 |
| Textúra | [m018_body_color.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Professions/Business_Male_07/Textures/m018_body_color.tga) | 12,6 |
| Textúra | [m018_body_normal.tga](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Avatars/Professions/Business_Male_07/Textures/m018_body_normal.tga) | 12,6 |
| Állás | [m_idle_neutral_02.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_idle_neutral_02.max.fbx) | 2,9 |
| Állás, körülnéz | [m_idle_look_around_02.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_idle_look_around_02.max.fbx) | 1,6 |
| Beszéd | [m_gestic_talk_neutral_02.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_gestic_talk_neutral_02.max.fbx) | 7,2 |
| Beszéd, nyugodt | [m_gestic_talk_relaxed_02.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_static/m_gestic_talk_relaxed_02.max.fbx) | 4,8 |
| Séta | [m_walk_neutral_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_xy/m_walk_neutral_01.max.fbx) | 1,0 |
| Futás (Marci bácsié is) | [m_run_fast_01.max.fbx](https://github.com/microsoft/Microsoft-Rocketbox/blob/master/Assets/Animations/all_animations_max_motextr_xy/m_run_fast_01.max.fbx) | 0,8 |

A télikabátot és a kesztyűt a `tools/convert_characters.py` teszi rá.

**Tárgyak a 2. fejezethez (Sketchfab, CC Attribution).** Letöltéskor a **glTF** formátumot válaszd, és a ZIP tartalmát csomagold ki a megadott mappába. A letöltéshez be kell jelentkezni.

| Mappa | Mi ez | Forrás | Szerző | Megjegyzés |
| --- | --- | --- | --- | --- |
| `assets-src/models/snow_plow/` | Tolólapos kisteherautó | https://sketchfab.com/3d-models/1992-kumatsu-pickup-with-snowplow-cbc0270ba3454167aeb8f9d460942f5e | Andrew Duong | Az esetleges felirat lekerül róla; a forgó sárga fény saját készítés |

| Kész fájl neve | Mi ez | Javasolt forrás | Szerző | Licenc | Letöltve | Módosítás |
| --- | --- | --- | --- | --- | --- | --- |
| `dining_chair.glb` | Étkezőszék (3×) | https://polyhaven.com/a/painted_wooden_chair_02 | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `armchair.glb` | Fotel | https://polyhaven.com/a/ArmChair_01 | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `dining_table.glb` | Étkezőasztal, kb. 1,8 × 0,9 m | https://polyhaven.com/a/painted_wooden_table | Kirill Sannikov | CC0 | 2026.12.25 15:00 | |
| `fireplace.glb` | Kandalló | https://sketchfab.com/3d-models/fireplace-low-poly-d1473f5f384a411f979b99214de9f2a9 | MaX3Dd | CC Attribution | 2026.12.25 15:00 | |
| `firewood.glb` | Tűzifa | https://sketchfab.com/3d-models/firewood-lena-f70f030e552c4475844af2501e1a611a | think4you | CC Attribution | 2026.12.25 15:00 | Egyszerűsítve, 206 ezerről 12 ezer háromszögre |
| `plate.glb` | Tányér (3×) | https://sketchfab.com/3d-models/simple-food-plate-model-fcc930f44133449ea441f04252feae9c | Marco Zakaria | CC Attribution | 2026.12.25 17:58 | |
| `glass_cup.glb` | Pohár (3×) | https://sketchfab.com/3d-models/glass-cup-5924ddb59c894d37b74368ae56ae3501 | 𝖎𝖆𝖓\|𝖙𝖍𝖗𝖊𝖊𝕯 (Ian3dfab) | CC Attribution | 2026.12.25 17:59 | Egyszerűsítve, 42 ezerről 7 ezer háromszögre |
| `cutlery.glb` | Kés, villa, kanál (3×) | https://sketchfab.com/3d-models/cc0-cutlery-9b1020ffc76a4aa69cfb1ffc303a8e97 | plaggy | CC Attribution | 2026.12.25 18:01 | |
| `pot.glb` | Lábas merőkanállal | https://sketchfab.com/3d-models/soviet-saucepan-3975162b88ab4dea9b65af87a306f5bd | _GStep_ | CC Attribution | 2026.12.25 15:00 | Egyszerűsítve, 62 ezerről 13 ezer háromszögre |
| `radio.glb` | Régi rádió | https://sketchfab.com/3d-models/grundig-radio-fr-250-free-am-fm-sw-a8d7fe770fcf40ba8e257f5c73d2d55b | Gherson | CC Attribution | 2026.12.25 15:00 | |
| `wall_clock.glb` | Falióra | https://sketchfab.com/3d-models/vintage-wall-clock-634a04c45ef04bc68c5240ae265f8537 | Sousinho | CC Attribution | 2026.12.25 15:00 | |
| `dresser.glb` | Komód | https://sketchfab.com/3d-models/antique-dresser-0a46621504c24197b5653608f474f73b | Darren McNerney 3D | CC Attribution | 2026.12.25 15:00 | |
| `bed.glb` | Ágy | https://sketchfab.com/3d-models/old-bed-210be84bcb5449f5a9f66a923c8ae307 | donnichols | CC Attribution | 2026.12.25 15:00 | |
| `kitchen_cabinet.glb` | Konyhaszekrény | https://sketchfab.com/3d-models/vintage-cabinet-38f968825cf749ae8e485ca014a32be0 | thiezubu | CC Attribution | 2026.12.25 15:00 | |
| `stove.glb` | Tűzhely | https://sketchfab.com/3d-models/gas-stove-d4d525cc8418453dbd46eb3bff26cb6b | Stanz | CC Attribution | 2026.12.25 15:00 | |
| `pantry_shelf.glb` | Kamrapolc | https://polyhaven.com/a/Shelf_01 | Gabriel Radić | CC0 | 2026.12.25 15:00 | |
| `coat_rack.glb` | Fogas | https://sketchfab.com/3d-models/coat-hat-rack-b53aa4a6c9274284b0b35a229adcaae7 | KodaWowo | CC Attribution | 2026.12.25 15:00 | |
| `dani_bust.glb` | Dani arca (Imréé is ebből készül) | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_20 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.25 | Mellszoborrá vágva, leengedett karral, tömörített textúra |
| `dani_body.glb` | Dani teste belső nézethez | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_20 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.26 | Fej és kéz nélkül, a lába a játékban mozog, tömörített textúra |
| `winter_coat.glb` | Dani kabátja a fogason | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_20 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.26 | Dani pulóverének hálójából alakítva, saját szövettel |
| `antal_bust.glb` | Antal arca a fényképen | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_13 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.25 | Mellszoborrá vágva, leengedett karral, tömörített textúra |
| `marci.glb` | Marci bácsi (2. fejezet) | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_03 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.26 | Hat mozgással összeépítve, saját készítésű sapkával, sállal és csizmával, koptatott kabáttal, borostával, tömörített textúra |
| `masked.glb` | Az álarcos alak (3. fejezet) | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Adults/Male_Adult_03 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.27 | Marci bácsi fájljaiból: a test, a csontváz és három mozgás onnan való; a gázálarc, a tömlő, a szűrő, a csuklya, a viaszosvászon kabát és a csizma saját készítés, tömörített textúra |
| `gabor.glb` | Rácz Gábor (2. fejezet) | https://github.com/microsoft/Microsoft-Rocketbox/tree/master/Assets/Avatars/Professions/Business_Male_07 | Microsoft | [MIT](public/licenses/microsoft-rocketbox.txt) | 2026.12.26 | Hat mozgással és saját készítésű kiszállással összeépítve, saját készítésű hosszú kabáttal, kesztyűvel és sötét nadrággal, tömörített textúra |
| `snow_plow.glb` | Hókotró (2. fejezet) | https://sketchfab.com/3d-models/1992-kumatsu-pickup-with-snowplow-cbc0270ba3454167aeb8f9d460942f5e | Andrew Duong | CC BY 4.0 | 2026.12.26 | Feliratok és rendszám nélkül, narancsra festve, nyitható ajtóval, átlátszó havas ablakokkal, saját készítésű fülkebelsővel, világító lámpákkal és forgófénnyel, tömörített textúra |
| `interior_door.glb` | Belső ajtó | https://sketchfab.com/3d-models/door-wood-afed9756ba974d1395a336124ff326fd | DiggenDigga | CC Attribution | 2026.12.25 15:00 | Egyszerűsített kilincs, 1K WebP textúra, a nyílásra méretezve, animáció nélkül |
| `front_door.glb` | Bejárati ajtó | https://sketchfab.com/3d-models/wooden-front-door-game-ready-4k-f4d580b8b7ae4f5eb57812d00a4be4e0 | bralunit | CC Attribution | 2026.12.25 15:00 | 1K WebP textúra, világosabb festés, a nyílásra méretezve, a lap és a tok szétválasztva, a gomb és a tok díszléce a másik oldalra is lemásolva |
| `window.glb` | Ablak függönnyel | Saját készítés | | Saját | | Egyszerűsített háló, eredeti méretben, barna függöny |
| `lamp.glb` | Mennyezeti lámpa (5×) | https://sketchfab.com/3d-models/lamp-02-lowpoly-0f5519beb6644e5ea714055382c20d5f | chris_models | CC Attribution | 2026.12.25 | Tömörített textúra, szobánként méretezve, a zsinór hossza igazítva, az izzó és az ernyő belseje kapcsolható |
| `light_switch.glb` | Villanykapcsoló (6×) | https://sketchfab.com/3d-models/light-switch-v2-textured-88abadabd9414b01b4c1ba761f9b65cd | AMMediaGames | CC Attribution | 2026.12.25 | Egyszerűsített háló, 256 képpontos textúra, a billenő külön mozog |
| `shower_tray.glb` | Zuhanytálca | https://sketchfab.com/3d-models/shower-tray-90x90cm-3c6a1278fce94bd3b4948baeb8907e21 | Ivan.Ivanov | CC Attribution | 2026.12.26 | A padló alatti szifon nélkül, méretre igazítva |
| `shower_head.glb` | Zuhanyfej csővel | https://sketchfab.com/3d-models/shower-middlepoly-c1278c38a0d345219ad3e04ad2fe0007 | Zuckergelee | CC Attribution | 2026.12.26 | Egyszerűsített háló, méretre igazítva, tömörített textúra |
| `washbasin.glb` | Mosdó csappal | https://sketchfab.com/3d-models/sink-with-faucet-8e32e72b0de64d9bacc3453f68682d7d | Annelida | CC Attribution | 2026.12.26 | A folyó víz és az animáció nélkül, egyszerűsített háló, tömörített textúra |
| `toilet.glb` | WC tartállyal | https://sketchfab.com/3d-models/toilet-132a8ee2af3a40d39d270fbed3d3666c | HippoStance | CC Attribution | 2026.12.26 | Tömörített textúra, méretre igazítva |
| `bathroom_mirror.glb` | Keretes fali tükör | https://sketchfab.com/3d-models/mirror-237787f29d904c0fb685d76c928c612a | Difficult | CC Attribution | 2026.12.26 | Csak a kerete, a foltos üveget a játék teszi rá; átalakított anyag, tömörített textúra |
| `wall_lamp.glb` | Fali lámpa a tükör fölé | https://sketchfab.com/3d-models/lamp-4485b3c6d9ff4be69a9c70f1f9dbca8f | teanid | CC Attribution | 2026.12.26 | Falra fordítva, a két fénycső külön világít, tömörített textúra |
| `washing_machine.glb` | Régi mosógép | https://sketchfab.com/3d-models/washing-machine-a27aa928a6664473a0ebfbe2c7f72b23 | Zlat | CC Attribution | 2026.12.26 | A hátsó kábel nélkül, méretre igazítva, tömörített textúra |
| `toilet_paper_holder.glb` | WC-papír-tartó | https://sketchfab.com/3d-models/toilet-paper-holder-12mb-a725f835410b418ab6be823f29caf2a6 | Mehdi Shahsavan | CC Attribution | 2026.12.26 | Egyszerűsített háló, tömörített textúra |
| `toilet_paper_roll.glb` | WC-papír tekercs (10×) | https://sketchfab.com/3d-models/cc0-toilet-paper-roll-6d5284b842434413a17133f7bf259669 | plaggy | CC Attribution | 2026.12.26 | Tömörített textúra |
| `towel_rack.glb` | Törölközőtartó | https://sketchfab.com/3d-models/towel-rack-443cbd8613974aee94095d95d58650ef | Helindu | CC Attribution | 2026.12.26 | Egyszerűsített háló, 935 ezerről kb. 20 ezer háromszögre, tömörített textúra |
| `telephone.glb` | Tárcsás telefon | https://sketchfab.com/3d-models/phone-vef-ta-68-c848036e1d5f455797476659dfd12b06 | RomanSTRN | CC Attribution | 2026.12.26 | A tárcsa közepéről a címer és hátulról a vezeték eltávolítva, egyszerűsített háló, tömörített textúra |
| `thermos.glb` | Termosz (2. fejezet) | https://sketchfab.com/3d-models/thermos-58913c76400144b7a72beb38502dc410 | Konstsntin | CC Attribution | 2026.12.26 | Tömörített textúra |
| `mug.glb` | Zománcos bögre (2. fejezet) | https://sketchfab.com/3d-models/soviet-enamel-mug-15418a900807467495ea46f574effd20 | Rusty-exe | CC Attribution | 2026.12.26 | Szénporos ujjnyomok az oldalán, méretre igazítva, tömörített textúra |
| `sewing_machine.glb` | Lábhajtós varrógép (3. fejezet) | https://sketchfab.com/3d-models/singer-15-old-sewing-machine-65e18a7f558c42b28cf090858071b744 | Pepego | CC Attribution | 2026.12.28 | Egyszerűsített háló, méretre igazítva, tömörített textúra |
| `dress_form.glb` | Próbababa (3. fejezet) | https://sketchfab.com/3d-models/1900-dress-form-6353b94707ae4e799509364efb4480c1 | Aleksei Moskvin | CC Attribution | 2026.12.28 | Méretre igazítva, tömörített textúra |
| `rocking_horse.glb` | Hintaló (3. fejezet) | https://sketchfab.com/3d-models/wooden-horse-ccd90cdce8da45ba852b8b2d03caeee5 | AlexanderKorn | CC Attribution | 2026.12.28 | Méretre igazítva, tömörített textúra |
| `gramophone.glb` | Tölcséres gramofon (3. fejezet) | https://sketchfab.com/3d-models/old-gramophone-0da7d387a5f6460c9dfc0a6700b103ec | gorzi | CC Attribution | 2026.12.28 | Méretre igazítva, tömörített textúra |
| `oil_lamp.glb` | Petróleumlámpa (3. fejezet) | https://sketchfab.com/3d-models/oil-lamp-9fe00ca9f0684de382ba6c55d7718dbd | sara El-sisi | CC Attribution | 2026.12.28 | Méretre igazítva, tömörített textúra |
| `wicker_basket.glb` | Fonott kosár (3. fejezet) | https://sketchfab.com/3d-models/wicker-basket-03-368da99e678e4f3a993540be3c7ed94e | 3dAssetsForGames | CC Attribution | 2026.12.28 | Méretre igazítva, tömörített textúra |
| `bicycle.glb` | Régi kerékpár (3. fejezet) | https://sketchfab.com/3d-models/grandpas-old-bicycle-10c188255cbe43f4b85d868589f4ec9d | CG Asset Library | CC Attribution | 2026.12.28 | A beszkennelt talaj és betontömb levágva, új küllők, egyszerűsített háló, méretre igazítva, tömörített textúra |
| `tape_recorder.glb` | Orsós magnó (4. fejezet) | https://sketchfab.com/3d-models/reel-to-reel-tape-recorder-160ba370260b4f2b87effeaa0765f705 | YJ_ | CC Attribution | 2026.12.29 | Márkanevek nélkül, külön forgó tekercsekkel, tömörített textúra |
| `mine_cart.glb` | Csille (4. fejezet) | https://sketchfab.com/3d-models/wagon-coal-mine-fe3feca2ef8d41c8b57e0f7949508621 | Yann Marzack | CC Attribution | 2026.12.29 | Tömörített textúra |
| `mine_door.glb` | Fém bejárati ajtó (4. fejezet) | https://sketchfab.com/3d-models/door-metal-old-16mb-1c36204469bc45aa936fd39ec006d6b8 | adventurer (Mehdi Shahsavan) | CC Attribution | 2027.01.02 | Csak a csukott ajtó, 1K WebP textúra, a nyílásokra méretezve; a retesz saját elem |
| `desk_office.glb` | Irodai íróasztal (4. fejezet) | https://polyhaven.com/a/metal_office_desk | Ulan Cabanilla | CC0 | 2026.12.29 | Tömörített textúra |
| `office_chair.glb` | Irodai szék (4. fejezet) | https://sketchfab.com/3d-models/old-computer-chair-a311529b1ec349c48f789bf4e1f99e89 | Slava Izvekov (Guantanamera) | CC Attribution | 2026.12.29 | Méretre igazítva, tömörített textúra |

Az FBX fájlokat Blenderben kell `.glb`-re alakítani.

## Textúrák és HDRI, ha a sajátokat cserélnéd

A játék ezek nélkül is teljes: a felületek saját készítésűek, a tükröződés pedig a kész jelenetből készül, HDRI nélkül.

| Mappa | Mi kell | Forrás | Licenc |
| --- | --- | --- | --- |
| `assets-src/textures` | Fapadló, vakolat, csempe, hó, ajtófa | https://ambientcg.com, https://polyhaven.com | CC0 |
| `assets-src/hdri` | Éjszakai ég, meleg belső tér | https://polyhaven.com | CC0 |

## Még gyűjthető modellek a padlásra (nem kötelező)

Formátum: glTF, a ZIP kicsomagolva az `assets-src/models/<név>/` mappába. Forrás: Poly Haven (CC0) vagy Sketchfab (CC0 vagy CC BY). Kerülendő: NC és ND jelölés, 100 ezer háromszög fölötti modell. Legyen kopott, 1900–1960 közötti darab.

| Mappa | Mi ez, keresőszó | Hol állna |
| --- | --- | --- |
| `pram` | Régi babakocsi (vintage baby carriage, pram) | Az északi eresznél |
