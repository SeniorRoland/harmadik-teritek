# A harmadik teríték: fejlesztési specifikáció, 5. fejezet

**Tűz a házban** · Állapot: **jóváhagyva** · 2027-01-02

A közös szabályok a `SPEC.md`-ben, a párbeszéd szabályai a `SPEC-2.md`-ben, a padlásé és a pincéé a `SPEC-3.md`-ben vannak. Itt csak az új vagy eltérő részek szerepelnek. A teljes történet a `STORY.md`-ben van.

Az **[ÚJ]** jelölés olyan ötlet, amely ebben a specifikációban született. A felhasználó mindet elfogadta, a szövegekkel együtt, a `STORY.md` már tartalmazza őket; összefoglalva a 12. fejezetben vannak. A már meghozott döntések a 13. fejezetben olvashatók.

---

## 1. Cél és terjedelem

12–15 perc, 22:30-tól kb. 22:55-ig, az utcán, a házban és a padláson.

**A fejezet íve:** Dani a rács kulcsával fut vissza, mert Papához csak a ház pincéjén át lehet lejutni. Mire odaér, a ház ég. Be kell mennie, a füstben megszólal a telefon, és a padlásról egyetlen dolgot hozhat le. Amikor lefelé indulna, a beomlott bejáraton át meglátja, ki volt egész este az álarc alatt.

**Kérdés, amelyre a fejezet választ ad:** ki a lámpás alak? **Kérdés, amelyet maga után hagy:** miért tette, és mit akar Papától?

**Félelemkeltés:** itt nem egy alak fenyeget, hanem az, hogy az otthon elvész. Ugyanazok a szobák, ugyanaz az asztal, csak minden ég. Új hirtelen ijesztés nincs: a födém és a bejárat beszakadását recsegés és hulló parázs jelzi előre.

**Benne van**

- A ház második állapota: tűz, füst, kormos falak
- Füst, amely alatt guggolva lehet haladni
- Telefonbeszélgetés Annával, **első nagy döntés**
- Egy tárgy kimentése a padlásról, **második nagy döntés**
- Marci bácsi leleplezése

**Nincs benne**

- A bánya belseje és a rács kinyitása (6. fejezet)
- Hegedűs Pál nevének és Marci bácsinak az összekapcsolása (6. fejezet)
- Tűzoltás, harc, a játékos halála
- Annak kimondása, hogy Anna Imre lánya (7. fejezet)
- Nagyobb rejtvény: a 4. fejezetben hat volt, itt a tempó a fontos

---

## 2. Szereplők

### Keresztes Anna

Csak hangban, a vezetékes telefonon. 48 éves, Grazban él. Minden szenteste este felhívja az apját; ma órák óta nem éri el. **[ÚJ]** Nem tudja, hogy Dani itt van.

Hangja új beszélő a `SPEAKERS`-ben, a segélyhívó telefonos sávszűrésével. Felirat és hangimitáció, mint mindenkinél.

### Rácz Gábor

A 4. fejezet végéről érkezett, kb. tíz perccel Dani előtt. Felfeszítette a dolgozószoba ajtaját, nem találta a naplót, ezért felgyújtotta a szobát. A naplóról csak annyit tud, hogy létezik; azt nem, hogy a padláson van.

Egyszer látszik: kirohan az égő házból, a kapuból odakiált Daninak, és elhajt a hókotróval. Nem fenyeget és nem segít. Visszahajt a bányához, a 7. fejezetben onnan érkezik meg.

### Marci bácsi, a lámpás alak

Álarc nélkül, az álarccal a kezében. Nem szólal meg.

**Amit a megvalósítónak tudnia kell:** ő is a ház felé rohant, amikor meglátta a tüzet, mert tudta, hogy Dani oda fog menni. Az álarc azért van nála, mert be akart menni érte. Amikor látja, hogy Dani él, megfordul: Antal az ő kulcsával van bezárva, és a víz emelkedik. Dani ebből csak annyit lát, hogy nézi a tüzet, aztán elmegy.

### Dani

Annával hangosan beszél, minden más belső gondolat.

---

## 3. Helyszín

Új helyszín nincs. Az 1–3. fejezet háza, kertje, padlása és pincelépcsője kap második állapotot.

### 3.1 Hogyan terjed a tűz

