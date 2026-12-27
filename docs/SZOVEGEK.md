# Szövegjavaslatok az 1. és a 2. fejezethez

Állapot: **elfogadva és beépítve** (2026. december 26.). A „Most” a korábbi, a „Javaslat” a játékban lévő szöveg. A további módosítások helye a `texts.hu.ts` és a két specifikáció.

## Amit szándékosan rövidnek hagytam

A legfeszültebb pillanatokban a rövid mondat erősebb: a koppanás utáni „…Papa?” és a tükörkép („Ez… én vagyok.”). A menü, a beállítások és a gombfeliratok sem változnak.

## Új állítások a történetben

Ezek új állítások vagy új elszólások, amelyek eddig nem voltak a történetben. A `STORY.md`-vel nem ütköznek, de a későbbi fejezeteknek is tartaniuk kell magukat hozzájuk.

1. **Miért nem beszél Dani a kopogásról?** A hívás végén kimondja magában. Így később érthetőbb, miért gyanús Marci bácsi elszólása.
2. **Marci bácsi: „hajnalig ül a sötétben, és hallgatózik”.** Új elszólás: honnan látja?
3. **Marci bácsi tudja, hogy zárva van a pinceajtó.** Új elszólás, Dani nem említette neki.
4. **Marci bácsi: „Minden évben.”** Dani most kimondja, hogy az öreg csak két éve lakik itt.
5. **Marci bácsi azt mondja, valaha bányász volt.** A nevét nem árulja el, de közelebb visz hozzá.
6. **Gábor szerint Antal „furcsákat mondogatott”.** Azt készíti elő, hogy később zavartnak állítsa be.
7. **Két teljesen új kérdés:** egy Marci bácsinak („Milyen volt mostanában?”), egy Gábornak („Jól ismeri a nagyapámat?”).

---

## 1. fejezet: A harmadik teríték


### Prológus: úton

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `prologue.when` | 2026. december 24., szenteste. 16:55. | *(marad)* |
| `prologue.who` | Keresztes Dániel vagyok. Régi fényképeket hozok rendbe egy levéltárban. | Keresztes Dániel vagyok. Egy levéltárban dolgozom, régi, sérült fényképeket hozok rendbe. |
| `prologue.where` | A nagyapámhoz tartok, egy mecseki bányászfaluba. | A nagyapámhoz tartok. Egyedül él egy mecseki bányászfaluban, ahol a bányát már rég bezárták. |
| `prologue.why` | Karácsonykor nem szoktam hozzá menni. Három éve egyáltalán nem jártam nála. | Karácsonykor nem szoktam hozzá menni. Mindig akadt valami kifogásom.<br>Három éve egyáltalán nem jártam nála. Előbb csak elmaradt egy látogatás, aztán már szégyelltem felhívni. |
| `prologue.surprise` | Idén mégis elindultam. Ő még nem is tud róla. | Idén mégis elindultam. Nem szóltam neki, mert féltem, hogy félúton visszafordulok. |
| `prologue.noSignal` | Nincs térerő | *(marad)* |
| `prologue.tryAgain` | Gyerünk már… | Gyerünk már, csak még pár métert… |
| `prologue.giveUp` | Ez innen nem megy tovább. | Ez innen nem megy tovább. A kerekek csak egyre mélyebbre ássák magukat. |
| `prologue.sms` | Dani, én vagyok az. Papa. Gyere fel idén karácsonykor, jó? Valamit oda kell adnom. Régen oda kellett volna. Halászlé lesz. … Vigyázz az úton. | Dani, én vagyok az. Papa. Gyere fel idén karácsonykor, jó? Tudom, hogy rég beszéltünk, és ebben én is hibás vagyok. Valamit oda kell adnom. Régen oda kellett volna, csak nem volt hozzá bátorságom. Halászlé lesz. … Vigyázz az úton. |
| `prologue.invited` | Épp most hív. Pedig nem is tudja, hogy úton vagyok. | Épp most hív magához. Pedig nem is tudja, hogy már úton vagyok.<br>Sosem írt még ilyet. Mi lehet az, amihez nem volt bátorsága? |
| `prologue.onFoot` | Innen már gyalog. | Innen már gyalog megyek. Látom a falu fényeit, nem lehet messze. |

