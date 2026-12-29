# A harmadik teríték: fejlesztési specifikáció, 3. fejezet

**A kopogó ház** · Állapot: **jóváhagyva** · 2026-12-27

A közös szabályok a `SPEC.md`-ben, a szereplők és a párbeszéd szabályai a `SPEC-2.md`-ben vannak. Itt csak az új vagy eltérő részek szerepelnek. A teljes történet a `STORY.md`-ben van.

Az **[ÚJ]** jelölés olyan ötlet, amely ebben a specifikációban született. A felhasználó mindet elfogadta, a szövegekkel együtt, a `STORY.md` már tartalmazza őket. A meghozott döntések a 13. fejezetben vannak.

---

## 1. Cél és terjedelem

15–20 perc, 19:45-től kb. 20:50-ig, a házban, a padláson és a pince alatti táróban.

**A fejezet íve:** Dani a nagyapja papírjait keresi, és a padláson egy naplót talál. Negyven év karácsonyai, szinte mindegyik mellett ugyanaz a szó: „Csend.” Miközben olvas, lent elfordul egy kulcs a pinceajtóban. Valaki végigmegy a házon, lámpával, álarcban. Nem bántja Danit, csak ki akarja terelni. Aztán visszamegy oda, ahonnan jött, és nyitva hagyja az ajtót.

**Kérdés, amelyre a fejezet választ ad:** hová tűnt Antal úgy, hogy nem hagyta el a házat? **Kérdés, amelyet maga után hagy:** ki vitte le, és ki kopog?

**Félelemkeltés:** az 1. fejezetben a ház üres volt, a 2.-ban vendégek jártak benne. Itt olyan valaki van bent, akit senki nem hívott. A fenyegetés lassú és csendes: légzés, lámpafény a deszkák között, sorban becsukódó ajtók. Hirtelen ijesztés ebben a fejezetben nincs: a szekrénynél (8.4) a játékos vár rá, és nem kapja meg.

**Benne van**

- Két új helyszín: padlás, valamint pince a táróval
- A lámpás alak, aki keres, hallgatózik, és terel
- Bújás, halk járás, a telefon fénye
- Számzáras doboz, lapozható kopogásnapló

**Nincs benne**

- Harc, a játékos halála, „vége a játéknak” képernyő
- A dolgozószoba (zárva marad, az 5. fejezetben ég le)
- Kopogás mint a játékos művelete (6. fejezet), fotóillesztés, elmélettábla
- Dani keze

---

## 2. Szereplők

### A lámpás alak

Hegedűs Pál, vagyis Marci bácsi. **Ez a 3. fejezetben nem mondható ki**, a leleplezés a 6. fejezeté.

| | |
| --- | --- |
| Megjelenés | Régi bányászmentő-álarc két kerek üveggel és bordás csővel, csuklya, sötét viaszosvászon kabát, kesztyű. Arc és haj nem látszik |
| Alap | A meglévő `marci.glb`, más ruhával. Az álarcot, a csövet és a csuklyát saját geometriából készítem |
| Tartás | Egyenes. Marci bácsi hajlott háta itt nincs meg: a görnyedés is a szerepe része volt **[ÚJ]** |
| Fény | Karbidlámpa, fehéres láng, mellmagasságban |
| Hang | Szelepes légzés, nehéz lépés. **Soha nem szólal meg** |
| Sebesség | Keresés közben 0,7 m/s, tereléskor 1,0 m/s. Soha nem fut |

**Amit a megvalósítónak tudnia kell:** Pál meg akarja ijeszteni Danit, hogy menjen el, mielőtt baja esik. Antal él, Pál zárta be a mentőkamrába. A fejezet végén a pinceajtót siettében hagyja nyitva; Dani ezt csapdának is nézheti.

### Dani

Végig egyedül van. Amit mond, azt magának mondja, dőlt betűvel. Félelmében sem lesz szellemes: tömör, de teljes mondatokban figyeli meg, amit lát.

---

## 3. Helyszín

### 3.1 Ami a házban változik

| Új vagy módosult | Hely | Megjegyzés |
| --- | --- | --- |
| Padlásfeljáró | előszoba mennyezete, kb. 6; 5,0 | Lehúzható létra zsinórral. Az 1. és a 2. fejezetben is ott van, zárva |
| Kislány fényképe | háló, keleti fal, 11,8; 6,85 | Ma is ott lóg, most le lehet venni és megfordítani |
| Ruhásszekrény | háló, 8,9; 4,36 | Bújóhely. Belülről zárt, csak a két ajtólap közti keskeny résen lehet kilátni |
| Zuhanyfal | fürdő, 10,9–11,8; 2,99 | Bújóhely guggolva |
| Pinceajtó | kamra, 4,0; 0,1 | A `hunt` végétől nyitva |
| Telefon | előszoba | Süket. Az 5. fejezetben újra megszólal |
| Lejárat a ház mögött | a ház északi falánál, x 3,3–4,7, kb. 3,5 m hosszú | Alacsony, téglából falazott, havas tetejű pincelejáró (13. fejezet, 1. döntés) |

A bejárati ajtót a fejezet elején Dani belülről bezárja. A hátsó ajtó reteszelve marad. Így aki bejön, az csak a pince felől jöhet.

### 3.2 Padlás

- A nyeregtető alatt, a ház teljes hosszában. A gerinc kelet–nyugati, a középvonalon lehet állni (kb. 2 m széles sáv), a széleken csak guggolva lehet elférni.
- Deszkapadló, a deszkák között **rések**: lentről felszűrődik a fény. Ez a 8.2 jelenet kulcsa.
- Kémény, szarufák, régi bútor letakarva, gyerekszánkó, karácsonyfadísz-doboz, Antal bányászsisakja, a zárt doboz a kémény mögött.
- Bújóhely: a kémény mögött.

### 3.3 Pince és táró

- Téglalépcső, közepén fordulóval, majd egy kb. 4 × 3,5 m-es, boltozatos pince a ház alatt: befőttespolc, krumplisláda, szenesláda.
- A falból **régi sűrítettlevegő-cső** jön ki, a végén elzárócsappal. Ezen át hallatszik a kopogás.
- A befőttespolc félre van húzva, mögötte kibontott téglafal.
- **Kutatótáró:** kb. 30 m, enyhén lejt, egy kanyarral. Ácsolat, sínek, víz a járatfenéken, az ácsolaton rozsdás tábla.
- A végén **vasrács**, lakattal. A túloldalon, 2 m-re, a földön Antal szemüvege.

---

## 4. Történeti lépések