A tűz nem az órát követi, hanem a történet lépéseit. Aki lassan olvas, nem marad le semmiről.

| Lépés | Ami ég | A füst alja |
| --- | --- | --- |
| `arrive` | A dolgozószoba, a fölötte lévő tetőrész | – |
| `hall` | A nappali északi fele | Előszoba 1,5 m, nappali 0,9 m |
| `attic` | A padlás északnyugati sarka, a dolgozószoba fölött | Padlás 1,3 m |
| `down` | Az egész nappali, a padlás nyugati fele, a bejárat | Előszoba és konyha 1,1 m |
| `cellar` | A kamra nyugati fala átizzik | Kamra 0,9 m |

- A nappaliba be lehet nézni az ajtóból, bemenni nem: **látszik a megterített asztal, ahogy a harmadik teríték körül már ég a terítő.**
- A háló és a fürdő füstös, de nem ég.
- A hátsó ajtó a konyhában kinyitható volna. Dani nem azon megy ki, mert Papa nem arra van. **[ÚJ]** Így a lefelé vezető út nem kényszer, hanem az ő döntése.

### 3.2 Fény

A lámpák nem működnek: a tűz az első percben elvitte az áramot. Dani telefonja világít, de a füstben rövidebbre ér. A fő fény a tűz, a nappali ajtaja és a deszkák rései felől.

A lángok fénye a `Fire.ts` szabálya szerint lassabban változik 3 Hz-nél, a villódzáscsökkentés pedig állandó fényt ad.

---

## 4. Történeti lépések

| Lépés | Óra | Belépési feltétel | Mi történik |
| --- | --- | --- | --- |
| `arrive` | 22:30 | A 4. fejezet vége vagy a fejezet indítása | Dani az utcán, a kapu felé. Gábor épp kirohan a házból (8.1) |
| `hall` | 22:35 | Dani belépett a házba | Megszólal a telefon. Beszélgetés Annával (8.2) |
| `attic` | 22:42 | A beszélgetés véget ért | A három tárgy a padláson. Dani egyet választ (8.3) |
| `down` | 22:48 | Dani lejött a létrán | A bejárat beszakad, a kapunál Marci bácsi (8.4) |
| `cellar` | 22:52 | A jelenet vége | Vizes törölköző, a kamra, a pinceajtó (6.3) |
| `end` | – | Dani becsukta maga mögött a pinceajtót | Fejezetcím, főmenü |

**Szabályok**

- **Nincs zsákutca és nincs halál.**
- A telefon addig csörög, amíg Dani fel nem veszi. Más feladat addig nem nyílik meg.
- A pincébe a padlás előtt nem lehet lemenni: Dani megmondja, mi maradt még odafent.
- Mentés minden lépésváltáskor és a két döntés után. A `down` közben nincs mentés.

---

## 5. Nyomok

| Id | Hol | Kötelező | Mit jelent |
| --- | --- | --- | --- |
| `fuelCan` | A lépcső mellett, a hóban | – | Gábor benzineskannája. A tűz nem baleset |
| `studyDoor` | A nappali ajtajából látszik | igen, belépés után Dani magától is észreveszi | A dolgozószoba ajtaját felfeszítették: ott keresték a naplót |
| `annaCall` | Előszoba | igen | Az első döntés, a naplóban is olvasható |
| `rescued` | Padlás | igen | A második döntés |
| `marciMask` | A kapunál | igen | Marci bácsi az álarcos |

---

## 6. Játékmechanika

### 6.1 A füst

- A füstnek alja van. Aki fölötte tartja a fejét, köhög, a kép széle sötétedik, a hangok tompulnak. Guggolva tisztul a látás. A küszöbök a 3.1 táblájában vannak.
- **Sűrű füstben 14 mp** után a kép elsötétül, és Dani az előző helyiség ajtajánál tér magához. Haladás nem vész el.
- Guggolva, a füst alatt 4 mp alatt teljesen visszanyeri a levegőjét.
- Nincs számláló és nincs csík a képernyőn: a köhögés és a kép széle jelez. A gombsúgó ilyenkor kiemeli a `C` gombot.
- Nyitott irat, telefonálás és a választás közben a füst nem számít.

### 6.2 Az első döntés: mit mond Annának

A 2. fejezet választómenüjével. Anna háromszor kérdez, a harmadik a döntés:

