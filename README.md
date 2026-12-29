# A harmadik teríték

Karácsony esti nyomozós thriller-horror, 1. fejezet. Three.js, TypeScript, Vite.

## Indítás

Node.js 22.12 vagy újabb kell.

```bash
npm install
npm run dev
```

Megnyitás: <http://localhost:5173>, hibakereső panellel: <http://localhost:5173/?debug=1>

Végigjátszható az egész 1. és 2. fejezet, valamint az egész 3. fejezet, és frissítés után a Folytatás gombbal onnan megy tovább. Fejhallgató ajánlott: a koppanás iránya csak azzal hallatszik.

Játék közben a képernyő jobb alsó szélén mindig látszik, mely gombok használhatók éppen. Irányítás: W A S D mozgás, egér nézelődés, E vagy bal gomb megnéz és kinyit, a jobb gomb nyomva tartva háromszorosra nagyít, Shift gyors séta, C guggolás, Tab napló (lapozás: A és D vagy görgő), F fénykép (ha már megvan), Q a telefon lámpája (a 3. fejezetben, a padlás első elérésétől), Esc szünet. Vizsgálat közben a bal gombot húzva forog a tárgy, a görgő közelít, az E visszateszi. Beszélgetés közben 1–4, vagy görgő és E választ, az E átlépi a mondatot, a W A S D otthagyja a beszélgetést. A számzárnál A és D választ tárcsát, W és S vagy a görgő forgatja, az E visszalép.

## Folytatás Claude Code-dal

Az 1. fejezet mind a hét mérföldköve elkészült. Többen végigjátszották, érdemi észrevétel nélkül. Hátravan a sebesség mérése a célgépen. A 2. fejezet (`docs/SPEC-2.md`) az elejétől a végéig játszható, az M12 csiszolása is kész. Hátravan, hogy külső játékosok is kipróbálják: meg tudják-e mondani, ki járt a házban délután. A 3. fejezet (`docs/SPEC-3.md`) az elejétől a végéig játszható, az M17 csiszolása is kész. A bővítéséből (SPEC-3 14.) az M18 és az M19 is elkészült. Hátravan, hogy külső játékosok kipróbálják: elakadnak-e, mennyi idő alatt érnek a végére, és meg tudják-e mondani, hogyan tűnt el Antal nyom nélkül. A 4. fejezet terve (`docs/SPEC-4.md`) jóváhagyva, és az M20–M21 elkészült: az üzem bejárható, és a hat rejtvényből az első kettő megfejthető. A többi az M22–M23-ban jön.

## Állapot

