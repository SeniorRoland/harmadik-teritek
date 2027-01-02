# A harmadik teríték: fejlesztési specifikáció, 4. fejezet

**Borbála-akna** · Állapot: **jóváhagyva** · 2026-12-29

A közös szabályok a `SPEC.md`-ben, a párbeszéd szabályai a `SPEC-2.md`-ben, a lopakodásé a `SPEC-3.md`-ben vannak. Itt csak az új vagy eltérő részek szerepelnek. A teljes történet a `STORY.md`-ben van.

Az **[ÚJ]** jelölés olyan ötlet, amely ebben a specifikációban született. A felhasználó mindet elfogadta, a szövegekkel együtt, a `STORY.md` már tartalmazza őket. A meghozott döntések a 13. fejezetben vannak.

---

## 1. Cél és terjedelem

25–30 perc, 21:00-tól kb. 22:15-ig, az erdei úton és a felhagyott bányaüzemben.

**A fejezet íve:** Dani a rács kulcsáért megy az aknához. A kulcs nincs a helyén: Gábor összeszedte, és az irodájában tartja. Amíg Dani arra vár, hogy a polgármester kimenjen, megtudja, mi történt 1986 szentestéjén. Az ismeretlen férfi sosem jött fel a bányából. A gátra nem volt szükség. És aki parancsot adott rá, három nappal később azt is tudta, hogy a férfi még él. Közben Gábor beindítja a szivattyúkat.

**Kérdés, amelyre a fejezet választ ad:** ki a férfi a képen, és miért épült a gát? **Kérdés, amelyet maga után hagy:** odaér-e Dani, mielőtt a víz?

**Félelemkeltés:** eddig az álarcostól kellett félni. Itt a félelem átfordul: Gábor végig udvarias, és éppen ettől ijesztő. Az álarcos viszont segít. Hirtelen ijesztés egy van, a csattanás (8.5). A történet az egész játékban legfeljebb hármat enged.

**Benne van**

- Új helyszín: erdei út, üzemudvar, üzemépület két szinttel, konténeriroda, kompresszorház
- Fotóillesztés a bányászképpel
- Hat rejtvény, mind a nyomozás része (6.1): a játékos maga jön rá a megoldásra, Dani csak utána mondja ki
- Beszélgetés Gáborral, amely alkudozássá válik
- Rövid lopakodás az udvaron, Gábor zseblámpája elől

**Nincs benne**

- A bánya belseje (6. fejezet), a ház (5. fejezet)
- Harc, a játékos halála
- Kopogás mint a játékos művelete: itt Dani megérti a jelet, használni a 6. fejezetben fogja
- Az iratok átadása: ez a 7. fejezet döntése marad
- Marci bácsi leleplezése

---

## 2. Szereplők

### Rácz Gábor

A meglévő `gabor.glb`, ugyanazzal a kabáttal. Új nála a zseblámpa.

| | |
| --- | --- |
| Amit akar | Apja iratait eltüntetni, és a bányát elárasztani, mielőtt bárki lemegy |
| Amit a fejezet elején tud | Azt hiszi, hogy a bánya üres. Azért indít három nappal korábban, mert Dani megjelent, és Antal eltűnt |
| Amit Danitól tud meg | Antal lent van, és van egy leírás 1986-ról |
| Hang | Sosem emeli fel. Minél rosszabbat mond, annál kedvesebb |

**A fordulat:** amikor megtudja, hogy Antal odalent van, nem ijed meg, hanem számol. Leállítaná a szivattyúkat, de csak az iratokért cserébe. **[ÚJ]** Antal nyugodt öregségét is felajánlja, de ebből derül ki, hogy ő a legveszélyesebb.

### A lámpás alak

Csak távolról látszik: karbidfény az aknatorony ablakában, sziluett, és a fejezet végén egy eloltott láng. **Nem szólal meg, és Dani nem tud a közelébe jutni.** Ő csapja a csillét az ütközőnek, hogy Gábort kihívja a konténerből.

**Amit a megvalósítónak tudnia kell:** Pál haragszik Antalra, de Danit nem akarja bántani, Ottó fiát pedig gyűlöli. A szivattyúk őt is váratlanul érik: ettől kezdve neki is fogy az ideje.

### A szalag hangjai

A diszpécser, Rácz Ottó és a negyvenéves Antal. Szinkronhang itt sincs: felirat és hangimitáció, keskeny, recsegő magnóhangon. Három új beszélő kell a `SPEAKERS`-be.

### Dani

Eddig kérdezett, itt először ellentmond valakinek. Gáborral hangosan beszél, minden más belső gondolat.

---

## 3. Helyszín

A bányaüzem saját, a háztól távoli helyen áll, mint a prológus erdeje. A ház és a falu közben nincs betöltve, ezért a teljes képkockaidő-keret az üzemé.

### 3.1 Alaprajz

A méretek irányadók, a pontos koordináták a `config.ts`-be kerülnek.

| Hely | Méret | Mi van ott |
| --- | --- | --- |
| Erdei út | kb. 90 m | A prológus fáival és havával. Friss hókotrónyom vezet az üzem felé |
| Kapu | – | Felnyitott sorompó, tábla: „BORBÁLA-AKNA · Idegeneknek tilos a bemenet” |
| Üzemudvar | kb. 45 × 35 m | Letúrt hó, csillék rövid sínen, ütközőbak, csőhíd, a hókotró |
| Üzemépület, földszint | kb. 14 × 8 m | Felvételi folyosó a lámpakamra kiadóablakával, lámpakamra, őrszoba, lépcső |
| Üzemépület, emelet | kb. 7 × 8 m | Diszpécserszoba, nagy ablakkal az udvarra |
| Konténeriroda | 6 × 2,4 m | Íróasztal, vaskályha, iratosdobozok, kulcstábla. Az udvar túloldalán, égő ablakkal |
| Gépház | csak kívülről | Vasajtó, mögötte a szivattyúk. Zárva |
| Aknatorony | csak kívülről | Sziluett az udvar fölött. Az akna lejárata le van hegesztve |
| Kompresszorház | kb. 5 × 4 m | A csőhíd vége. Falára festett jelzések |

**A legfontosabb nézőpont** a diszpécserszoba ablaka: innen egyszerre látszik a konténer, a gépház és a kompresszorház. A játékos innen nézi végig, ahogy Gábor kimegy, és a szivattyúk beindulnak.

### 3.2 Fény

| Hol | Mi világít |
| --- | --- |
| Erdei út, épületek | Dani telefonja, mint a 3. fejezetben |
| Udvar | Egy higanygőzlámpa az oszlopon, amíg a játékos le nem kapcsolja (6.4), és a hókotró helyzetfénye |
| Konténer | Neoncső és a kályha tüze. Külön vezetéken van, mint a szivattyúk |
| Diszpécserszoba | Lefelé fordított asztali lámpa és a magnó skálája, amikor a gépek áramot kapnak (6.4). Kintről nem látszanak |
| Aknatorony, a csőhíd túlsó vége | Néha fehéres karbidfény. Az üzemépületben soha, mert ott Dani szembetalálkozna vele |

---

## 4. Történeti lépések

| Lépés | Óra | Belépési feltétel | Mi történik |
| --- | --- | --- | --- |
| `road` | 21:00 | A 3. fejezet vége vagy a fejezet indítása | Dani az erdei úton megy |
| `yard` | 21:08 | Dani átment a kapun | Az üzemépület nyitva van. A konténerben Gábor papírokat éget |
| `lamps` | 21:12 | Dani belépett az épületbe | Bilétatábla, kulcsszekrény, fotóillesztés |
| `dispatch` | 21:22 | A `keyHook`, a `lampBook` és a `board` megvan | A lépcső melletti kapcsolótábla és az emelet. Áram, szalag, térkép, következtetés |
| `pumps` | 21:40 | A szalag három kötelező része és a térkép megvan, Dani levonta a következtetést (6.7) | Gábor átmegy a gépházba, beindulnak a szivattyúk (8.4) |
| `office` | 21:45 | Dani belépett a konténerbe | Kulcs, elárasztási terv, Ottó vaskazettája |
| `gabor` | 21:52 | Mindhárom kötelező tárgy megvan | Gábor az ajtóban áll. Beszélgetés, majd a csattanás (8.5) |
| `chase` | 22:00 | Gábor kiment, Dani elhagyta a konténert | Lopakodás a kompresszorházig (8.6) |
| `signal` | 22:08 | Dani a kompresszorházban van | A kopogás értelme (8.7) |
| `end` | – | Jelenet vége | Fejezetcím, főmenü |