| Lépés | Óra | Belépési feltétel | Mi történik |
| --- | --- | --- | --- |
| `papers` | 19:45 | A 2. fejezet vége vagy a fejezet indítása | Dani bezárja az ajtót, és elhatározza, hogy megkeresi Papa papírjait. A feljáró lehúzható |
| `attic` | 19:55 | Dani először fent van a padláson | A doboz megnézhető. A zárhoz egy dátum kell |
| `diary` | 20:10 | A doboz kinyílt | A napló olvasható. A két kötelező lap: az októberi bejegyzések és az utolsó lap |
| `intruder` | 20:15 | Az utolsó lap elolvasása után 12 mp. Ha Dani már lement, lásd a szabályokat | Kulcs fordul a pinceajtóban (8.2) |
| `hunt` | 20:16 | Az alak az előszobába ér | Az alak végigmegy a házon (8.3, 8.4) |
| `open` | 20:30 | Az alak lement a pincébe | Csend. A pinceajtó nyitva van |
| `cellar` | 20:35 | Dani lement a lépcsőn | Pince, cső, kibontott fal |
| `tunnel` | 20:40 | Dani bement a táróba | Nyomok, tábla, rács |
| `glasses` | 20:50 | Dani a rácsnál a szemüvegre néz | Zárójelenet (8.6) |
| `end` | – | Jelenet vége | Fejezetcím, főmenü |

**Szabályok**

- Vizsgálódás, napló és doboznyitás közben nem indul jelenet, utána 3 mp türelmi idő van. Ez a 2. fejezetből változatlan.
- **Nincs zsákutca.** Aki az egész `hunt` alatt a padláson vagy a szekrényben marad, annál az alak körbejár, és magától elmegy. A `hunt` legfeljebb 4 perc.
- Ha Dani a napló elolvasása után még az `intruder` előtt lemegy a padlásról, a jelenet akkor indul, amikor a játékos a kamrán és a konyhán kívül van.
- Mentés minden lépésváltáskor és minden nyomnál. A `hunt` közben nincs mentés: aki kilép, az `intruder` elejétől folytatja.
- Aki a 3. fejezetet a menüből kezdi, annál az előző két fejezet kötelező nyomai megtaláltnak számítanak, jelzők nélkül.

---

## 5. Nyomok

| Id | Hol | Kötelező | Mit jelent a játékosnak |
| --- | --- | --- | --- |
| `girlPhoto` | A kislány képének hátulja | igen* | „1988. III. 19. Annuska hazajött.” Honnan jött haza Dani anyja, majdnem tízévesen? |
| `diary` | A napló | igen | 39 karácsony, mindegyik mellett: „Csend.” Októbertől újra kopog valaki |
| `confession` | A napló utolsó lapja | igen | Antal gátat épített, és hallotta a kopogást mögüle. Dani lefotózza a telefonjával |
| `envelope` | A dobozban | – | Lezárt boríték: „Annának, csak neki.” Dani nem bontja fel **[ÚJ]** |
| `helmet` | Antal sisakja a padláson | – | A bilétája a 214-es |
| `chairUp` | Az étkező, a `hunt` után | – | A feldőlt szék fel van állítva, és vissza van tolva Papa helyére, az asztalfőhöz **[ÚJ]** |
| `pipe` | A pincei cső | igen | A cső a ház alól a hegybe megy. Ezen jön a kopogás |
| `twoPrints` | Sárnyom a pincében | igen | Papa nyoma csak lefelé tart, a másiké többször oda-vissza. Nem vonszolták Papát: a saját lábán ment |
| `sign` | A tábla a rácsnál | igen | „KULCS: BORBÁLA-AKNA, LÁMPAKAMRA” |
| `glasses` | A rács mögött | igen | Papa szemüvege |

\* A dátum kell a zárhoz. Ha valaki kitalálja a számokat, a doboz a kép nélkül is kinyílik.

**A két sárnyom:** Antalé ép, az idegené elmosódott. Nem mérhető, és Dani kimondja, miért nem: „A sárban elmosódtak a szélei. Ezt a nyomot nem tudom rendesen megmérni.” Így a 2. fejezet nyommérése nem leplezi le idő előtt az alakot.

---

## 6. Játékmechanika

### 6.1 Fény

A fényt Dani telefonjának lámpája adja, a `Q` kapcsolja. A padláson kapcsol be először, onnantól mindenhol használható: a házban is, mert az alak sorra lekapcsolja a villanyokat. (A játékos vissza is kapcsolhatja őket, de a kattanás hallatszik.) Az akkumulátor a fejezetben nem merül le.

- Hideg, keskeny fénykör, árnyékkal. Szemből bevilágít mindent, oldalt semmit.
- **A fény elárul:** bekapcsolt lámpával az alak kétszer olyan messziről veszi észre Danit.
- Aki a pincében vagy a táróban néhány másodpercig lekapcsolt telefonnal áll, annak a gombsúgó kiemeli a telefon gombját: a rács mögött csak ebben a fényben látszik a szemüveg.

### 6.2 Hogyan vesz észre az alak

| Amit a játékos tesz | Milyen messziről hallja meg |
| --- | --- |
| Áll | nem hallja |
| Guggolva jár | 1,5 m |
| Sétál | 4 m, falon át 2 m |
| Gyors séta | 8 m, falon át 5 m |
| Ajtót nyit vagy csuk | 6 m, falon át 4 m |

- Az alak 100°-os szögben lát, alapból 5 m-ig, és csak akkor, ha nincs köztük fal vagy csukott ajtó. Égő telefonlámpával ez a távolság kétszeres.
- A számok a `config.ts`-be kerülnek, és a kipróbálás során változhatnak.
- Kijelző vagy veszélymérő nincs. A visszajelzés a hang: ha az alak gyanakszik, **a légzése elakad**, és megáll. Ha folytatja, megnyugodott.

### 6.3 Mit tesz az alak

Négy állapot van: **jár** (végigmegy az útvonalán), **figyel** (megáll, a zaj felé fordul, 4 mp), **megnéz** (odamegy, körbevilágít, 6 mp), **terel** (látja Danit).

**Terelés:** lassan, egyenletesen Dani felé megy, és maga mögött minden ajtót becsuk. Soha nem áll Dani és a bejárat közé. Ha Dani kitér a látóteréből, 8 mp után újra **figyel**, majd **jár**.

**Ha utoléri Danit** (1,2 m-en belül, 1,5 mp-ig): felemeli a lámpát, a fény elvakítja Danit, a kép kifehéredik, majd elsötétül. Dani a ház előtt áll a hóban, az ajtó becsapódik. 10 mp múlva a zár kattan, az ajtó újra nyitható. Az alak ekkor már a pincébe tart. Ez **nem vereség**, a játékos nem veszít nyomot, csak a házon belüli jelenetek egy részét nem látja. **[ÚJ]**

### 6.4 Bújás

