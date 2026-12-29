# A harmadik teríték: fejlesztési specifikáció, 1. fejezet

Verzió: 1.0 · 2026-12-25 · Célfelhasználás: fejlesztés Claude Code-dal

## 0. Hogyan használd

A projekt váza és az **M0 mérföldkő már kész**, a történeti logika (M2 egy része) is. A pontos állapotot a `README.md` írja le.

1. `npm install`, majd `npm run dev`.
2. Indítsd el a mappában a Claude Code-ot ezzel:

   > Olvasd el a CLAUDE.md, a README.md és a docs/SPEC.md fájlt. Az M0 kész. Valósítsd meg kizárólag az M1 mérföldkövet. Az elfogadási feltételeket futtatással igazold, utána állj meg.

3. Mérföldkövenként haladj (13. fejezet). A következőt csak akkor kérd, ha az előzőt kipróbáltad.

Jelölések: **KELL** = kötelező, **JÓ LENNE** = elhagyható, **KÉSŐBB** = nem az 1. fejezet része.

---

## 1. Cél és terjedelem

Egy önállóan végigjátszható, 15–20 perces fejezet asztali böngészőre. Azt kell eldöntenie, hogy a játék hangulata működik-e.

**A fejezet íve:** a prológusban Dani autója elakad a falu határában (8.0). Innen a havas utcán a kapuig gyalogol, meglátja a befelé tartó lábnyomokat, belép az üres házba, átvizsgálja, meghallja a három koppanást, végül az ablakban felismeri a saját arcát az ismeretlen férfiéban.

**Benne van**

- Előkert és udvar, a ház teljes földszintje
- Belső nézetes mozgás, tárgyvizsgálat, nyomozónapló
- Fotóillesztés egy betanító feladattal
- Térbeli hang, a koppanás-jelenet, a záró tükörjelenet
- Főmenü, beállítások, mentés, feliratok

**Nincs benne**

- Mozgó karakter, ellenfél, bujkálás, játékos halála
- Pince, padlás és dolgozószoba (zárt ajtók)
- Elmélettábla, kopogás mint játékosi művelet, lámpa mint mechanika
- Mobil, érintés, kontroller, többnyelvűség

**Nem cél, és hibának számít:** hirtelen ijesztés, küldetésnyíl, folyamatosan látható célszöveg, harsány zene.

---

## 2. Technológia

A verziók 2026-12-25-én, együtt telepítve ellenőrzöttek.

| Csomag | Verzió | Mire |
| --- | --- | --- |
| three | `~0.187.0` | Megjelenítés (WebGLRenderer) |
| @types/three | `~0.187.0` | Típusok |
| postprocessing | `6.39.6` | Bloom, élsimítás, tónusleképezés |
| n8ao | `2.1.2` | Környezeti takarás |
| three-mesh-bvh | `0.10.1` | Ütközés és gyors raycast |
| vite | `^8.4.6` | Fejlesztői szerver, build |
| typescript | `^7.1.2` | Szigorú mód |
| vitest | `^5.1.2` | Logikai tesztek |
| @playwright/test | `^1.66.1` | Végigjátszási teszt |
| @gltf-transform/cli | `^4.5.1` | Assetek tömörítése |

Node.js: 22.12 vagy újabb.

**Verziócsapdák**

- **Ne frissítsd a three-t 0.188-ra.** A `postprocessing` 6.39.6 a `three < 0.188.0` tartományt támogatja.
- `PCFSoftShadowMap` helyett `PCFShadowMap` kell. A régi már csak figyelmeztetést ad.
- `THREE.Clock` helyett `THREE.Timer`. A `Clock` elavult.
- HDR-hez `HDRLoader`-t használj, ne az `RGBELoader`-t.
- Az `n8ao` nem ad típusokat. Kell hozzá a 9.2-ben lévő `n8ao.d.ts`.

**Döntések**

- **WebGL, nem WebGPU:** az effektcsomagok erre készültek.
- **Nincs fizikai motor:** kapszula–BVH ütközés elég. A felborult szék statikus.
- **Nincs UI-keretrendszer:** a felület HTML/CSS a vászon fölött.

---

## 3. Felépítés

**Alapelv:** a történet logikája nem ismeri a Three.js-t. Így böngésző nélkül tesztelhető, és a későbbi fejezetek is erre épülhetnek.

```text
src/
  main.ts                 indítás
  core/                   Game, EventBus, Input, Settings, Save, Assets
  story/                  TISZTA LOGIKA, three import TILOS
    types.ts  StoryMachine.ts  ClueLog.ts
    chapter1/ clues.ts  beats.ts  texts.hu.ts
  world/                  House, Yard, Footprints, Door, Lighting, Snow
  player/                 PlayerController, CapsuleCollider, HeadBob
  interact/               Interactor, Inspector, alignScore, PhotoAlign
  audio/                  AudioEngine, Occlusion, soundbank.ts
  render/                 pipeline.ts, quality.ts
  sequences/              KnockSequence, ReflectionSequence, Intro
  ui/                     Hud, Subtitles, Notebook, Menu, styles.css
  debug/                  DebugApi, DebugPanel
public/
  models/ textures/ audio/ basis/
tools/                    bake_lightmaps.py, optimize-assets.mjs
tests/                    unit/  e2e/
ASSETS.md                 minden asset forrása és licence
```

**Adatfolyam:** a játékvilág eseményt küld (`clue:found`, `zone:enter`), a `StoryMachine` eldönti, mi következik, és parancsot ad ki (`playSequence`, `say`, `setRadio`), amelyet a világ végrehajt.

A típusok a `src/story/types.ts`, a logika a `src/story/StoryMachine.ts` fájlban van, tesztekkel. A `reduceStory(state, event)` tiszta függvény: új állapotot és parancslistát ad vissza. Új játéknál és betöltés után egyszer a `resumeStory(state)` parancsait is végre kell hajtani.

A világ kötelező eseményei: `clue:found`, `zone:enter` és `zone:leave` (`house`, `livingWindow`), `sequence:done`, `ui:blocking` (tárgyvizsgálat és illesztés nyitása, zárása), valamint `tick`. Szünetben és nyitott napló mellett nincs `tick`.

---

## 4. A ház

Mértékegység: méter, 1 egység = 1 m. Az origó a ház **északnyugati** sarka. X kelet felé, Z dél felé, Y felfelé nő.
Külméret 12,0 × 9,0 m, belmagasság 2,75 m, külső fal 0,40 m, belső fal 0,12 m. A koordináták faltengelyre értendők.