**Szabályok**

- **Nincs zsákutca.** Az emeleti ajtó, a konténer és a gépház mindig megmondja, miért nem nyílik még.
- Dani a fejezet közben nem fordulhat vissza a házhoz: a kapunál megmondja, miért.
- Amíg Gábor a konténerben van, a játékos az ablakon át nézheti. Kintről nem veszi észre, mert bent világos van.
- A `pumps` nem indul, amíg Dani beszél, vizsgál valamit vagy a magnót kezeli. Utána 3 mp türelmi idő van.
- Mentés minden lépésváltáskor és minden nyomnál. A `gabor` és a `chase` közben nincs mentés: aki kilép, az adott lépés elejéről folytatja.
- Aki a 4. fejezetet a menüből kezdi, annál az előző fejezetek kötelező nyomai megtaláltnak számítanak. A nem kötelezők nem: az ezekre utaló mondatok ilyenkor elmaradnak.

---

## 5. Nyomok

| Id | Hol | Kötelező | Mit jelent a játékosnak |
| --- | --- | --- | --- |
| `burning` | A konténer ablakánál | – | Gábor szenteste papírokat éget |
| `keyHook` | Lámpakamra, kulcsszekrény | igen | A rács kulcsát Gábor vitte el |
| `board` | Felvételi folyosó, fotóillesztéssel | igen | Az ismeretlen férfi Vass Imre, a 317-es. **3. fő bizonyíték** |
| `lampBook` | Lámpakamra, kiadókönyv | igen | A 317-es lámpa „visszaérkezett”, de a bejegyzés hamis **[ÚJ]** |
| `guardBook` | Őrszoba | – | Az éjjeliőr könyve. Marci bácsi délután nem volt itt. Aki mellé teszi a fényképet, a kézírást is felismeri **[ÚJ]** |
| `mineMap` | Diszpécserszoba, falitérkép | igen | Három mentőkamra közül Papa csak a III.-ban lehet |
| `tape` | Diszpécserszoba, magnó | igen | A nyugati mező üres volt, 18 perccel a parancs előtt. **4. fő bizonyíték** |
| `gateKey` | Konténer, kulcstábla | igen | A táró kulcsa |
| `floodPlan` | Konténer, íróasztal | igen | A víz 3 óra 20 perc alatt ér a III. kamrához: hajnali egyre |
| `defector` | Konténer, iratosdoboz | – | Vass Imre 1987-es papírja: „külföldön tartózkodik” |
| `ottoNote` | Konténer, Ottó zárt vaskazettájában | igen | „H. P. kijött. V. I. él. K. A. nem tudhat róla.” **6. fő bizonyíték** |
| `signals` | Kompresszorház fala | igen | Három ütés, szünet, három ütés: „Élünk. Segítség.” |

### Hogyan áll össze a bilétatábla

A játékos a 3. fejezetben, Papa sisakjánál tanulta meg: a bilétából tudták, ki jött fel, és ki maradt lent. Aki leszáll, leveszi a számát a kampóról, aki feljön, visszaakasztja.

- A folyosói tábla a 301–330-as számoké. Ma mindegyik kampón lóg biléta, három kivételével.
- A **309-es** (Bodó Lajos) és a **322-es** (Hegedűs Pál) kampóján fekete szalag van: ők a halottak.
- A **317-es** kampó üres, szalag nélkül, a névtábláját lefestették.
- A fénykép illesztésekor a múltban a névtábla olvasható: **VASS IMRE**. A képen ez az egyetlen hiányzó szám. Papa a 214-es, az ő száma másik táblán van, tehát a 317-es csak a mellette álló férfié lehet.

Így a fotóillesztés olyat mutat meg, ami a jelenből hiányzik. Hegedűs Pál neve itt hangzik el először, halottként.

### Miért van meg még Ottó feljegyzése

Gábor novemberben apja széfjében egy kis vaskazettát is talált. A kódját nem tudja, elégetni pedig nem lehet. Azt, hogy Imre életben maradt, az apjától tudja, a halálos ágyáról. Ezért van a feljegyzés még meg, és ezért nem Gábor az első, aki elolvassa. **[ÚJ]**

### Miért nem találta meg a szalagot senki 40 évig

Pál negyven éve őrzi az üzemet, mégsem hallhatta, mert akkor tudná, hogy Antalnak is hazudtak. Ezért:

- A diszpécserszobát Ottó 1986-ban lezáratta, az ajtaján ólompecsét volt. A pecsétet novemberben Gábor törte fel. **[ÚJ]**
- Gábor elvitte a polcról az 1986. decemberi szalagokat: a helyük üres.
- A december 24-i szalag viszont **sosem került fel a polcra**. Benne maradt a tartalék magnóban, a főgép alatti rekeszben. Gábornak nem jutott eszébe odanézni. Pál pedig azt hiszi, hogy tudja az igazat, ezért sosem kereste.
- A játékosnak ugyanerre kell rájönnie: üres hely a polcon, a naplóban pedig az áll, hogy aznap este a tartalék gép vett fel.

---

## 6. Játékmechanika

### 6.1 A rejtvények közös szabályai

| # | Rejtvény | Hol | Mit kell kitalálni |
| --- | --- | --- | --- |
| 1 | A hamis sor (6.2) | Lámpakamra | Melyik bejegyzést írta más |
| 2 | A lefestett név (6.3) | Felvételi folyosó | Kié a hiányzó szám |
| 3 | Az áram (6.4) | Kapcsolótábla | Mit kell lekapcsolni, hogy a magnó elinduljon |
| 4 | A szalag (6.5) | Diszpécserszoba | Hol van rajta a két hívás |
| 5 | A három kamra (6.6) | Falitérkép | Hol lehet Papa |
| 6 | A kazetta (6.8) | Konténer | Melyik időpont volt fontos Ottónak |

A fejezetet egy hetedik, könnyű felismerés zárja: a kopogás jelentése (8.7).

- **Minden rejtvény a történetről szól.** A megoldás mindig új tudást ad, nem csak egy ajtót nyit.
- **Nincs büntetés.** Rossz válasznál Dani megmondja, miért nem lehet az. Ebből is tanul a játékos.
- **Két lépcsős segítség.** 90 mp eredménytelen próbálkozás vagy három rossz válasz után Dani megmondja, mit nézzen meg. További 90 mp után azt is, hogyan gondolkodjon. A megoldást magát nem mondja ki.
- **Minden adat visszanézhető.** Ami egyszer elhangzott vagy olvasható volt, bekerül a naplóba, így nem kell papírra jegyzetelni.
- Rejtvény közben a világ áll: nem indul jelenet, és Gábor sem jön.

### 6.2 A hamis sor

A kiadókönyv december 24-i oldala nyolc sorral, csak számokkal és időpontokkal, nevek nélkül. A 317-es mellett az áll: „visszavéve 22:10”. A táblán viszont a 317-es kampó üres, és a lámpaszekrényben a 317-es lámpa helye is.

- A könyv két forrásnak is ellentmond, tehát valamelyik hazudik. A játékosnak rá kell mutatnia a gyanús sorra, ugyanazzal a mutatóval, mint Papa naplójában.
- Az eltérések szabad szemmel is látszanak (a kinyitott lapokat a jobb gomb nem nagyítja): a hetes nincs áthúzva, az egyesnek nincs talpa, és a tinta kékebb.
- Ez Dani szakmája: naponta lát javított iratokat.

### 6.3 A lefestett név

A `SPEC.md` 7.5 szabályaival, ugyanazzal a tűréssel. A kép már Daninál van, `F`-fel bárhol előveheti; illeszteni a felvételi folyosón lehet.

