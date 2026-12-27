# A harmadik teríték: fejlesztési specifikáció, 2. fejezet

**Nyomok a hóban** · Állapot: **jóváhagyva** · 2026-12-26

A közös szabályok (technológia, mozgás, irányítás, megjelenítés, teljesítménykeret) a `SPEC.md`-ben vannak, itt csak az új vagy eltérő részek szerepelnek. A teljes történet a `STORY.md`-ben van.

A **[ÚJ]** jelölés olyan ötlet, amely ebben a specifikációban született. A felhasználó mindet elfogadta, a `STORY.md` már tartalmazza őket; összefoglalva a 12. fejezetben vannak.

---

## 1. Cél és terjedelem

Kb. 15 perc, 18:00-tól 19:45-ig, ugyanabban a házban és udvarban.

**A fejezet íve:** Dani segítséget hív, de reggelig senki nem jut fel. Aztán egymás után ketten is becsöngetnek. Az egyik kedves, és hazudik. A másik segítőkész, és rosszul kérdez. Mire mindketten elmennek, Dani tudja, hogy valamelyikük járt már ma a házban. Ekkor a kert végében kigyullad egy lámpa.

**Kérdés, amelyre a fejezet választ ad:** ki jött be délután? **Kérdés, amelyet maga után hagy:** ki áll a kertben?

**Félelemkeltés:** az 1. fejezetben a ház üres volt. Itt az a nyugtalanító, hogy nem az. Hirtelen ijesztés nincs.

**Benne van**

- Két élő szereplő: Marci bácsi és Rácz Gábor
- Párbeszéd választható kérdésekkel; a megtalált nyomok új kérdéseket nyitnak
- Nyommérés a hóban
- Keresés a fáskamrában és a kútnál
- Átmenet az 1. fejezetből, fejezetenkénti mentés

**Nincs benne**

- Üldözés, bujkálás, játékos halála, választható befejezés
- Lámpa a játékos kezében, padlás, pince, dolgozószoba
- Szabadon követő kísérő: a szereplők kijelölt pontok között járnak
- Szájmozgás szöveghez igazítva

---

## 2. Szereplők

| | Marci bácsi | Rácz Gábor |
| --- | --- | --- |
| Kor, alkat | 62, szikár, kissé hajlott | 55, jól táplált, egyenes tartás |
| Ruha | Kopott munkáskabát, sapka, az állát takaró sál, csizma. Havazásban fokozatosan belepi a hó, bent elolvad | Drága télikabát, kesztyű, városi cipő |
| Nála van | Termosz, régi karbidlámpa | Autókulcs, telefon |
| Fény | Alulról, a saját lámpájától | Mindig fény előtt áll: a hókotró reflektora vagy a tűz |
| Lábnyom | 30 cm, bordás csizmatalp; ugyanaz, mint a délutáni nyom | Saját, mindenkitől eltérő nyom: sima városi talp, külön sarokkal (M11) |
| Viselkedés | Keveset néz Danira. Kerüli a pinceajtót | Sokat mosolyog, közben a szobát nézi |
| Hang (`SPEAKERS`) | Mély, rekedt, lassú | Középmagas, sima, gyors |
| Megszólítás | „fiam”, tegezi Danit | Magázza |

A sál, a sapka és az ellenfény a gyenge pontot takarja: az ingyenes arcok közelről nem elég hihetők. Szereplő arca **soha nem kerül 0,8 m-nél közelebb** a kamerához; ha a játékos közelebb megy, a szereplő hátralép vagy elfordul.

**Mozgáskészlet:** állás (2 változat), beszéd (2), séta, leülés nélkül. A fej a játékos felé fordul, legfeljebb 60°-ot. Beszéd közben az állkapocs a mormogás hangerejére mozdul.

**A felirat elején a beszélő neve áll.** Marci bácsinál a bemutatkozásig „Férfi”.

### Amit Marci bácsi valójában tud

A megvalósítónak, hogy a hazugságok következetesek legyenek. Ő Hegedűs Pál. Délután a főbejáraton jött, Antallal a pincén át távozott, és nála van a pincekulcs. Antal él, be van zárva. A fényképet ő készítette, a hátulját ő írta.

| Amit mond | Miért hazugság | Miből derül ki |
| --- | --- | --- |
| Tegnap látta utoljára Antalt | Délután ott volt | Később maga mondja, hogy délután bejglit hozott |
| Délután bejglit hozott | Nem hozott | A konyhában nincs bejgli |
| A szél elfújta a kifelé vezető nyomát | Nem jött ki az ajtón | A befelé vezető nyom megmaradt |
| Nem ismeri a férfit a képen | Imre a barátja volt | Oda sem néz a képre |
| „Bármit hallasz, ne menj le” | Dani nem említette a kopogást | Dani kimondja |

---

## 3. Helyszín: mi változik

Az alaprajz nem változik. A tárgyak a fejezet elején a helyükön maradnak, a lámpák és ajtók úgy állnak, ahogy a játékos hagyta.

| Új vagy módosult | Hely (x, z) | Megjegyzés |
| --- | --- | --- |
| Vezetékes telefon | előszoba, a nyugati fal mellett, kis polcon | Az 1. fejezetben is ott van, de nem használható **[ÚJ]** |
| Csengő | a bejárat mellett, kívül | Csak hang és egy gomb |
| Termosz, bögre | konyhai kisasztal: 7,65; 3,94 | Marci bácsi teszi le |
| Üres süteményestál | konyhai kisasztal | A bejgli hiánya itt nézhető meg |
| Fáskamra | a melléképület fásszín fele, −8,95; 4,6 | Mostantól be lehet nézni; üres szög a hátfalon, alatta a lámpa világosabb helye |
| Kút | 12,6; 17,6 | Megnézhető. Deszkafedő van rajta, érintetlen hóval |
| Lábnyomok | a kaputól a bejáratig | Mérhetők. A bal sarkon **csorba**, ez az 1. fejezet nyomaira is rákerül **[ÚJ]** |
| Hókotró | az utcán, a kapu előtt | Csak a 8.4 jelenetben, járó motorral, forgó sárga fénnyel |
| Lámpafény | a kert végében, kb. −4; 24,5 | 8.5 jelenet |