- Szekrény: `E` be, `E` ki. Bent csak nézelődni lehet, a résen át keskeny sáv látszik.
- Kémény és zuhanyfal: elég mögé guggolni, külön művelet nincs.
- Ha az alak **látta** Danit elbújni, a bújóhely nem véd: megáll előtte, vár, és becsukja maga után az ajtót. Nem rántja ki.

### 6.5 A doboz zárja

- Hat számtárcsa, három párban: ÉV, HÓ, NAP. A tárcsákat az egér görgője vagy a `W`, `S` forgatja, az `A`, `D` lép a következőre.
- A fedélen papírcímke Antal írásával: „A nap, amikor hazajött.”
- A megoldás: 88 03 19. Ellenőrző gomb nincs, a zár magától kattan.
- Rossz próbálkozásnak nincs következménye.

### 6.6 A napló

Kockás füzet, kézírás. Dani előbb becsukva veszi a kezébe, ekkor forgatható; E-re nyílik ki, Tab-ra kerül vissza a ládikába. A 39 bejegyzés végiglapozható, de elég az utolsó két laphoz eljutni; a füzet ott nyílik ki, ahol a szalag jelöli, októbernél.

A nyitott naplóban az egér saját mutatót mozgat. Amelyik bejegyzésről Daninak van mondanivalója, ott a mutató kézzé változik, és a szöveg kiemelődik. Kattintásra vagy E-re Dani elmondja a hozzá tartozó szöveget, magától nem beszél. Amíg beszél, nem lehet lapozni. Bejegyzések és szövegek: 1987, 1988, 1994 → `diary.silence`; 2023 → `diary.dani`; október 19-től december 11-ig → `clue.diary`; az utolsó lap → `clue.confession`.

A boríték is kézbe vehető: Dani addig tartja maga elé, amíg elmondja, mi van ráírva, aztán magától visszateszi.

---

## 7. Szövegek (jóváhagyva)

A sortörés (`<br>`) új feliratot kezd. Dani sorai mind belső gondolatok, a `glasses.call` kivételével. A mondatok tömörek, de egy-két szavas mondat csak ott maradhat, ahol a rövidsége maga a hatás: ilyen a napló „Csend.” szava és Dani kiáltása a rácsnál. A szövegek a `src/story/chapter3/texts.hu.ts`-be kerülnek.

### Kezdés és padlás

| Id | Szöveg |
| --- | --- |
| `papers.start` | Bezártam a bejárati ajtót, és kétszer is ráfordítottam a kulcsot. Ma éjjel ide már senki nem jön be. |
| `papers.think` | Gábornak nagyon kellenek Papa papírjai. Akkor előbb én nézem meg, mi van bennük.<br>Amit Papa fontosnak tartott, azt mindig a padlásra vitte. Gyerekkoromban oda nem mehettem fel. |
| `phone.dead` | Még a búgást sem hallom benne. Valahol leszakadhatott a vezeték a hó alatt. |
| `attic.first` | Hideg van idefent, és mindent vastagon belep a por.<br>Csak a kéményig vezető részt nem. Papa mostanában is gyakran feljárt ide. |
| `box.locked` | Számzár van rajta, külön az évnek, a hónapnak és a napnak.<br>A fedelére Papa ráírta: „A nap, amikor hazajött.” De kiről beszél? |
| `box.open` | Nyolcvannyolc, március tizenkilenc. Ez volt az a nap, amit Papa sosem akart elfelejteni. |
| `clue.girlPhoto.say` | Ez anyu, még kislánykorában. Papa azt írta a hátuljára: „1988. III. 19. Annuska hazajött.”<br>Akkor már majdnem tízéves volt. Honnan kellett neki hazajönnie? |
| `clue.girlPhoto.note` | Anyu gyerekkori képének hátulján ez áll: „1988. III. 19. Annuska hazajött.” Nem tudom, honnan jött haza, és nekem miért nem beszéltek róla soha. |
| `clue.helmet.say` | Ez Papa régi bányászsisakja, még rajta van a biléta is, a 214-es számmal.<br>Azt mesélte, hogy erről tudták műszak után, ki jött fel, és ki maradt lent. |
| `clue.helmet.note` | Papa bányászsisakja a padláson van, rajta a 214-es biléta. A számokból tudták, ki jött fel a műszak végén. |
| `clue.envelope.say` | Van itt egy leragasztott boríték is. Papa azt írta rá, hogy „Annának, csak neki”.<br>Ez nem nekem szól. Akármi van benne, anyunak kell felbontania, nem nekem. |
| `clue.envelope.note` | Papa dobozában van egy lezárt boríték, anyunak címezve: „Annának, csak neki.” Nem bontottam fel. |

### A napló lapjai (Antal írása)

| Lap | Szöveg |
| --- | --- |
| Borító belül | Ebbe a füzetbe csak a karácsonyokat írom. |
| 1987 | XII. 24. Kimentem az aknához, és éjfélig ültem a gátnál. Csend. |
| 1988 | XII. 24. Ez az első karácsonyunk az új házban. A pincéből is meghallanám, ha szólna. Csend. |
| 1989–2025 | XII. 24. Csend. *(minden sor ugyanaz, a kézírás évről évre bizonytalanabb)* |
| 1994 | XII. 24. Annus megkérdezte, kinek terítek negyediknek. Azt mondtam neki, hogy a vendégnek. Csend. |
| 2023 | XII. 24. Dani idén egyszer sem jött el hozzám. Megértem, neki már megvan a maga élete. Csend. |
| 2026. X. 19. | Ma éjjel kopogott valaki a pincében. Sokáig ültem a lépcsőn, és nem mertem lemenni. |
| 2026. X. 20. | Ma megint kopogott. Hárommal kezdi, mint akkor. |
| 2026. XI. 2. | Most már minden éjjel hallom. Tegnap visszakopogtam neki, mire rögtön elhallgatott. |
| 2026. XII. 11. | Nem bolondultam meg. A bánya negyven éve üres, és mégis kopog benne valaki. |
| 2026. XII. 20. | Eldöntöttem, hogy Daninak mindent elmondok. Csak jöjjön el, és ne legyen még késő. |
| 2026. XII. 24. | *(csak a dátum, mellette üres)* |
| Utolsó lap | 1986. XII. 24. Azt a gátat én építettem meg. Parancsot kaptam rá, és megcsináltam. Este fél tízkor kopogni kezdtek mögüle, egymás után háromszor. Azonnal jelentettem, de azt mondták, menjek haza a családomhoz. És én hazamentem. Azóta minden karácsonykor hallgatózom, hátha még egyszer szól. |

### Dani a naplóról

