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
| Fáskamra | a melléképület fásszín fele, −8,95; 4,6 | Mostantól be lehet nézni; üres szög a falon |
| Kút | 12,6; 17,6 | Megnézhető |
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
| `doorbell` | 18:40 | `alone` után 60 mp, **és** a játékos a házban van | Csengő. 40 mp-enként ismétlődik, amíg ki nem nyitják az ajtót |
| `marci` | 18:40 | A bejárati ajtó kinyitása | Marci bácsi megérkezik (8.2). Kérdezni lehet |
| `search` | 18:50 | „Menjünk.” választása | Keresés az udvaron (8.3) |
| `gabor` | 19:00 | `woodshed` **és** `well` megvan, utána 20 mp | A hókotró fénye. Marci bácsi távozik, Gábor bejön (8.4) |
| `aloneAgain` | 19:20 | Gábor elment | Csend. Utolsó lehetőség mérni és körülnézni |
| `lamp` | 19:40 | `aloneAgain` után 45 mp, **és** a játékos a nappaliban van, vagy az udvaron, a fénytől legalább 14 m-re | A lámpa a kertben (8.5) |
| `end` | 19:45 | Jelenet vége | Fejezetcím, főmenü |

**Szabályok**

- Az 1. fejezet szabályai érvényesek: vizsgálódás, napló és párbeszéd közben nem indul jelenet, utána 3 mp türelmi idő van.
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
| `cup` | A bögre, miután Marci bácsi letette | – | „Szenes a keze.” kérdés |
| `carbide` | Marci bácsi 1,5 m-es körében, 3 mp után | – | „Karbidszaga van.” kérdés |
| `bootPrint` | Mindkét nyomsor megmérve | – | „Maga járt itt délután.” kérdés |
| `bejgli` | Üres süteményestál, a bejgli említése után | – | – |
| `woodshed` | Üres szög a fáskamrában | igen | – |
| `well` | A kút | igen | – |
| `heard` | Marci bácsi búcsúmondata után, magától | igen | – |
| `papers` | Gábor harmadik kérdése után, magától | igen | – |

### Nyommérés (új művelet)

1. A nyomra nézve a felirat „Megmér”. Dani leguggol, a kamera a nyom fölé kerül, mellé fektet egy fehér, beosztásos mérőlécet. (Fotórestaurátor, ilyen mindig van nála. **[ÚJ]**)
2. A játékos az egérrel a nyom sarkához tolja a lécet. Ha 5 mm-en belül van, a léc a helyére áll, és a hossz leolvasható.
3. Kétszer kell elvégezni: a **délutáni** nyomon és **Marci bácsi friss** nyomán. A sorrend mindegy. Marci bácsi nyomai a `marci` lépéstől vannak a hóban, és a fejezet végéig megmaradnak.
4. A második mérés után a két nyom 4 mp-ig egymás mellett látszik. Ugyanaz a hossz, ugyanaz a csorba.

A játékos saját nyoma is megmérhető: 26 centi. Ez csak visszajelzés, nem nyom.

---

## 6. Párbeszéd

- A szereplőre nézve a felirat „Beszél”. A mozgás leáll, nézelődni lehet, a szereplő Danira néz.
- Alul legfeljebb **négy** választható mondat. Választás: 1–4 vagy görgő és E. A befejező mondat mindig az utolsó. Ha több kérdés is feltehető, előre a nyomokból nyíló új kérdések kerülnek, utánuk a többi a 7. fejezet sorrendjében; a feltett kérdés helyére a következő lép.
- Egy kérdés egyszer tehető fel. A nyomhoz kötött kérdés a listában **alá van húzva**, amíg új.
- A válasz felirat és mormogás. E-vel továbbléptethető.
- Időkorlát nincs, rossz válasz nincs. Ami elhangzott, a naplóba kerül.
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

Véglegesek. A helyük a `src/story/chapter2/texts.hu.ts`.

### Hívás