| Mérföldkő | Állapot | Ami már megvan |
| --- | --- | --- |
| M0 Alap | **kész** | Renderelő, egérzár, szünet, hibakereső panel |
| M1 Bejárható ház | **kész** | Ház, udvar és a falu utcája, nyitható ajtók, ütközés, mozgás, célzópont |
| M2 Történet | **kész** | Mind a 10 nyom, tárgyvizsgálat, napló, felirat, mentés és folytatás, szürke dobozokkal |
| M3 Hang és koppanás | **kész** | Térbeli hang, tompítás falak és ajtók szerint, lépések, döndülés, a koppanás-jelenet: az ütésekre a kép megrándul, a poharak csörögnek, a lámpák elhalványulnak. Az udvarra a ház hangjai nem hallatszanak ki; a rádióban saját szerzésű tánczene szól. Szinkronhang helyett tompa, szavak nélküli mormogás kíséri a feliratokat. A hangok ideiglenesek |
| M4 Fotóillesztés | **kész** | A családi kép levétele, illesztés, az 1994-es jelenet. A kép a jelenetből készül |
| M5 Látvány | **kész, a célgépen még mérendő** | Modellek (ajtók és ablakok is), berendezett szobák, karácsonyfa, lábazat és lépcső, havas udvar melléképülettel, paddal és kúttal, felületek, beégetett fény, tűz, kapcsolható lámpák, gőz, kéményfüst, jégvirág, lábnyomok, tető; falusi utca házakkal, fákkal és közvilágítással, köd, erős hóesés, füstös levegő a házban, minőségválasztás az első indításkor |
| M6 Záró jelenet | **kész** | Felvezetés: reccsen a jég, és egy sötét alak látszik az ablakban. Dani tükörképe az ablakban, mellette a bányászfotó, amelyen Imre arca ugyanabból a modellből készül; koppanás, fekete kép, cím |
| M7 Csiszolás | **kész** | Főmenü a ház képével, szünetmenü, beállítások, fényerő az első indításkor, készítők az `ASSETS.md`-ből, az M9 óta a cím után a 2. fejezet jön. A súgójelzések az M2 óta működnek |
| Fürdőszoba | **kész** | Rusztikus falicsempe, zuhanyzó félmagas fallal, mosdó, vak tükör, WC, kapcsolható fali lámpa, polc kellékekkel, mosógép, bojler, radiátor, növények |
| Prológus | **kész** | Havas erdei út az autóból nézve, elakadás, elakadásjelző, Antal SMS-e, képváltás a falu utcájára. Másodszorra átugorható |
| M8 – Szereplőpróba (2. fejezet) | **kész** | Specifikáció: `docs/SPEC-2.md`. Marci bácsi az ajtóban áll, néz, beszél és besétál. Kipróbálható a fejlesztői szerveren: `http://localhost:5173/?proba=marci`. Az 1. fejezetet és a mentést nem érinti |
| M9 – Fejezetváz és párbeszéd (2. fejezet) | **kész** | Az 1. fejezet címe után a 2. következik, a menüből külön is indítható. Telefon az előszobában, a hívás, csengő, Marci bácsi érkezése a teával, kérdések és válaszok, három új nyom, a beszélgetések a naplóban, mentés. Marci bácsi az utcáról, a kapun át gyalog érkezik, az ablakból látszik; aki kint elé megy vagy nyitott ajtóval várja, annak nem csenget. Lenézve látszik Dani lába és kabátja vagy pulóvere, a keze még nem. Dani kabátja a fogason lóg; Marci bácsi mellett kabát nélkül nem lehet kimenni. Mindkét fejezet szövegei bővebbek, a beszélgetések több mondatosak, Dani gondolatai közben dőlt betűsek (`docs/SZOVEGEK.md`). A hóban lábnyomot hagy, a ruháján kint hó gyűlik, bent elolvad |
| M10 – Keresés és mérés (2. fejezet) | **kész** | Marci bácsi a lámpájával a fáskamrához, majd a kúthoz megy, mindkét helyen megvárja Danit, és ott is lehet vele beszélni. A fásszínbe be lehet nézni: üres szög, mögötte a lámpa világosabb helye. A kúton deszkafedő van érintetlen hóval. A lábnyomok mérőléccel megmérhetők (egérrel vagy A, D), a bal csizmanyom sarka csorba; a két csizmanyom a második mérés után egymás mellett látszik. Betöltés után a keresés onnan megy tovább, ahol tartott. |
| M11 – Gábor és a lámpa (2. fejezet) | **kész** | Hókotró forgó sárga fénnyel és világító lámpasorral, a havas szélvédőn át látszik a volánnál ülő Gábor. A reflektora a kapun és a kerítésen át árnyékot vet az udvarra. Marci bácsi elköszön, és a kapuban szó nélkül elmegy Gábor mellett. Rácz Gábor saját alak, saját lábnyommal; kiszáll az autóból, köszön, a tűzhöz áll, lehet vele beszélni, közben a dolgozószoba ajtajára pillant, majd az iratokat kéri. Utána csend, végül láng a kerítés túloldalán: ránézésre tizenhárom másodperc múlva eloltják, közeledésre azonnal, és az alak elfut. Fejezetcím, vissza a menübe. Mentésből minden lépés folytatható |
| M12 – Csiszolás (2. fejezet) | **kész, külső kipróbálás hátravan** | Egy automata játékos végigjátssza a fejezetet: célratörően 11,9, mindent megkérdezve 17,9 perc. Marci bácsi és Gábor négy másodperc várakozás után kikerüli az útjában állót. A hókotró akkor is leparkol, ha Dani a kapunál várja. A súgó a beszélgetéseknél és a kabátnál is segít. A záró láng a nappali ablakából nem vész el a faágak közt. Képkockaidő hat jelenetben, 1080p-ben, közepes minőségen: 95%-ban 8 ms alatt vagy körül |
| M13 – Az álarcos próbája (3. fejezet) | **kész** | Specifikáció: `docs/SPEC-3.md`. Próbajelenet történet nélkül: az alak feljön a pincéből, lámpával végigjárja a házat, zajra megáll és hallgatózik, Danit lassan a bejárat felé tereli, aki pedig nem tér ki előle, azt a ház elé teszi. A háló szekrényében és a zuhanyfal mögött, a tálcában guggolva el lehet bújni. Kipróbálható a fejlesztői szerveren: `http://localhost:5173/?proba=alarcos`. `Q` a telefon lámpája, `E` a szekrény, `C` a guggolás. A pinceajtó és a székek a történettel együtt, az M15–M16-ban készülnek el |
| M14 – Fejezetváz és padlás (3. fejezet) | **kész** | A 2. fejezet címe után rögtön a 3. fejezet indul, és ha a játékos egyszer eljutott idáig, a főmenüből is indítható. Az előszoba mennyezetéről lehúzható létra visz a padlásra: vezetett mászás, telefonfény, a deszkák közt felszűrődő lámpafény, saját szél, recsegés és léptek. Fent repedezett, szúette gerendák, pókhálók, a fényben lebegő por, letakart bútorok és évtizedek limlomja (bőröndök, hordó, bölcső, zsákok, szőnyegek, befőttesüvegek, varrógép, próbababa, hintaló, gramofon, kerékpár), Antal sisakja, és a kémény mögött a vasalt ládika, elején hatgyűrűs számzáras lakattal. A kód a kislány képének hátulján van, a hálóban. A ládikában lezárt boríték és Antal lapozható naplója; mindkettő kézbe vehető, a naplóban egérrel választhatók ki azok a bejegyzések, amelyekről Dani beszél. A régi mentések betöltődnek, a padláson készült mentés is folytatható. A padlás a ház fölött áll: a nyitott feljárón át fentről az előszoba, lentről a gerendák látszanak, és a mászás folyamatos. Kipróbálás gyorsan: `?debug=1`, majd a konzolban `__game.skipTo('papers')`. Képkockaidő a padláson, 1080p-ben, közepes minőségen: 95%-ban 5–9 ms |
| M15 – Az éjszakai látogató (3. fejezet) | **kész** | A napló utolsó lapja után eláll a szél, kulcs fordul a pinceajtóban, és az álarcos feljön a házba. Aki a padláson marad, a lépteit tompán, a deszkák alól hallja, és a lámpája fénye a résekben vándorol. Az alak a létráról be is néz (a nyíláson át végig látszik, ahogy feljön) a padlásra, és körbevilágít: a kéménynél lekuporodva, eloltott telefonnal nem veszi észre Danit. Szénporos csizmanyomai a pinceajtótól végigvezetnek a házon, a feldőlt széket pedig Papa helyére tolja. Lent el lehet bújni előle, el lehet menekülni, vagy az alak a ház elé teszi ki, és tíz másodperc múlva visszanyitja a zárat; a bejáratot Dani belülről maga is kinyithatja. Útközben felállítja a feldőlt széket, és a harmadik terítékhez tolja: ez új nyom. Utána nyitva marad a pinceajtó, és csak a kamrában ég a lámpa. A körbejárás közben nincs mentés: aki kilép, a kulcs hangjától folytatja |
| M16 – Pince és táró (3. fejezet) | **kész** | A pinceajtó mögött téglalépcső visz le a ház mögötti, havas tetejű lejáróban egy boltozatos pincébe: befőttespolc, krumpli, szén, és a cső, amelyen a kopogás feljött. A kibontott falon túl 30 méteres kutatótáró lejt a hegybe, ácsolattal, sínekkel, vízzel, két pár sáros lábnyommal és egy rozsdás táblával. Lent csak a telefon világít, a ház és a szél hangja elmarad, víz csepeg. A végén vasrács, mögötte Antal szemüvege, három koppanás és a cím. A lejutás folyamatos, minden saját készítésű, letöltött modell nélkül. Mentés minden lépésnél. Kipróbálás gyorsan: `?debug=1`, majd a konzolban `__game.skipTo('open')`, `'cellar'` vagy `'tunnel'`. Képkockaidő a pincében és a táróban, 1080p-ben, közepes minőségen: 95%-ban 5–7 ms |
| M17 – Csiszolás (3. fejezet) | **kész, külső kipróbálás hátravan** | Egy automata játékos valódi járással és gombokkal végigjátssza a fejezetet: célratörően 8,1, mindent megnézve 10,4 perc (az M18 után 9,2 és 13,0). Ez rövidebb a kitűzött 15–20 percnél, de az automata tudja a dátumot és az utat. Leengedett létránál is nyílik az előszobából a konyhaajtó, és a sáros lábnyomok állva is megnézhetők. Aki a pincében vagy a táróban lekapcsolt telefonnal marad, annak a képernyő széle megmutatja a gombot. A látogatás alatt a két mozgó lámpa árnyéka külön képkockában készül; a nappali és a konyha így is túllépi a 400 hívásos keretet (8–11 ms-os képkockaidővel). A padláson, a pincében és a táróban is 5 percnyi véletlen rohanás próbálja, hogy nem lehet kijutni vagy elakadni |
| M18 – A házban (3. fejezet bővítése) | **kész** | A padlás előtt Dani a földszinten keresi Papa papírjait: Gábor harmadik levele a komódon, a hallásvizsgálat az éjjeliszekrényen, a megjelölt falinaptár a konyhában. Bármelyik kettő után húzható le a létra; aki előbb nyúl a zsinórhoz, annak Dani megmondja, mit tegyen. A naptár a napló elolvasása után újra megnézhető, és értelmet kap. A látogatás után a szénporos nyomok a kislány képe előtt és a bejáratnál is megvizsgálhatók, Papa székével együtt új kérdést nyitnak a naplóban. A régi mentések betöltődnek. Kipróbálás után: jobb gombos nagyítás, rozsdás, valódi formájú számzáras lakat, a ládikánál visszafogott telefonfény, visszhang nélküli csepegés, dongás hordó, hevederes, vaspántos padlásfeljáró, a kéményen és a füstölőn át nem látszó derengés, kulcstartó a kamra falán, és mentésből folytatva is nyitva marad a kinyitott ládika |
| M19 – A föld alatt (3. fejezet bővítése) | **kész, külső kipróbálás hátravan** | A pincei cső mellett Papa hallgatózóhelye: sámli pokróccal, a falon harmincnyolc krétavonás. A megnézett csövön hallgatózni lehet: a kép 8 mp-re odahajol, csak a hegy zúgása szól, bármikor félbehagyható, és semmi sem kopog. A táró nyugati falában fülke nyílik, benne karbidos doboz kiöntött mésszel és bejglimorzsás kendő, szemben a csövön friss ütésnyomok. Dani csak akkor gondol Marci bácsira, ha a 2. fejezetben is észrevette nála ugyanezt. A táróban is van súgó. Automatával célratörően 9,4, a 2. fejezet minden nyomával és mindent megnézve 15,0 perc (közvetlenül a főmenüből indítva 14,7) |
| M20 – Az üzem (4. fejezet) | **kész** | A 3. fejezet címe után a 4. fejezet indul, és ha a játékos egyszer eljutott idáig, a főmenüből is. Erdei út friss hókotrónyommal és egy távoli fehér fénnyel, kapu, üzemudvar higanygőzlámpával, aknatoronnyal, csillékkel, csőhíddal és Gábor hókotrójával. Bejárható a felvételi folyosó, a lámpakamra, az őrszoba, az emeleti diszpécserszoba, a konténeriroda és a kompresszorház; a gépház és az akna zárva. Saját beégetett fény, 15 új hang, mentés minden lépésnél. **Átmeneti:** a diszpécserszoba rejtvényei az M22-ben, Gábor az M23-ban jön, addig a konténer üres; a fejezet a kompresszorházban ér véget, hat másodperc után, ha a játékos járt az üzemépületben. Kipróbálás gyorsan: `?debug=1`, majd a konzolban `__game.skipTo('road')`, `'yard'`, `'lamps'`, `'dispatch'`, `'office'` vagy `'signal'`. Képkockaidő közepes minőségen: 95%-ban 5–7 ms; a legnehezebb kép, a diszpécserszoba ablaka, 996 ezer háromszög az 1 milliós keretből |
| M21 – Lámpakamra | **kész** | Kulcsszekrény Gábor cédulájával; kiadókönyv, amelyben meg kell találni az utólag beírt sort (mutató, jobb gombbal nagyítás); Marci bácsi őrkönyve, amely mellé `F`-fel odatehető a bányászkép hátlapja; a felvételi folyosó bilétatáblája. A bányászkép a folyosón a kamera elé vehető, és illesztve tíz másodpercre 1986 látszik: égő lámpák, járó óra, ép névtáblák, amelyek közül egyet meg kell jelölni. A segítség két lépcsőben jön (90 mp vagy három rossz válasz, majd újabb 90 mp), és a naplóba is bekerül. A pecsétes ajtó a három nyom után nyílik. A régi mentések betöltődnek. **Ismert:** a táblán csak a három fontos név olvasható, a többi kopott írás |