### Nyomok: amit Dani mond

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `clue.footprints.say` | Valaki jött. De nem ment el. | Friss nyomok, a kaputól egyenesen az ajtóig. Valaki nemrég érkezett.<br>De visszafelé egy sem vezet. Aki bement, annak még bent kell lennie. |
| `clue.table.say` | Még gőzölög. Most tették le a merőkanalat. | A halászlé még gőzölög. Most tették le a merőkanalat.<br>Papa megterített, kitálalt, aztán felállt az asztaltól. De hová ment? |
| `clue.thirdPlate.say` | Hárman? Csak engem várt. | Három teríték. Papa egyedül él, és legfeljebb engem várhatott.<br>A harmadik tányérból már ettek. Valaki itt ült, mielőtt megjöttem. |
| `clue.chair.say` | Papa széke. | Ez Papa széke, mindig ezen ült.<br>Feldőlve hagyta? Ő, aki a morzsát is felszedte az abroszról? |
| `clue.photo.say` | Papa… és ez ki? | Ez Papa, fiatalon, bányászruhában. De ki ez mellette?<br>Sosem mesélt róla. |
| `clue.photo.back` | 1986. XII. 24. Ő a harmadik. | *(marad)* |
| `clue.coat.say` | Elvitte a kabátját. És a csizmáját is. | Üres a fogas. Elvitte a kabátját, és a csizmája sincs itt.<br>Volt ideje felöltözni. Tehát tudta, hogy elmegy. |
| `clue.backDoor.say` | Belülről van bereteszelve. | Belülről van bereteszelve. Ha itt ment volna ki, a retesz most nyitva lenne. |
| `clue.cellarHook.say` | A pincekulcs mindig itt lógott. | A pincekulcs gyerekkorom óta ezen a szögön lógott.<br>Most nincs itt, a pinceajtó pedig zárva. |
| `clue.familyPhoto.say` | Ezt sosem vettem észre. | Ezerszer láttam ezt a képet, de ezt sosem vettem észre.<br>Hárman voltak a családban, az asztalon mégis négy teríték van. A negyedikhez senki nem ült le. |
| `clue.yardSnow.say` | Itt senki nem járt. | Itt senki nem járt. A ház mögött végig érintetlen a hó.<br>Akkor Papa sem elöl, sem hátul nem mehetett ki. De bent sincs. |

### Nyomok: ami a naplóba kerül

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `clue.footprints.note` | Egyetlen, frissen érkező lábnyomsor. Kifelé egy sem vezet. | Egyetlen friss lábnyomsor vezet a kaputól a házig. Kifelé egy sem. Aki jött, nem ment el, legalábbis nem erre. |
| `clue.table.note` | A halászlé forró. Legfeljebb fél órája tálalták. | A halászlé még forró volt, amikor megjöttem. Legfeljebb fél órája tálalták ki. |
| `clue.thirdPlate.note` | Három teríték. A harmadikból már ettek. | Három teríték volt az asztalon, és a harmadikból már ettek. Papának vendége volt, mielőtt megjöttem. |
| `clue.chair.note` | Nagyapa széke feldőlve. Semmi más nem tört el. | Papa széke feldőlve feküdt, de semmi más nem tört el. Hirtelen ugrott fel, vagy dulakodtak? |
| `clue.photo.note` | Fénykép: nagyapa fiatalon, mellette egy ismeretlen férfi. | Fénykép a szék mellől: Papa fiatalon, mellette egy ismeretlen férfi. A hátulján: „1986. XII. 24. Ő a harmadik.” |
| `clue.coat.note` | Felöltözve ment el. De merre? | Papa kabátja és csizmája nincs a helyén. Felöltözve ment el, de nem tudom, merre. |
| `clue.backDoor.note` | A hátsó ajtó belülről zárva. | A hátsó ajtó belülről volt bereteszelve. Azon az ajtón nem ment ki senki. |
| `clue.cellarHook.note` | A pinceajtó zárva, a kulcs eltűnt. | A pinceajtó zárva, a kulcs eltűnt a szögről. Valaki elvitte, vagy Papánál van. |
| `clue.familyPhoto.note` | 1994 karácsonya: akkor is volt egy üres teríték az asztalon. | Az 1994-es karácsonyi képen is van egy üres teríték. Papa már akkor is várt valakit, aki nem jött el. |
| `clue.yardSnow.note` | A ház körül érintetlen a hó. Aki bement, nem jött ki. | A ház körül érintetlen a hó. Aki bement, nem jött ki, és mégsincs bent. |