A hátsó ajtó ebben a fejezetben is reteszelve marad: „Azon most nem megyek ki.”

---

## 4. Történeti lépések

| Lépés | Óra | Belépési feltétel | Mi történik |
| --- | --- | --- | --- |
| `call` | 18:00 | Az 1. fejezet vége vagy a 2. fejezet kezdése | Dani a nappaliban, a rádió néma. Telefonálnia kell (8.1) |
| `alone` | 18:20 | A hívás vége | Szabad bejárás. A lábnyomok már mérhetők |
| `doorbell` | 18:40 | `alone` után 20 mp-cel, ha a játékos a házban van, Marci bácsi elindul az utcán. Amikor az ajtóhoz ér, **és** a játékos a házban van | Csengő. 40 mp-enként ismétlődik, amíg ki nem nyitják az ajtót |
| `marci` | 18:40 | A bejárati ajtó kinyitása | Marci bácsi megérkezik (8.2). Kérdezni lehet |
| `search` | 18:50 | „Menjünk.” választása | Keresés az udvaron (8.3) |
| `gabor` | 19:00 | `woodshed` **és** `well` megvan, utána 20 mp | A hókotró fénye. Marci bácsi távozik, Gábor bejön (8.4) |
| `aloneAgain` | 19:20 | Gábor elment | Csend. Utolsó lehetőség mérni és körülnézni |
| `lamp` | 19:40 | `aloneAgain` után 45 mp, **és** a játékos a nappaliban van, vagy az udvaron, a fénytől legalább 14 m-re | A lámpa a kertben (8.5) |
| `end` | 19:45 | Jelenet vége | Fejezetcím, főmenü |

**Szabályok**

- Az 1. fejezet szabályai érvényesek: vizsgálódás, napló és párbeszéd közben nem indul jelenet, utána 3 mp türelmi idő van. Amíg felirat látszik, és utána 1,5 mp-ig sem indul jelenet.
- Ha a játékos a `doorbell` alatt nem nyit ajtót, 2 perc után Marci bácsi beszól: „Van itthon valaki?”
- A `lamp` nem vár a mérésre. Aki nem mérte meg a nyomokat, az is végigjátszhatja a fejezetet, csak kevesebbet tud.
- Ha a játékos az `aloneAgain` alatt 2 percig egyik helyen sincs, a nappali ablaka megreccsen, mint az 1. fejezetben, és odahívja.
- Aki a 2. fejezetet a menüből kezdi, annál az 1. fejezet minden nyoma megtaláltnak számít.
- Mentés minden lépésváltáskor, minden nyomnál és minden megválaszolt kérdésnél.

---

## 5. Nyomok

| Id | Hol, mikor | Kötelező | Mit nyit meg |
| --- | --- | --- | --- |
| `phoneCall` | A hívás vége | igen | – |
| `cup` | A bögre, miután Marci bácsi letette | – | `m.coal` kérdés |
| `carbide` | Marci bácsi 1,5 m-es körében, 3 mp után | – | `m.carbide` kérdés |
| `bootPrint` | Mindkét nyomsor megmérve | – | `m.boots` kérdés |
| `bejgli` | Üres süteményestál, a bejgli említése után | – | – |
| `woodshed` | Üres szög a fáskamrában | igen | – |
| `well` | A kút | igen | – |
| `heard` | Marci bácsi búcsúmondata után, magától | igen | – |
| `papers` | Gábor harmadik kérdése után, magától | igen | – |

### Nyommérés (új művelet)

1. A nyomra nézve a felirat „Megmér”. Dani leguggol, a kamera a nyom fölé kerül, mellé fektet egy fehér, beosztásos mérőlécet. (Fotórestaurátor, ilyen mindig van nála. **[ÚJ]**)
2. A játékos az egérrel (vagy az A, D billentyűkkel) a nyom sarkához tolja a lécet. E-vel félbehagyható. Ha 5 mm-en belül van, a léc a helyére áll, és a hossz leolvasható.
3. Kétszer kell elvégezni: a **délutáni** nyomon és **Marci bácsi friss** nyomán. A sorrend mindegy: az elsőnél `measure.old`, a másodiknál `measure.marci` hangzik el. Mindig a legközelebbi bal csizmanyomot méri, mert annak csorba a sarka. Egy nyomfajta egyszer mérhető. Marci bácsi nyomai a `marci` lépéstől vannak a hóban, és a fejezet végéig megmaradnak.
4. A második mérés után a két nyom 4 mp-ig egymás mellett látszik. Ugyanaz a hossz, ugyanaz a csorba.

A játékos saját nyoma is megmérhető: 26 centi. Ez csak visszajelzés, nem nyom.

---

## 6. Párbeszéd