| Id | Szöveg |
| --- | --- |
| `diary.silence` | „Csend.” Minden karácsonykor leírta ugyanezt az egy szót, majdnem negyven éven át. |
| `diary.dani` | „Dani idén egyszer sem jött el hozzám.” Aztán még két évig nem jöttem, és ő ezt is csendben tudomásul vette. |
| `clue.diary.say` | Októberben megint kopogni kezdett valaki. Pontosan úgy, ahogy ma este én is hallottam.<br>Azt hihetném, hogy Papa csak képzelődött. De akkor én is képzelődöm. |
| `clue.diary.note` | Papa minden karácsonykor hallgatózott, és mindig ugyanazt az egy szót írta le: „Csend.” Október óta viszont újra kopog neki valaki. |
| `clue.confession.say` | Papa falat épített odalent, és valaki kopogott mögüle. Ő pedig hazament.<br>Papa… mit csináltál azon az éjszakán? |
| `clue.confession.note` | Papa 1986 karácsonyán gátat épített a bányában, és hallotta, hogy valaki kopog mögüle. Jelentette, aztán hazament. A lapot lefotóztam. |

Dani három éve nem járt itt, és karácsonykor korábban sem szokott jönni. Ezért a bejegyzés az egész évről szól, nem az ünnepről.

### Az alak a házban

Itt Dani alig szólal meg. Hosszabb szöveg csak akkor jön, ha az alak messze van.

| Id | Szöveg |
| --- | --- |
| `intruder.key` | Ez a kulcs hangja volt. Valaki most nyitotta ki a pinceajtót. |
| `intruder.below` | Valaki járkál alattam a házban. Nem szabad meghallania. |
| `intruder.locked` | A bejáratot én magam zártam be. Aki itt van, az nem kintről jött. |
| `hunt.breath` | *(nincs felirat, csak a hangfelirat: [Szelepes légzés])* |
| `hunt.thrownOut` | Kitett a hóba, mint egy betolakodót. Bánthatott volna, mégsem tette.<br>És mielőtt elment, még a zárat is visszanyitotta nekem. Mit akar tőlem? |
| `hunt.gone` | Elhallgattak a léptei. Visszament oda, ahonnan jött, le a pincébe. |
| `clue.chairUp.say` | A széket felállította, és szépen visszatolta Papa helyére.<br>Végigkerget a házon, aztán rendet rak az asztalnál? Honnan tudja, hol ült Papa? |
| `clue.chairUp.note` | Az álarcos felállította a feldőlt széket, és visszatolta Papa helyére. Honnan tudta, hogy hol szokott ülni? |

### Pince, táró, zárás

| Id | Szöveg |
| --- | --- |
| `open.door` | Nyitva hagyta maga mögött a pinceajtót. Vagy nagyon sietett, vagy azt akarja, hogy utánamenjek. |
| `open.warning` | „Bármit hallasz az éjjel, ne menj le.” Marci bácsi pontosan ettől akart távol tartani. |
| `clue.pipe.say` | Ez a régi cső a falon át egyenesen a hegybe vezet, és jéghideg.<br>Ezen jött fel hozzám a kopogás. Nem a ház alól szólt, hanem sokkal messzebbről. |
| `clue.pipe.note` | A pincéből egy régi cső vezet a hegy belsejébe. A kopogás ezen át hallatszik fel a házba, valahonnan nagyon messziről. |
| `cellar.wall` | A befőttek mögött valaki kibontotta a falat. A téglák mind a pince felé dőltek.<br>Vagyis nem innen bontották ki, hanem a túloldalról. |
| `clue.twoPrints.say` | Az egyik nyom Papa csizmájáé, és csak lefelé vezet. Mellette egy másik ember járt, többször is.<br>Papát nem vonszolták. A saját lábán ment le, valakivel, akiben megbízott. |
| `twoPrints.measure` | A sárban elmosódtak a szélei. Ezt a nyomot nem tudom rendesen megmérni. |
| `clue.twoPrints.note` | Papa valakivel együtt ment le a táróba, a saját lábán. Ezért nem vezetett kifelé nyom a hóban. |
| `clue.sign.say` | A rácsot lakat zárja, és meg se mozdul, hiába rángatom.<br>A tábla szerint a kulcsát a Borbála-aknánál, a lámpakamrában őrzik. |
| `clue.sign.note` | A tárót vasrács zárja el. A tábla szerint a kulcsa a Borbála-akna lámpakamrájában van. |
| `glasses.see` | Valami megcsillant a rács mögött. Az ott… az Papa szemüvege. |
| `glasses.call` | Papa! Papa, hallasz engem? Dani vagyok! |
| `clue.glasses.note` | Papa szemüvege a rács túloldalán hever a földön. Erre ment tovább, pedig nélküle alig lát valamit. |
| `title.chapter3` | 3. fejezet: A kopogó ház |

### Súgó és felület

| Id | Szöveg |
| --- | --- |
| `hint.attic` | A padlásfeljáró az előszobában van. Csak le kell húznom a létrát. |
| `hint.box` | Egy dátumot kell találnom. Papa a régi képek hátuljára mindig ráírta, mikor készültek. |
| `hint.diary` | Papa naplóját még nem olvastam végig. Az utolsó lapokon is írt valamit. |
| `hint.cellar` | A pinceajtó nyitva maradt a kamrában. Ha meg akarom találni Papát, le kell mennem. |
| `hint.tunnel` | A befőttespolc mögött kibontották a falat. Arra tovább lehet menni. |
| `question.whoMask` | Ki az az álarcos, és hogyan kerül a pincénkbe? |
| `question.whoKnocks` | Ki kopog a hegyből, negyven év csend után? |
| `question.annuska` | Honnan jött haza anyu 1988 tavaszán? |
| `action.ladder` | Lehúzza a létrát |
| `action.climb` | Felmászik |
| `action.climbDown` | Lemászik |
| `action.hide` | Elbújik |
| `action.leave` | Kijön |
| `menu.chapter3` | 3. fejezet |

Hangfeliratok: `[Kulcs fordul a zárban]`, `[Szelepes légzés]`, `[Léptek a földszinten]`, `[Ajtó csukódik]`, `[Három koppanás, közelről]`.

---

## 8. Jelenetek

### 8.1 A padlás

Dani lehúzza a létrát, és felmászik. A mászás alatt a kép vezetett, kb. 4,5 mp, és nem sötétedik el: a szem átmegy a födém nyílásán. Fent teljes a sötét, a telefon lámpája magától bekapcsol, és kiírja, melyik gomb kapcsolja. A szél erősebben hallatszik, a tető recseg.

### 8.2 A kulcs

A fejezet legfontosabb pillanata. A játékos nem lát semmit, csak hall.

| Idő | Esemény |
| --- | --- |
| 0,0 mp | A szél egy pillanatra eláll |
| 1,5 mp | Lent, a kamra felől: kulcs fordul a zárban, kétszer |
| 4 mp | Nehéz ajtó nyílik |
| 6 mp | Az első lépések, közben a szelepes légzés |
| 9 mp | „Ez a kulcs hangja volt. Valaki most nyitotta ki a pinceajtót.” |
| 12 mp | A padlás deszkái között fehéres fénycsík indul el, és a lépésekkel együtt végigvonul Dani alatt: kamra, konyha, előszoba |
| 20 mp | A fény a feljáró alatt megáll |