### Nyitott kérdések a naplóban

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `question.whereIsPapa` | Hová tűnt Papa, ha senki nem ment ki? | Hová tűnt Papa, ha egyik ajtón sem ment ki senki? |
| `question.thirdPlate` | Kinek szólt a harmadik tányér? | Kinek terített Papa harmadiknak, és ki evett belőle? |
| `question.whoIsHe` | Ki a férfi a képen? | Ki a férfi a képen, és mit jelent, hogy ő a harmadik? |
| `question.whoKnocked` | Ki kopogott? | Ki kopogott a padló alól? |

### Súgómondatok

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `hint.table` | Az asztal meg van terítve. | Az asztal meg van terítve. Meg kellene néznem közelebbről. |
| `hint.photo` | Valami van a szék mellett a földön. | Valami van a földön, a feldőlt szék mellett. |
| `hint.backDoor` | Hátul is ki lehet menni. A konyhán át. | Hátul is van egy ajtó, a konyhán át. Lehet, hogy arra ment ki. |
| `hint.familyPhoto` | Az a régi kép a falon… mintha innen készült volna. | Az a régi kép a nappali falán… mintha pont innen, ebből a szobából készült volna. |

### Kopogás, ablak, tükörkép

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `knock.dani` | …Papa? | *(marad)* |
| `knock.caption` | [Három koppanás a padló alól] | *(marad)* |
| `window.figure` | Valaki áll az ablaknál. | Valaki áll az ablaknál. Kintről néz befelé. |
| `window.him` | Ő az. A képről. | Ő az. A férfi a képről. |
| `reflection.dani` | Ez… én vagyok. | *(marad)* |

---

## 2. fejezet: Nyomok a hóban


### A telefonhívás

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `call.start` | Hívnom kell valakit. | Hívnom kell valakit. Mobilon nincs térerő, de az előszobában van vezetékes telefon. |

#### A beszélgetés

**Most**

> Diszpécser: Segélyhívó. Miben segíthetek?  
> Dani: Eltűnt a nagyapám. Nyolcvanéves.  
> Diszpécser: A hágót lezárták. Reggelig senki nem jut fel önökhöz.  
> Dani: És addig?  
> Diszpécser: Maradjon a házban. Kérjen segítséget a szomszédoktól.  
> Dani: Reggelig egyedül.  

**Javaslat**

- **Diszpécser:** Segélyhívó, jó estét. Miben segíthetek?
- **Dani:** Keresztes Dániel vagyok. Eltűnt a nagyapám, Keresztes Antal. Nyolcvanéves.
- **Diszpécser:** Mikor látta utoljára?
- **Dani:** Ma még egyáltalán nem láttam. Egy órája értem ide. Forró étel volt az asztalon, égett a tűz, de ő sehol.
- **Diszpécser:** Rögzítettem a bejelentést. De a hágót este lezárták, hófúvás és kidőlt fák miatt.
- **Diszpécser:** Reggelig se mentő, se rendőr nem jut fel önökhöz.
- **Dani:** Nyolcvanéves, és odakint fagy. Addig mit csináljak?
- **Diszpécser:** Maradjon a házban, és hagyja égve a villanyt. Kérjen segítséget a szomszédoktól.
- **Diszpécser:** Egyedül ne induljon el a hóban. Ha bármi változik, azonnal hívjon v…
- **Dani:** *(gondolat)* Megszakadt. Reggelig egyedül vagyok.
- **Dani:** *(gondolat)* A kopogásról nem szóltam neki. Mit mondtam volna? Hogy valaki van a padló alatt?


### Marci bácsi érkezése

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `marci.bell` | Van itthon valaki? | Van itthon valaki? Antal, itthon vagy? |
| `marci.coat` | Így akarsz kijönni, fiam? Vedd fel a kabátod, megfagysz. | *(marad)* |