- A szereplőre nézve a felirat „Beszél”. A mozgás leáll, nézelődni lehet, a szereplő Danira néz.
- Alul legfeljebb **négy** választható mondat. Választás: 1–4 vagy görgő és E. A befejező mondat mindig az utolsó. Ha több kérdés is feltehető, előre a nyomokból nyíló új kérdések kerülnek, utánuk a többi a 7. fejezet sorrendjében; a feltett kérdés helyére a következő lép.
- Egy kérdés egyszer tehető fel. A nyomhoz kötött kérdés a listában **alá van húzva**, amíg új.
- A válasz felirat és mormogás. E-vel továbbléptethető.
- Időkorlát nincs, rossz válasz nincs. A naplóba a kérdés és az első válasz kerül.
- Ha a játékos szünetet tart vagy kilép, a párbeszéd a legutóbbi kérdésnél folytatódik.
- A párbeszédek tiszta adatként a `src/story/chapter2/dialogues.ts`-ben vannak, három import nélkül:

```ts
export interface Line { who: SpeakerId; textId: string; pause?: number }
export interface Question {
  id: string;
  textId: string;                    // amit Dani kérdez
  needs?: readonly (ClueId | ClueId2)[];  // nyomok, amelyek nélkül nem látszik
  after?: readonly string[];         // korábban feltett kérdések
  answer: readonly Line[];
  sets?: string;                     // jelző a későbbi fejezeteknek
  ends?: boolean;                    // lezárja a beszélgetést
}
```

**Amit a későbbi fejezetek megkapnak** (csak rögzítjük, itt nincs hatása):

| Jelző | Mikor igaz |
| --- | --- |
| `confrontedMarci` | Dani rákérdezett a délutáni látogatásra |
| `showedMarciPhoto` | Megmutatta neki a képet |
| `toldGaborKnock` | Beszélt Gábornak a kopogásról |

---

## 7. Szövegek

Véglegesek. A helyük a `src/story/chapter2/texts.hu.ts`. A `<br>` (a kódban sortörés) új feliratot kezd. A „magában” mondott sor dőlt betűs. Egy felirat legfeljebb 125 karakter.

### Hívás

| Id | Ki | Szöveg |
| --- | --- | --- |
| `call.start` | Dani | Hívnom kell valakit. Mobilon nincs térerő, de az előszobában van vezetékes telefon. |
| `call.1` | Diszpécser | Segélyhívó, jó estét. Miben segíthetek? |
| `call.2` | Dani | Keresztes Dániel vagyok. Eltűnt a nagyapám, Keresztes Antal. Nyolcvanéves. |
| `call.3` | Diszpécser | Mikor látta utoljára? |
| `call.4` | Dani | Ma még egyáltalán nem láttam. Egy órája értem ide. Forró étel volt az asztalon, égett a tűz, de ő sehol. |
| `call.5` | Diszpécser | Rögzítettem a bejelentést. De a hágót este lezárták, hófúvás és kidőlt fák miatt. |
| `call.6` | Diszpécser | Reggelig se mentő, se rendőr nem jut fel önökhöz. |
| `call.7` | Dani | Nyolcvanéves, és odakint fagy. Addig mit csináljak? |
| `call.8` | Diszpécser | Maradjon a házban, és hagyja égve a villanyt. Kérjen segítséget a szomszédoktól. |
| `call.9` | Diszpécser | Egyedül ne induljon el a hóban. Ha bármi változik, azonnal hívjon v… |
| `call.cut` | Dani (magában) | Megszakadt. Reggelig egyedül vagyok. |
| `call.silent` | Dani (magában) | A kopogásról nem szóltam neki. Mit mondtam volna? Hogy valaki van a padló alatt? |

Dani a kopogást itt még nem említi. Ez fontos: a fejezetben senkitől nem tudhatja meg más.

### Marci bácsi: érkezés

| Id | Ki | Szöveg |
| --- | --- | --- |
| `marci.bell` | Férfi | Van itthon valaki? Antal, itthon vagy? |
| `marci.hello.1` | Férfi | …Jóságos ég. |
| `marci.hello.2` | Dani | Jó estét. Ki maga? És miért néz így rám? |
| `marci.hello.3` | Férfi | Ne haragudj, fiam. Megijedtem. Antalra számítottam, nem egy fiatalemberre. |
| `marci.hello.4` | Férfi | Marci vagyok, innen a szomszédból. Marci bácsinak hív itt mindenki. |
| `marci.hello.5` | Dani | Dani vagyok, Antal unokája. Magára nem is emlékszem. |
| `marci.hello.6` | Marci bácsi | Nem is emlékezhetsz. Csak két éve költöztem ide. |
| `marci.hello.7` | Marci bácsi | Láttam, hogy ég a villany, hoztam egy kis forró teát. Antal merre van? |
| `marci.hello.8` | Dani | Eltűnt. A vacsora ott volt az asztalon, de őt sehol nem találom. |
| `marci.hello.9` | Dani | És a hóban csak befelé vezetnek nyomok. Kifelé egy sem. |
| `marci.hello.10` | Marci bácsi | Nyolcvanévesen, ilyen hidegben… Akkor keressük meg együtt. |
| `marci.hello.11` | Marci bácsi | De előbb igyál valamit, át vagy fázva. Leteszem a teát a konyhában. |
| `marci.coat` | Marci bácsi | Így akarsz kijönni, fiam? Vedd fel a kabátod, megfagysz. |

**[ÚJ]** Az ijedtség oka: Dani arca Imréé. A játékos a tükörjelenet után sejtheti. Dani nem ismeri Marci bácsit, mert az csak két éve költözött a szomszédba.

### Marci bácsi: kérdések

A kérdés azonosítója `id`, az első válaszé `id.answer`, a folytatás `id.2`, `id.3`…, Dani záró gondolata `id.after`.

