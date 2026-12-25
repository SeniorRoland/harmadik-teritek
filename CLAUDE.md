# A harmadik teríték: munkaszabályok

Belső nézetes nyomozós horror böngészőre, Three.js-ben. Jelenlegi cél: az 1. fejezet.

- **Specifikáció:** `docs/SPEC.md` (ez az irányadó)
- **Teljes történet:** `docs/STORY.md` (háttér, az 1. fejezethez nem kell megvalósítani)
- **Állapot és parancsok:** `README.md`

## Munkamenet

- Egyszerre egy mérföldkövön dolgozz (SPEC 13). A végén állj meg, és írd le, mit futtattál le.
- Minden mérföldkő végén legyen hibátlan: `npm run build`, `npm test`, `npm run test:e2e`.
- A látványt képernyőképpel ellenőrizd, ne csak a kódból következtess.
- Mérföldkő végén frissítsd a `README.md` állapottábláját.
- Ha a specifikáció ellentmondásos, kérdezz, ne találgass.

## Windows egérkezelés

A fejlesztés és a tesztelés nem befolyásolhatja a Windows egérkezelését: nem zárhatja be, nem mozgathatja és nem rejtheti el a felhasználó egérmutatóját.

- Automatizált futás nem kérhet valódi egérzárat (`requestPointerLock`). A böngészős tesztek a `test`-et a `tests/e2e/fixtures.ts`-ből importálják, amely szimulált egérzárat ad. Teszt őrzi.
- A böngészős teszt mindig fej nélküli. Ne használj `--headed`, `--ui` vagy `--debug` kapcsolót kérés nélkül.
- Ne vezéreld a rendszer egerét, és ne indítsd el a játékot a felhasználó böngészőjében vagy a beépített böngészőben valódi egérzárral.
- A valódi egérzárat a felhasználó próbálja ki kézzel.

## Kód

- A `src/story` mappában tilos a `three` importja. Teszt őrzi.
- A méretek és időzítések a `src/config.ts`-ben vannak. Ne írj számokat máshová.
- A szövegek a `src/story/chapter1/texts.hu.ts`-ben vannak. Ne írd át őket, és ne tegyél hozzá újat kérdés nélkül.
- A ciklusban ne hozz létre új `Vector3`, `Matrix4` vagy anyag példányt.
- Eltávolításkor szabadítsd fel a geometriát, az anyagot és a textúrát.

## Csomagok

- **Ne frissítsd a `three`-t 0.188-ra:** a `postprocessing` 6.39.6 nem támogatja.
- `PCFShadowMap` kell, nem `PCFSoftShadowMap`. `THREE.Timer` kell, nem `THREE.Clock`. `HDRLoader` kell, nem `RGBELoader`.
- Új függőséget csak kérdés után adj hozzá.

## Assetek

- Ne tölts le assetet, és ne írj letöltő szkriptet.
- A várt fájlnevek: `src/core/assetManifest.ts` és `src/audio/soundbank.ts`.
- Hiányzó modell helyére a listában megadott méretű szürke doboz kerül, konzolfigyelmeztetéssel.
- Minden új asset bekerül az `ASSETS.md`-be.