| Id | Ki | Szöveg |
| --- | --- | --- |
| `call.start` | Dani | Hívnom kell valakit. |
| `call.op1` | Diszpécser | Segélyhívó. Miben segíthetek? |
| `call.dani1` | Dani | Eltűnt a nagyapám. Nyolcvanéves. |
| `call.op2` | Diszpécser | A hágót lezárták. Reggelig senki nem jut fel önökhöz. |
| `call.dani2` | Dani | És addig? |
| `call.op3` | Diszpécser | Maradjon a házban. Kérjen segítséget a szomszédoktól. |
| `call.end` | Dani | Reggelig egyedül. |

Dani a kopogást itt még nem említi. Ez fontos: a fejezetben senkitől nem tudhatja meg más.

### Marci bácsi: érkezés

| Id | Ki | Szöveg |
| --- | --- | --- |
| `marci.bell` | Férfi | Van itthon valaki? |
| `marci.face` | Férfi | …Jóságos ég. |
| `marci.dani1` | Dani | Jó estét. Ki maga? |
| `marci.name` | Férfi | Ne haragudj, fiam. Megijedtem. Marci vagyok, innen a szomszédból. |
| `marci.tea` | Marci bácsi | Láttam, hogy ég a villany. Hoztam teát. Antal merre van? |
| `marci.dani2` | Dani | Eltűnt. Pedig a hóban nincs nyom kifelé. |
| `marci.search` | Marci bácsi | Akkor keressük meg. De előbb igyál valamit, hideg van. |

**[ÚJ]** Az ijedtség oka: Dani arca Imréé. A játékos a tükörjelenet után sejtheti. Dani nem ismeri Marci bácsit, mert az csak két éve költözött a szomszédba.

### Marci bácsi: kérdések

| Id | Feltétel | Dani | Marci bácsi |
| --- | --- | --- | --- |
| `m.when` | – | Mikor látta utoljára? | Tegnap, a kapunál. Nem volt jókedvében. |
| `m.job` | – | Régóta lakik itt? | Két éve. Éjjeliőr vagyok az aknánál. Nincs ott már mit őrizni. |
| `m.photo` | – | Ismeri ezt az embert? | Nem. Régi kép. |
| `m.cellar` | `cellarHook` (1. fejezet) | Eltűnt a pincekulcs. | Ne is menj le oda. Rossz a lépcső. |
| `m.coal` | `cup` | Szenes a keze. | Begyújtottam otthon. |
| `m.carbide` | `carbide` | Karbidszaga van. | A régi lámpámat hordom. Az nem fagy be, mint az elem. |
| `m.boots` | `bootPrint` | Maga járt itt délután. | …Délután hoztam neki bejglit. |
| `m.out` | `m.boots` után | És hogyan ment el? | Ahogy jöttem. Elfújta a szél a nyomomat. |
| `m.go` | – | Menjünk. | Kezdjük a fáskamránál. |

Dani megjegyzései, belső hangon:

| Id | Mikor | Szöveg |
| --- | --- | --- |
| `m.photo.after` | `m.photo` után | Oda se nézett. |
| `m.out.after` | `m.out` után | Az egyiket elfújta, a másikat nem? |

A `m.when` és a `m.boots` válasza ellentmond egymásnak. Ha mindkettő elhangzott, a naplóban a kettő egymás mellé kerül, külön magyarázat nélkül.

A beszélgetés a `search` alatt is folytatható, amíg Marci bácsi ott van.

### Keresés és nyomok

| Id | Szöveg |
| --- | --- |
| `clue.phoneCall.note` | A hágó járhatatlan. Reggelig nem jön segítség. |
| `clue.cup.say` | Fekete ujjnyomok. |
| `clue.cup.note` | Szénpor Marci bácsi bögréjén. |
| `clue.carbide.say` | Ez a szag… mint a régi bányászlámpák. |
| `clue.carbide.note` | Marci bácsinak karbidszaga van. |
| `measure.old` | Harminc centi. A sarka csorba. |
| `measure.marci` | Ez is harminc. |
| `measure.own` | Huszonhat. Ez az enyém. |
| `clue.bootPrint.say` | Ugyanaz a csorba. |
| `clue.bootPrint.note` | A délutáni nyom Marci bácsi csizmájáé. |
| `clue.bejgli.say` | Bejgli nincs sehol. |
| `clue.bejgli.note` | Marci bácsi szerint délután bejglit hozott. Nincs a konyhában. |
| `clue.woodshed.say` | Itt lógott a bányászlámpája. |
| `clue.woodshed.note` | Papa bányászlámpája eltűnt. Ahová ment, ott sötét van. |
| `clue.well.say` | Érintetlen a hó rajta. Hála istennek. |
| `clue.well.note` | A kúthoz senki nem nyúlt. |
| `search.marci1` | Marci bácsi: Biztos kölcsönadta valakinek. |
| `search.marci2` | Marci bácsi: Nézzük meg a kutat is. |
| `search.marci3` | Marci bácsi: Karácsonykor mindig sokáig ég nála a villany. Minden évben. |