## Parancsok

| Parancs | Mit csinál |
| --- | --- |
| `npm run dev` | Fejlesztői szerver |
| `npm run build` | Típusellenőrzés és kész build a `dist` mappába |
| `npm test` | Logikai tesztek |
| `npm run test:e2e` | Böngészős teszt. Előtte egyszer: `npx playwright install chromium`, vagy a `CHROMIUM_PATH` változóban egy meglévő Chromium útvonala. Windowson a videókártya rajzol; `SOFTWARE_GL=1` mellett a processzor, sokkal lassabban |
| `npm run test:perf` | Képkockaidő valódi videókártyán, a fejezetek jeleneteiben, 1080p-ben, fej nélkül. Közben ne dolgozzon mást a gép |
| `npm run bake` | A beégetett fény újraszámolása Blenderrel (kb. három és fél perc; csak a padlás: `npm run bake -- 512 attic`, negyed perc; a pince: `npm run bake -- 256 cellar`; a bányaüzem: `npm run bake -- 384 mine`). Akkor kell, ha változik az alaprajz, a bútorok helye vagy a lámpák. A falu nincs benne: azt futás közben világítják az utcai lámpák |
| `python tools/generate_textures.py` | A felületi textúrák előállítása (numpy és Pillow kell hozzá) |
| `npm run assets` | Modellek tömörítése (`-- --webp`: KTX-Software nélkül) |
| `blender -b --factory-startup -P tools/convert_plow.py` | A hókotró előkészítése a tömörítés előtt: külön ajtó, havas üveg, lámpák, fülkebelső. A szereplőké: `tools/convert_characters.py` |