```text
 z=0  +--------+-----+--[É]-------+---------+
      |DOLGOZÓ |KAMRA|   KONYHA   | FÜRDŐ   |
      |(zárva) |     K            A         |
 z=3  +---Z----+-----+            |         |
      |              |            |         |
 z=4  |              +--A--+------+---------+
      |  NAPPALI-    |     |                |
      |  ÉTKEZŐ      A ELŐ-A     HÁLÓ       |
      |              |SZOBA|                |
 z=9  +---[abl]------+-[B]-+------[abl]-----+
     x=0     x=3    x=5   x=7    x=9      x=12

 A = nyitható ajtó   Z = zárt ajtó   K = kamraajtó
 B = bejárat         É = hátsó ajtó (belülről zárva)
```

| Helyiség | X | Z | Bejárható |
| --- | --- | --- | --- |
| Nappali-étkező | 0–5 | 3–9 | igen |
| Előszoba | 5–7 | 4–9 | igen |
| Konyha | 5–9 | 0–4 | igen |
| Kamra | 3–5 | 0–3 | igen |
| Háló | 7–12 | 4–9 | igen |
| Dolgozószoba | 0–3 | 0–3 | nem |
| Fürdő | 9–12 | 0–4 | igen |

A konyha nyugati fala z=3 és z=4 között a nappalival közös, ott nincs átjáró.

| Nyílás | Közép (x, z) | Állapot |
| --- | --- | --- |
| Bejárat | 6,0; 9,0 | nyitható, belépés után becsukódik |
| Előszoba–nappali | 5,0; 6,5 | résnyire nyitva, fény szűrődik ki |
| Előszoba–konyha | 6,0; 4,0 | nyitható |
| Előszoba–háló | 7,0; 6,5 | nyitható |
| Konyha–kamra | 5,0; 1,5 | nyitható |
| Hátsó ajtó | 7,0; 0,0 | belülről reteszelve |
| Dolgozószoba | 1,5; 3,0 | zárva |
| Konyha–fürdő | 9,0; 2,0 | nyitható |
| Nappali ablak | 2,5; 9,0 | 2,0 × 1,4 m, mellvéd 0,75 m; **záró jelenet** |
| Háló ablak | 9,5; 9,0 | 2,0 × 1,4 m, mellvéd 0,75 m |

Ajtólap: 0,90 × 2,05 m. Bejárat: 1,00 × 2,10 m.

A ház lábazaton áll: a padló a 0, a hó felszíne −0,34 m. A bejárathoz egyetlen, 2,6 m széles lépcső vezet, a teteje −0,17 m. A hátsó ajtónál nincs lépcső.

### Fontos tárgyak helye

| Tárgy | Hely (x, y, z) | Megjegyzés |
| --- | --- | --- |
| Kandalló | 0,3; 0; 6,8 | nyugati fal, ég |
| Étkezőasztal | 2,6; 0; 5,0 | kb. 1,8 × 0,9 m |
| Antal széke | 1,2; 0; 5,3 | háttal fekve, az asztalfőtől eldőlve |
| Fénykép | 1,55; 0,01; 5,75 | képpel lefelé, a szék mellett |
| Dani széke, érintetlen teríték | 2,6; 0; 4,2 | |
| Harmadik szék, megkezdett tányér | 2,6; 0; 5,8 | az asztal déli oldalán |
| Rádió | 4,6; 0,9; 3,5 | komódon |
| Családi fénykép | 4,93; 1,55; 8,0 | keleti falon, keretben |
| Üres kulcsszög, „PINCE” felirat | 4,85; 1,5; 0,6 | kamra |
| Pinceajtó | 4,0; 0; 0,1 | kamra északi fala, zárva |
| Fogas | 6,85; 1,7; 5,2 | előszoba |
| Szekrény, éjjeliszekrény | 8,9; 0; 4,36 és 10,46; 0; 4,28 | háló, északi fal |
| Komód, fotel | 11,7; 0; 7,35 és 7,62; 0; 8,2 | háló |
| Mosdó, tükör, fali lámpa | 11,6; 0; 2,0 | fürdő, keleti fal, egymás fölött |
| WC, zuhanyzó | 11,5; 0; 0,8 és 11,35; 0; 3,49 | fürdő |
| Mosógép, WC-papír-tartó, törölközőtartó | 10,4; 0; 0,65, 10,98; 0,74; 0,27 és 11,76; 1,3; 2,63 | fürdő: északi fal, a WC mellett, a mosdó mellett |
| Csempés válaszfal | x 10,9–11,8; z 2,94–3,04; magasság 1,95 m | a mosdó és a zuhanyzó között |
| **Koppanás hangforrása** | 4,0; −1,8; 1,5 | padló alatt, a kamránál |

### Berendezés

A helyek és méretek a `src/config.ts` `DECOR` részében vannak.

| Helyiség | Mi van benne |
| --- | --- |
| Nappali-étkező | Könyvespolc, festmények, családi képek, fali szőttes, szobanövények, gyertyatartók a kandallón |
| Előszoba | Fényképek, rongyszőnyeg, növény |
| Konyha | Két tányéros falipolc, hímzett falvédő, kis asztal, paprikafüzér, kenyér, kanna |
| Kamra | Rúdon kolbász, sonka, szalonna; a polcon liszt, cukor, konzerv, tészta, befőtt; ládák |
| Fürdő | Világos, rusztikus falicsempe 2,1 m-ig, zöld zárósorral, fölötte vakolat. Zuhanytálca, zuhanyoszlop, félmagas csempés fal, mosdó, vak tükör, WC, régi mosógép nyitott ajtóval, fölötte villanybojler. A nyitott ajtó mögött polc törölközőkkel, WC-papírral és tisztálkodószerekkel. Radiátor száradó törölközővel, szennyeskosár, szőnyeg, három növény. A tükör fölötti lámpát az ajtó melletti kapcsoló kapcsolja |
| Háló | Karácsonyfa égősorral és régi díszekkel (mindig ég), könyvespolc, szarvasos fali szőnyeg, fekete-fehér fényképek, virágos pad |

A falon lévő fényképeken Antal, a felesége és Anna látható. Dani felnőtt arca nem lehet a falon, mert az Imréé is (8.2). A képek nem tartalmaznak szöveget.

