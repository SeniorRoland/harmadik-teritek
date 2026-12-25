/** Végleges szövegek. Ne írd át, és ne adj hozzá újat egyeztetés nélkül. */
export const TEXTS: Readonly<Record<string, string>> = {
  'title.game': 'A harmadik teríték',
  'title.chapter1': '1. fejezet: A harmadik teríték',

  'intro.voicemail':
    'Dani, én vagyok az. Papa. Gyere fel idén karácsonykor, jó? Valamit oda kell adnom. ' +
    'Régen oda kellett volna. Halászlé lesz. … Vigyázz az úton.',

  'clue.footprints.say': 'Valaki jött. De nem ment el.',
  'clue.footprints.note': 'Egyetlen, frissen érkező lábnyomsor. Kifelé egy sem vezet.',
  'clue.table.say': 'Még gőzölög. Most tették le a merőkanalat.',
  'clue.table.note': 'A halászlé forró. Legfeljebb fél órája tálalták.',
  'clue.thirdPlate.say': 'Hárman? Csak engem várt.',
  'clue.thirdPlate.note': 'Három teríték. A harmadikból már ettek.',
  'clue.chair.say': 'Papa széke.',
  'clue.chair.note': 'Nagyapa széke feldőlve. Semmi más nem tört el.',
  'clue.photo.say': 'Papa… és ez ki?',
  'clue.photo.note': 'Fénykép: nagyapa fiatalon, mellette egy ismeretlen férfi.',
  'clue.photo.back': '1986. XII. 24. Ő a harmadik.',
  'clue.coat.say': 'Elvitte a kabátját. És a csizmáját is.',
  'clue.coat.note': 'Felöltözve ment el. De merre?',
  'clue.backDoor.say': 'Belülről van bereteszelve.',
  'clue.backDoor.note': 'A hátsó ajtó belülről zárva.',
  'clue.cellarHook.say': 'A pincekulcs mindig itt lógott.',
  'clue.cellarHook.note': 'A pinceajtó zárva, a kulcs eltűnt.',
  'clue.familyPhoto.say': 'Ezt sosem vettem észre.',
  'clue.familyPhoto.note': '1994 karácsonya: akkor is volt egy üres teríték az asztalon.',
  'clue.yardSnow.say': 'Itt senki nem járt.',
  'clue.yardSnow.note': 'A ház körül érintetlen a hó. Aki bement, nem jött ki.',

  'hint.table': 'Az asztal meg van terítve.',
  'hint.photo': 'Valami van a szék mellett a földön.',
  'hint.backDoor': 'Hátul is ki lehet menni. A konyhán át.',
  'hint.familyPhoto': 'Az a régi kép a falon… mintha innen készült volna.',

  'question.whereIsPapa': 'Hová tűnt Papa, ha senki nem ment ki?',
  'question.thirdPlate': 'Kinek szólt a harmadik tányér?',
  'question.whoIsHe': 'Ki a férfi a képen?',
  'question.whoKnocked': 'Ki kopogott?',

  'knock.dani': '…Papa?',
  'knock.caption': '[Három koppanás a padló alól]',
  'reflection.dani': 'Ez… én vagyok.',

  'action.look': 'Megnéz',
  'action.open': 'Kinyit',
  'action.close': 'Becsuk',
  'action.lampOn': 'Felkapcsol',
  'action.lampOff': 'Lekapcsol',
  'menu.new': 'Új játék',
  'menu.continue': 'Folytatás',
  'menu.settings': 'Beállítások',
  'menu.credits': 'Készítők',
};