#### Az ajtóban

**Most**

> Férfi: …Jóságos ég.  
> Dani: Jó estét. Ki maga?  
> Férfi: Ne haragudj, fiam. Megijedtem. Marci vagyok, innen a szomszédból.  
> Marci bácsi: Láttam, hogy ég a villany. Hoztam teát. Antal merre van?  
> Dani: Eltűnt. Pedig a hóban nincs nyom kifelé.  
> Marci bácsi: Akkor keressük meg. De előbb igyál valamit, hideg van.  

**Javaslat**

- **Férfi:** …Jóságos ég.
- **Dani:** Jó estét. Ki maga? És miért néz így rám?
- **Férfi:** Ne haragudj, fiam. Megijedtem. Antalra számítottam, nem egy fiatalemberre.
- **Férfi:** Marci vagyok, innen a szomszédból. Marci bácsinak hív itt mindenki.
- **Dani:** Dani vagyok, Antal unokája. Magára nem is emlékszem.
- **Marci bácsi:** Nem is emlékezhetsz. Csak két éve költöztem ide.
- **Marci bácsi:** Láttam, hogy ég a villany, hoztam egy kis forró teát. Antal merre van?
- **Dani:** Eltűnt. A vacsora ott volt az asztalon, de őt sehol nem találom.
- **Dani:** És a hóban csak befelé vezetnek nyomok. Kifelé egy sem.
- **Marci bácsi:** Nyolcvanévesen, ilyen hidegben… Akkor keressük meg együtt.
- **Marci bácsi:** De előbb igyál valamit, át vagy fázva. Leteszem a teát a konyhában.


### Kérdések Marci bácsinak

#### `m.when`: Mikor látta utoljára?

**Most**

> Dani: Mikor látta utoljára?  
> Marci bácsi: Tegnap, a kapunál. Nem volt jókedvében.  

**Javaslat**

- **Dani:** Mikor látta utoljára a nagyapámat?
- **Marci bácsi:** Tegnap, a kapunál. Havat lapátolt, váltottunk pár szót.
- **Marci bácsi:** Nem volt jókedvében. Látszott rajta, hogy napok óta nem aludt.
- **Dani:** Nem mondta, mi bántja?
- **Marci bácsi:** Nem kérdeztem. Antal nem az a fajta, aki panaszkodik.

*Megjegyzés: A „tegnap” hazugság, ennek így kell maradnia.*

#### `m.papa`: Milyen volt mostanában? (új)

**Most**

> *(új kérdés, eddig nem volt)*

**Javaslat**

- **Dani:** Milyen volt mostanában? Három éve nem jártam nála.
- **Marci bácsi:** Magának való, mint mindig. De ősz óta megváltozott. Alig alszik.
- **Marci bácsi:** Van, hogy hajnalig ül a sötétben, és hallgatózik.
- **Dani:** Mire hallgatózik?
- **Marci bácsi:** …Azt tőle kell majd megkérdezned, fiam.
- **Dani:** *(gondolat)* Honnan tudja, mit csinál Papa a sötétben?

*Megjegyzés: Ősz óta valójában Marci bácsi kopog Antalnak éjszakánként.*

#### `m.job`: Mivel foglalkozik?

**Most**

> Dani: Régóta lakik itt?  
> Marci bácsi: Két éve. Éjjeliőr vagyok az aknánál. Nincs ott már mit őrizni.  

**Javaslat**

- **Dani:** Mivel foglalkozik itt a faluban?
- **Marci bácsi:** Éjjeliőr vagyok a Borbála-aknánál. Régóta áll, nincs ott már mit őrizni.
- **Dani:** Akkor mit csinál ott éjszakánként?
- **Marci bácsi:** Járok egyet, meggyújtom a lámpát. Valakinek ott kell lennie.
- **Marci bácsi:** Az ünnepek után úgyis elárasztják az egészet. Akkor már rám se lesz szükség.

*Megjegyzés: A „két éve” átkerült az ajtóban elhangzó bemutatkozásba.*

#### `m.photo`: A fénykép

**Most**

> Dani: Ismeri ezt az embert?  
> Marci bácsi: Nem. Régi kép.  
> Dani (gondolat): Oda se nézett.  