**`m.when`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.when` | Dani | Mikor látta utoljára a nagyapámat? |
| `m.when.answer` | Marci bácsi | Tegnap, a kapunál. Havat lapátolt, váltottunk pár szót. |
| `m.when.2` | Marci bácsi | Nem volt jókedvében. Látszott rajta, hogy napok óta nem aludt. |
| `m.when.3` | Dani | Nem mondta, mi bántja? |
| `m.when.4` | Marci bácsi | Nem kérdeztem. Antal nem az a fajta, aki panaszkodik. |

**`m.papa`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.papa` | Dani | Milyen volt mostanában? Három éve nem jártam nála. |
| `m.papa.answer` | Marci bácsi | Magának való, mint mindig. De ősz óta megváltozott. Alig alszik. |
| `m.papa.2` | Marci bácsi | Van, hogy hajnalig ül a sötétben, és hallgatózik. |
| `m.papa.3` | Dani | Mire hallgatózik? |
| `m.papa.4` | Marci bácsi | …Azt tőle kell majd megkérdezned, fiam. |
| `m.papa.after` | Dani (magában) | Honnan tudja, mit csinál Papa a sötétben? |

**`m.job`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.job` | Dani | Mivel foglalkozik itt a faluban? |
| `m.job.answer` | Marci bácsi | Éjjeliőr vagyok a Borbála-aknánál. Régóta áll, nincs ott már mit őrizni. |
| `m.job.2` | Dani | Akkor mit csinál ott éjszakánként? |
| `m.job.3` | Marci bácsi | Járok egyet, meggyújtom a lámpát. Valakinek ott kell lennie. |
| `m.job.4` | Marci bácsi | Az ünnepek után úgyis elárasztják az egészet. Akkor már rám se lesz szükség. |

**`m.photo`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.photo` | Dani | Ezt a képet a padlón találtam. Ismeri a férfit a nagyapám mellett? |
| `m.photo.answer` | Marci bácsi | Nem. Régi kép. Azóta sokan elmentek innen. |
| `m.photo.2` | Dani | A hátuljára azt írták: „Ő a harmadik.” Ez se mond magának semmit? |
| `m.photo.3` | Marci bácsi | …Mondom, hogy nem ismerem. Tedd el, még tönkremegy. |
| `m.photo.after` | Dani (magában) | Oda se nézett. Mintha előre tudta volna, mi van rajta. |

**`m.cellar`** · feltétel: `cellarHook` (1. fejezet)

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.cellar` | Dani | Eltűnt a pincekulcs a helyéről. Lehet, hogy a nagyapám lement? |
| `m.cellar.answer` | Marci bácsi | Ne is menj le oda. Rossz a lépcső, kitöröd a nyakad. |
| `m.cellar.2` | Marci bácsi | Különben is zárva van az az ajtó. Nem mehetett le. |
| `m.cellar.after` | Dani (magában) | Nem mondtam neki, hogy zárva van. |

**`m.coal`** · feltétel: `cup`

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.coal` | Dani | Csupa szén a keze. A bögrén is ott a nyoma. |
| `m.coal.answer` | Marci bácsi | Begyújtottam otthon. Szénnel fűtök, attól nem marad tiszta az ember keze. |
| `m.coal.2` | Dani | A kabátja ujja is fekete. |
| `m.coal.3` | Marci bácsi | Öreg kabát, öreg ember. Nem nézegetem magam a tükörben, fiam. |

**`m.carbide`** · feltétel: `carbide`

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.carbide` | Dani | Karbidszaga van. A lámpájától? |
| `m.carbide.answer` | Marci bácsi | Jó az orrod. A régi lámpámat hordom, az karbiddal megy. Nem fagy be, mint az elem. |
| `m.carbide.2` | Dani | Maga is bányász volt? |
| `m.carbide.3` | Marci bácsi | …Valaha. Itt valaha mindenki az volt. |

**`m.boots`** · feltétel: `bootPrint`

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.boots` | Dani | Megmértem a délutáni nyomokat. A maga csizmájáé. Járt ma itt. |
| `m.boots.answer` | Marci bácsi | …Jól van. Délután hoztam neki bejglit. |
| `m.boots.2` | Dani | Erről eddig miért nem szólt? |
| `m.boots.3` | Marci bácsi | Nem akartam, hogy rosszra gondolj. Beadtam az ajtón, és mentem is tovább. |