Ezután, ha Dani fent maradt, az alak két fokot mászik, és a lámpáját a nyíláson át körbeforgatja. A kémény mögött guggolva nem látja meg. Ha meglátja, nem mászik tovább: 6 mp-ig nézi, majd lemegy, és a `hunt` tereléssel kezdődik.

### 8.3 Körbejárás

Útvonal: előszoba → nappali → előszoba → háló → előszoba → fürdő a konyhán át → előszoba → bejárat → konyha → kamra → pince.

- Minden helyiségben **lekapcsolja a villanyt**, és maga után becsukja az ajtót. A ház lépésről lépésre sötétedik el.
- A nappaliban megáll a harmadik terítéknél, aztán felállítja a feldőlt széket, és Papa helyére tolja. Aki ezt látja, másként néz rá.
- Fekete, szénporos lábnyomokat hagy a padlón, a pinceajtó küszöbétől végig a házon. A mintájuk a hóban lévő csizmanyomé, a csorba bal sarokkal együtt. Elöl a legsötétebbek, aztán a por lekopásával halványulnak, így visszafelé követve megmutatják, honnan jött. Dani nem kommentálja, és nem mérhetők.
- A bejáratnál kitárja az ajtót, és 10 mp-ig ott áll mellette. **Megmutatja a kiutat.** Utána elindul vissza a pince felé.
- Ha Dani közben kimegy az udvarra, az alak nem követi: az ajtóból nézi, majd becsukja.

### 8.4 A szekrény

Akkor játszódik le, ha Dani a szekrényben van, amikor az alak a hálóba ér, vagyis nem kötelező.

A résen át a lámpa fénye közeledik. Az alak pontosan a szekrény előtt áll meg, a légzése 40 cm-ről hallatszik. A kislány képe felé fordul (ha Dani levette, az üres szögre néz). Nyolc másodperc. Aztán a légzés eltávolodik, és becsukódik az ajtó. Közel hangos zaj vagy kirántott ajtó **nincs**: a játékos erre számít, és nem kapja meg.

### 8.5 A pince

A pinceajtó nyitva, a kamrában ég a villany, a többi helyiségben nem. Lent a telefon fénye az egyetlen fény. A cső megérintésekor semmi nem hallatszik. A kibontott falon átlépve a szél és a ház hangja elmarad, csak víz csepeg.

A csövet, a két pár lábnyomot és a táblát meg lehet nézni; aki elmegy mellettük, annak Dani magától szóvá teszi, a táblát még a szemüveg előtt. A lépcsőn Dani előveszi a telefonját, ha addig ki volt kapcsolva. A zárójelenet közben kilépve a jelenet az elejéről indul újra. Dani gondolatai lent sem visszhangoznak, csak az, amit hangosan mond (`glasses.call`).

### 8.6 A szemüveg

| Idő | Esemény |
| --- | --- |
| ránézéskor | A telefon fénye megcsillan a rács mögött, a földön: „Valami megcsillant a rács mögött. Az ott… az Papa szemüvege.” |
| +4 mp | Dani beszól: „Papa! Papa, hallasz engem? Dani vagyok!” A visszhang elhal |
| +9 mp | Csend, vízcsepegés |
| +13 mp | A sötétből **három koppanás**. Közelebbről, mint eddig bármikor **[ÚJ]** |
| +16 mp | Vágás feketére, fejezetcím |

---

## 9. Hang

Mind saját szintézis (`tools/generate_audio.py`), új külső hang nem kell.

| Id | Hang | Típus |
| --- | --- | --- |
| `mask_in`, `mask_out` | Szelepes be- és kilégzés, 3 változat | térbeli |
| `lock_turn` | Kulcs a zárban | térbeli |
| `cellar_door` | Nehéz, nyikorgó ajtó | térbeli |
| `ladder` | Létra lehúzása, fokok | játékos, térbeli |
| `dial_click`, `box_open` | Számtárcsa, fedél | játékos |
| `page` | Papír lapozása | játékos |
| `attic_wind`, `roof_creak` | Szél a cserép alatt, recsegés | folyamatos, térbeli |
| `drip`, `tunnel_air` | Csepegés, táró levegője | térbeli, folyamatos |
| `steps_plank`, `steps_stone`, `steps_mud` | Lépések új felületeken | játékos és térbeli |
| `wardrobe` | Szekrényajtó | térbeli |

- A légzés és a lépés a padláson **tompán, lentről** szól. Ez viszi a jelenetet, ezért a hangerejét külön ki kell próbálni.
- A kopogás a fejezetben csak a végén hallatszik.
- A mormogás-imitáció Danié, az alaknak nincs.

---

## 10. Technikai terv

- **Több szint.** A helykérdések (`roomAt`, `floorHeight`, hangtompítás, ütközés) a magasságot is nézik. A padlás **a ház fölött, a valódi helyén** áll, és a nyitott feljárón át a két szint egymásra lát. A mászás folyamatos, elsötétülés nélkül. A másik szintből csak az rajzolódik ki, ami a nyíláson át látszhat. A pince ugyanígy, a valódi helyén készül el. (Az M14–M15-ben a padlás még a házon kívül, eltolt helyen állt; az ilyen mentések is betöltődnek.)
- **Hang és fény a két szint között.** Az alak lépései, légzése és lámpája a valódi helyükről szólnak és világítanak; a padlásról tompán, a deszkák alól hallatszanak.
- **Az alak esze** tiszta függvény a `src/story/chapter3/hunter.ts`-ben, `three` import nélkül, saját véletlennel, hogy tesztelhető legyen. A mozgást a meglévő `walk.ts` és az ajtónyitás végzi. Új: helyiségek közti útkeresés az ajtók gráfján.
- **Fény:** a telefon egyetlen árnyékos spotlámpa, a padlás első elérésétől. Hogy a házban a meglévő lámpák mellett is belefér-e a képkockaidőbe, az M13-ban mérjük meg. A padlás és a pince beégetett alapfényt kap (`npm run bake` bővítése).
- **Előkészítés:** az új helyszínek árnyalói és textúrái a fekete kép alatt készülnek el (`pipeline.warm`), így menet közben nem akad meg a kép. Ezt mérés őrzi, mint a 2. fejezetnél.
- **Történet:** `src/story/chapter3/`, a 2. fejezet felépítését követve. A mentés a meglévő formátumban, `chapter: 3` értékkel.
- **Teljesítmény:** a `SPEC.md` 9.4 kerete változatlan. A háromfejezetes teljes letöltés célja 45 MB alatt (jelenleg 24 MB).
- **Villódzáscsökkentés:** az elvakítás (6.3) ilyenkor sima elsötétülés.