**Javaslat**

- **Dani:** Ezt a képet a padlón találtam. Ismeri a férfit a nagyapám mellett?
- **Marci bácsi:** Nem. Régi kép. Azóta sokan elmentek innen.
- **Dani:** A hátuljára azt írták: „Ő a harmadik.” Ez se mond magának semmit?
- **Marci bácsi:** …Mondom, hogy nem ismerem. Tedd el, még tönkremegy.
- **Dani:** *(gondolat)* Oda se nézett. Mintha előre tudta volna, mi van rajta.

#### `m.cellar`: A pincekulcs

**Most**

> Dani: Eltűnt a pincekulcs.  
> Marci bácsi: Ne is menj le oda. Rossz a lépcső.  

**Javaslat**

- **Dani:** Eltűnt a pincekulcs a helyéről. Lehet, hogy a nagyapám lement?
- **Marci bácsi:** Ne is menj le oda. Rossz a lépcső, kitöröd a nyakad.
- **Marci bácsi:** Különben is zárva van az az ajtó. Nem mehetett le.
- **Dani:** *(gondolat)* Nem mondtam neki, hogy zárva van.

#### `m.coal`: Szenes a keze

**Most**

> Dani: Szenes a keze.  
> Marci bácsi: Begyújtottam otthon.  

**Javaslat**

- **Dani:** Csupa szén a keze. A bögrén is ott a nyoma.
- **Marci bácsi:** Begyújtottam otthon. Szénnel fűtök, attól nem marad tiszta az ember keze.
- **Dani:** A kabátja ujja is fekete.
- **Marci bácsi:** Öreg kabát, öreg ember. Nem nézegetem magam a tükörben, fiam.

#### `m.carbide`: A karbidszag

**Most**

> Dani: Karbidszaga van.  
> Marci bácsi: A régi lámpámat hordom. Az nem fagy be, mint az elem.  

**Javaslat**

- **Dani:** Karbidszaga van. A lámpájától?
- **Marci bácsi:** Jó az orrod. A régi lámpámat hordom, az karbiddal megy. Nem fagy be, mint az elem.
- **Dani:** Maga is bányász volt?
- **Marci bácsi:** …Valaha. Itt valaha mindenki az volt.

#### `m.boots`: A délutáni nyomok

**Most**

> Dani: Maga járt itt délután.  
> Marci bácsi: …Délután hoztam neki bejglit.  

**Javaslat**

- **Dani:** Megmértem a délutáni nyomokat. A maga csizmájáé. Járt ma itt.
- **Marci bácsi:** …Jól van. Délután hoztam neki bejglit.
- **Dani:** Erről eddig miért nem szólt?
- **Marci bácsi:** Nem akartam, hogy rosszra gondolj. Beadtam az ajtón, és mentem is tovább.

*Megjegyzés: Ellentmond a „tegnap”-nak, a kettő a naplóban egymás mellé kerül.*

#### `m.out`: És hogyan ment el?

**Most**

> Dani: És hogyan ment el?  
> Marci bácsi: Ahogy jöttem. Elfújta a szél a nyomomat.  
> Dani (gondolat): Az egyiket elfújta, a másikat nem?  

**Javaslat**

- **Dani:** És hogyan ment el? Kifelé nem vezet nyom.
- **Marci bácsi:** Ahogy jöttem, a kapun át. Fúj a szél, biztos betemette.
- **Dani:** *(gondolat)* A befelé vezetőket nem temette be, a kifelé vezetőket igen?

#### `m.go`: Indulás

**Most**

> Dani: Menjünk.  
> Marci bácsi: Kezdjük a fáskamránál.  

**Javaslat**

- **Dani:** Rendben, menjünk. Keressük meg.
- **Marci bácsi:** Jól van. Kezdjük a fáskamránál, ott szokott matatni esténként.