**Mit mutat a múlt:** égő lámpák a kiadóablak mögött, 13:30-at mutató óra, ép névtáblák. Emberek nem jelennek meg, a két bányász a képen marad. A folyosót a meglévő fénykép szerint rendezem be (óra, lámpaszekrény, tábla helye), hogy a kettő egyezzen.

Tíz másodperc alatt a játékosnak kell megtalálnia a táblán a jó kampót: ránéz, és `E`-vel kiválasztja. Az illesztés bármikor megismételhető.

### 6.4 Az áram

A magnóhoz áram kell, de a főbiztosíték csak **16 ampert** bír. A lépcső melletti kapcsolótáblán hat kapcsoló van, mindegyik mellett a fogyasztás:

| Kapcsoló | Fogyasztás | Kezdetben |
| --- | --- | --- |
| Udvari lámpa | 8 A | be |
| Csőfűtés | 5 A | be |
| Folyosó | 3 A | ki |
| Lámpatöltő | 6 A | ki |
| Diszpécser, gépek | 10 A | ki |
| Emeleti világítás | 2 A | ki |

- **Megoldás:** az udvari lámpát mindenképp le kell kapcsolni. A csőfűtés mellette maradhat (5 + 10 = 15 A), a folyosó csak akkor kapcsolható fel, ha a csőfűtés sem megy. Több jó állás van.
- Túlterheléskor a főbiztosíték lecsapódik, és mindent újra be kell kapcsolni, ahogy volt.
- **Csapda:** az emeleti világítás befér, de az udvarról is látszana. Ha a játékos felkapcsolja, Gábor kinéz a konténerből, és Dani gyorsan lekapcsolja.
- **Következmény:** az udvar onnantól sötét. Ez segít a lopakodásnál (6.9), és Gábor zseblámpája messziről látszik.
- A szivattyúk külön vezetéken vannak, innen nem állíthatók le. Dani ezt meg is mondja, ha a játékos később visszajön megpróbálni.

### 6.5 A szalag

Orsós gép számlálóval. Az eseménynapló csak az időpontokat adja meg, a számlálót egyetlen sornál:

| Idő | Bejegyzés a naplóban | Számláló a naplóban | Megoldás | Kötelező |
| --- | --- | --- | --- | --- |
| 17:00 | Szalagcsere, tartalék gép | 300 | – | – |
| 17:41 | Robbanás, keleti mező | 341 | 341 | – |
| 18:52 | Nyugati mező jelentése | *(kávéfolt)* | 412 | igen |
| 19:10 | Igazgatói utasítás K. A. aknásznak | – | 430 | igen |
| 21:32 | K. A. aknász jelentése | – | 572 | igen |

- **Amire rá kell jönni:** a számláló percenként egyet lép. A többi hely ebből kiszámolható.
- `A` és `D` teker, `E` lejátszik, `Tab` leteszi. A számlálónak ±3-on belül kell állnia; ekkor magától a rész elejére ugrik.
- Aki nem számol, hanem próbálgat, az is célba ér: ha egy rész 15-nél közelebb van, a zúgásban már hangfoszlány hallatszik.
- A tekercsek valóban forognak, tekeréskor a hang felgyorsulva csipog.
- A lejátszás átugorható, ha a játékos egyszer már végighallgatta.
- A végén Dani a telefonjával felveszi a szalagot. Így a bizonyíték később is nála van.

A gombsúgóhoz két új szó kell: **Tekerés** és **Lejátszás**.

### 6.6 A három kamra

A falitérképen három mentőkamra van. A játékos ceruzával jelöli meg, melyikben lehet Papa.

| Kamra | Mit mutat a térkép | Miért igen vagy nem |
| --- | --- | --- |
| I. | Nyugati mező. A csővezeték át van húzva: „Leszerelve, 1984” | Onnan a kopogás nem érne fel a házig |
| II. | Keleti mező, a gát mögött | Oda negyven éve nem jut be senki |
| **III.** | A kutatótáró végén, a gát előtt. A cső a ház alól ide fut | Ide vezet a rács, a szemüveg és a cső is |

A térkép jelmagyarázata mutatja a csövet és a gátat. Minden szükséges tény a 3. fejezetben hangzott el: a cső a hegybe vezet, a szemüveg a rács mögött van.

Ezt a jelölést használja később az elárasztási terv: ott három sor van, és a játékosnak a III. kamráét kell kiválasztania. Dani ezután számolja ki a hajnali egy órát.

### 6.7 A következtetés

A szalag után Dani felteszi magának a kérdést: **tudta-e Papa, hogy a nyugati mező üres?** A játékos választ, a beszélgetések választómenüjével:

1. Tudta, és mégis megépítette a gátat.
2. Nem tudta, becsapták.
3. Ebből még nem derül ki.

Nincs rossz válasz, és nincs jelzés sem. Dani a fejezet hátralévő részében ehhez igazodva gondolkodik, és Ottó feljegyzésénél ehhez mérten döbben meg vagy könnyebbül meg. Ez a `STORY.md` elmélettáblájának első, egyszerű változata.

### 6.8 Ottó kazettája

Négy számtárcsa, a 3. fejezet dobozának működésével. A fedélre ragasztott cédulán Ottó kézírása: **„1986. XII. 24. · Amikor még megállíthattam volna.”** A dátum a szalag estéjére utal, és Dani első ránézésre meg is nevezi a szalagot.

- **Megoldás: 18 52.** Ekkor tudta meg, hogy a nyugati mező üres. Tizennyolc perce lett volna, hogy ne adja ki a parancsot.
- A legtöbben előbb a **19 10**-et próbálják, a parancs idejét. Erre Dani külön mondattal válaszol, amely továbbvezet.
- A **21 32**-re is van mondata.
- A kazetta tehát nem csak kódot kér, hanem azt, hogy a játékos megértse, mit bánt meg Ottó.

### 6.9 Lopakodás az udvaron

A 3. fejezet észlelési szabályai szerint, Gáborral. Eltérések:

- Zseblámpája van, 12 m-ig lát el vele egy 50°-os kúpban. Azon kívül csak 4 m-ig.
- Nem hallgatózik falon át, és nem terel. **Beszél:** kedvesen szólongatja Danit.
- Takarás: csillék, hórakás, a hókotró, a csőhíd lábai.
- Ha meglátja Danit, elindul felé. Dani kitérhet, 6 mp után folytatja a keresést.
- Ha 1,5 m-en belülre ér, a kép elsötétül, és a jelenet a konténer sarkától indul újra. A harmadik próbálkozásnál az alak lámpája kigyullad az aknatoronynál, és Gábor arra indul.
- A jelenet legfeljebb 3 perc: utána Gábor feladja, és a hókotróhoz megy.

---

## 7. Szövegek (jóváhagyva)

A sortörés (`<br>`) új feliratot kezd. Dani sorai belső gondolatok, kivéve a Gáborral folytatott beszélgetést. A szövegek a `src/story/chapter4/texts.hu.ts`-be kerülnek.

### Út és udvar

| Id | Szöveg |
| --- | --- |
| `road.start` | A rács kulcsa a Borbála-aknánál van. Az erdőn át negyedóra, ha nem tévedek el. |
| `road.think` | Papa odalent van. Kopogott, amikor beszóltam neki, tehát él, és tudja, hogy itt vagyok.<br>Valaki bezárta oda. És az a valaki ma este a házban járt. |
| `road.plow` | Itt nemrég hókotró ment. Szenteste, kilenc után, egy bezárt bányához? |
| `yard.first` | Negyven éve nem dolgozik itt senki, a konténerben mégis ég a villany. |
| `yard.back` | A kulcs nélkül hiába mennék vissza. A rácson nem jutok át. |
| `yard.plan` | A kulcs megvan. De a szivattyúk már járnak, és nem tudom, mennyi idő maradt. Gábor asztalán ott az ütemterv. |
| `yard.cassette` | Még nem mehetek. Ha itt hagyom a kazettát, Gábor eltünteti, ami benne van. |
| `yard.chase` | Arra nyílt az út, ott rögtön meglátna. A kompresszorházban elbújhatok. |
| `clue.burning.say` | Gábor az. Papírokat rak a kályhába, egyenként, és mindegyiket elolvassa előtte.<br>Azt mondta, reggelig nem lehet tenni semmit. Ő mégis dolgozik. |
| `clue.burning.note` | Gábor szenteste a bányánál, a konténerében papírokat éget. |
| `office.notYet` | Amíg Gábor odabent van, nem megyek be. Előbb tudni akarom, mit titkol. |
| `shaft.closed` | Az akna lejáratát lehegesztették. Erre senki nem jut le, csak a tárón át. |
| `lamp.window` | Fehér fény az aknatorony alatt. Ugyanolyan, mint a kertben volt.<br>Ő is itt van. |