1. **Az igazat:** Papa a bányában van, a ház ég, és Dani megy érte.
2. **Hazudik:** minden rendben, Papa már alszik.

Nincs jelzés, hogy melyik a „jó”. A választás után Dani egy gondolata tükrözi vissza, mit tett, és a 7. fejezet és az epilógus használja.

**Egy választható kérdés előtte [ÚJ]:** ha a játékos a 3. fejezetben megtalálta a kislány képét, Dani megkérdezheti, honnan jött haza Anna 1988-ban. Anna nem válaszol rá, de a hallgatása elárulja, hogy van mit mondania. A titok így is a 7. fejezeté marad.

### 6.3 A forró kilincs

Egyetlen könnyű akadály. A kamra ajtajának kilincse forró, Dani visszakapja a kezét.

- **Megoldás:** a fürdőben lévő törölköző, a mosdónál bevizezve. A fürdő a konyhából nyílik, tehát kéznél van.
- A vizes törölköző a száj elé is jó: a füstben töltött idő a fejezet végéig a duplája.
- Aki előre kitalálja, és már a fejezet elején elhozza, annak nem kell visszamennie érte.
- **Segítség:** 60 mp után Dani megmondja, hogy valami vizes kellene.

### 6.4 A második döntés: mit ment ki

A padlás nyugati felében három dolog van, a tűz fényében. A feljáró tetejéről kettő látszik; a boríték a kémény mögött, ahol Dani a 3. fejezetben hagyta:

| Tárgy | Hol | Mit mond róla Dani |
| --- | --- | --- |
| A kopogásnapló | A karosszéken, ahol abbahagyta az olvasást | Papa saját szavai |
| A boríték | A nyitott dobozban, a kémény mögött | Anyunak szól |
| A családi album | Az utazóládán | Az egyetlen hely, ahol mindannyian együtt vannak |

- Ránézéskor Dani egy mondatban megmondja, mit veszítene el vele. Előtte mindhárom szabadon megnézhető.
- `E` egy tárgyat vesz fel. Amint megteszi, reccsen a födém, és a másik kettő alatt beszakad. A feljáróhoz vezető út mindig szabad marad.
- **Miért nem lehet kettő:** a födém már gyenge, és Dani súlya éppen az egyik tárgyhoz vezető úton indítja el a beszakadást. Ez a három helyről egyformán működik.
- A választás nem változtatható meg, de a boríték most sem bontható fel.
- **A párbaj bármelyikkel megnyerhető:** Papa vallomását Dani a 3. fejezetben lefotózta, a szalagot és Ottó feljegyzését pedig magával hozta.

**Visszamenőleges módosítás [ÚJ]:** az album a 3. fejezetben is ott fekszik a ládán, és Dani rápillantva egy mondatot mond róla. A napló az olvasás végén a karosszékre kerül. Így a választás nem ismeretlen tárgyak közt történik.

---

## 7. Szövegek (jóváhagyva)

A `<br>` új feliratot kezd.

### Érkezés

| Id | Ki | Szöveg |
| --- | --- | --- |
| `arrive.glow` | Dani *(gondolat)* | Az ott Papa háza. Ég. |
| `arrive.why` | Dani *(gondolat)* | A táróba csak a pincéből lehet lejutni. Ha leég a ház, nem érek oda Papához. |
| `arrive.gabor` | Gábor | Nem mondta meg, hol tartja. Így már mindegy is, Dániel. |
| `arrive.after` | Dani *(gondolat)* | A naplót kereste. Nem találta meg, ezért inkább mindent felgyújtott. |
| `arrive.street` | Dani *(gondolat)* | Sehol nem ég a villany. Ilyenkor az egész falu az éjféli misére gyülekezik. |
| `clue.fuelCan.say` | Dani *(gondolat)* | Benzineskanna. Még csak el sem vitte magával. |
| `clue.fuelCan.note` | – | Gábor felgyújtotta Papa házát. A benzineskannát a lépcső mellett hagyta. |
| `gate.back` | Dani *(gondolat)* | Nem mehetek el. Papához csak ezen a házon át vezet út. |

### A házban