**`m.out`** · feltétel: `m.boots` után

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.out` | Dani | És hogyan ment el? Kifelé nem vezet nyom. |
| `m.out.answer` | Marci bácsi | Ahogy jöttem, a kapun át. Fúj a szél, biztos betemette. |
| `m.out.after` | Dani (magában) | A befelé vezetőket nem temette be, a kifelé vezetőket igen? |

**`m.go`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `m.go` | Dani | Rendben, menjünk. Keressük meg. |
| `m.go.answer` | Marci bácsi | Jól van. Kezdjük a fáskamránál, ott szokott matatni esténként. |

A `m.when` és a `m.boots` válasza ellentmond egymásnak. Ha mindkettő elhangzott, a naplóban a kettő egymás mellé kerül, külön magyarázat nélkül.

A beszélgetés a `search` alatt is folytatható, amíg Marci bácsi ott van.

### Keresés és nyomok

| Id | Szöveg |
| --- | --- |
| `clue.phoneCall.note` | A segélyhívó szerint a hágó járhatatlan, reggelig senki nem jut fel. A kopogásról nem beszéltem nekik. |
| `clue.cup.say` | Fekete ujjnyomok a bögrén. Ez szénpor. |
| `clue.cup.note` | Szénpor és fekete ujjnyomok Marci bácsi bögréjén. |
| `clue.carbide.say` | Ez a szag… mint a régi bányászlámpáké. Papa mesélt róluk, karbiddal égtek. |
| `clue.carbide.note` | Marci bácsinak karbidszaga van, mint a régi bányászlámpáknak. |
| `measure.old` | Harminc centi. A sarkából hiányzik egy darab. |
| `measure.marci` | Ez is harminc. És ennek is csorba a sarka. |
| `measure.own` | Huszonhat centi. Ez az enyém. |
| `clue.bootPrint.say` | Ugyanaz a hossz, ugyanaz a csorba. Ez ugyanaz a csizma.<br>Marci bácsi járt itt délután. Miért nem mondta? |
| `clue.bootPrint.note` | A délutáni lábnyom Marci bácsi csizmájáé: harminc centi, csorba sarokkal. Ő járt itt, mielőtt megjöttem. |
| `clue.bejgli.say` | Üres a tál, és egy morzsa sincs körülötte. Ide ma senki nem hozott bejglit. |
| `clue.bejgli.note` | Marci bácsi szerint délután bejglit hozott. A konyhában nyoma sincs. Akkor miért jött? |
| `clue.woodshed.say` | Itt lógott Papa bányászlámpája. Most csak az üres szög van itt.<br>Lámpát az visz magával, aki sötét helyre készül. |
| `clue.woodshed.note` | Papa bányászlámpája eltűnt a fáskamrából. Ahová ment, ott sötét van. |
| `clue.well.say` | Érintetlen a hó a kút tetején. Hála istennek, ide nem eshetett be. |
| `clue.well.note` | A kút fedelén érintetlen a hó. Papa nem járt erre. |
| `search.marci1` | Marci bácsi: Biztos kölcsönadta valakinek. Antal sosem tudott nemet mondani. |
| `search.marci2` | Marci bácsi: Nézzük meg a kutat is. Jobb, ha biztosan tudjuk. |
| `search.marci3` | Marci bácsi: Karácsonykor mindig sokáig ég nála a villany. Minden évben.<br>Mintha várna valakit, aki sosem jön meg. |
| `search.dani` | Dani (magában): Minden évben? Hiszen csak két éve lakik itt. |

**[ÚJ]** Az eltűnt bányászlámpa. Antal magával vitte, amikor lement Pállal.

### Marci bácsi: búcsú

| Id | Ki | Szöveg |
| --- | --- | --- |
| `bye.1` | Marci bácsi | Ez a polgármester hókotrója. Nekem mennem kell, éjszakás vagyok. |
| `bye.2` | Dani | Most hagy itt? Még meg se találtuk. |
| `bye.3` | Marci bácsi | Mindent megnéztünk, amit sötétben lehet. Maradj a házban, fiam, és zárd be az ajtót. |
| `bye.4` | Marci bácsi | És bármit hallasz az éjjel, ne menj le. |
| `clue.heard.say` | Dani (magában) | Bármit hallok? Egy szóval sem mondtam neki, hogy hallottam valamit. |
| `clue.heard.note` | napló | Marci bácsi óva intett attól, amit hallani fogok. Én egy szóval sem említettem neki a kopogást. |

### Gábor

| Id | Ki | Szöveg |
| --- | --- | --- |
| `gabor.hello.1` | Gábor | Jó estét! Rácz Gábor vagyok, a polgármester. |
| `gabor.hello.2` | Gábor | Egy autó áll a falu végén, félig már belepte a hó. Az öné? |
| `gabor.hello.3` | Dani | Az enyém, elakadtam vele. Keresztes Dániel vagyok. Eltűnt a nagyapám, Antal. |
| `gabor.hello.4` | Gábor | Antal bácsi? Ilyen időben? Ez szörnyű. Bemehetek egy percre? |
| `gabor.hello.5` | Dani | A segélyhívó szerint reggelig senki nem jut fel ide. De magának van hókotrója. |
| `gabor.hello.6` | Gábor | A falu utcáival elbírok, a hágóval én sem. Reggel hozok embereket, és átfésüljük az erdőt. |
| `gabor.hello.7` | Gábor | Addig itt senki nem tehet semmit. Higgye el, nekem is nehéz ezt mondani. |

Ezután a kérdések következnek:

**`g.now`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.now` | Dani | Reggelre megfagyhat. Most kellene keresni. |
| `g.now.answer` | Gábor | Megértem. De sötétben, ebben a hóban csak még valakit elveszítünk. |
| `g.now.2` | Gábor | Antal bácsi jobban ismeri ezt a környéket, mint bárki. Biztosan behúzódott valahová. |

**`g.papa`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.papa` | Dani | Jól ismeri a nagyapámat? |
| `g.papa.answer` | Gábor | Az egész falu ismeri. Aknász volt a bányában, amikor még az apám vezette az üzemet. |
| `g.papa.2` | Gábor | Derék ember, de az utóbbi időben furcsákat mondogatott. |
| `g.papa.3` | Dani | Miket? |
| `g.papa.4` | Gábor | Régi történeteket a bányáról. Ebben a korban már összekeveredik, mi történt meg, és mi nem. |

**`g.marci`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.marci` | Dani | Az előbb ment el innen Marci bácsi, a szomszéd. Ismeri? |
| `g.marci.answer` | Gábor | Az éjjeliőrt? Hogyne. Még apám vette fel az üzemhez. |
| `g.marci.2` | Gábor | Csendes ember, senki nem tud róla sokat. Apám októberben meghalt, én meg megtartottam. |
| `g.marci.after` | Dani (magában) | Elmentek egymás mellett a kapuban, és nem is köszöntek. |