### Lámpakamra

| Id | Szöveg |
| --- | --- |
| `lamps.first` | A sisakok és a lámpák sorban állnak, mintha reggel jönne a következő műszak. |
| `clue.keyHook.say` | A „Kutatótáró” kampója üres, csak egy cédula lóg rajta: „Minden kulcs az irodámban. R. G.”<br>Rácz Gábor. Akkor a kulcs a konténerben van, nála. |
| `clue.keyHook.note` | A táró kulcsa nincs a lámpakamrában. Gábor a konténerirodájába vitte az összes kulcsot. |
| `board.look` | Aki leszállt, levette a számát, és aki feljött, visszaakasztotta. Három kampó üres.<br>Kettőn fekete szalag van. A harmadikon semmi, csak a nevet festette le valaki. |
| `board.photo` | Ez az a fal. Papa pontosan itt állt, amikor a kép készült.<br>Az ő száma a 214-es, az nem erről a tábláról való. A hiányzó szám a másik férfié. |
| `board.ribbon` | Rajta fekete szalag van, tehát tudták, hogy meghalt. Én azt keresem, akiről hallgattak. |
| `board.present` | Az ő bilétája a helyén van. Ő feljött. |
| `clue.board.say` | „Vass Imre, 317.” Végre tudom a nevedet.<br>Elvitted a bilétádat, és soha nem akasztottad vissza. Te nem jöttél fel abból a műszakból. |
| `clue.board.note` | A férfi a képen Vass Imre, a 317-es. A bilétája negyven éve hiányzik a tábláról, tehát nem jött fel a bányából. A nevét lefestették. |
| `lampBook.look` | A könyv szerint este tízig minden lámpa visszakerült, a 317-es is.<br>Csakhogy annak üres a kampója, és a lámpája helye is. Valami itt nem igaz. |
| `lampBook.wrong` | Ezt ugyanaz írta, mint a fölötte lévőt. Nem ez az. |
| `clue.lampBook.say` | Ez az. Másképp írja a hetest, és a tinta is kékebb. Ezt a sort valaki később tette ide.<br>Naponta látok javított iratokat. Azt akarták, hogy úgy lássék, a 317-es feljött. |
| `clue.lampBook.note` | A lámpakiadó könyvben a 317-es sorát utólag, más kézírással töltötték ki. Valaki el akarta hitetni, hogy a bányász feljött. |
| `clue.guardBook.say` | Marci bácsi őrkönyve. Délután négy és hét között üres, a tízórai kört viszont már előre beírta. |
| `guardBook.photo` | Ugyanaz a huszonnégyes, ugyanaz a dőlés. A fénykép hátulját is ő írta.<br>Akkor ő hozta el Papának ezt a képet. És azt mondta, nem ismeri a férfit. |
| `clue.guardBook.note` | Marci bácsi délután négy és hét között nem volt szolgálatban, és a tízórai kört előre beírta. |
| `clue.guardBook.photo` | A fénykép hátulját Marci bácsi írta. Mégis azt mondta, hogy nem ismeri a férfit. |

### Diszpécserszoba

| Id | Szöveg |
| --- | --- |
| `dispatch.notYet` | Előbb idelent nézek körül. A kulcsnak itt kellene lennie. |
| `dispatch.wait` | Az emeletről rálátok a konténerre. Ott megvárom, amíg Gábor kimegy. |
| `power.look` | Tizenhat ampert bír az egész ház. Ha a gépeket be akarom kapcsolni, valamit le kell kapcsolnom. |
| `power.trip` | Túl sok volt neki. A tizenhatba minden egyszerre nem fér bele. |
| `power.window` | Ezt az udvarról is látni. Gábor már ki is nézett. Az emeleten sötétnek kell maradnia. |
| `power.done` | Van áram a gépeknek. Az udvaron viszont sötét lett, és ezt Gábor is észreveheti. |
| `power.pumps` | A szivattyúk nincsenek ezen a táblán. Innen nem tudom megállítani őket. |
| `dispatch.seal` | Ólompecsét volt az ajtón, és nemrég törték fel. A drót vége még fényes. |
| `dispatch.shelf` | Hónapok szerint állnak a szalagok. 1986 decemberének a helye üres, a porban még látszik, hol voltak. |
| `dispatch.log` | „December 24. A főgép hibás, a felvétel a tartalék gépen megy.”<br>Aki a szalagokat elvitte, az ezt a sort nem olvasta el. |
| `dispatch.reel` | Itt van. Negyven éve benne maradt a gépben. |
| `dispatch.counter` | Tizenhét órakor háromszáz, tizenhét negyvenegykor háromszáznegyvenegy. A többit ki tudom számolni. |
| `tape.noise` | Csak zúgás. Nem ez a hely az. |
| `mineMap.look` | Ez a mi tárónk, itt indul a ház alól. És három mentőkamra van a térképen.<br>Ha Papát bezárták valahová, akkor ezek közül az egyikbe. |
| `mineMap.first` | Oda már nem vezet cső, leszerelték. Onnan nem hallanám a kopogását. |
| `mineMap.second` | Az a gát mögött van. Oda ma este senki nem juthatott be. |
| `clue.mineMap.say` | A hármas. A tárónk végén van, a gát előtt, és a cső is onnan jön fel a házig.<br>Papa ott van. Már csak ki kell nyitnom a rácsot. |
| `clue.mineMap.note` | A ház alatti táró a gáthoz vezet, előtte van a III. mentőkamra. A cső onnan jön fel a házig. Papa csak ott lehet. |

**A szalag** (beszélők: Diszpécser, Rácz Ottó, Antal)

| Id | Ki | Szöveg |
| --- | --- | --- |
| `tape.1741.1` | Diszpécser | Tizenhét negyvenegy. Robbanás a keleti mezőben, a telefon nem él. Hárman vannak odabent: Bodó, Hegedűs, Vass. |
| `tape.1852.1` | Diszpécser | Tizennyolc ötvenkettő. Igazgató elvtárs, jelentem, a nyugati mező kiürült. Mind a negyvenhárman feljöttek. |
| `tape.1852.2` | Rácz Ottó | Biztos benne? |
| `tape.1852.3` | Diszpécser | Biztos. Minden biléta a helyén. Már csak a három keletit keressük. |
| `tape.1910.1` | Rácz Ottó | Keresztes? Rácz beszél. A nyugati mezőben negyvenhárom ember van. Ha a tűz átér hozzájuk, mind ott marad. |
| `tape.1910.2` | Antal | És akik keleten vannak? |
| `tape.1910.3` | Rácz Ottó | Rajtuk már nem segíthet. Falazza el a vágatot, Antal. Azonnal. |
| `tape.1910.4` | Antal | …Értettem. |
| `tape.2132.1` | Antal | Keresztes jelentkezik. Áll a gát. De kopognak mögüle a csövön. Hármat, aztán megint hármat. Ez azt jelenti… |
| `tape.2132.2` | Rácz Ottó | Azt jelenti, hogy hűl a cső. Menjen haza a családjához. |
| `tape.2132.3` | Antal | Igazgató elvtárs, én ismerem ezt a… |
| `tape.2132.4` | Rácz Ottó | Hűl a cső, Keresztes. Boldog karácsonyt. |