### Beszerzendő modellek

Ezeket te töltöd le. A pontos fájllistát a mérföldkő elején adom meg, forrással és licenccel. Hiányzó modell helyén szürke doboz áll.

| Fájl | Mi ez | Kell-e feltétlenül |
| --- | --- | --- |
| `ladder_hatch.glb` | Lehúzható padláslétra | nem, el tudom készíteni magam |
| `lock_box.glb` | Fa vagy fém iratdoboz | nem, el tudom készíteni magam |
| `trunk.glb`, `dust_furniture.glb` | Utazóláda, letakart bútor a padlásra | hasznos |
| `jars.glb` | Befőttesüvegek | nem, saját készítésű |
| `mine_props.glb` | Csille, sín, ácsolat | nem, saját készítésű (csille nélkül) |
| `glasses.glb` | Régi, vastag keretes szemüveg | nem, saját készítésű |
| mozgás | Lassú járás, lehajlás, körülnézés | Microsoft Rocketbox (MIT), ugyanahhoz a csontvázhoz |

---

## 11. Mérföldkövek

| # | Tartalom | Elfogadási feltétel |
| --- | --- | --- |
| **M13** Az álarcos próbája | Próbajelenet a kész házban: álarc, légzés, lámpa, körbejárás, észlelés, szekrény. Történet nélkül | Kipróbálod, és **félelmetesnek** tartod. Az alak nem akad el, és nem zárja be a játékost |
| **M14** Fejezetváz és padlás | Átmenet, mentés, létra, padlás, kislány képe, doboz, napló | A napló utolsó lapjáig végigjátszható. A régi mentés betöltődik |
| **M15** Az éjszakai látogató | A 8.2–8.4 jelenet a történetbe kötve, a kidobás, a szék | Bújva, menekülve és tétlenül is továbbmegy a fejezet |
| **M16** Pince és táró | Lépcső, pince, cső, táró, rács, zárójelenet | A fejezet az elejétől a végéig játszható |
| **M17** Csiszolás | Hang, fény, súgó, mérés | 15–20 perc elakadás nélkül. A kipróbálók meg tudják mondani, hogyan tűnt el Antal nyom nélkül |

**Az M13 a döntési pont.** Ha az alak járkálása nem félelmetes, vagy inkább bosszantó, a `hunt` előre megírt jelenet lesz: rögzített útvonal, a játékos csak bújik és figyel. A szövegek és a helyszínek így is maradnak.

### Tesztek

- Az `intruder` nem indul az utolsó lap elolvasása előtt, és nem indul a játékos szeme láttára.
- Az alak soha nem kerül Dani és a bejárat közé tereléskor.
- 1000 véletlen végigjátszásban a `hunt` mindig 4 percen belül véget ér.
- Csukott ajtón és falon át nem lát; guggolva, takarásban nem hall meg.
- A doboz csak a helyes számokra nyílik, rossz sorrendben forgatva is.
- Kidobás után a bejárat újra nyitható.
- Az 1. és a 2. fejezet mentése betöltődik, a tesztjeik változatlanul átmennek.
- Automata végigjátszás kétféle játékmóddal, mint az M12-ben.

---

## 12. Amit a specifikáció hozzátett, és amit pontosít

**Új elemek**

1. Az alak egyenes háttal jár: a görnyedés is Marci bácsi szerepéhez tartozott.
2. Az örökbefogadási irat lezárt borítékban van. Dani nem bontja ki, ezért nem derül ki idő előtt, hogy Antal nem a vér szerinti nagyapja.
3. Az alak felállítja a feldőlt széket.
4. Ha utoléri Danit, kiteszi a ház elé, és visszanyitja a zárat.
5. A fejezet a rács mögül hallatszó három koppanással zárul.

**Pontosítás a történet korábbi változatához képest** (a `STORY.md`-ben átvezetve)

- A történet 40 „Csend.” bejegyzést említett. 1987-től 2025-ig ez 39. A negyvenedik az idei, amely mellé Antal már nem írt semmit.
- Az 1986-os este nem a sorban, hanem az utolsó lapon, vallomásként szerepel. Ez az 5. fő bizonyíték.
- „A cső hűl” mondat nem kerül a vallomásba. A 4. fejezet szalagja nyer vele értelmet.
- A `SPEC.md` 16. fejezete szerint a pinceajtó a fejezet elején marad nyitva. Itt az alak távozásakor, a `hunt` végén.

**Kockázatok**

| Kockázat | Kezelés |
| --- | --- |
| Az alak nevetséges vagy bosszantó | M13 próba a történet előtt; ha kell, rögzített útvonal |
| A játékos felismeri Marci bácsit | Más tartás, álarc, nincs hang, a sárnyom és a szénporos nyom nem mérhető. A szénporos nyom mintája egyezik a hóban lévővel: a figyelmes játékos rájöhet, Dani nem mondja ki. A gyanú megengedett, a bizonyosság nem |
| A játékos nem találja meg a dátumot | A doboz címkéje, a súgó és a kép eltérő kerete vezeti |
| Túl sötét, nem látszik semmi | Beégetett alapfény, fényerő-beállítás, próba több kijelzőn |
| Két új helyszín sok munka | Mindkettő kicsi, saját geometria, a fák és falak meglévő anyagaival |

---

## 13. Meghozott döntések

| # | Kérdés | Döntés (2026-12-27) |
| --- | --- | --- |
| 1 | Hová vezet a pincelépcső, ha a pinceajtó az északi külső falon van? | Kis falazott pincelejáró épül a ház mögé. Az 1. fejezetben is látszik, hóval a tetején |
| 2 | Mi adja Dani fényét? | A telefonja |
| 3 | Mi történik, ha az alak utoléri Danit? | Kiteszi a ház elé, a fejezet megy tovább |
| 4 | Kiderül-e az örökbefogadás? | Nem. Lezárt boríték, a játékos legfeljebb sejti |
| 5 | Mennyire gyanús Marci bácsi? | Gyanítható, de nem bizonyítható |
---

## 14. Bővítés: hosszabb fejezet

Állapot: **jóváhagyva** · 2026-12-28, a szövegekkel együtt. Az M18 és az M19 elkészült. Ahol eltér a fenti fejezetektől, ez a rész az irányadó.

**Cél:** az alapos végigjátszás automatával mérve 10,5 percről legalább 15 percre nőjön. Aki csak a kötelezőt teszi, annak kb. 10–11 perc. A látogatás (8.2–8.4) hossza nem változik.

| # | Bővítés | Lépés | Becsült idő | Kötelező |
| --- | --- | --- | --- | --- |
| 1 | Papírok keresése | `papers` | +2,5 perc | három leletből kettő |
| 2 | Az álarcos útja | `open` | +1,5 perc | – |
| 3 | Papa hallgatózóhelye | `cellar` | +1 perc | – (a cső nyoma igen, mint eddig) |
| 4 | Oldalfülke | `tunnel` | +2 perc | – |