| Id | Ki | Szöveg |
| --- | --- | --- |
| `hall.smoke` | Dani *(gondolat)* | Lent még van levegő. Ha leguggolok, átjutok. |
| `clue.studyDoor.say` | Dani *(gondolat)* | A dolgozószoba ajtaját felfeszítették. Ott kereste, pedig a napló végig a padláson volt. |
| `clue.studyDoor.note` | – | Gábor a dolgozószobában kereste Papa naplóját, és ott gyújtotta meg a tüzet. Nem tudta, hogy a napló a padláson van. |
| `hall.table` | Dani *(gondolat)* | Ott a három teríték. Mindegyik ég. |
| `hall.ring` | Dani *(gondolat)* | Ez a telefon órák óta süket volt. |
| `smoke.faint` | Dani *(gondolat)* | Majdnem elájultam. Lent kell maradnom, a füst alatt. |

### Anna

| Id | Ki | Szöveg |
| --- | --- | --- |
| `anna.1` | Anna | Apu? Végre! Egész este hívlak, mi van veletek? |
| `anna.2` | Dani | Anyu, én vagyok az. |
| `anna.3` | Anna | Dani? Te ott vagy apunál? Nem is mondtad, hogy elmész hozzá. |
| `anna.4` | Anna | Miért köhögsz? Add ide apát, kérlek. |
| `a.home` *(ha a kislány képe megvan)* | Dani | Anyu, honnan jöttél haza 1988 tavaszán? |
| `a.home.answer` | Anna | …Ezt ő mondta el neked? |
| `a.home.2` | Anna | Ezt ne telefonon, Dani. Add ide apát. |
| `a.truth` | Dani | Papa lent van a bányában, és ég a ház. Lemegyek érte. |
| `a.truth.answer` | Anna | Lent? Ő megesküdött nekem, hogy oda soha többé nem megy le. |
| `a.truth.2` | Anna | Hozd fel, Dani. És ígérd meg, hogy te is feljössz. |
| `a.truth.3` | Dani | Megígérem. |
| `a.truth.after` | Dani *(gondolat)* | Most már ő is tudja. Ebben a családban épp elegen hallgattak. |
| `a.lie` | Dani | Minden rendben, anyu. Papa már lefeküdt. |
| `a.lie.answer` | Anna | Ilyenkor? Szenteste mindig megvárja az éjfélt. |
| `a.lie.2` | Anna | …Jól van. Mondd meg neki, hogy holnap hívom. |
| `a.lie.3` | Dani | Megmondom. |
| `a.lie.after` | Dani *(gondolat)* | Ezt tanultuk ebben a családban. Hallgatni, hogy a másiknak ne fájjon. |
| `anna.cut` | Dani *(gondolat)* | Megszakadt. |
| `clue.annaCall.truth` | – | Elmondtam anyunak, hogy Papa a bányában van, és ég a ház. |
| `clue.annaCall.lie` | – | Azt mondtam anyunak, hogy Papa már lefeküdt, és minden rendben. |

### Padlás

| Id | Szöveg |
| --- | --- |
| `attic.go` | A napló odafent maradt. Ami itt elég, azt soha többé nem írja le senki. |
| `attic.see` | A födém nem bírja már sokáig. Egy dologra lesz időm. |
| `look.diary` | Papa naplója. Negyven év, és az egyetlen hely, ahol bevallotta, mit tett. |
| `look.envelope` | „Annának, csak neki.” Ha ez elég, anyu sosem tudja meg, mit akart neki mondani. |
| `look.album` | A családi album. Papa, mama, anyu meg én. Más képünk nincs, amin együtt vagyunk. |
| `take.diary` | Ezt neked kell felolvasnod, Papa. Hangosan, mindenki előtt. |
| `take.envelope` | Ezt anyu fogja felbontani. Megígérem. |
| `take.album` | Akármi derül ki, mi egy család voltunk. |
| `attic.lost` | A többi odaveszett. |
| `clue.rescued.diary` | A tűzből Papa naplóját hoztam ki. A boríték és a családi album elégett. |
| `clue.rescued.envelope` | A tűzből az anyunak szóló borítékot hoztam ki. Papa naplója és a családi album elégett. |
| `clue.rescued.album` | A tűzből a családi albumot hoztam ki. Papa naplója és az anyunak szóló boríték elégett. |

**A 3. fejezetbe:** `album.see`: „A régi családi album. Ezt mindig mama vette elő karácsonykor.”

### Lefelé