| Id | Szöveg |
| --- | --- |
| `tape.after1852` | Akkor nyugaton már senki nem volt veszélyben. |
| `tape.after1910` | Tizennyolc perc telt el a két hívás között. Tudta, hogy üres, és mégis negyvenhárom emberrel ijesztette meg Papát. |
| `tape.after2132` | „Hűl a cső.” Gábor ma este szó szerint ugyanezt mondta nekem.<br>Papa el akarta mondani, mit jelent a kopogás. Nem hagyták végigmondani. |
| `theory.ask` | Tudta-e Papa, hogy a nyugati mező üres? Nem kérdezett rá. Csak annyit mondott: „Értettem.” |
| `theory.knew` | Tudta, és mégis megépítette a gátat. |
| `theory.tricked` | Nem tudta. Becsapták. |
| `theory.open` | Ebből még nem derül ki. |
| `theory.knew.after` | Negyven évig várta a kopogást. Így csak az él, akinek van mit megbánnia. |
| `theory.tricked.after` | Negyvenhárom emberért tette. Azt hitte, választania kell, és senki nem mondta meg neki, hogy nem kell. |
| `theory.open.after` | Ezt csak ő mondhatja meg nekem. És ahhoz előbb ki kell hoznom onnan. |
| `clue.tape.note` | Az 1986-os szalag szerint a nyugati mező 18:52-kor már üres volt. Rácz Ottó 19:10-kor mégis azt mondta Papának, hogy negyvenhárom ember van ott, ezért épült a gát. A telefonommal felvettem. |

A `tape` nyomnak nincs külön `say` mondata: a három kötelező rész utáni `tape.after…` mondatok töltik be a szerepét.

### Szivattyúk és konténer

| Id | Szöveg |
| --- | --- |
| `pumps.start` | Átment a gépházba. Mi ez a morajlás?<br>Ezek a szivattyúk. Azt mondta, huszonhetedikén kezdik. |
| `pumps.door` | Vasajtó, belülről zárva. Innen nem tudom leállítani. |
| `pumps.go` | A konténert nyitva hagyta. Most kell bemennem. |
| `clue.gateKey.say` | „Kutatótáró.” Ez az, amiért jöttem. |
| `clue.gateKey.note` | Nálam van a táró rácsának kulcsa. |
| `floodPlan.text` | Elárasztási ütemterv · Borbála-akna<br>Indítás: 2026. december 27., 8:00<br>A víz az indítás után eléri:<br>I. mentőkamra: 1 óra 40 perc<br>III. mentőkamra: 3 óra 20 perc<br>II. mentőkamra: 3 óra 45 perc |
| `floodPlan.wrong` | Az nem Papa kamrája. A térképen a hármast jelöltem meg. |
| `clue.floodPlan.say` | Három óra húsz perc. Huszonegy negyvenkor indította el, akkor a víz hajnali egykor ér oda.<br>Addig kell kihoznom Papát. |
| `clue.floodPlan.note` | A szivattyúk három nappal korábban, 21:40-kor indultak el. A víz hajnali egykor éri el a III. mentőkamrát, ahol Papa van. |
| `defector.text` | 1987. február 3.<br>Vass Imre villanyszerelő engedély nélkül külföldön tartózkodik. Hozzátartozói: felesége és egy nyolcéves leánya. Az ügy lezárva. |
| `clue.defector.say` | Papíron elhagyta az országot. A bilétája szerint viszont a bányát sem hagyta el soha. |
| `clue.defector.note` | Vass Imrét 1987-ben disszidensnek nyilvánították. Valójában sosem jött fel a bányából. |
| `cassette.look` | Vaskazetta, négy számmal nyílik. Ezt még Gábor sem tudta elégetni.<br>1986 szentestéje. „Amikor még megállíthattam volna.” Ez Rácz Ottó írása, és egy időpont lesz.<br>Az ő hangja van a szalagon is. A naplómban megvan, mikor mit mondott aznap este. |
| `cassette.1910` | Ekkor adta ki a parancsot. De akkor már döntött. Megállítani előbb lehetett volna. |
| `cassette.2132` | Akkorra már állt a gát. Addigra elkésett. |
| `cassette.open` | Tizennyolc ötvenkettő. Akkor tudta meg, hogy nyugaton nincs senki. És onnantól tizennyolc perce volt. |
| `ottoNote.text` | 1986. XII. 27.<br>H. P. kijött. V. I. él.<br>K. A. nem tudhat róla. |
| `clue.ottoNote.say` | „K. A.” Ez Keresztes Antal. „V. I. él.” Vass Imre… három nappal később, a gát mögött, még élt.<br>Rácz Ottó tudta, és nem küldött érte senkit. Papának pedig nem szólt.<br>És „H. P. kijött”. Hegedűs Pál? Az ő kampóján fekete szalag van. |
| `ottoNote.knew` | Azt hittem, Papa mindent tudott. Pedig neki hazudtak a legtöbbet. |
| `ottoNote.tricked` | Tehát tényleg becsapták. Nem egyszer, hanem negyven éven át. |
| `ottoNote.open` | Most már tudom a választ. Papának hazudtak, és gondoskodtak róla, hogy soha ne tudja meg. |
| `clue.ottoNote.note` | Rácz Ottó 1986. december 27-i feljegyzése szerint Vass Imre még élt a gát mögött, és ezt eltitkolták Papa elől. Egy „H. P.” kijutott. A papír nálam van. |

### Gábor

| Id | Ki | Szöveg |
| --- | --- | --- |
| `caught.1` | Gábor | Mondtam, hogy ne kutakodjon egyedül, Dániel. |
| `caught.2` | Dani | Elindította a szivattyúkat. Azt mondta, huszonhetedikén kezdik. |
| `caught.3` | Gábor | Előrehoztuk. Karácsonykor úgysem zavar senkit. |
| `caught.4` | Gábor | Látom, kinyitotta apám kazettáját. Nekem két hónapig nem sikerült. Jöjjön, melegedjen meg, és beszéljük meg nyugodtan. |

**Választható kérdések.** A `b.papa` zárja a beszélgetést.

| Id | Ki | Szöveg |
| --- | --- | --- |
| `b.fire` | Dani | Miért éget papírokat szenteste? |
| `b.fire.answer` | Gábor | Rendet teszek apám után. Maga is ezt tenné a nagyapjáért. |
| `b.tape` *(ha a szalag megvan)* | Dani | A nyugati mező üres volt. Az apja mégis megépíttette azt a gátat. |
| `b.tape.answer` | Gábor | Az apámnak percei voltak dönteni. Könnyű negyven évvel később, egy meleg szobából ítélkezni. |
| `b.tape.2` | Dani | Tizennyolc perce volt. És hazudott. |
| `b.note` | Dani | Az apja tudta, hogy Vass Imre életben van. |
| `b.note.answer` | Gábor | Tudta. Ezzel feküdt le minden este, a halálos ágyán is ezt mondogatta. |
| `b.note.2` | Gábor | Higgye el, megbűnhődött. Kinek lenne jobb, ha most az egész falu megtudná? |
| `b.papa` | Dani | A nagyapám odalent van. Azonnal állítsa le a szivattyúkat! |
| `b.papa.answer` | Gábor | Az éjjeliőr ma este végigjárta a bányát. Üres. |
| `b.papa.2` | Dani | Nem üres. Kopog a csövön, és ott van a szemüvege a rács mögött. |
| `b.papa.3` | Gábor | …Értem. Ez mindent megváltoztat. |
| `b.papa.4` | Gábor | Adja ide a papírokat, és már megyek is, leállítom. |
| `b.papa.5` | Dani | Előbb állítsa le. |
| `b.papa.6` | Gábor | Előbb a papírok. Antal bácsi nyugodt öregséget érdemel, nem bírósági tárgyalást. Ezt mi ketten most elintézhetjük. |
| `b.papa.7` | Dani | Hiába égeti el őket. A nagyapám mindent leírt arról az éjszakáról. |
| `b.papa.8` | Gábor | Leírta? …És hol tartja? |
| `b.papa.after` | Dani *(gondolat)* | Ezt nem kellett volna elmondanom.<br>Azt nem kérdezte meg, él-e még Papa. Csak azt, hol van a füzet. |