### Keresés: amit Dani mond

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `clue.cup.say` | Fekete ujjnyomok. | Fekete ujjnyomok a bögrén. Ez szénpor. |
| `clue.carbide.say` | Ez a szag… mint a régi bányászlámpák. | Ez a szag… mint a régi bányászlámpáké. Papa mesélt róluk, karbiddal égtek. |
| `measure.old` | Harminc centi. A sarka csorba. | Harminc centi. A sarkából hiányzik egy darab. |
| `measure.marci` | Ez is harminc. | Ez is harminc. És ennek is csorba a sarka. |
| `measure.own` | Huszonhat. Ez az enyém. | Huszonhat centi. Ez az enyém. |
| `clue.bootPrint.say` | Ugyanaz a csorba. | Ugyanaz a hossz, ugyanaz a csorba. Ez ugyanaz a csizma.<br>Marci bácsi járt itt délután. Miért nem mondta? |
| `clue.bejgli.say` | Bejgli nincs sehol. | Üres a tál, és egy morzsa sincs körülötte. Ide ma senki nem hozott bejglit. |
| `clue.woodshed.say` | Itt lógott a bányászlámpája. | Itt lógott Papa bányászlámpája. Most csak az üres szög van itt.<br>Lámpát az visz magával, aki sötét helyre készül. |
| `clue.well.say` | Érintetlen a hó rajta. Hála istennek. | Érintetlen a hó a kút tetején. Hála istennek, ide nem eshetett be. |

### Keresés: ami a naplóba kerül

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `clue.phoneCall.note` | A hágó járhatatlan. Reggelig nem jön segítség. | A segélyhívó szerint a hágó járhatatlan, reggelig senki nem jut fel. A kopogásról nem beszéltem nekik. |
| `clue.cup.note` | Szénpor Marci bácsi bögréjén. | Szénpor és fekete ujjnyomok Marci bácsi bögréjén. |
| `clue.carbide.note` | Marci bácsinak karbidszaga van. | Marci bácsinak karbidszaga van, mint a régi bányászlámpáknak. |
| `clue.bootPrint.note` | A délutáni nyom Marci bácsi csizmájáé. | A délutáni lábnyom Marci bácsi csizmájáé: harminc centi, csorba sarokkal. Ő járt itt, mielőtt megjöttem. |
| `clue.bejgli.note` | Marci bácsi szerint délután bejglit hozott. Nincs a konyhában. | Marci bácsi szerint délután bejglit hozott. A konyhában nyoma sincs. Akkor miért jött? |
| `clue.woodshed.note` | Papa bányászlámpája eltűnt. Ahová ment, ott sötét van. | Papa bányászlámpája eltűnt a fáskamrából. Ahová ment, ott sötét van. |
| `clue.well.note` | A kúthoz senki nem nyúlt. | A kút fedelén érintetlen a hó. Papa nem járt erre. |
| `clue.heard.note` | Marci bácsi tud a hangokról. Én nem szóltam róluk. | Marci bácsi óva intett attól, amit hallani fogok. Én egy szóval sem említettem neki a kopogást. |
| `clue.papers.note` | A polgármestert Papa iratai érdeklik. | A polgármestert jobban érdeklik Papa iratai, mint az, hogy hol van. A fényképet is el akarta vinni. |

### Keresés: amit Marci bácsi mond

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `search.marci1` | Biztos kölcsönadta valakinek. | Biztos kölcsönadta valakinek. Antal sosem tudott nemet mondani. |
| `search.marci2` | Nézzük meg a kutat is. | Nézzük meg a kutat is. Jobb, ha biztosan tudjuk. |
| `search.marci3` | Karácsonykor mindig sokáig ég nála a villany. Minden évben. | Karácsonykor mindig sokáig ég nála a villany. Minden évben.<br>Mintha várna valakit, aki sosem jön meg. |
| `search.dani` | *(új)* | *(gondolat)* Minden évben? Hiszen csak két éve lakik itt. |

### Marci bácsi búcsúja

#### Amikor feltűnik a hókotró

**Most**

> Marci bácsi: Ez a polgármester. Nekem mennem kell, éjszakás vagyok.  
> Marci bácsi: Maradj a házban, fiam. Bármit hallasz, ne menj le.  
> Dani (gondolat): Nem is mondtam, hogy hallottam valamit.  

**Javaslat**