A fürdő tükre ugyanezért **vak**: foltos, és csak egy elmosódott, arctalan alak látszik benne.

### Udvar

- Udvar: x −9…21, z −8…27, körben havas léckerítés. Kapu: (6,0; 27,0). Játékos kezdőhelye a falu szélén, a járdán: (−26; 28,6), kelet felé, a kapu irányába néz.
- A játékos a házat körbe tudja járni. Ez bizonyíték: máshol nincs lábnyom.
- Az udvar tárgyai: féltetős melléképület fásszínnel a nyugati kerítésnél (a háztól nyugatra, zárva), havas pad, kerekes kút, favágó tuskó, madáretető, gyümölcsfák és fenyők. Csak látvány és akadály, nem lehet őket megnézni; lábnyom nem vezet hozzájuk. Az ösvény két oldalán 1,5 m szabad.
- A kapu előtt kelet–nyugati utca: letaposott járda, túrás, keréknyomos úttest. Dani kb. 30 métert gyalogol rajta a kapuig. Bejárható: x −30…25, z 27…36; a két végét hófúvás, a túloldalát túrás zárja. Elhagyni nem lehet.
- Az utca két oldalán szomszéd házak világító ablakokkal és füstölő kéményekkel, sárga közvilágítás, csupasz fák és havas fenyők. Csak látvány: a házakba nem lehet bemenni, ember nem látszik.
- Enyhe köd: a kapuból a nagyapa háza még látszik, az utca vége már nem.

---

## 5. Történeti lépések

| Lépés | Belépési feltétel | Mi történik |
| --- | --- | --- |
| `intro` | Új játék | A prológus (8.0), majd képváltás az utcára, a falu szélére |
| `approach` | Intro vége | Hóesés, szél; a ház hangjai kint nem hallatszanak. A `footprints` itt gyűjthető |
| `explore` | Belépés a házba | Ajtó becsukódik, bent meleg fény, rádió, tűz |
| `rumble` | Legalább 4 nyom, köztük `table` | 8 mp várakozás, majd mély döndülés a padló alól, poharak megcsördülnek |
| `knock` | `rumble` után legalább 40 mp, **és** `photo`, `backDoor`, `familyPhoto` megvan, **és** összesen legalább 7 nyom | A koppanás-jelenet (8.1) |
| `aftermath` | Koppanás vége | A rádió néma. A nappali ablaka halványan felfénylik, a tűz visszatükröződik. 2,5 mp után megreccsen a jég az ablakon, és egy sötét alak látszik benne (8.2) |
| `reflection` | Dani már szóvá tette az alakot, a játékos 1,5 m-en belül van a nappali ablakánál, a fénykép nála van | A záró jelenet (8.2) |
| `end` | Jelenet vége | Fejezetcím, vissza a menübe |

**Szabályok**

- A `rumble` és a `knock` nem indulhat, amíg a játékos tárgyat vizsgál, naplót olvas vagy fotót illeszt. Megvárja a bezárást, majd még 3 mp-et.
- Az eseményeket a játékos a ház bármely pontján átélheti. Az udvaron nem hallaná őket, ezért a `rumble` és a `knock` megvárja, amíg bemegy.
- Mentés minden lépésváltáskor és minden új nyomnál. Ha a játékos jelenet közben lép ki, betöltéskor az a jelenet elölről indul; befejezett jelenet nem ismétlődik.
- Ha mind a négy kötelező nyom megvan, de 5 percig nem gyűlik össze a 7, a `knock` akkor is elindul.

**Elakadás elleni segítség** (célszöveg helyett a világ jelez)

| Ha ennyi ideje nincs új nyom | Jelzés |
| --- | --- |
| 90 mp | Dani egy mondata a legközelebbi hiányzó nyomról |
| 180 mp | Finom hang a hiányzó kötelező nyom helyéről (ajtó nyikorgása, keret koccanása) |
| 300 mp | A naplóban aláhúzott kérdés jelenik meg |

---

## 6. Nyomok és szövegek

A szövegek véglegesek, a `texts.hu.ts` fájlba kerülnek. Dani belső mondatokban beszél: kimondja, mit lát, és mire következtet belőle. A `<br>` (a kódban sortörés) új feliratot kezd, egy felirat legfeljebb 125 karakter. Új nyomnál a korábbi nyom még ki nem írt felirata elmarad. Amíg felirat látszik, és utána 1,5 mp-ig nem indul jelenet.

| Id | Hol | Kötelező | Dani mondata | Naplóbejegyzés |
| --- | --- | --- | --- | --- |
| `footprints` | Kerti út | nem | „Friss nyomok, a kaputól egyenesen az ajtóig. Valaki nemrég érkezett.<br>De visszafelé egy sem vezet. Aki bement, annak még bent kell lennie.” | Egyetlen friss lábnyomsor vezet a kaputól a házig. Kifelé egy sem. Aki jött, nem ment el, legalábbis nem erre. |
| `table` | Asztal | **igen** | „A halászlé még gőzölög. Most tették le a merőkanalat.<br>Papa megterített, kitálalt, aztán felállt az asztaltól. De hová ment?” | A halászlé még forró volt, amikor megjöttem. Legfeljebb fél órája tálalták ki. |
| `thirdPlate` | Harmadik tányér | nem | „Három teríték. Papa egyedül él, és legfeljebb engem várhatott.<br>A harmadik tányérból már ettek. Valaki itt ült, mielőtt megjöttem.” | Három teríték volt az asztalon, és a harmadikból már ettek. Papának vendége volt, mielőtt megjöttem. |
| `chair` | Felborult szék | nem | „Ez Papa széke, mindig ezen ült.<br>Feldőlve hagyta? Ő, aki a morzsát is felszedte az abroszról?” | Papa széke feldőlve feküdt, de semmi más nem tört el. Hirtelen ugrott fel, vagy dulakodtak? |
| `photo` | Padló | **igen** | „Ez Papa, fiatalon, bányászruhában. De ki ez mellette?<br>Sosem mesélt róla.” | Fénykép a szék mellől: Papa fiatalon, mellette egy ismeretlen férfi. A hátulján: „1986. XII. 24. Ő a harmadik.” |
| `coat` | Fogas | nem | „Üres a fogas. Elvitte a kabátját, és a csizmája sincs itt.<br>Volt ideje felöltözni. Tehát tudta, hogy elmegy.” | Papa kabátja és csizmája nincs a helyén. Felöltözve ment el, de nem tudom, merre. |
| `backDoor` | Hátsó ajtó | **igen** | „Belülről van bereteszelve. Ha itt ment volna ki, a retesz most nyitva lenne.” | A hátsó ajtó belülről volt bereteszelve. Azon az ajtón nem ment ki senki. |
| `cellarHook` | Kamra | nem | „A pincekulcs gyerekkorom óta ezen a szögön lógott.<br>Most nincs itt, a pinceajtó pedig zárva.” | A pinceajtó zárva, a kulcs eltűnt a szögről. Valaki elvitte, vagy Papánál van. |
| `familyPhoto` | Nappali fala | **igen** | „Ezerszer láttam ezt a képet, de ezt sosem vettem észre.<br>Hárman voltak a családban, az asztalon mégis négy teríték van. A negyedikhez senki nem ült le.” | Az 1994-es karácsonyi képen is van egy üres teríték. Papa már akkor is várt valakit, aki nem jött el. |
| `yardSnow` | A ház mögött | nem | „Itt senki nem járt. A ház mögött végig érintetlen a hó.<br>Akkor Papa sem elöl, sem hátul nem mehetett ki. De bent sincs.” | A ház körül érintetlen a hó. Aki bement, nem jött ki, és mégsincs bent. |