### 14.1 Papírok keresése

Dani kimondja, hogy ő akarja előbb látni a papírokat, de a padlás még nem jut eszébe. Három helyen kereshet, bármilyen sorrendben:

| Id | Hol | Mit lát a játékos | Mit jelent |
| --- | --- | --- | --- |
| `letter` | Nappali, a komód (4,7; 3,6) | Gábor harmadik levele Papának, rajta Papa kézírásával: „Nem.” | Gábornak a papírok sürgősek, és Papa háromszor utasította el |
| `hearing` | Háló, Papa éjjeliszekrénye (10,5; 4,3) | Novemberi hallásvizsgálat, ép eredménnyel | Papa nem képzelődött |
| `calendar` | Konyha, falinaptár | Októbertől három kis ceruzavonás a napok mellett, a 24.-nél: „Dani?” | Csak a napló után kap értelmet: az éjszakai kopogások |

- A levél és a lelet kézbe vehető, mint a boríték. A naptárat a falon lehet megnézni.
- Két lelet után, amikor Dani épp nem beszél, elhangzik a padlásról szóló mondat, és a feljáró lehúzható.
- Aki előbb nyúl a zsinórhoz, annak Dani megmondja, mit tegyen (`papers.notYet`). A zsinór tehát sosem hat hibásnak.
- A lap akkor számít elolvasottnak, ha a játékos 6 másodpercig nézi, vagy leteszi.
- A naptár a napló után még egyszer megnézhető, ekkor szól a `calendar.after`.
- A kimaradt lelet később is megtalálható, a látogatás alatt nem.
- Mellékhaszon: a játékos bejárja a nappalit, a hálót és a konyhát, mielőtt bujkálnia kellene bennük.

### 14.2 Az álarcos útja

Az `open` lépéstől a szénporos nyomok három helyen árulják el, mit csinált az alak:

| Id | Hol | Mit jelent |
| --- | --- | --- |
| `chairUp` | Papa széke (megvan) | Tudja, hol ül Papa |
| `coalGirl` | Háló, a nyomok a kislány képe előtt | Sokáig állt a kép előtt |
| `coalFront` | Előszoba, a nyomok a bejáratnál | Kitárta az ajtót: Danit akarta kiküldeni |

- Mindhárom után Dani összefoglalja, mit gondol, és a naplóba új kérdés kerül.
- Ha az alak körútja félbeszakadt, a hiányzó nyomok akkor kerülnek a helyükre, amikor Dani nem látja. A szék ugyanígy működik.
- Ha az alak végigállja a két megállóját, a nyomai közben gyűlnek alatta: a szekrényből kilépő Dani rögtön ott találja őket.
- A pinceajtó közben végig nyitva áll, tehát aki nem akar nyomozni, rögtön lemehet.

### 14.3 Papa hallgatózóhelye

A pincei cső alatt sámli áll, rajta összehajtott pokróc. A falon **harmincnyolc krétavonás**: az 1988 és 2025 közti karácsonyok. (1987-ben Papa még a gátnál ült, a napló szerint a ház csak 1988-tól az övék.)

- `stool`: a sámli és a vonások megnézhetők.
- A cső megnézése után a cső új művelete: **Hallgatózik**. A kép 8 mp-re a csőhöz hajol, minden más hang elhalkul. Csak mély, távoli zúgás hallatszik. Koppanás nincs: az első a zárójelenetben szól.
- Bármikor félbehagyható, és többször is megtehető. A `pipe.listen` második mondata csak akkor hangzik el, ha Dani már látta a vonásokat.
- Dani csak a végighallgatás után szólal meg, és mindkét mondatot egyszer mondja el.

### 14.4 Oldalfülke a táróban

A táró nyugati falában, a kibontott faltól kb. 7,6 m-re, két ácsolat között 1,3 m széles, 1,5 m mély kivájt fülke nyílik, a víz kezdete előtt. Valaki itt szokott megpihenni.

| Id | Mit lát a játékos | Mit jelent |
| --- | --- | --- |
| `carbideTin` | Karbidos doboz, mellette frissen kiöntött mész | Az alak lámpája karbiddal ég, akárcsak Marci bácsié |
| `crumbs` | Kockás kendő, benne bejglimorzsa | A bejgli, amely sosem ért el Papához |
| `dents` | A fülkével szemben a csövön friss, fényes ütésnyomok | Október óta innen kopogtak Papának |

- **Bizonyíték továbbra sincs.** Dani csak kérdez, nevet nem mond ki biztosra.
- Ha a játékos a 2. fejezetben megtalálta a `carbide`, illetve a `bejgli` nyomot, Dani hosszabb mondatot mond. Enélkül az általános változat szól.
- A `dents` nem oldja meg a rejtélyt, hanem fordít rajta: Papának innen kopogtak, a záró három koppanás viszont a rácson túlról jön.
- A `niche.see` egyszer hangzik el, amikor Dani belát a fülkébe, és csak akkor, ha még semmit sem nézett meg benne. A sáros nyomokat ezért csak a fülke után veszi észre magától (addig 5,2 m-nél tette), hogy a két mondat ne torlódjon.
- A `STORY.md` ehhez igazodik: októbertől a táróból, a csövön kopogtak.

### 14.5 Új szövegek

**Átrendezés:** a `papers.think` két bekezdése kettéválik, a szavai nem változnak. Az első a fejezet elején hangzik el, a második („Amit Papa fontosnak tartott…”) `papers.attic` néven, két lelet után.

**Keresés**

| Id | Szöveg |
| --- | --- |
| `papers.search` | Idelent kezdem. A komódban, az éjjeliszekrényében és a konyhában szokta tartani a hivatalos dolgait. |
| `papers.notYet` | Előbb idelent nézek körül, hátha nem is kell felmásznom érte. |
| `letter.text` | Tisztelt Antal bácsi!\nHarmadszor kérem, hogy a Borbála-akna Önnél lévő iratait és térképeit adja át az önkormányzatnak. A bányát december 27-én elárasztjuk, utána ezek a papírok már senkinek sem kellenek.\nTisztelettel: Rácz Gábor polgármester\n2026. december 10. |
| `letter.reply` | Nem. |
| `clue.letter.say` | Ez Gábor harmadik levele, és Papa ennyit írt rá: „Nem.”\nHa utána már senkinek sem kellenek ezek a papírok, akkor neki miért ennyire sürgős? |
| `clue.letter.note` | Gábor három levélben is elkérte Papától a bánya iratait. Papa a harmadikra csak annyit írt: „Nem.” December 27-én elárasztják a bányát. |
| `hearing.text` | Hallásvizsgálat · 2026. november 9.\nKeresztes Antal, 80 éves\nHallása korához képest kiváló. Fülzúgásra utaló jel nincs. |
| `clue.hearing.say` | Papa novemberben megvizsgáltatta a fülét, és semmi baja nem volt.\nNyolcvanévesen csak az megy el ilyen vizsgálatra, aki hall valamit, és nem hisz magának. |
| `clue.hearing.note` | Papa novemberben hallásvizsgálaton járt. Kiválóan hall, tehát nem képzelődik. |
| `clue.calendar.say` | Október közepétől három apró vonás van a napok mellett, novembertől már minden napnál.\nA mai naphoz pedig azt írta: „Dani?” Kérdőjellel. |
| `clue.calendar.note` | Papa a konyhai naptárban október közepétől három kis vonással jelölt meg napokat. Nem tudom, mit számolt. |
| `calendar.after` | Három vonás, három koppanás. Papa minden éjszakát feljegyzett, amikor kopogtak neki. |