**[ÚJ]** Az eltűnt bányászlámpa. Antal magával vitte, amikor lement Pállal.

### Marci bácsi: búcsú

| Id | Ki | Szöveg |
| --- | --- | --- |
| `bye.marci1` | Marci bácsi | Ez a polgármester. Nekem mennem kell, éjszakás vagyok. |
| `bye.marci2` | Marci bácsi | Maradj a házban, fiam. Bármit hallasz, ne menj le. |
| `clue.heard.say` | Dani | Nem is mondtam, hogy hallottam valamit. |
| `clue.heard.note` | napló | Marci bácsi tud a hangokról. Én nem szóltam róluk. |

### Gábor

| Id | Ki | Szöveg |
| --- | --- | --- |
| `gabor.hello` | Gábor | Jó estét! Rácz Gábor, a polgármester. Öné az autó a falu végén? |
| `gabor.dani1` | Dani | Az enyém. Eltűnt a nagyapám. |
| `gabor.in` | Gábor | Antal bácsi? Ilyen időben? Bemehetek? |
| `gabor.help` | Gábor | Reggel hozok embereket. Addig itt senki nem tehet semmit. |
| `gabor.ask1` | Gábor | Iratokat nem hagyott itt? Régi bányapapírokat? |
| `gabor.dani2` | Dani | Nem láttam. |
| `gabor.ask2` | Gábor | A dolgozószobában sem? |
| `gabor.dani3` | Dani | Az zárva van. |
| `gabor.ask3` | Gábor | Az a kép ott magánál… elvihetném? Az üzem archívumába kellene. |
| `gabor.dani4` | Dani | Nem. Ez a nagyapámé. |
| `gabor.smile` | Gábor | Persze. Természetesen. |
| `gabor.bye` | Gábor | Zárja be az ajtót. És ne kutakodjon egyedül. Még baja esik. |
| `clue.papers.say` | Dani | Papáról egyszer kérdezett. A papírjairól háromszor. |
| `clue.papers.note` | napló | A polgármestert Papa iratai érdeklik. |

Kérdések a `gabor.help` és a `gabor.ask1` között:

| Id | Feltétel | Dani | Gábor |
| --- | --- | --- | --- |
| `g.now` | – | Most kellene keresni. | Sötétben csak még valakit elveszítünk. |
| `g.marci` | – | Ismeri Marci bácsit? | Az éjjeliőrt? Hogyne. Még apám vette fel. |
| `g.mine` | – | Mi lesz a bányával? | Huszonhetedikén elárasztjuk. Akkor végre nyugalom lesz. |
| `g.knock` | – | Kopogást hallottam a padló alól. | Régi ház. Hűlnek a csövek. |
| `g.end` | – | Köszönöm, hogy jött. | *(folytatódik: `gabor.ask1`)* |

**[ÚJ]** „Hűlnek a csövek”: ugyanezt mondta az apja 1986-ban Antalnak. A 4. fejezetben, a diszpécserszalagnál nyer értelmet.

### Zárás

| Id | Szöveg |
| --- | --- |
| `alone.again` | Megint csend van. |
| `lamp.see` | Valaki áll a kertben. |
| `lamp.out` | Nem kialudt. Eloltották. |
| `title.chapter2` | 2. fejezet: Nyomok a hóban |

### Súgó, napló és felület