- **Marci bácsi:** Ez a polgármester hókotrója. Nekem mennem kell, éjszakás vagyok.
- **Dani:** Most hagy itt? Még meg se találtuk.
- **Marci bácsi:** Mindent megnéztünk, amit sötétben lehet. Maradj a házban, fiam, és zárd be az ajtót.
- **Marci bácsi:** És bármit hallasz az éjjel, ne menj le.
- **Dani:** *(gondolat)* Bármit hallok? Egy szóval sem mondtam neki, hogy hallottam valamit.


### Gábor érkezése

#### Az ajtóban és a nappaliban

**Most**

> Gábor: Jó estét! Rácz Gábor, a polgármester. Öné az autó a falu végén?  
> Dani: Az enyém. Eltűnt a nagyapám.  
> Gábor: Antal bácsi? Ilyen időben? Bemehetek?  
> Gábor: Reggel hozok embereket. Addig itt senki nem tehet semmit.  

**Javaslat**

- **Gábor:** Jó estét! Rácz Gábor vagyok, a polgármester.
- **Gábor:** Egy autó áll a falu végén, félig már belepte a hó. Az öné?
- **Dani:** Az enyém, elakadtam vele. Keresztes Dániel vagyok. Eltűnt a nagyapám, Antal.
- **Gábor:** Antal bácsi? Ilyen időben? Ez szörnyű. Bemehetek egy percre?
- **Dani:** A segélyhívó szerint reggelig senki nem jut fel ide. De magának van hókotrója.
- **Gábor:** A falu utcáival elbírok, a hágóval én sem. Reggel hozok embereket, és átfésüljük az erdőt.
- **Gábor:** Addig itt senki nem tehet semmit. Higgye el, nekem is nehéz ezt mondani.


### Kérdések Gábornak

#### `g.now`: Most kellene keresni

**Most**

> Dani: Most kellene keresni.  
> Gábor: Sötétben csak még valakit elveszítünk.  

**Javaslat**

- **Dani:** Reggelre megfagyhat. Most kellene keresni.
- **Gábor:** Megértem. De sötétben, ebben a hóban csak még valakit elveszítünk.
- **Gábor:** Antal bácsi jobban ismeri ezt a környéket, mint bárki. Biztosan behúzódott valahová.

#### `g.papa`: Jól ismeri a nagyapámat? (új)

**Most**

> *(új kérdés, eddig nem volt)*

**Javaslat**

- **Dani:** Jól ismeri a nagyapámat?
- **Gábor:** Az egész falu ismeri. Aknász volt a bányában, amikor még az apám vezette az üzemet.
- **Gábor:** Derék ember, de az utóbbi időben furcsákat mondogatott.
- **Dani:** Miket?
- **Gábor:** Régi történeteket a bányáról. Ebben a korban már összekeveredik, mi történt meg, és mi nem.

#### `g.marci`: Ismeri Marci bácsit?

**Most**

> Dani: Ismeri Marci bácsit?  
> Gábor: Az éjjeliőrt? Hogyne. Még apám vette fel.  

**Javaslat**

- **Dani:** Az előbb ment el innen Marci bácsi, a szomszéd. Ismeri?
- **Gábor:** Az éjjeliőrt? Hogyne. Még apám vette fel az üzemhez.
- **Gábor:** Csendes ember, senki nem tud róla sokat. Apám októberben meghalt, én meg megtartottam.
- **Dani:** *(gondolat)* Elmentek egymás mellett a kapuban, és nem is köszöntek.

#### `g.mine`: Mi lesz a bányával?

**Most**

> Dani: Mi lesz a bányával?  
> Gábor: Huszonhetedikén elárasztjuk. Akkor végre nyugalom lesz.  

**Javaslat**

- **Dani:** Mi lesz a régi bányával?
- **Gábor:** Huszonhetedikén elárasztjuk. Beszakadások, gáz, elhagyott vágatok, csak a baj van vele.
- **Dani:** Három nap múlva? Az ünnepek alatt?
- **Gábor:** Minél előbb, annál jobb. Akkor végre nyugalom lesz.

#### `g.knock`: A kopogás

**Most**

> Dani: Kopogást hallottam a padló alól.  
> Gábor: Régi ház. Hűlnek a csövek.  

**Javaslat**