**`g.mine`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.mine` | Dani | Mi lesz a régi bányával? |
| `g.mine.answer` | Gábor | Huszonhetedikén elárasztjuk. Beszakadások, gáz, elhagyott vágatok, csak a baj van vele. |
| `g.mine.2` | Dani | Három nap múlva? Az ünnepek alatt? |
| `g.mine.3` | Gábor | Minél előbb, annál jobb. Akkor végre nyugalom lesz. |

**`g.knock`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.knock` | Dani | Kopogást hallottam a padló alól. Három ütést, egymás után. |
| `g.knock.answer` | Gábor | Régi ház ez. Éjszaka mindenfélét hallani benne. |
| `g.knock.2` | Dani | Ez nem olyan volt. Túl szabályos. |
| `g.knock.3` | Gábor | Hűlnek a csövek. Ennyi az egész. |

**`g.end`** · feltétel: –

| Id | Ki | Szöveg |
| --- | --- | --- |
| `g.end` | Dani | Köszönöm, hogy benézett. Reggel várom. |

A `g.end` után:

| Id | Ki | Szöveg |
| --- | --- | --- |
| `gabor.ask.1` | Gábor | Még valami. Antal bácsi nem hagyott itt iratokat? Régi bányapapírokat, térképeket? |
| `gabor.ask.2` | Dani | Nem láttam ilyesmit. Miért fontos ez most? |
| `gabor.ask.3` | Gábor | Csak a bánya lezárásához kellenének. Tudja, a hivatal. A dolgozószobában sincs semmi? |
| `gabor.ask.4` | Dani | Az zárva van, és nincs hozzá kulcsom. |
| `gabor.ask.5` | Gábor | Értem. És az a kép ott magánál… elvihetném? Az üzem archívumába kellene. |
| `gabor.ask.6` | Dani | Nem. Ez a nagyapámé. Amíg elő nem kerül, nálam marad. |
| `gabor.ask.7` | Gábor | Persze. Természetesen. |
| `gabor.ask.8` | Gábor | Zárja be utánam az ajtót, és várja meg a reggelt. |
| `gabor.ask.9` | Gábor | És ne kutakodjon egyedül. Egy ilyen régi házban könnyen baja esik az embernek. |
| `clue.papers.say` | Dani (magában) | Papáról egyszer kérdezett. A papírjairól háromszor. |
| `clue.papers.note` | napló | A polgármestert jobban érdeklik Papa iratai, mint az, hogy hol van. A fényképet is el akarta vinni. |

**[ÚJ]** „Hűlnek a csövek”: ugyanezt mondta az apja 1986-ban Antalnak. A 4. fejezetben, a diszpécserszalagnál nyer értelmet.

### Zárás

| Id | Szöveg |
| --- | --- |
| `alone.again` | Megint csend van. Ketten is jártak itt, és most kevesebbet értek, mint előtte. |
| `lamp.see` | Valaki áll odakint, a kerítésnél. Lámpa van nála… olyan fehér a lángja, mint a régi bányászlámpáké. Nem mozdul. Csak áll, és néz. |
| `lamp.out` | Nem kialudt. Eloltotta. Észrevette, hogy figyelem… és nem akarja, hogy megtudjam, ki az. |
| `title.chapter2` | 2. fejezet: Nyomok a hóban |

### Súgó, napló és felület

| Id | Szöveg |
| --- | --- |
| `hint.phoneCall` | Az előszobában van egy vezetékes telefon. Onnan tudok segítséget hívni. |
| `hint.doorbell` | Csöngettek. Meg kellene néznem, ki az. |
| `hint.marci` | Marci bácsi a konyhában vár. Beszélnem kell vele, mielőtt elindulunk. |
| `hint.coat` | Így nem mehetek ki. A kabátom az előszobában van. |
| `hint.gabor` | Gábor a kandallónál vár. Beszélnem kell vele. |
| `hint.bootPrint` | Azok a nyomok a kapunál… a mérőlécemmel meg tudnám nézni, mekkorák. |
| `hint.woodshed` | A fáskamrát még nem néztem meg, a ház mellett. |
| `hint.well` | A kút a kert másik oldalán van. Azt is meg kell néznem. |
| `question.whoCame` | Ki járt itt délután, mielőtt megjöttem? |
| `question.howLeft` | Hogyan ment el, ha kifelé nem vezet nyom? |
| `question.papers` | Mi lehet Papa irataiban, ami a polgármesternek ennyire kell? |
| `backDoor.no` | Azon most nem megyek ki. Arra csak a sötét van. |
| `action.call` | Telefonál |
| `action.coat` | Felveszi a kabátot |
| `action.talk` | Beszél |
| `action.measure` | Megmér |
| `speaker.man` | Férfi |
| `speaker.marci` | Marci bácsi |
| `speaker.gabor` | Gábor |
| `speaker.operator` | Diszpécser |
| `menu.chapter2` | 2. fejezet |

Hangfeliratok: `[Csengő]`, `[Hókotró közeledik]`, `[A motor elhalkul]`.

---

## 8. Jelenetek

### 8.1 A hívás

Az 1. fejezet fekete képéről nyílik fel a kép: Dani a nappaliban áll, a képet a zsebébe teszi. A telefonhoz lépve a kagylóból tárcsahang szól, a diszpécser hangja vékony, telefonos. A játékos nézelődhet, elmenni nem tud. A vége után bontott vonal hangja.

### 8.2 Csengő

0. Marci bácsi az utcáról, a kapun át gyalog jön, kb. 40 mp alatt. A nappali ablakából látszik a lámpája. Aki kint elé megy vagy nyitott ajtóval várja, azt csengetés nélkül szólítja meg.
1. Csengőszó a csendben.
2. Az ajtóban sötét alak, alulról a lámpája világítja. Nem köszön. **3 mp-ig csak nézi Danit**, a lámpát lassan feljebb emeli.
3. „…Jóságos ég.” Utána elmosolyodik, és bemutatkozik.
4. A konyhába megy, a kisasztalra teszi a termoszt és a bögrét. Az ajtónál áll meg, háttal a kamrának. Ha a játékos a kamrába megy, a tekintetével követi.