| Id | Szöveg |
| --- | --- |
| `down.door` | Erre már nem jutok ki. |
| `down.figure` | Valaki áll a kapunál. Az ott… az álarc. |
| `clue.marciMask.say` | Marci bácsi.<br>Egész este maga volt az. |
| `clue.marciMask.note` | Az álarcos Marci bácsi. A kapunál állt, kezében az álarccal, és nézte, ahogy ég a ház. Aztán elindult az akna felé. |
| `down.leave` | Az akna felé megy. Papához. |
| `backDoor.fire` | Itt kijutnék. De Papa nem arra van. |
| `pantry.hot` | Tűzforró a kilincs. Puszta kézzel nem megy. |
| `towel.take` | Ha bevizezem, a füst ellen is jó lesz. |
| `cellar.notYet` | A napló még odafent van. Előbb azt kell lehoznom. |
| `cellar.end` | Jövök, Papa. |
| `title.chapter5` | 5. fejezet: Tűz a házban |

### Súgó és felület

| Id | Szöveg |
| --- | --- |
| `hint.home` | Be kell jutnom a házba. A táróba csak a pincéből vezet út. |
| `hint.annaPhone` | Csörög a telefon az előszobában. |
| `hint.atticFire` | Fel kell mennem a padlásra, amíg még áll a létra. |
| `hint.rescue` | Egy dolgot vihetek le. El kell döntenem, melyiket. |
| `hint.cellarFire` | A kamrán át le kell jutnom a pincébe. |
| `hint.towel` | A kilincshez valami vizes kellene. A fürdőben van törölköző. |
| `action.wet` | Bevizezi |
| `action.rescue` | Ezt viszi |

---

## 8. Jelenetek

### 8.1 Érkezés

| Idő | Esemény |
| --- | --- |
| 0 mp | Feketéből: futó léptek a hóban, zihálás. A kép az utcán nyílik fel, a fák fölött narancssárga fény |
| 4 mp | `arrive.glow`. A játékos irányít |
| a kapuhoz közeledve | A hókotró jár. Gábor kirohan a bejáraton, végigfut az udvaron, a kapuban egy pillanatra megáll, és Dani felé fordulva odakiáltja: `arrive.gabor`. Továbbrohan, beül, elhajt |
| +3 mp | `arrive.after`, majd `arrive.why` |

Aki a kertben körülnéz, megtalálja a kannát. A tető fölött szikrák szállnak, a hó a falak mellett megolvadt.

### 8.2 A telefon

Az előszobába lépve a füstben megszólal a csengő. A vonalat a 3. fejezet szerint a hó szakította le; most, hogy elállt a havazás, időnként kapcsol. **[ÚJ]** A beszélgetés alatt a nappali felől egyre hangosabb a tűz, Anna is hallja, hogy Dani köhög. A döntés utáni utolsó mondatnál a vonal recsegve megszakad, és többé nem él.

### 8.3 A padlás

A feljáró tetejéről a karosszék és az utazóláda látszik; a ládikát a füstölő és a kémény takarja, ahogy a 3. fejezetben is. Háttérben a dolgozószoba fölötti sarok ég, a deszkák rései alulról izzanak: ugyanaz a kép, mint amikor a 3. fejezetben a lámpás alak fénye szűrődött át rajtuk. Felvételkor:

| Idő | Esemény |
| --- | --- |
| 0 mp | `take.…`, a gerenda hosszan recseg |
| 2 mp | Parázs hull, a padló megbillen |
| 3 mp | A födém a másik két tárgy alatt beszakad, szikraeső |
| 5 mp | `attic.lost`. A padlás füstje 1,1 m-re süllyed |

### 8.4 A kapunál

A jelenet az 1. fejezet záróképére felel. Ott az üvegben Dani arca került az ismeretlené mellé. Itt egy ismerős arc mellé kerül az álarc.

| Idő | Esemény |
| --- | --- |
| 0 mp | Dani lelép a létráról. A bejárat fölött recsegés, hulló parázs |
| 2 mp | A szemöldökgerenda leszakad, az ajtólap kidől. `down.door` |
| 5 mp | A füst a nyíláson át kitisztul. A kapunál, a hóban egy alak, kezében az álarc. `down.figure` |
| 9 mp | A láng feljebb csap, a fény az arcára esik. Nem mozdul |
| 12 mp | `clue.marciMask.say` |
| 17 mp | Lassan leengedi az álarcot, megfordul, és elindul az akna felé. Egyenes háttal jár, nem görnyedve. `down.leave` |