A legtöbb játékos itt átadná a papírokat, hogy Antal megmeneküljön. Ezért Dani kimondja a tisztességes sorrendet, és Gábor az, aki nem fogadja el. Mielőtt a játékos tehetetlennek érezné magát, elcsattan a csille.

| Id | Ki | Szöveg |
| --- | --- | --- |
| `crash.gabor` | Gábor | Ki van ott? …Maradjon itt, Dániel. Mindjárt visszajövök. |
| `crash.dani` | Dani *(gondolat)* | Nem fogja leállítani. Most kell elmennem. |
| `chase.1` | Gábor | Dániel! Ne butáskodjon, megfagy idekint! |
| `chase.2` | Gábor | Nem akarok én rosszat magának. Csak azt kérem vissza, ami az apámé. |
| `chase.3` | Gábor | Minden perc számít a nagyapjának. Ezt maga húzza, nem én. |
| `bolt.warn` | Dani *(gondolat)* | Van rajta retesz. Rá kell tolnom, mielőtt ideér. |
| `bolt.1` | Gábor | Dániel! Tudom, hogy bent van. Nyissa ki, kérem. |
| `bolt.1.after` | Dani *(gondolat)* | Kintről nem tudja kinyitni. Csak maradjak csendben. |
| `bolt.2` | Gábor | Odalent még hidegebb van, mint itt. Néhány papír, és már megyek is, leállítom a szivattyúkat. |
| `bolt.2.after` | Dani *(gondolat)* | Ha odaadom, soha nem állítja le. |
| `bolt.4` | Gábor | Nyissa ki! Nyissa ki ezt az ajtót! |
| `bolt.4.after` | Dani *(gondolat)* | Csak a retesz tartson ki. |
| `bolt.5` | Gábor | Az apám negyven évig hordozta ezt! Nem hagyom, hogy maga egyetlen éjszaka alatt mindent tönkretegyen! |
| `bolt.3` | Gábor | …Jó. Akkor maradjon. A füzet úgysincs magánál. |
| `bolt.3.after` | Dani *(gondolat)* | A naplót akarja. Én magam árultam el neki, hogy létezik. |
| `chase.lamp` | Dani *(gondolat)* | Az álarcos az. Magára vonta Gábor figyelmét… miattam? |

### Zárás

| Id | Szöveg |
| --- | --- |
| `signal.plow` | Elment. De nem a falu felé fordult, hanem Papa háza felé. |
| `signal.hear` | Itt ér véget a cső. Papa az. Gyorsabban kopog, mint eddig. |
| `signal.board` | Jelzések a csövön. Ezt minden bányász fejből tudta. Papa is. |
| `signal.wrong` | Nem ez az. Figyelnem kell a szünetre is. |
| `clue.signals.say` | Három ütés, szünet, három ütés.<br>„Élünk. Segítség.” |
| `signal.end` | Egész este ezt mondta nekem. És én féltem tőle. |
| `clue.signals.note` | Három ütés, szünet, három ütés: „Élünk. Segítség.” Papa egész este segítséget kért. 1986-ban ő is pontosan értette, mit hall a gát mögül. |
| `title.chapter4` | 4. fejezet: Borbála-akna |

**A falra festett jelzések:** „JELZÉS CSÖVÖN, HA BENT REKEDTÉL · 1 ütés: Értettük · 2 ütés, szünet, 2 ütés: Jövünk · 3 ütés, szünet, 3 ütés: Élünk. Segítség. · 3 ütés, szünet, 1 ütés: Sebesült van · 5 ütés: Fogy a levegő”. A többi jel a 6. fejezetben kaphat szerepet.

### Súgó és felület

| Id | Szöveg |
| --- | --- |
| `hint.road` | Az út a Borbála-aknához vezet. A hókotró nyomán el tudok menni odáig. |
| `hint.keyHook` | A kulcsnak a lámpakamrában kell lennie, az üzemépület földszintjén. |
| `hint.lampBook` | A tábla és a könyv nem ugyanazt mondja. Meg kellene néznem közelről, ki mit írt bele. |
| `hint.lampBook2` | A számokat kell összehasonlítanom. Mindenki másképp írja a hetest és az egyest. |
| `hint.board` | A bányászkép ezen a folyosón készült. Ha megtalálom, honnan, talán többet mutat. |
| `hint.board2` | A képen csak egy szám hiányzik a tábláról. Azt kell megkeresnem, amelyiknek a nevét lefestették. |
| `hint.power` | A gépeknek tíz amper kell. Össze kell adnom, mi mennyit fogyaszt. |
| `hint.power2` | Az udvari lámpa nyolc ampert visz el. Amíg az ég, a gépek nem férnek mellé. |
| `hint.tape` | Az eseménynaplóban két sornál is megvan a számláló állása. Abból kiderül, milyen gyorsan jár. |
| `hint.tape2` | Percenként egyet lép. Azt kell kiszámolnom, hány perc telt el öt óra óta. |
| `hint.mineMap` | A diszpécserszoba falán van egy térkép a bányáról. A cső azon is rajta van. |
| `hint.mineMap2` | Olyan kamrát keresek, ahová a cső is elér, és amelyik még a gáton innen van. |
| `hint.office` | Gábor a gépházban van, a konténere nyitva. A kulcs ott van valahol. |
| `hint.papers4` | Gábor nem égetett el mindent. Az asztalon ott az ütemterv, mellette pedig egy vaskazetta. |
| `hint.cassette` | A szalagon három időpontban hallottam Ottót. Valamelyiknél még megállíthatta volna a falazást. |
| `hint.cassette2` | Nem az a fontos, mikor parancsolt, hanem az, mikor tudta meg, hogy nem kell parancsolnia. |
| `hint.chase` | A csőhíd a kompresszorházba vezet. Ott elbújhatok Gábor elől. |
| `hint.gone` | A cső a kompresszorházban ér véget. Onnan talán meghallom Papát, mielőtt visszaindulok. |
| `question.whoImre` | Miért festették le Vass Imre nevét? |
| `question.whoHP` | Ki az a H. P., aki kijutott a bányából? |
| `question.whyHelp` | Miért segített nekem az álarcos? |
| `action.rewind` | Szalagot keres |
| `action.mark` | Megjelöli |
| `action.bolt` | Elreteszeli |
| `action.switch` | Átkapcsolja |
| `action.record` | Felveszi |
| `keys.wind` | Tekerés |
| `keys.play` | Lejátszás |
| `speaker.dispatcher` | Üzemi diszpécser |
| `speaker.otto` | Rácz Ottó |
| `speaker.antal` | Antal |
| `menu.chapter4` | 4. fejezet |

Hangfeliratok: `[Szivattyúk morajlása]`, `[Fémes csattanás]`, `[Kopogás a csövön: három, szünet, három]`.

---

## 8. Jelenetek

### 8.1 Az erdei út

Kb. másfél perc séta. A hókotró nyoma vezet, eltévedni nem lehet. Félúton a fák közt, messze oldalt fehér láng halad ugyanabba az irányba, aztán eltűnik. Dani nem szól róla.

### 8.2 Az első nézés

Az udvarra érve a konténer az egyetlen meleg fény. Aki az ablakához megy, látja Gábort, amint papírokat olvas és éget. Aki nem megy oda, az emeletről látja ugyanezt.

### 8.3 A múlt a folyosón

Illesztéskor a sötét folyosó kivilágosodik: égnek a lámpák, jár az óra, a kampókon ott a többi szám. Tíz másodperc, ezalatt a játékosnak kell megtalálnia a nevet. A 317-es kampó akkor is üres, és ma is az.

### 8.4 A szivattyúk