A `calendar.after` akkor szól a `clue.calendar.say` helyett, ha a napló már megvolt. A naplóban ilyenkor a jegyzet második mondata helyén is ez áll.

**Az álarcos útja**

| Id | Szöveg |
| --- | --- |
| `clue.coalGirl.say` | Itt megállt, és sokáig állhatott egy helyben, mert vastagon lepereg a por.\nAnyu képét nézte. Miért érdekli őt egy kislány fényképe? |
| `clue.coalGirl.note` | Az álarcos hosszan állt anyu gyerekkori képe előtt. Nem vitte el, és nem is nyúlt hozzá. |
| `clue.coalFront.say` | Idáig jött, kitárta a bejáratot, aztán megfordult.\nNem menekült, hanem nekem mutatta meg, merre menjek. |
| `clue.coalFront.note` | Az álarcos kinyitotta a bejáratot, de nem ment ki rajta. Azt akarta, hogy én menjek el. |
| `route.conclude` | Egyetlen fiókot sem húzott ki, és semmit nem vitt el. Úgy járt itt, mint aki ismeri a házat.\nNem keresett semmit. Engem akart kiküldeni innen. |
| `question.whyOut` | Miért akar az álarcos mindenáron kiküldeni a házból? |

**Pince**

| Id | Szöveg |
| --- | --- |
| `action.listen` | Hallgatózik |
| `clue.stool.say` | Papa itt ült, a cső mellett, a hidegben. Harmincnyolc krétavonás van a falon.\nMinden karácsonykor lejött ide, amíg mi odafent azt hittük, hogy már alszik. |
| `clue.stool.note` | A pincében, a cső mellett van Papa hallgatózóhelye. Harmincnyolc krétavonás jelzi a falon a karácsonyokat, amelyeket itt töltött. |
| `pipe.listen` | Semmi. Csak a hegy zúg benne, nagyon mélyen.\nEzt hallgatta Papa harmincnyolc karácsonyon át. |

**Táró**

| Id | Szöveg |
| --- | --- |
| `niche.see` | Itt valaki kényelembe helyezte magát. Nem először jár erre. |
| `clue.carbideTin.say` | Karbid van a dobozban, és a kiöntött mész mellette még nedves. Ma este töltötték újra a lámpát. |
| `carbideTin.marci` | Ugyanaz a szag, mint Marci bácsi kabátján. Persze az ő lámpája nem az egyetlen a faluban… vagy mégis? |
| `clue.carbideTin.note` | A táró fülkéjében karbidos doboz áll, mellette friss mész. Az álarcos itt tölti újra a lámpáját. |
| `clue.crumbs.say` | Kockás kendő, tele morzsával. Mákos bejgli volt benne, és nem is olyan régen. |
| `crumbs.marci` | Marci bácsi azt mondta, bejglit hozott Papának. A konyhában egy morzsát sem találtam belőle, itt viszont igen. |
| `clue.crumbs.note` | A táró fülkéjében egy kendőben bejglimorzsa van. Valaki itt evett, mostanában. |
| `clue.dents.say` | A csövet itt ütötték meg, újra meg újra, a fém még fényes a nyomában.\nInnen kopogtak Papának, éjszakáról éjszakára. |
| `clue.dents.note` | A táróban friss ütésnyomok vannak a csövön. Október óta innen kopoghatott valaki Papának. |

**Súgó**

| Id | Szöveg |
| --- | --- |
| `hint.papers` | Papa a hivatalos dolgait a komódban, az éjjeliszekrényében és a konyhában tartotta. Ott kell körülnéznem. |
| `hint.forward` | Ez a táró vezet valahová. Végig kell mennem rajta, és a végén jól körül kell néznem. |

A `hint.papers` két leletig szól, utána a meglévő `hint.attic`. A `hint.forward` a `tunnel` lépésé, amelyhez eddig nem volt súgó. A `…marci` mondatok a hozzájuk tartozó `say` után hangzanak el.

### 14.6 Technikai terv

- **Új modell nem kell.** A levél, a lelet, a naptár, a sámli, a pokróc, a doboz és a kendő saját geometria és rajzolt textúra. A komód és az éjjeliszekrény a helyén marad, a fiókjuk nem mozog: a papír a tetejükön, a holmik alól kilógva fekszik.
- **Lépések:** nem jön új lépés, csak új nyomok. A meglévő mentések érvényesek: aki már a padláson járt, annál a keresés nem kötelező.
- **Fülke:** a táró falhálója, ütközése és `roomAt` területe bővül. A pince fénytérképét újra kell számolni (`256 cellar`).
- **Hang:** egy új saját hang, a cső zúgása (`pipe_hum`).
- **Keret:** a táró most 98–117 hívás, a fülke bőven belefér. A nappali és a konyha a látogatás alatt már most túllépi a keretet, ezért az ottani új tárgyak összevonva, legfeljebb egy-egy hívással készülnek.

### 14.7 Mérföldkövek

| Mérföldkő | Tartalom | Kész, ha |
| --- | --- | --- |
| **M18** A házban | 14.1, 14.2, `hint.papers` | A keresés és az útvonal végigjátszható, a régi mentések betöltődnek |
| **M19** A föld alatt | 14.3, 14.4, `hint.forward` | Az alapos automata végigjátszás legalább 15 perc, a kötelező nem akad el |

**Tesztek**

- Két lelet előtt a létra nem húzható le, bármelyik kettő után igen.
- A `coalGirl` és a `coalFront` akkor is elérhető, ha az alak körútja kiutasítással ért véget.
- Hallgatózás közben és után nem szól koppanás a zárójelenetig.
- A `…marci` mondatok csak a 2. fejezet megfelelő nyomával hangzanak el.
- 5 perc véletlen rohanás a fülkével együtt sem jut ki és nem akad el.