**A fénykép**

- Előlap: két bányász egy lámpakamra előtt, mögöttük fali óra (13:30) és bilétatábla. A 317-es kampó üres.
- Hátlap, idegen kézírással: „1986. XII. 24. Ő a harmadik.”
- A játékos a vizsgálat során KELL, hogy megfordítsa. A nyom csak a hátlap elolvasása után számít megtaláltnak.

**Antal üzenete (SMS a prológusban)**

> „Dani, én vagyok az. Papa. Gyere fel idén karácsonykor, jó? Tudom, hogy rég beszéltünk, és ebben én is hibás vagyok. Valamit oda kell adnom. Régen oda kellett volna, csak nem volt hozzá bátorságom. Halászlé lesz. … Vigyázz az úton.”

**Segítő mondatok**

| Hiányzó nyom | Mondat |
| --- | --- |
| `table` | „Az asztal meg van terítve. Meg kellene néznem közelebbről.” |
| `photo` | „Valami van a földön, a feldőlt szék mellett.” |
| `backDoor` | „Hátul is van egy ajtó, a konyhán át. Lehet, hogy arra ment ki.” |
| `familyPhoto` | „Az a régi kép a nappali falán… mintha pont innen, ebből a szobából készült volna.” |

---

## 7. Játékmechanika

### 7.1 Mozgás

| Paraméter | Érték |
| --- | --- |
| Szemmagasság | 1,70 m (guggolva 1,05 m) |
| Séta | 1,9 m/s |
| Gyors séta | 2,9 m/s |
| Lépéshossz | séta 0,85 m, gyors séta 1,1 m (2,2 és 2,6 lépés másodpercenként); ezt követi a lépéshang, a fejmozgás és Dani lábnyoma |
| Gyorsulás / lassulás | 10 / 12 m/s² |
| Kapszula | sugár 0,28 m, magasság 1,78 m |
| Lépcsőzés | legfeljebb 0,25 m |
| Látószög | vízszintes 90°, állítható 75–105° |
| Fejmozgás | 1,5 cm, kikapcsolható |

A kamera `fov` értéke függőleges, ezért a vízszintes beállításból a képarány alapján kell átszámolni, és átméretezéskor frissíteni.

### 7.2 Irányítás

| Gomb | Művelet |
| --- | --- |
| W A S D | Mozgás |
| Egér | Nézelődés |
| E vagy bal gomb | Megnéz, kinyit |
| Bal gomb húzva | Vizsgált tárgy forgatása |
| F | Fénykép elővétele, eltevése |
| Tab | Nyomozónapló |
| Shift / C | Gyors séta / guggolás |
| Esc | Szünet, visszalépés |

- A képernyő jobb alsó szélén játék közben mindig látszik a gombsúgó. Az adott helyzetben használható összes gombot mutatja, és csak azokat; az E mellett az áll, amit épp tenne. Szünetben a menü váltja fel. A logikája a `src/ui/keyHints.ts`-ben van.
- A billentyűket `KeyboardEvent.code` alapján kezeld, hogy a magyar kiosztás ne számítson.
- Az egérzárat csak felhasználói kattintásra kérd. Ha a zár megszűnik, a játék **mindig** álljon szünetre.

### 7.3 Interakció

- Sugár a képernyő közepéből, 2,0 m-ig. Csak az `interactive` réteget nézi, de a falak takarnak.
- Jelzés: 4 px-es pont, amely célzáskor gyűrűvé nyílik, mellette egy szó („Megnéz”, „Kinyit”). Körvonalas kiemelés nincs.
- Minden interaktív tárgy láthatatlan, legalább 12 cm-es célfelületet kap.

### 7.4 Tárgyvizsgálat

A tárgy 0,35 m-re kerül a kamera elé, a háttér elhomályosul és 60%-ra sötétül. Húzással forog, görgővel 0,8–2,0× közelít. A bezárás visszateszi az eredeti helyére, kivéve a fényképet, amely Daninál marad.

### 7.5 Fotóillesztés

Ez a játék fő mechanikája. Itt egy könnyű változata tanítja meg.

1. A játékos leemeli a keretes családi képet. A kép félig áttetszően a látómezőbe kerül.
2. Meg kell találnia a helyet, ahonnan a kép készült: kamera (4,4; 1,55; 8,3), célpont (2,6; 0,8; 5,0).
3. A közeledést hang és élesedés jelzi, számok és nyilak nem.
4. Ha a feltételek 0,6 mp-ig teljesülnek, a kép 0,8 mp alatt pontosan ráugrik a térre, és 6 mp-re látszik a múlt.

| Feltétel | Tűrés |
| --- | --- |
| Vízszintes távolság | 0,35 m |
| Nézésirány eltérése | 6° |

Mivel a kép saját látószöggel készült, illesztéskor a kamera látószöge 0,8 mp alatt a kép látószögére (függőleges 45°) vált, utána vissza.

**Mit mutat a múlt:** 1994-es karácsonyfa, három családi teríték, és egy negyedik, üres. Kivitelezés: a nappali második tárgykészlete (`past1994` csoport) jelenik meg, a jelené eltűnik, a kép szemcsés és melegebb tónusú.