### 8.3 Keresés

- **Kabát:** Dani kabátja a fogason lóg, E-vel veszi fel, és a fejezet végéig rajta marad. (Az 1. fejezetben végig rajta van, a fogas ott üres.) Marci bácsi érkezése előtt kabát nélkül is kimehet. Amíg Marci bácsi bent van, kabát nélkül a bejárat nem nyílik, nyitott ajtón sem lehet kimenni, és minden próbálkozásra rászól. A „Menjünk.” után magától is szól, és csak akkor indul, ha Dani felvette.
- Marci bácsi elöl megy a lámpával: bejárat → fáskamra → kút. Mindkét helyen megvárja a játékost, és addig nem indul tovább, amíg az nem nézte meg a helyet.
- A megjegyzéseit csak a közelben lévő játékosnak mondja (7 m). Ha Dani a fáskamra megnézése után 12 mp-ig nincs a közelében, szó nélkül továbbmegy a kúthoz. Ha a kutat Dani már megnézte, Marci bácsi a fáskamránál marad.
- Ha a játékos másfelé megy, nem szól utána. Ha visszanéz, a lámpa fénye mindig felé fordul.
- Friss nyomokat hagy, ezek mérhetők.
- Az asztal, a bögre és a tál a keresés alatt is megnézhető, egyedül.

### 8.4 A hókotró

1. Motorhang az utca felől, sárga forgófény söpör végig a havon. A reflektor a kapun át az udvarra vág.
2. Marci bácsi eloltja a lámpáját. Elköszön, és a kapuban, a fény szélén elmegy Gábor mellett. **Nem köszönnek egymásnak.**
3. A havas szélvédőn át látszik, hogy Gábor a volánnál ül. A fényszórók és a tetőn lévő négy lámpa világít. Kiszáll, becsapja az ajtót, és végig a fény előtt jön, az arca csak a házban látszik. A nappaliban a tűz elé áll.
4. Kérdések (7. fejezet). Közben kétszer a dolgozószoba ajtajára néz.
5. Távozik, beszáll, a motor elhalkul, a forgófény eltűnik. A falióra újra hallatszik.

### 8.5 A lámpa a kertben

A fejezet csúcspontja. Itt is a csend a fontos.

| Idő | Esemény |
| --- | --- |
| 0,0 mp | A szél elül, a hóesés gyérül |
| 3,0 mp | A kerítés túloldalán, az utcán meggyullad egy kicsi, fehéres láng. Mögötte alig kivehető alak |
| amikor a játékos ránéz | „Valaki áll odakint, a kerítésnél. Lámpa van nála… olyan fehér a lángja, mint a régi bányászlámpáké. Nem mozdul. Csak áll, és néz.” |
| ránézés után 13 mp | A láng elalszik. Ha a játékos 12 m-nél közelebb megy, azonnal, és az alak elfut |
| +2 mp | „Nem kialudt. Eloltotta. Észrevette, hogy figyelem… és nem akarja, hogy megtudjam, ki az.” |
| +10,7 mp | Vágás feketére, fejezetcím |

- Az irányítás a játékosnál marad. Ha 30 mp-ig nem néz oda, a láng megmozdul, és a fénye átsuhan a nappali ablakán.
- Amíg ég a láng, az alak nem mozdul, és nem jön közelebb. Ha messziről nézik, az eloltás után elsétál a sötétben. Ha Dani közeledik, gyorsan elfut: a kapu nyílása előtt, vagy ha Dani a kapunál van, a másik irányba.
- Az átsuhanó fény csak akkor látszik, ha a játékos a nappaliban van. Ha addig sem néz oda, időnként megismétlődik.
- A jelenet alatt az ablaküveg nem csillan: a kandalló tükörképe összetéveszthető volna a lánggal.
- Az udvarnak a ház mögötti részéről a kert vége nem látszik, ott a jelenet nem indul el.

---

## 9. Hang

Szinkronhang nincs. Új `SPEAKERS` bejegyzések: `marci`, `gabor`, `operator` (telefonos sávszűréssel). A szereplők mormogása **térbeli**, a szájuktól szól, és ugyanúgy tompul a falon át, mint a többi hang.

| Id | Hang | Típus |
| --- | --- | --- |
| `doorbell` | Halk, kétszólamú ajtócsengő (ding-dong) | térbeli |
| `phone_line` | Tárcsahang, bontott vonal | nem térbeli, Dani fülénél szól |
| `carbide_hiss` | Karbidlámpa halk sziszegése | térbeli |
| `plow_loop` | Hókotró járó motorja | térbeli |
| `lamp_light`, `lamp_out` | Lámpa meggyújtása, eloltása | térbeli |
| `cup_down` | Bögre az asztalon | térbeli |
| `ruler` | Mérőléc a havon | játékos |

Mind saját szintézis (`tools/generate_audio.py`). A rádió végig néma. A bányából kopogás ebben a fejezetben **nem** hallatszik: a hiánya nyugtalanít.

---

## 10. Technikai változások