## Mappák

| Mappa | Tartalom |
| --- | --- |
| `docs` | Specifikáció és a teljes történet |
| `src/story` | Történeti logika, Three.js nélkül |
| `src/core`, `src/render` | Játékciklus, bemenet, mentés, megjelenítés |
| `src/world`, `player`, `interact`, `audio`, `sequences`, `ui`, `debug` | A specifikáció 3. fejezete szerint |
| `assets-src` | Ide mentsd a letöltött nyers fájlokat. Nem kerül gitbe |
| `public` | Amit a játék betölt: modellek, textúrák, hangok, KTX2-dekóder |
| `tools` | Hang- és textúrakészítő, fénytérkép-sütő, modelltömörítő |
| `tests` | Logikai és böngészős tesztek, sebességmérés |

## Ismert dolgok

- A textúrák WebP formátumúak, nem KTX2-esek, mert ezen a gépen nincs KTX-Software. A letöltés így is kicsi, de a videómemóriából többet foglalnak.
- A `?debug=1&quality=low` (`medium`, `high`) címmel kipróbálhatók a minőségi szintek. Az első indításkor választott szintet a böngésző megjegyzi.
- Az `npm audit` közepes szintű figyelmeztetést ad a `@gltf-transform/cli` egyik függőségére. Ez csak fejlesztői eszköz, a játékba nem kerül be. **Ne futtasd az `npm audit fix --force` parancsot**, mert régi verzióra cserélné.
- A hangok ideiglenesek, számítógéppel előállítottak. Füllel kell ellenőrizni őket; a hangerők a `src/config.ts` `AUDIO.levels` részében hangolhatók.