**A családi kép textúrája ebből a jelenetből készül** kamerarendereléssel, ezért a kettő mindig pontosan egyezik. Eszköz: `?debug=1` módban a `renderFamilyPhoto()` hívás PNG-t ment.

```ts
export interface AlignTarget {
  position: { x: number; z: number };
  yaw: number; pitch: number;          // radián
  posTolerance: number;                // 0.35
  angleTolerance: number;              // 6 fok radiánban
}
export declare function alignScore(cam: { x: number; z: number; yaw: number; pitch: number },
                           t: AlignTarget): { score: number; aligned: boolean };
// score: 0..1, a hang és az élesség ebből számol. Tiszta függvény, egységteszttel.
```

### 7.6 Nyomozónapló

Kockás füzet, kézírásos betűtípussal. Bal oldalon a nyomok a megtalálás sorrendjében, jobb oldalon a nyitott kérdések:

- „Hová tűnt Papa, ha egyik ajtón sem ment ki senki?” (`backDoor` vagy `yardSnow` után)
- „Kinek terített Papa harmadiknak, és ki evett belőle?” (`thirdPlate` vagy `familyPhoto` után)
- „Ki a férfi a képen, és mit jelent, hogy ő a harmadik?” (`photo` után)
- „Ki kopogott a padló alól?” (`knock` után)

Ami nem fér ki, a következő oldalpárra kerül. Alul látszik az oldalszám és a két gomb: A és D, a nyilak vagy a görgő lapoz. A legfrissebb nyomnál nyílik ki, elakadásnál a segítő mondatnál.

A napló megnyitása megállítja az időt.

---

## 8. Kulcsjelenetek

### 8.0 Prológus: az elakadt autó

Külön helyszín, a végén képváltás visz az utcára. Az `intro` lépés alatt zajlik; félbehagyva elölről indul.

| Szakasz | Mi történik | Irányítás |
| --- | --- | --- |
| Út, kb. 40 mp | Havas erdei út belső nézetből, az utastérből. Hóesés, ablaktörlő, csak a fényszóró világít. A kormány melletti telefonon 16:55 és „Nincs térerő” | Az autó magától megy, körülnézni lehet. Feliratok mutatják be Danit, az időpontot és az úticélt |
| Elakadás | A falu első lámpái előtt az autó hófúvásba fut | W és S: próbálkozás, a kerék kipörög, az autó billeg. Három próba után Dani feladja |
| Kiszállás | Rövid sötétítés, Dani az autó mellett áll. A vészvillogó villog | E: „Kiszáll”, utána szabad mozgás |
| Elakadásjelző | A csomagtartóból előveszi, az autó mögött leteszi | E: „Elővesz”, „Letesz” |
| SMS | Csippanás, egy vonalnyi térerő. Dani előveszi a telefont, a kijelzőn Antal üzenete olvasható; a térerő eltűnik | E: elteszi |
| Gyalog | A falu felé indulva, Dani gondolatai után elsötétül a kép, megjelenik a játék címe, és az utcán folytatódik a játék | szabad mozgás |

- Aki már végigjátszotta, az autóban E-vel átugorhatja („Átugrás”).
- A bemutató mondatok (`prologue.*`): dátum és időpont; Dani neve és foglalkozása; az úticél; karácsonykor nem szokott jönni; most sem szólt. Az SMS ezért véletlen egybeesés, ezt Dani ki is mondja.
- Az autó oldalsó és hátsó ablakai havasak, jegesek, de ki lehet látni rajtuk.
- A helységnévtáblát hó takarja, a falunak nincs neve.
- Ha a játékos az elakadásjelző nélkül indul el, az SMS akkor is megérkezik.

### 8.1 Három koppanás

A fejezet csúcspontja. **A csend fontosabb, mint a hang.**

| Idő | Esemény |
| --- | --- |
| 0,0 mp | A rádió recsegni kezd |
| 2,5 mp | A rádió elhallgat. A tűz és a szél 4 mp alatt 30%-ra halkul |
| 7,0 mp | Teljes csend, csak Dani lélegzete |
| 9,0 mp | **Kopp. Kopp. Kopp.** Fém a fémen, 0,9 mp-enként, a padló alól |
| 14,5 mp | Ugyanez másodszor, **erősebben** |
| 17,0 mp | Por hullik a kamra mennyezetéről, ha a játékos ott van |
| 19,0 mp | Dani: „…Papa?” |
| 22,0 mp | A környezeti hangok 8 mp alatt visszatérnek. A rádió néma marad |

- Minden ütés a ház szerkezetén át is dübörög, ugyanabból a forrásból, de messzebbre hallatszik. A kép megrándul, a poharak csörögnek, az égő lámpák egy pillanatra elhalványulnak. Kikapcsolt fejmozgásnál nincs rándulás, csökkentett villódzásnál nincs elhalványulás.
- A játékos végig szabadon mozoghat. A kamerát nem vesszük el.
- A hang térbeli, a forrása rögzített, így követhető a kamráig. Ott a pinceajtó zárva.
- A ritmus kötött: három ütés, szünet, három ütés. A 4. fejezetben ez jelentést kap.

### 8.2 Az arc az ablakban

**Felvezetés.** Dani a saját tükörképét idegennek nézi. A koppanás után a jég megreccsen a nappali ablakán (a hang térbeli, 25 mp-enként ismétlődik), és az üvegben egy sötét férfialak látszik, mintha kint állna. Aki a nappaliból nézi: „Valaki áll az ablaknál. Kintről néz befelé.” Az alak közelről pontosan Dani tükörképe.

1. Az ablakhoz lépve Dani magától előveszi a fényképet, hogy összevesse az alakkal: „Ő az. A férfi a képről.” Az irányítás 1 mp alatt finoman átkerül a jelenethez.
2. A kamera az ablaküveg elé áll: (2,95; 1,62; 8,2), dél felé. Középen (x = 2,5) az ablak osztóléce takarná az arcot. Közben a jégvirág elhalványul.
3. Az üvegen a szoba és a tűz tükörképe, kint fekete éjszaka és hó.
4. A tűz fellobban. Az alakból Dani arca lesz: kirajzolódik az üvegen.
5. A fénykép felemelkedik az arc mellé. A két arc **azonos**.
6. Dani: „Ez… én vagyok.” 2 mp csend, majd még egyetlen, távoli koppanás.
7. Vágás feketére. Cím: **1. fejezet: A harmadik teríték**.