| Id | Szöveg |
| --- | --- |
| `hint.phoneCall` | Az előszobában van egy telefon. |
| `hint.doorbell` | Csöngettek. |
| `hint.bootPrint` | Azok a nyomok a kapunál… vajon mekkorák? |
| `hint.woodshed` | A fáskamrát még nem néztem meg. |
| `hint.well` | A kút a kert másik oldalán van. |
| `question.whoCame` | Ki járt itt délután? |
| `question.howLeft` | Hogyan ment el, ha nincs nyoma? |
| `question.papers` | Mi van Papa irataiban? |
| `backDoor.no` | Azon most nem megyek ki. |
| `action.call` | Telefonál |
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

1. Egyetlen, túl hangos csengőszó a csendben.
2. Az ajtóban sötét alak, alulról a lámpája világítja. Nem köszön. **3 mp-ig csak nézi Danit**, a lámpát lassan feljebb emeli.
3. „…Jóságos ég.” Utána elmosolyodik, és bemutatkozik.
4. A konyhába megy, a kisasztalra teszi a termoszt és a bögrét. Az ajtónál áll meg, háttal a kamrának. Ha a játékos a kamrába megy, a tekintetével követi.

### 8.3 Keresés

- Marci bácsi elöl megy a lámpával: bejárat → fáskamra → kút. Mindkét helyen megvárja a játékost, és addig nem indul tovább, amíg az nem nézte meg a helyet.
- Ha a játékos másfelé megy, nem szól utána. Ha visszanéz, a lámpa fénye mindig felé fordul.
- Friss nyomokat hagy, ezek mérhetők.
- Az asztal, a bögre és a tál a keresés alatt is megnézhető, egyedül.

### 8.4 A hókotró

1. Motorhang az utca felől, sárga forgófény söpör végig a havon. A reflektor a kapun át az udvarra vág.
2. Marci bácsi eloltja a lámpáját. Elköszön, és a kapuban, a fény szélén elmegy Gábor mellett. **Nem köszönnek egymásnak.**
3. Gábor végig a fény előtt jön, az arca csak a házban látszik. A nappaliban a tűz elé áll.
4. Kérdések (7. fejezet). Közben kétszer a dolgozószoba ajtajára néz.
5. Távozik, a motor elhalkul, a forgófény eltűnik. A falióra újra hallatszik.

### 8.5 A lámpa a kertben

A fejezet csúcspontja. Itt is a csend a fontos.

| Idő | Esemény |
| --- | --- |
| 0,0 mp | A szél elül, a hóesés gyérül |
| 3,0 mp | A kert végében meggyullad egy kicsi, fehéres láng. Mögötte alig kivehető alak |
| amikor a játékos ránéz | „Valaki áll a kertben.” |
| ránézés után 10 mp | A láng elalszik. Ha a játékos 12 m-nél közelebb megy, azonnal |
| +2 mp | „Nem kialudt. Eloltották.” |
| +5 mp | Vágás feketére, fejezetcím |

- Az irányítás a játékosnál marad. Ha 30 mp-ig nem néz oda, a láng megmozdul, és a fénye átsuhan a nappali ablakán.
- Az alak nem mozdul, és nem jön közelebb.

---

## 9. Hang

Szinkronhang nincs. Új `SPEAKERS` bejegyzések: `marci`, `gabor`, `operator` (telefonos sávszűréssel). A szereplők mormogása **térbeli**, a szájuktól szól, és ugyanúgy tompul a falon át, mint a többi hang.

| Id | Hang | Típus |
| --- | --- | --- |
| `doorbell` | Halk, kétszólamú ajtócsengő (ding-dong) | térbeli |
| `phone_line` | Tárcsahang, bontott vonal | térbeli |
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
- **Útvonal:** kézzel kijelölt pontok a `config.ts`-ben. Ajtón áthaladáskor az ajtó kinyílik. Ha a játékos az útjában áll, a szereplő megáll és vár.
- **Teljesítmény:** a `SPEC.md` 9.4 kerete változatlan. A teljes letöltés a 2. fejezettel együtt is 90 MB alatt marad.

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