A játékos végig szabadon nézelődhet. Ha nem néz a nyílás felé, Dani a 9. másodpercben lassan arra fordul, a `SPEC-3.md` 8.6 módján.

### 8.5 Lefelé

A konyhán és a kamrán át, guggolva. Dani kinyitja a pinceajtót, `cellar.end`, és becsukja maga mögött. Sötét, a deszkák között tűzfény. A tűz hangja eltompul, és alóla, a csőből, előjön a kopogás: három, szünet, három. **Gyengébb, mint eddig.** Fejezetcím.

---

## 9. Hang

Saját szintézis (`tools/generate_audio.py`), kivéve a köhögést: az valódi, CC0 licencű felvételből készül, mert a szintetikusnak nincs emberi hangja.

| Id | Hang | Típus |
| --- | --- | --- |
| `blaze_far`, `blaze_near` | Égő ház kintről és bentről | folyamatos |
| `beam_crack`, `beam_fall` | Recsegő, leszakadó gerenda | térbeli |
| `cough`, `breath_smoke` | Köhögés, zihálás | játékos |
| `phone_ring` | Régi, mechanikus telefoncsengő | térbeli |
| `tap_water` | Vízcsap, vizes textil | térbeli |
| `ember_hiss` | Parázs a hóban | térbeli |

A hókotró, a telefonvonal, a lépések és a kopogás hangja megvan. A füstben minden hang aluláteresztő szűrőt kap.

---

## 10. Technikai terv

- **Második állapot, nem második ház.** A `past1994` mintájára a ház kap egy `burning` csoportot: lángok, kormos felületek, leomlott gerendák. A meglévő anyagokat egy közös korom- és izzásérték sötétíti, nem új textúra.
- **Láng:** a `Fire.ts` térbeli árnyalója általánosítva, több mérettel. Egyszerre legfeljebb négy térbeli láng látszik, a távoliak síkok. A kandalló képe nem változhat.
- **Füst:** magasságfüggő köd az utófeldolgozásban vagy az anyagok közös részében, helyiségenkénti aljjal. Melyik olcsóbb, azt az M25 méri meg.
- **Fény:** legfeljebb két új pontfény egyszerre, árnyék nélkül. A beégetett fény a tűz alatt kikapcsol, helyette egy narancs alapfény áll be.
- **Levegő:** a füstben töltött idő tiszta függvény a `src/story/chapter5/smoke.ts`-ben, `three` nélkül, egységteszttel.
- **Történet:** `src/story/chapter5/`, a 4. fejezet felépítését követve. Mentés: `version: 5`, `chapter: 5`, benne `anna: 'truth' | 'lie'` és `rescued: 'diary' | 'envelope' | 'album'`.
- **Modellek:** letöltendő nincs. Az album, a kanna és a törölköző saját geometria. Marci bácsi kezébe a meglévő `masked.glb` különálló álarcrészei kerülnek.
- **Teljesítmény:** a `SPEC.md` 9.4 kerete változatlan. Az új fejezet legfeljebb 3 MB letöltést ad hozzá.

---

## 11. Mérföldkövek

| # | Tartalom | Elfogadási feltétel |
| --- | --- | --- |
| **M25** Az égő ház | Lángok, füst, korom, a lépések váza, mentés, menü | Végigjárható, és **kipróbálod**: hihető-e a tűz. Az előszoba befér a képkockaidőbe |
| **M26** Érkezés és telefon | Gábor, az utca, a nyomok, a beszélgetés, az első döntés | Mindkét válasz végigjátszható, a döntés mentés után is megmarad |
| **M27** A padlás | A három tárgy, a beszakadó födém, a 3. fejezet kiegészítése | Mindhárom választás után le lehet jönni. A régi mentések betöltődnek |
| **M28** Lefelé és zárás | A bejárat, Marci bácsi, törölköző, kamra, hang, mérés | Első játékra legalább 12 perc. A kipróbálók felismerik Marci bácsit |

**Az M25 a döntési pont.** Ha a tűz nem elég hihető, vagy nem fér bele a képkockaidőbe, kevesebb láng és több füst lesz. A történet így is marad.

### Becsült játékidő