**Megvalósítás:** nem valódi tükör. Az üveg mögé, a tükrözött helyre (z ≈ 9,5) kerül Dani mellszobor-modellje és egy előre renderelt, tükrözött szobakép, külön rétegen, a szoba kb. 30%-os, az arc 55%-os erősséggel (a tűz fellobbanásakor erősebben). Ez csak a jelenet alatt látszik. A szobakép a jelenet első képkockájában készül, így a lámpák és az ajtók állása is stimmel.

A jelenet alatt a játékos nem irányít. A cím után a főmenü jön; a befejezett fejezetet nem lehet folytatni, csak újat kezdeni.

**KELL:** Imre arca a fényképen ugyanabból az arcmodellből készüljön, más hajjal, bajusszal és sisakkal. Ezen áll vagy bukik a fordulat.

---

## 9. Megjelenítés

### 9.1 Fény

- **Hangulat:** kint hideg, kékes éj; bent 2200–2700 K meleg fény. A sötét sarkok sötétek, de nem feketék.
- **Beégetett fény:** a statikus jelenet közvetett fényét Blenderben kell lightmapbe sütni (ház és udvar, 2048², második UV-csatorna). Az otthonos realizmus nagy része ebből jön. A hold, az ég és a tűz az alapréteg, minden lámpa külön réteg; a játék a kapcsolók szerint összegzi őket.
- **Lámpák:** mind az öt helyen ugyanaz a modell (`lamp`), az étkezőben nagyobb. A fémernyő felfelé nem enged át fényt. Égő lámpánál az izzó és az ernyő belseje világít.
- **Villanykapcsolók:** minden lámpás helyiségben egy (`light_switch`), az ajtó kilincs felőli oldalán, 1,2 m magasan. A saját lámpáját kapcsolja, a felirata „Felkapcsol” vagy „Lekapcsol”. A játék elején csak az étkező és az előszoba lámpája ég. A mentés megjegyzi az állásukat. A sötét helyiségben is marad annyi derengés, hogy tájékozódni lehessen.
- **Valós idejű fény:** kandalló (pontfény, árnyékkal, zajvezérelt villódzás ±15%) és az étkezőlámpa (spotfény, árnyékkal). Más árnyékvető fény nincs.
- A valós idejű fények közvetlen fényét **ne** süsd a lightmapbe, különben kétszer számít.
- M1–M3 alatt lightmap nélkül, gyenge `HemisphereLight`-tal is játszható legyen.
- Környezeti tükröződés: egy éjszakai HDRI kint, egy sötét, meleg szoba-HDRI bent, `PMREMGenerator`-ral.

### 9.2 Renderelő

Ez a kód a fenti verziókkal típusellenőrzött, buildelt és fej nélküli Chromiumban hiba nélkül lefutott.

```ts
import * as THREE from 'three';
import {
  EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect,
  NoiseEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode,
} from 'postprocessing';
import { N8AOPostPass } from 'n8ao';

export function createPipeline(
  canvas: HTMLCanvasElement, scene: THREE.Scene, camera: THREE.PerspectiveCamera,
) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: false, stencil: false, depth: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;   // a tónusleképezést az effekt végzi

  const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
  composer.addPass(new RenderPass(scene, camera));

  const ao = new N8AOPostPass(scene, camera, innerWidth, innerHeight);
  ao.configuration.aoRadius = 0.6;
  ao.configuration.intensity = 2.5;
  composer.addPass(ao);

  composer.addPass(new EffectPass(camera,
    new BloomEffect({ mipmapBlur: true, luminanceThreshold: 1, intensity: 0.5 }),
    new SMAAEffect(),
    new ToneMappingEffect({ mode: ToneMappingMode.AGX }),
    new VignetteEffect({ darkness: 0.45, offset: 0.3 }),
    new NoiseEffect({ premultiply: true }),
  ));
  return { renderer, composer };
}
```

`src/n8ao.d.ts`:

```ts
declare module 'n8ao' {
  import type { Pass } from 'postprocessing';
  import type { Scene, Camera } from 'three';
  export class N8AOPostPass extends Pass {
    constructor(scene: Scene, camera: Camera, width?: number, height?: number);
    configuration: {
      aoRadius: number; distanceFalloff: number; intensity: number;
      halfRes: boolean; [key: string]: unknown;
    };
    setQualityMode(mode: 'Performance' | 'Low' | 'Medium' | 'High' | 'Ultra'): void;
  }
}
```

### 9.3 Hó, lábnyom, gőz

- **Lábnyomok:** előre elhelyezett, normáltérképes lenyomatok a kaputól a bejáratig, bal–jobb váltással, 0,70 m lépéshosszal, 43-as mérettel. Csak befelé mutatnak.
- **Dani nyomai:** járás közben keletkeznek, `InstancedMesh`, legfeljebb 400 darab. Láthatóan kisebbek (41-es), és más a mintájuk: külön talp és sarok, nyílhegyes bordákkal.
- **Mindenkinek saját talpa van** (`FOOTPRINTS.soles`): más méret, más minta. Csak a délutáni látogató nyoma egyezik Marci bácsiéval.
- **Hóesés:** erős, szeles; kb. 26 000 részecske a kamera körüli 22 m-es dobozban, a házban nem látszik. Az utcai lámpák fénye megvilágítja.
- **Levegő:** kint hideg köd, bent lassan kavargó, a tűz felé derengő füst. A kettőt a ház doboza választja el (`src/render/atmosphere.ts`). Az étkezőlámpa alatt halvány fénykúp látszik.
- **Tűz:** térbeli láng elszenesedett, izzó hasábok fölött, parázzsal és szikrákkal. Csökkentett villódzásnál mind lassú.
- **Gőz a tányérok fölött:** 3 áttetsző, zajjal mozgatott lap tányéronként.

### 9.4 Teljesítménykeret

| Mérőszám | Keret |
| --- | --- |
| Célgép | GTX 1660 vagy hasonló, 1080p, közepes minőség |
| Képkockasebesség | 60 fps, 95%-ban 20 ms alatt |
| Rajzolási hívás | legfeljebb 400 |
| Látható háromszög | legfeljebb 1 millió |
| Teljes letöltés | legfeljebb 90 MB, az első játszható képig 45 MB |
| Textúra | KTX2; kulcstárgy 2K, többi 1K |

Minőségi szintek: **Alacsony** (AO ki, árnyék 1024, pixelarány 1,0), **Közepes** (AO félfelbontás, árnyék 2048, 1,25), **Magas** (teljes AO, árnyék 2048, 1,5). Első indításkor 3 mp-es mérés választ.