- **Fejezetek:** a `StoryMachine` fejezetenként külön tiszta függvény lesz, közös alappal. Az 1. fejezet viselkedése és tesztjei nem változnak.
- **Mentés:** új verzió, fejezetszámmal, jelzőkkel és feltett kérdésekkel. A régi mentés 1. fejezetként betöltődik.
- **Menü:** az 1. fejezet végén a cím után a 2. fejezet indul. Aki egyszer eljutott a 2. fejezetig, a főmenüből is onnan kezdheti.
- **Szereplők:** `src/world/characters/`. Csontvázas modell, egy anyag, legfeljebb 25 000 háromszög és két 2K textúra szereplőnként. A helyiség lámpáinak fényét ugyanúgy kapják, mint a tárgyak. Egyszerre legfeljebb kettő látszik.
- **Útvonal:** kézzel kijelölt pontok a `config.ts`-ben. Ajtón áthaladáskor az ajtó kinyílik. Ha a játékos az útjában áll, a szereplő megáll, és 4 másodpercig vár. Utána kikerüli; ha nincs hely mellette, lassan odébb tolja.
- **Teljesítmény:** a `SPEC.md` 9.4 kerete változatlan. A teljes letöltés a 2. fejezettel együtt is 90 MB alatt marad.
- **Dani teste belső nézetben** (`src/player/PlayerBody.ts`): láb és törzs, pulóverben vagy kabátban, fej és kéz nélkül. A lépést a `gait.ts` a megtett út szerint számolja, ezért a talp nem csúszik, és a lábnyomra esik. Árnyékot nem vet. A prológusban, a családi fotónál és a záró jelenetben rejtve van.

### Beszerzendő modellek

Ezeket te töltöd le, a pontos fájllistát a mérföldkövek elején, forrással és licenccel adom meg.

| Fájl | Mi ez | Javasolt forrás |
| --- | --- | --- |
| `marci.glb` | Idős férfi, teljes alak | Microsoft Rocketbox (MIT): `Male_Adult_03` |
| `gabor.glb` | Középkorú férfi, teljes alak | Microsoft Rocketbox (MIT) |
| mozgások | Állás, beszéd, séta | Microsoft Rocketbox (MIT), ugyanahhoz a csontvázhoz; a lista az `ASSETS.md`-ben |
| `telephone.glb` | Tárcsás vezetékes telefon | CC0 vagy CC BY |
| `thermos.glb`, `mug.glb` | Termosz, zománcos bögre | CC0 vagy CC BY |
| `carbide_lamp.glb` | Karbidlámpa | CC0 vagy CC BY |
| `snow_plow.glb` | Hókotró vagy tolólapos teherautó | CC0 vagy CC BY |

A sapkát, a sálat, a mérőlécet, a csengőt és a süteményestálat én készítem. Hiányzó modell helyén szürke doboz áll.

---

## 11. Mérföldkövek

| # | Tartalom | Elfogadási feltétel |
| --- | --- | --- |
| **M8** Szereplőpróba | Marci bácsi az ajtóban: áll, néz, beszél, öt métert sétál | Képernyőképen és mozgásban is elfogadod. Teljesül a teljesítménykeret |
| **M9** Fejezetváz és párbeszéd | Átmenet, mentés, telefon, csengő, kérdések, minden szöveg | Az 1. fejezetből indulva a `search` lépésig végigjátszható; régi mentés betöltődik |
| **M10** Keresés és mérés | Útvonalak, fáskamra, kút, nyommérés | A két nyom összevethető; a szereplő sosem akad el, és nem zárja be a játékost |
| **M11** Gábor és a lámpa | Hókotró, Gábor jelenete, záró jelenet | A fejezet elejétől a végéig végigjátszható |
| **M12** Csiszolás | Hangok, fények, súgó, mérés | 12–18 perc elakadás nélkül; a kipróbálók meg tudják mondani, ki járt a házban délután |

**Az M8 a döntési pont.** Ha a szereplő közelről nem hihető, a jelenetek átírhatók: Marci bácsi végig az ajtóban, félhomályban marad, Gábor csak a hókotró fénye előtt, sziluettként látszik. A szövegek így is használhatók.

### Tesztek

- A `gabor` nem indul `woodshed` vagy `well` nélkül.
- A `doorbell` nem indul, amíg a játékos az udvaron van.
- Nyomhoz kötött kérdés a nyom nélkül nem látszik; feltett kérdés nem jön vissza.
- Mérés nélkül is elérhető a fejezet vége.
- Az 1. fejezet mentése hibátlanul betöltődik.
- Minden párbeszédben minden kérdéssorrend a befejező mondathoz vezet.
- Minden szövegazonosító létezik, és a mormogás belefér a felirat idejébe.
- Végigjátszás valódi gombokkal, konzolhiba nélkül.

---

## 12. Amit a specifikáció hozzátett

**Új elemek a történethez képest**

1. Marci bácsi megdöbben Dani arcán.
2. Marci bácsi két éve lakik a szomszédban, ezért Dani nem ismeri.
3. „Bármit hallasz, ne menj le”: elszólja magát.
4. Antal bányászlámpája hiányzik a fáskamrából.
5. A csizma sarka csorba, a játékos ezt is összevetheti.
6. Dani mérőlécet hord magánál.
7. Gábor az apja szavait ismétli: „Hűlnek a csövek.”
8. A telefon az 1. fejezet előszobájában is megjelenik.

**Kockázatok**

| Kockázat | Kezelés |
| --- | --- |
| Az élő szereplők elrontják a hangulatot | M8 próba, sál, félhomály, távolságtartás |
| A játékos túl korán rájön, ki Marci bácsi | A nyomok csak azt bizonyítják, hogy járt a házban. A kilétére semmi nem utal |
| Párbeszéd közben lelassul a játék | Legfeljebb kilenc rövid kérdés, bármikor befejezhető |
| A mérés nehéz vagy unalmas | Kétszer 10 mp, elhagyható, a léc a helyére ugrik |