| Idő | Esemény |
| --- | --- |
| 0,0 mp | Az udvarban nyílik a konténer ajtaja. Ha Dani nem az ablaknál áll, a hangra a nézete szabad marad |
| 2 mp | Gábor zseblámpával átvág az udvaron a gépházhoz |
| 14 mp | Vasajtó csapódik |
| 18 mp | Mély morajlás, az emeleti ablaküvegek megremegnek, a lámpa egy pillanatra elhalványul |
| 22 mp | „Átment a gépházba. Mi ez a morajlás?…” |
| 28 mp | A csőhíd felől halkan, szaporán: három koppanás, szünet, három |

Gábor addig marad a gépházban, amíg Dani a konténerben mindent meg nem talált. Időkényszer itt nincs, csak úgy érződik: a kazettán nyugodtan lehet gondolkodni.

### 8.5 Gábor az ajtóban

Az utolsó kötelező tárgy után hamar, legfeljebb 11 mp múlva léptek hallatszanak a hóban. Gábor kinyitja az ajtót, és csak a kitárt ajtón lép be. Ha Dani előbb akarna kimenni, az ajtóban rögtön ő nyit rá. Az ajtóban marad, a kijárat mögötte van.

A `b.papa` végén, 2 mp csend után **hatalmas fémes csattanás** az udvaron: az elszabadult csille az ütközőbaknak ment. Gábor kifordul, a zseblámpája az aknatorony felé pásztáz. Dani újra irányítható, az ajtó nyitva.

### 8.6 Az udvaron

A 6.9 szerint. A cél a kompresszorház, a csőhíd végén, kb. 30 m-re, takarásról takarásra. Az aknatoronynál egyszer felvillan és kialszik a karbidfény, de csak olyankor, amikor Gábor másfelé tart, hogy ne tűnjön úgy, mintha a fényhez indulna.

Ha a keresés ideje lejár, Gábor feladja, beül a hókotróba, kitolat, és a kapun át elhajt. Dani ekkor kimondja, merre fordult (`signal.plow`), és hogy a kompresszorházba menjen (`hint.gone`). A kapunál mindig azt mondja, ami még hátravan.

Ha Dani előbb ér be, az ajtó becsukódik mögötte, és Gábor az ajtóig követi: a zseblámpája fénye a réseken át végigsiklik a falakon, megrángatja az ajtót, és udvariasan kéri Danit (`bolt.1–2`). Aztán elszakad nála a cérna: ököllel dörömböl, teljes súllyal nekiront az ajtónak, és kiabál (`bolt.4–5`). Az ajtó (régi, rozsdás fémajtó tokkal, mint az üzemé és a konténeré), a retesz, a kinti lámpa fénye és közelről Dani látása is megrándul (kikapcsolt fejmozgásnál ez utóbbi nem). Egy utolsó, hatalmas ütés után több mint három másodperc csend, és Gábor egészen halkan szólal meg (`bolt.3`). Dani hangosan nem válaszol, a gondolatai dőlt betűvel jelennek meg. Bejutni azért nem tud, mert Dani belülről elreteszeli az ajtót (`E`); ha a játékos nem teszi meg, Gábor érkezésekor Dani magától rátolja. Amíg Gábor ott áll, az ajtó nem nyitható. Utána feladja, beül a hókotróba, és elhajt. Ha Dani ekkor kinyitja az ajtót, látja, ahogy visszamegy az autóhoz. A sárga forgófény végigsöpör a kompresszorház belsején: nyitott ajtónál az ajtónyi folt, csukottnál csak a rések fénye. A hókotró a ház irányába távolodik. Ez az 5. fejezet tüzét készíti elő.

### 8.7 Élünk

| Idő | Esemény |
| --- | --- |
| 0 mp | A hókotró motorja elhalkul. Csend, csak a szivattyúk mélyen |
| 4 mp | A csőből koppanás: három, szünet, három. Szaporábban, mint a házban |
| 9 mp | „Itt ér véget a cső. Papa az…” |
| – | A telefon fényében a falon festett tábla. A jelenet itt a játékosra vár: a kopogás 6 mp-enként ismétlődik, és neki kell rámutatnia a hozzá tartozó jelre. 60 mp után Dani magától megtalálja |
| jó válaszkor | A kopogás újra. A jel mellett három pötty, szünet, három pötty: a hang és a kép egyszerre |
| +3 mp | „Három ütés, szünet, három ütés…” |
| +10 mp | „Egész este ezt mondta nekem. És én féltem tőle.” |
| +15 mp | Vágás feketére. Még egyszer három koppanás a sötétben, aztán a fejezetcím |

A jelenet órája csendben indul, miután a hókotró hangja elveszett, és megáll, ha a játékos kimegy az épületből. A jel csak a 9. másodperc után jelölhető meg. Minden harmadik kopogás feliratot is kap.

A ritmus egyezik az 1. fejezettel: ott is két hármas ütés hallatszott, köztük szünettel.

---

## 9. Hang

Mind saját szintézis (`tools/generate_audio.py`), új külső hang nem kell.

| Id | Hang | Típus |
| --- | --- | --- |
| `forest_wind` | Szél a fák közt | folyamatos |
| `mercury_hum` | Higanygőzlámpa zúgása | térbeli |
| `stove_iron` | Vaskályha, papír égése | térbeli |
| `pumps_far`, `pumps_near` | Szivattyúk morajlása, két távolságból | folyamatos |
| `tape_noise`, `tape_wind`, `tape_click` | Magnó zúgása, tekerés, kapcsoló | játékos |
| `iron_door`, `container_door` | Vasajtó, konténerajtó | térbeli |
| `fuse_switch`, `fuse_trip` | Kapcsoló, lecsapódó főbiztosíték | térbeli |
| `pencil` | Ceruza a térképen | játékos |
| `cart_roll`, `cart_crash` | Guruló csille, csattanás | térbeli |
| `steps_metal`, `steps_concrete` | Lépések új felületeken | játékos és térbeli |

- A `pumps_far` a `pumps` lépéstől a fejezet végéig szól, és lassan mélyül.
- A kopogás a 3. fejezet hangjait használja, 0,9 helyett kb. 0,65 mp-es ütemben.

---

## 10. Technikai terv

- **Külön helyszín.** Az üzem a prológus mintájára saját csoport, saját koordinátákkal. A ház csoportja a fejezet alatt nem rajzolódik ki. Az árnyalók és textúrák a fekete kép alatt készülnek el, mint eddig.
- **Szintek.** Az emelet a 3. fejezet többszintes helykérdéseit használja. A lépcső járható, mászás nincs.
- **Üzem és múlt.** A folyosó `past1986` csoportja a `past1994` mintájára készül. A `MinersPhoto` rajzolt képét a kész folyosóhoz igazítom, vagy fordítva, de a mai képnek felismerhetően ugyanannak kell maradnia.
- **Gábor keresése** a `hunter.ts` tiszta logikáját kapja más számokkal és terelés nélkül. A 3. fejezet viselkedése nem változhat.
- **A rejtvények** tiszta állapotgépek a `src/story/chapter4/puzzles` mappában, `three` nélkül, egységteszttel. A felületük meglévő elemekből áll: a napló mutatója, a doboz tárcsái, a beszélgetés választómenüje. Csak a magnó és a kapcsolótábla új.
- **Történet:** `src/story/chapter4/`, a 3. fejezet felépítését követve. Mentés: `version: 4`, `chapter: 4`.
- **Beégetett fény** az üzemépületnek és a konténernek (`npm run bake` bővítése).
- **Teljesítmény:** a `SPEC.md` 9.4 kerete változatlan. A legnehezebb kép az udvar az emeletről nézve, ezt az M20-ban mérjük meg. Az új fejezet legfeljebb 8 MB letöltést ad hozzá.

### Modellek

Mind a négy megvan és átalakítva (`ASSETS.md`). Az épületek, a konténer és a lámpaszekrény saját geometriából készül.

| Fájl | Mi ez | Miért hasznos |
| --- | --- | --- |
| `tape_recorder.glb` | Orsós magnó, 1980 körüli | Közelről, hosszan nézi a játékos. A tekercseknek külön forgatható résznek kell lenniük |
| `desk_office.glb` | Régi irodai asztal | Két helyen is kell |
| `office_chair.glb` | Régi irodai szék | Két helyen is kell |
| `mine_cart.glb` | Csille | Az udvar jellegzetes tárgya |