---

## 10. Hang

A félelem kétharmada innen jön. Fejhallgató ajánlott, ezt a menü jelzi.

| Id | Hang | Típus |
| --- | --- | --- |
| `wind_out` / `wind_in` | Szél kint / tompítva bent | környezet |
| `fire_loop` | Tűz ropogása | térbeli |
| `radio_loop` | Lassú tánczene, régi rádió hangján | térbeli |
| `clock_loop` | Falióra | térbeli |
| `steps_snow`, `steps_wood`, `steps_tile` | Lépések, egyenként 6 változat | játékos |
| `door_open` (3 változat), `door_close`, `door_locked` | Ajtók: kilincs és nyikorgás, csapódás, zárt ajtó | térbeli |
| `light_switch` | Villanykapcsoló kattanása | térbeli |
| `rumble` | Mély döndülés, 30–60 Hz | térbeli |
| `glass_rattle` | Megcsördülő poharak | térbeli |
| `knock_pipe` | Nehéz vasütés fémcsövön, 3 változat | térbeli |
| `knock_boom` | Ugyanaz az ütés a ház szerkezetén át, 3 változat | térbeli |
| `ice_crack` | A jég reccsenése az ablakon | térbeli |
| `breath` | Dani lélegzete | játékos |
| `align_hum` | Illesztés közbeni zúgás | felület |

- **Térbeli hang:** `THREE.PositionalAudio`, HRTF panorámával. A közeli fal mögötti források aluláteresztő szűrőt kapnak `setFilter()`-rel (900 Hz, a váltás 150 ms). A nyitott ajtó 4000 Hz-re emel. Az udvarról a házban lévő források nem hallhatók; a külső ajtók igen.
- **Némítás jelenetben:** csoportonkénti hangerő (`ambient`, `radio`, `voice`, `sfx`), exponenciális átmenettel.
- **Aláfestő zene nincs.** A rádióban saját szerzésű, saját szintézisű lassú tánczene szól, halkan, kis rádió szűk, sercegő hangján, nem letöltött felvétel.
- **Szinkronhang nincs**, egyik fejezetben sem. Minden beszéd felirat, mellette szavak nélküli hangimitáció: tompa mormogás, amely a felirat szövegéből számolódik (`src/audio/mumble.ts`). A felirattal együtt indul, követi a szótagokat és az írásjeleket, kérdésnél felfelé hajlik. Szereplőnként más hang (`SPEAKERS`). Csúcskorlátozón át szól, és alatta a folyamatos környezeti hangok visszahúzódnak (`MUMBLE.duck`). A szögletes zárójeles hangfelirat nem beszéd, ahhoz nem szól.
- **Antal hangja:** az 1. fejezetben nem szólal meg, az üzenete SMS.
- **Prológus:** motorhang fordulatszám szerint, kipörgő kerék, autóajtó, az SMS csippanása.
- Az `AudioContext` csak az első kattintás után indulhat.

---

## 11. Assetek

**Letöltés kézzel történik.** A Poly Haven feltételei tiltják az engedély nélküli automatizált begyűjtést, ezért ne írass letöltő szkriptet.