| Rész | Aki tudja, merre menjen | Első játék |
| --- | --- | --- |
| Érkezés | 1,5 perc | 2,5 perc |
| Előszoba, telefon | 2 perc | 3 perc |
| Padlás | 1,5 perc | 3,5 perc |
| A kapunál, lefelé | 2,5 perc | 4 perc |
| **Összesen** | **7,5 perc** | **13 perc** |

Ez becslés, az M28-ban mérjük. A fejezet szándékosan rövidebb a 4.-nél.

### Tesztek

- A füst: guggolva soha nem ájul el, állva pontosan a megadott idő után, a vizes törölközővel kétszer annyi idő után.
- Mindkét Anna-válasz és mindhárom tárgy minden párosításban végigvihető (hat végigjátszás).
- Felvétel után a másik két tárgy nem vehető fel, és a feljáróhoz vezető út szabad.
- A telefon, a padlás és a pince sorrendje nem kerülhető meg, és Dani mindig megmondja, miért.
- Sehol nem hangzik el, hogy Marci bácsi Hegedűs Pál, sem az, hogy Anna Imre lánya.
- A lángok fényereje egyetlen beállításnál sem változik gyorsabban 3 Hz-nél.
- Az 1–4. fejezet mentése betöltődik, a tesztjeik változatlanul átmennek.

---

## 12. Amit a specifikáció hozzátett, és amit pontosít

**Új elemek [ÚJ]**

1. Anna minden szenteste hívja az apját, és ma órák óta nem éri el. Ezért csörög épp most a telefon.
2. A vonal a havazás után időnként kapcsol, ezért él újra a 3. fejezetben süket telefon.
3. Dani rákérdezhet 1988 tavaszára. Anna nem válaszol.
4. A hátsó ajtón ki lehetne jutni, de Dani Papa felé megy.
5. Vizes törölköző a forró kilincshez és a füst ellen.
6. Az album a 3. fejezetben is látszik, a napló az olvasás után a karosszékre kerül.
7. Marci bácsi azért van ott az álarccal, mert Danit akarta kihozni. Ez a 6. fejezetben hangozhat el.
8. A falu sötét, mert mindenki az éjféli misére gyülekezik. Ez a 6. fejezet harangszavát is előkészíti.

**Pontosítás** (a `STORY.md`-ben átvezetve)

- A leleplezés az 5. fejezet végére kerül. A 6. fejezetben az alak éjfélkor továbbra is leveszi az álarcot, de a fordulat a neve: Hegedűs Pál.
- A fejezet nem a kapunál ér véget, hanem a pinceajtónál, a kopogással. A kapu képe közvetlenül előtte van.
- A három tárgy a padláson van, és a födém beszakadása miatt menthető ki csak egy.

**Megoldott nyitott kérdések a `SPEC-4.md`-ből**

- Gábor azért a dolgozószobát gyújtja fel, mert nem tudja, hol a napló. Ő maga és Dani is kimondja.
- Az álarcos kiléte az 5. fejezet végén derül ki.

**Kockázatok**

| Kockázat | Kezelés |
| --- | --- |
| A tűz nem hihető, vagy túl lassú | Mérés és kipróbálás már az M25-ben, kevés láng, sok füst |
| Zavaró, hogy a telefon épp a tűzben szólal meg | Anna első mondata megmagyarázza: egész este hívta őket |
| A választás igazságtalannak tűnik | A három tárgy előre megnézhető, és Dani kimondja, hogy egyre van idő |
| A füstben elájulás ismétlődő és bosszantó | Guggolva nem történhet meg, a gombsúgó jelzi, és semmi nem vész el |
| Marci bácsi arca közelről gyenge | 18 m-re áll, mozgó tűzfényben |

---

## 13. Meghozott döntések

| # | Kérdés | Döntés (2027-01-02) |
| --- | --- | --- |
| 1 | Hol derül ki, hogy Marci bácsi az álarcos? | Az 5. fejezet végén. A 6. fejezet fordulata az, hogy ő Hegedűs Pál |
| 2 | Miért csak egy dolog menthető ki? | Mindhárom a padláson van, és az első felvételekor beszakad a födém |
| 3 | Találkozik-e Dani Gáborral? | Igen, röviden: Gábor egy mondat után segítség nélkül elhajt |
| 4 | Mi történik, ha a játékos a füstben marad? | Elsötétül a kép, és az előző helyiség ajtajánál folytatja |