- **Dani:** Kopogást hallottam a padló alól. Három ütést, egymás után.
- **Gábor:** Régi ház ez. Éjszaka mindenfélét hallani benne.
- **Dani:** Ez nem olyan volt. Túl szabályos.
- **Gábor:** Hűlnek a csövek. Ennyi az egész.

*Megjegyzés: A „Hűlnek a csövek” szó szerint marad, mert a 4. fejezetben visszatér.*

#### `g.end`: Lezárás

**Most**

> Dani: Köszönöm, hogy jött.  

**Javaslat**

- **Dani:** Köszönöm, hogy benézett. Reggel várom.


### Gábor és az iratok

#### Mielőtt elmegy

**Most**

> Gábor: Iratokat nem hagyott itt? Régi bányapapírokat?  
> Dani: Nem láttam.  
> Gábor: A dolgozószobában sem?  
> Dani: Az zárva van.  
> Gábor: Az a kép ott magánál… elvihetném? Az üzem archívumába kellene.  
> Dani: Nem. Ez a nagyapámé.  
> Gábor: Persze. Természetesen.  
> Gábor: Zárja be az ajtót. És ne kutakodjon egyedül. Még baja esik.  
> Dani (gondolat): Papáról egyszer kérdezett. A papírjairól háromszor.  

**Javaslat**

- **Gábor:** Még valami. Antal bácsi nem hagyott itt iratokat? Régi bányapapírokat, térképeket?
- **Dani:** Nem láttam ilyesmit. Miért fontos ez most?
- **Gábor:** Csak a bánya lezárásához kellenének. Tudja, a hivatal. A dolgozószobában sincs semmi?
- **Dani:** Az zárva van, és nincs hozzá kulcsom.
- **Gábor:** Értem. És az a kép ott magánál… elvihetném? Az üzem archívumába kellene.
- **Dani:** Nem. Ez a nagyapámé. Amíg elő nem kerül, nálam marad.
- **Gábor:** Persze. Természetesen.
- **Gábor:** Zárja be utánam az ajtót, és várja meg a reggelt.
- **Gábor:** És ne kutakodjon egyedül. Egy ilyen régi házban könnyen baja esik az embernek.
- **Dani:** *(gondolat)* Papáról egyszer kérdezett. A papírjairól háromszor.


### Zárás: a lámpa a kertben

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `alone.again` | Megint csend van. | Megint csend van. Ketten is jártak itt, és most kevesebbet értek, mint előtte. |
| `lamp.see` | Valaki áll a kertben. | Valaki áll odakint, a kerítésnél. Lámpa van nála… olyan fehér a lángja, mint a régi bányászlámpáké. Nem mozdul. Csak áll, és néz. |
| `lamp.out` | Nem kialudt. Eloltották. | Nem kialudt. Eloltotta. Észrevette, hogy figyelem… és nem akarja, hogy megtudjam, ki az. |

### Nyitott kérdések a naplóban

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `question.whoCame` | Ki járt itt délután? | Ki járt itt délután, mielőtt megjöttem? |
| `question.howLeft` | Hogyan ment el, ha nincs nyoma? | Hogyan ment el, ha kifelé nem vezet nyom? |
| `question.papers` | Mi van Papa irataiban? | Mi lehet Papa irataiban, ami a polgármesternek ennyire kell? |

### Súgómondatok

| Azonosító | Most | Javaslat |
| --- | --- | --- |
| `hint.phoneCall` | Az előszobában van egy telefon. | Az előszobában van egy vezetékes telefon. Onnan tudok segítséget hívni. |
| `hint.doorbell` | Csöngettek. | Csöngettek. Meg kellene néznem, ki az. |
| `hint.bootPrint` | Azok a nyomok a kapunál… vajon mekkorák? | Azok a nyomok a kapunál… a mérőlécemmel meg tudnám nézni, mekkorák. |
| `hint.woodshed` | A fáskamrát még nem néztem meg. | A fáskamrát még nem néztem meg, a ház mellett. |
| `hint.well` | A kút a kert másik oldalán van. | A kút a kert másik oldalán van. Azt is meg kell néznem. |
| `backDoor.no` | Azon most nem megyek ki. | Azon most nem megyek ki. Arra csak a sötét van. |