| Mi kell | Forrás | Állapot |
| --- | --- | --- |
| Étkezőszék, 3 db | [Painted Wooden Chair 02](https://polyhaven.com/a/painted_wooden_chair_02) | CC0, megvan |
| Fotel a kandallóhoz | [ArmChair 01](https://polyhaven.com/a/ArmChair_01) | CC0, megvan; díszes, kopottabbá kell tenni |
| Étkezőasztal, 1,6–2,0 m | Poly Haven, Sketchfab (CC0 vagy CC BY) | keresendő |
| Kandalló, tűzifa | Poly Haven, Sketchfab | keresendő |
| Tányér, pohár, evőeszköz, lábas | Poly Haven, Sketchfab | keresendő |
| Régi rádió, falióra, komód, ágy | Poly Haven, Sketchfab | keresendő |
| Konyhaszekrény, tűzhely, polc | Poly Haven, Sketchfab | keresendő |
| Padló, vakolat, csempe, hó, fa | [ambientCG](https://docs.ambientcg.com/license), [Poly Haven](https://polyhaven.com/license) | CC0 |
| Éjszakai HDRI | Poly Haven | CC0 |
| Dani és Imre arca, Antal a képen | [Microsoft Rocketbox](https://github.com/microsoft/Microsoft-Rocketbox) | MIT, a licencszöveg mellékelendő |
| Hangok | Freesound, **CC0 szűrővel**, vagy saját felvétel | keresendő |

**Szabályok**

- Minden asset bekerül az `ASSETS.md`-be: név, hivatkozás, szerző, licenc, letöltés dátuma, módosítás.
- Tiltott: CC BY-NC, CC BY-ND, „Editorial”, licenc nélküli fájl.
- Falak, fénykép, terítő, a háló szekrénye, éjjeliszekrénye és szőnyege, valamint a teljes berendezés (4. fejezet): saját geometria.
- Ajtók és ablakok: modell (`interior_door`, `front_door`, `window`). Az ütközésük saját, egyszerű doboz. A bejárat a `front_door`, a többi, a hátsó ajtó is, az `interior_door`.
- Hiányzó asset nem állíthatja meg a fejlesztést: a betöltő szürke, méretazonos dobozt tesz a helyére, és figyelmeztet a konzolon.

**Feldolgozás:** `gltf-transform` – Meshopt tömörítés, KTX2 textúrák. A KTX2 kódolásához a KTX-Software parancssori eszköze is kell. A Basis dekóder fájljait a `three/examples/jsm/libs/basis` mappából másold a `public/basis` alá.

---

## 12. Felület, beállítás, mentés

- **Főmenü:** Új játék, Folytatás, Beállítások, Készítők (az `ASSETS.md` alapján). Háttér: a ház kívülről, havazásban, egy világító ablakkal.
- **Beállítások:** minőség, látószög, egérérzékenység, fényerő, három hangerő (környezet a rádióval, beszéd, hatások), felirat mérete, fejmozgás, villódzás csökkentése, függőleges tengely megfordítása.
- **Felirat:** alapból bekapcsolva, a fontos hangokra is: „[Három koppanás a padló alól]”.
- **Fényérzékenység:** a tűz villódzása 3 Hz alatt maradjon. A csökkentett mód állandó fényt ad.
- **Fényerő-beállítás** az első indításkor: „Állítsd be úgy, hogy a bal oldali jel épp ne látszódjon.”
- **Mentés:** `localStorage`, kulcs `harmadik-teritek:save:v1`, `try/catch`-ben. Sérült vagy régi verziójú mentésnél a játék új játékkal indul, összeomlás nélkül.

```ts
export interface SaveV1 {
  version: 1;
  chapter: 1;
  story: StoryState;
  player: { x: number; y: number; z: number; yaw: number; pitch: number };
  openDoors: string[];
  savedAt: string;   // ISO 8601
}
```

---

## 13. Mérföldkövek

Minden mérföldkő végén: `npm run typecheck`, `npm test`, `npm run build` hibátlan.

| # | Tartalom | Elfogadási feltétel |
| --- | --- | --- |
| **M0** Alap ✔ kész | Vite, TypeScript, pipeline, `Timer`, egérzár, hibakereső felület | Egy megvilágított doboz körül lehet nézni. Nincs hiba a konzolon |
| **M1** Bejárható ház | Szürke ház a 4. fejezet méreteivel, ajtók, ütközés, udvar | Minden nyitható helyiségbe be lehet jutni. 5 perc falnak rohanás alatt sem lehet átjutni vagy elakadni |
| **M2** Történet | `StoryMachine`, mind a 10 nyom, napló, felirat, mentés | Szürke dobozokkal végigjátszható a `knock` lépésig. Frissítés után onnan folytatódik |
| **M3** Hang és koppanás | Hangmotor, tompítás, a 8.1 jelenet | Csukott szemmel, fejhallgatóval megmutatható a koppanás iránya |
| **M4** Fotóillesztés | 7.5, a múltbeli jelenettel | 3 kipróbálóból legalább 2 segítség nélkül megoldja 3 percen belül |
| **M5** Látvány | Végleges assetek, lightmap, hó, lábnyomok, gőz, tűz | Teljesül a 9.4 teljesítménykeret |
| **M6** Záró jelenet | 8.2, arcmodell, fénykép | A kipróbálók kérdés nélkül kimondják, hogy a két arc azonos |
| **M7** Csiszolás | Menü, beállítások, készítők, súgójelzések | Teljes végigjátszás 15–20 perc, elakadás nélkül |

**Az M3 a döntési pont.** Ha a koppanás szürke dobozok között sem működik, az assetek nem mentik meg. Itt érdemes megállni és hangolni.

### Tesztek

**Egységteszt (vitest)**

- A `rumble` nem indul 3 nyomnál, és nem indul `table` nélkül.
- A `knock` nem indul, ha a négy kötelező nyom közül bármelyik hiányzik.
- A befejezett `knock` betöltött mentés után sem ismétlődik.
- Négy kötelező nyommal, 5 perc eseménytelenség után a `knock` 7 nyom nélkül is elindul.
- Nyitott napló mellett egyik jelenet sem indul.
- Ugyanaz a nyom kétszer nem kerül be.
- `alignScore`: pontos helyen 1, a tűrés határán kívül `aligned = false`, 359° és 1° között az eltérés 2°.
- Sérült mentés új játékot ad.

**Végigjátszási teszt (Playwright)**

- Csak fejlesztői buildben, `?debug=1` mellett létezik a `window.__game`: `teleport(x, z, yaw)`, `findClue(id)`, `state()`, `skipTo(beat)`, `renderFamilyPhoto()`.
- A teszt végigviszi a történetet az introtól az `end` lépésig, és elbukik bármely konzolhibánál.
- Képernyőkép készül a 6 fő nézetből: utca, kapu, étkező, konyha, kamra, ablak.
- Fej nélküli Chromium kapcsolói Windowson: `--use-angle=d3d11 --force_high_performance_gpu`, hogy a videókártya rajzoljon. Máshol, vagy `SOFTWARE_GL=1` mellett: `--use-angle=swiftshader --enable-unsafe-swiftshader`. Sebességet itt ne mérj.

---

## 14. Szabályok a Claude Code-nak (CLAUDE.md)

- Egyszerre egy mérföldkövön dolgozz. A végén állj meg, és írd le, mit futtattál le.
- A `src/story` mappában tilos a `three` importja.
- A szövegeket ne írd át, és ne tegyél hozzá újat. Minden szöveg a `texts.hu.ts`-ben van.
- A méretek és időzítések egyetlen `config.ts`-ben legyenek.
- Ne frissítsd a `three` csomagot, és ne adj hozzá új függőséget kérdés nélkül.
- Ne tölts le assetet. Ha hiányzik, használj helyettesítő dobozt, és vedd fel az `ASSETS.md` hiánylistájára.
- A ciklusban ne hozz létre új `Vector3`, `Matrix4` vagy anyag példányt.
- Eltávolításkor szabadítsd fel a geometriát, az anyagot és a textúrát.
- A látványt képernyőképpel ellenőrizd, ne csak a kódból következtess.
- Ha a specifikáció ellentmondásos, kérdezz, ne találgass.

---

## 15. Kockázatok

| Kockázat | Kezelés |
| --- | --- |
| Az arcok nem elég hihetők közelről | A záró jelenetben tükröződés, félhomály és szemcse takar. M6 előtt készüljön egy állókép-próba |
| Az ingyenes tárgyak stílusa eltér | Egységes kopottság, színkorrekció és beégetett fény; kevesebb, de összeillő tárgy |
| A lightmap elakasztja a munkát | Nélküle is játszható. Ha M5-ben nem megy, AO és gyenge kitöltőfény marad |
| A játékos nem talál kötelező nyomot | Háromlépcsős segítség az 5. fejezetben |
| A fotóillesztés nehéz | A tűrés a `config.ts`-ben; 2 perc után 0,6 m-re és 10°-ra lazul |

## 16. Amit ez a specifikáció hozzátett a sztorihoz

- **Az 1994-es családi kép** új nyom. Megtanítja a fotóillesztést, és előre jelzi, hogy Antal minden évben terít Imrének.
- **A pinceajtó zárva van, a kulcsa hiányzik.** Így az 1. fejezetben nem derül ki idő előtt, merre ment Antal. A 3. fejezet elején a lámpás alak hagyja nyitva.
- **Az események sűrítettek:** a sztori szerint a döndülés 17:25-kor, a koppanás 17:35-kor van. A játékban a haladás indítja őket.