A magnó mozgó részeinek neve: `reelLeft`, `reelRight`, `needleLeft`, `needleRight`. A jobb tekercs papírcsíkja az M22-ben magyar feliratot kap.

---

## 11. Mérföldkövek

| # | Tartalom | Elfogadási feltétel |
| --- | --- | --- |
| **M20** Az üzem | Erdei út, udvar, épületek bejárhatóan, fények, fejezetváz, mentés, menü | Végigjárható, és **kipróbálod**: elég nyomasztó-e. Az udvar befér a képkockaidőbe |
| **M21** Lámpakamra | Kulcsszekrény, könyvek, bilétatábla, fotóillesztés (1. és 2. rejtvény), a segítség két lépcsője | A férfi neve kiderül. A régi mentések betöltődnek |
| **M22** A diszpécserszoba | Áram, magnó, térkép (3–5. rejtvény), következtetés, szivattyúk | **Kipróbálod** a rejtvényeket: mindegyik megoldható súgó nélkül, és a 18 perc érthető |
| **M23** Gábor | Konténer, iratok, kazetta (6. rejtvény), beszélgetés, csattanás, lopakodás | Bújva, észrevéve és tétlenül is továbbmegy a fejezet |
| **M24** Zárás és csiszolás | Kompresszorház, zárójelenet, hang, súgó, mérés | Első játékra legalább 25 perc. A kipróbálók el tudják mondani, mit jelent a kopogás |

### Becsült játékidő

| Rész | Aki tudja a megoldásokat | Első játék |
| --- | --- | --- |
| Út és udvar | 1,5 perc | 3 perc |
| Lámpakamra, 1–2. rejtvény | 3 perc | 7 perc |
| Áram, szalag, térkép, 3–5. rejtvény | 5,5 perc | 10 perc |
| Konténer, 6. rejtvény, Gábor | 4 perc | 6 perc |
| Lopakodás és zárás | 2 perc | 3 perc |
| **Összesen** | **16 perc** | **29 perc** |

Az első játék ideje becslés. Az automata csak az első oszlopot tudja mérni, mert ismeri a megoldásokat; a gondolkodási időt csak valódi kipróbáló mutatja meg. Ezért van már az M22 végén kipróbálás.

Az M24-ben mérve: aki tudja a megoldásokat, és csak a kötelezőt teszi, 13 perc alatt ér végig; aki mindent megnéz és megkérdez, 17 perc alatt. A gondolkodási idővel együtt ez a becslés szerint 25 és 30 perc közé esik, de ezt még kipróbálónak kell igazolnia.

### Tesztek

- A `pumps` nem indul a szalag három kötelező része és a térkép előtt, sem beszéd vagy magnózás közben.
- A magnó minden tekerési sorrendben megtalálja mind a négy részt, és rossz helyen nem játszik le beszédet.
- Az áramnál a 64 kapcsolóállás közül pontosan azok jók, amelyekben a gépek kapnak áramot, az emeleti világítás ki van kapcsolva, és az összeg legfeljebb 16 A.
- Minden rejtvénynél: a rossz válasz nem zár ki semmit, a két segítség sorban jön, és a kész rejtvény mentés után is kész marad.
- A kazetta csak a 18 52-re nyílik.
- Gábor nem jelenik meg a konténerben a három kötelező tárgy előtt.
- 1000 véletlen végigjátszásban a `chase` mindig 3 percen belül véget ér.
- Az álarcos soha nincs ugyanabban az épületben, mint Dani.
- Hegedűs Pál és Marci bácsi azonossága sehol nem hangzik el.
- Az 1–3. fejezet mentése betöltődik, a tesztjeik változatlanul átmennek.
- Automata végigjátszás kétféle játékmóddal.

---

## 12. Amit a specifikáció hozzátett, és amit pontosít

**Új elemek**

1. A táró kulcsát Gábor elvitte a lámpakamrából. Ezért kell Daninak végigjárnia az üzemet, és ezért kerül a konténerbe.
2. Gábor a leállítást ajánlja az iratokért, miután megtudja, hogy Antal lent van.
3. Dani elszólja magát a naplóról. Ezért megy Gábor a házhoz, és ezért ég le a dolgozószoba az 5. fejezetben.
4. A diszpécserszoba 1986 óta le volt pecsételve, a szalag a tartalék gépben maradt. Így Pál nem hallhatta.
5. A szalagon Antal jelentése is rajta van, Ottó válaszával: „Hűl a cső.”
6. Hamis bejegyzés a lámpakiadó könyvben, és Marci bácsi őrkönyve a fénykép hátuljának kézírásával.
7. Hat rejtvény, a két lépcsős segítséggel (6.1).
8. A feljegyzés Ottó zárt kazettájában van, amelyet Gábor sem tudott kinyitni.
9. Hegedűs Pál neve halottként már itt elhangzik, így a 6. fejezetben van mire ráismerni.
10. A fejezet végén Gábor a ház felé hajt el.

**Pontosítás** (a `STORY.md`-ben átvezetve)

- A zajt a lámpás alak okozza: egy csillét enged neki az ütközőbaknak.
- A két bányász a fényképen a műszak elején áll a tábla előtt, amikor még csak Imre vette le a bilétáját. Ezért hiányzik a képen egyedül a 317-es, és ezért van ma három üres kampó.

**Nyitott kérdés az 5. fejezethez**

- Az 5. fejezet végén Marci bácsi már az álarccal a kezében áll a hóban, a 6. fejezet viszont fordulatként írja le, hogy az álarc alatt ő van. A kettő közül csak az egyik lehet leleplezés. Az 5. fejezet tervezésekor kell eldönteni.
- Az 5. fejezet szerint Gábor a dolgozószobát gyújtja fel, hogy a napló elégjen, a napló viszont a padláson van. Ha Gábor nem tudja, hol keresse, ez hihető, de ott ki kell mondani.

**Kockázatok**

| Kockázat | Kezelés |
| --- | --- |
| Sok a rejtvény egymás után | Mindegyik másféle: nézni, illeszteni, számolni, hallgatni, kizárni, megérteni. Köztük mindig történik valami |
| A rejtvények megtörik a feszültséget | Az emeletről végig látszik Gábor ablaka, a sötét udvaron karbidfény mozog. Ha az M22-ben kiderül, hogy mégis megtörik, az áram és a térkép egyszerűsödik |
| Valaki elakad | Két lépcsős segítség, minden adat a naplóban, nincs büntetés |
| A játékos dühös lesz, mert nem adhatja át a papírokat | Dani kimondja a feltételt, Gábor utasítja vissza, és a csattanás rögtön jön |
| A játékos a szivattyúkat akarja leállítani | A gépház ajtaja megvizsgálható, és kiderül, miért nem lehet |
| Az őrkönyv túl korán elárulja Marci bácsit | Nem kötelező, és csak annyit mond, hogy ő írta a képet. Azt nem, hogy ő Hegedűs Pál |
| Az új helyszín nagy, a képkockaidő kevés | A ház nincs betöltve, két épület csak kívülről látszik. Mérés már az M20-ban |

---

## 13. Meghozott döntések

| # | Kérdés | Döntés (2026-12-29) |
| --- | --- | --- |
| 1 | Mit ajánl Gábor az iratokért? | A szivattyúk leállítását, miután megtudja, hogy Antal lent van |
| 2 | Kiderülhet-e, hogy Marci bácsi írta a fénykép hátulját? | Igen, nem kötelező nyomként. Azt, hogy ő Hegedűs Pál, semmi sem mondja ki |
| 3 | Említse-e a disszidens irat Imre nyolcéves lányát? | Igen. Dani nem fűz hozzá semmit |
| 4 | Mi történjen, ha Gábor elkapja Danit az udvaron? | A rövid jelenet elölről indul |
| 5 | Legyen-e Daninak választható következtetése Papáról? | Igen, a gondolatai ehhez igazodnak |
| 6 | Modellek | A felhasználó mind a négyet letöltötte |
