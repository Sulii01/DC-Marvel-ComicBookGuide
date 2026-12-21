// Jazyk webu: čeština (výchozí) / angličtina. Přepínač je vpravo nahoře na každé stránce.

const STRINGS = {
  cs: {
    'site.lead': 'Vyber si univerzum. Hrdinové, záporáci, antihrdinové – všichni na jednom místě.',
    'site.note': 'Neoficiální fanouškovský web. Marvel, DC a všechny postavy jsou ochrannými známkami svých vlastníků. Data postav: Marvel Database a DC Database (Fandom, CC BY-SA), Wikidata, Superhero API.',
    'nav.choose': 'Výběr univerza',
    'nav.home': 'Domů',
    'nav.main': 'Hlavní navigace',
    'nav.characters': 'Postavy',
    'nav.events': 'Hlavní události',
    'nav.writers': 'Spisovatelé',
    'nav.teams': 'Týmy',
    'nav.places': 'Lokality',
    'nav.realities': 'Multivesmír',
    'hub.realitiesDesc': 'Paralelní Země a alternativní reality – odkud postavy pocházejí a kdo v nich žije.',
    'hub.realitiesDesc.marvel': 'Earth-616, Ultimate Universe (Earth-1610), Earth-X, Age of Apocalypse… – paralelní Země a kdo v nich žije.',
    'hub.realitiesDesc.dc': 'New Earth, Prime Earth, Earth-Two, Earth-Three… – paralelní Země multivesmíru DC a kdo v nich žije.',
    'gr.realities.title': 'Paralelní Země {ug}',
    'gr.realities.kind': 'Realita',
    'gr.realities.about': 'O této realitě',
    'gr.realities.related': 'Postavy z této reality na webu',
    'gr.residents': 'Nejznámější postavy této reality (Fandom)',
    'gr.chars': ['{n} postava', '{n} postavy', '{n} postav'],
    'gr.sort.chars': 'Podle počtu postav',
    'gr.type': 'Typ',
    'gr.type.all': 'Všechny typy',
    'gr.type.city': 'Města, čtvrti a ulice',
    'gr.type.country': 'Státy',
    'gr.type.building': 'Budovy, základny a památky',
    'gr.type.region': 'Oblasti, ostrovy a krajiny',
    'gr.type.planet': 'Planety a měsíce',
    'gr.type.dimension': 'Dimenze a říše',
    'gr.type.space': 'Vesmír a lodě',
    'gr.type.other': 'Ostatní',
    'gr.f.Title': 'Název',
    'gr.f.EarthNumber': 'Číslo Země',
    'nav.eventsShort': 'Události',
    'nav.media': 'Filmy & TV',
    'nav.creators': 'Tvůrci',
    'hub.teamsDesc': 'Historie týmů, jejich vůdci a všichni členové.',
    'hub.teamsDesc.marvel': 'Avengers, X-Men, Fantastic Four, Guardians of the Galaxy… – historie, vůdci a všichni členové.',
    'hub.teamsDesc.dc': 'Justice League, Teen Titans, Suicide Squad, Green Lantern Corps… – historie, vůdci a všichni členové.',
    'hub.placesDesc': 'Města, státy, budovy a světy – a kdo v nich žije.',
    'hub.placesDesc.marvel': 'Města, státy, budovy a světy – Wakanda, Latveria, Baxter Building, Asgard… a kdo v nich žije.',
    'hub.placesDesc.dc': 'Města, státy, budovy a světy – Gotham City, Metropolis, Arkham Asylum, Krypton… a kdo v nich žije.',
    'hub.mediaDesc': 'Všechny filmy a seriály podle let a franšíz – a které postavy v nich hrají.',
    'gr.teams.title': 'Týmy {ug}',
    'gr.places.title': 'Lokality {ug}',
    'gr.teams.kind': 'Tým',
    'gr.places.kind': 'Lokalita',
    'gr.teams.about': 'O týmu',
    'gr.places.about': 'O lokalitě',
    'gr.teams.leaders': 'Vůdci',
    'gr.teams.members': 'Současní členové',
    'gr.teams.former': 'Bývalí členové',
    'gr.places.leaders': 'Vládci a správci',
    'gr.places.members': 'Obyvatelé',
    'gr.related': 'Postavy spojené s lokalitou',
    'gr.realities.residentsNote': 'Postavy z Fandomu, které na webu nemají vlastní stránku – odkaz vede na Fandom.',
    'gr.apps': ['{n} výskyt', '{n} výskyty', '{n} výskytů'],
    'gr.searchPh': 'Název…',
    'gr.sort.apps': 'Podle počtu výskytů',
    'gr.loading': 'Načítám…',
    'gr.error': 'Nepodařilo se načíst.',
    'gr.none': 'Hledání nic neodpovídá.',
    'gr.facts': 'Údaje',
    'gr.first': 'První výskyt',
    'gr.creators': 'Tvůrci',
    'gr.comics': 'Výskyty v komiksech',
    'gr.noAbout': 'Popis na Fandomu chybí.',
    'gr.f.Status': 'Stav',
    'gr.f.Identity': 'Identita',
    'gr.f.BaseOfOperations': 'Základna',
    'gr.f.PlaceOfFormation': 'Místo založení',
    'gr.f.Universe': 'Vesmír',
    'gr.f.Reality': 'Realita',
    'gr.f.Galaxy': 'Galaxie',
    'gr.f.Planet': 'Planeta',
    'gr.f.Country': 'Země',
    'gr.f.Capital': 'Hlavní město',
    'gr.f.Government': 'Státní zřízení',
    'gr.f.Population': 'Počet obyvatel',
    'gr.f.Language': 'Jazyk',
    'gr.f.Demonym': 'Obyvatelé',
    'md.title': 'Filmy a seriály {ug}',
    'md.lead': 'Hrané i animované filmy a seriály s postavami {ug} – od nejstarších po nejnovější.',
    'md.all': 'Vše',
    'md.films': 'Filmy',
    'md.tv': 'Seriály',
    'md.kind': 'Druh',
    'md.franchise': 'Franšíza',
    'md.allFr': 'Všechny franšízy',
    'md.sort.new': 'Od nejnovějších',
    'md.sort.old': 'Od nejstarších',
    'md.film': 'Film',
    'md.tvOne': 'Seriál',
    'md.chars': 'Postavy v díle',
    'md.about': 'O díle',
    'md.noAbout': 'Popis se nepodařilo načíst.',
    'md.count': ['{n} dílo', '{n} díla', '{n} děl'],
    'md.charsCount': ['{n} postava', '{n} postavy', '{n} postav'],
    'md.searchPh': 'Název filmu nebo seriálu…',
    'md.wiki': 'Wikipedie',
    'md.source': 'Komiksová předloha',
    'md.basedOn': 'Podle',
    'md.charsOf': 'postav z komiksů {u}',
    'md.basedBy': 'Autoři předlohy',
    'md.stories': 'Vychází z komiksů',
    'q.open': 'Hledat na webu',
    'q.ph': 'Postavy, týmy, lokality, Země, filmy, tvůrci…',
    'q.none': 'Nic nenalezeno.',
    'q.close': 'Zavřít',
    'q.hint': 'Zkratka: / nebo Ctrl+K',
    'cr.switch': 'Role',
    'nav.pencilers': 'Ilustrátoři',
    'ev.people': 'Tvůrci hlavní série',
    'ev.writers': 'Scénář',
    'ev.pencilers': 'Kresba',
    'cr.created': 'Vytvořené postavy',
    'cr.createdMore': ['Zobrazit všech {n}', 'Zobrazit všechny {n}', 'Zobrazit všech {n}'],
    'cr.alsoRole': 'Také jako',
    'hub.pencilersDesc': 'Kreslíři, kteří dali postavám podobu – životopis a všechny komiksy, které nakreslili.',
    'cr.penciler.title': 'Ilustrátoři {ug}',
    'cr.penciler.comics': 'Nakreslené komiksy',
    'cr.penciler.role': 'Ilustrátor (kreslíř)',
    'hub.writersDesc': 'Autoři příběhů – životopis a všechny komiksy, které napsali.',
    'cr.writer.title': 'Spisovatelé {ug}',
    'cr.writer.comics': 'Napsané komiksy',
    'cr.writer.role': 'Spisovatel',
    'cr.loading': 'Načítám…',
    'cr.loadingOne': 'Načítám tvůrce…',
    'cr.error': 'Tvůrce se nepodařilo načíst.',
    'cr.none': 'Hledání neodpovídá žádné jméno.',
    'cr.searchPh': 'Jméno…',
    'cr.sort.works': 'Podle počtu komiksů',
    'cr.works': ['{n} komiks', '{n} komiksy', '{n} komiksů'],
    'cr.bio': 'Životopis',
    'cr.info': 'Údaje',
    'cr.noBio': 'Na Fandomu zatím není životopis.',
    'cr.sortComics': 'Řadit komiksy',
    'cr.sort.az': 'Abecedně',
    'cr.sort.new': 'Od nejnovějšího',
    'cr.sort.old': 'Od nejstaršího',
    'cr.loadingComics': 'Načítám komiksy…',
    'cr.noComics': 'Seznam komiksů se nepodařilo načíst.',
    'cr.noDate': 'datum neznámé',
    'cr.f.Name': 'Jméno',
    'cr.f.RealName': 'Celé jméno',
    'cr.f.Pseudonyms': 'Pseudonymy',
    'cr.f.Gender': 'Pohlaví',
    'cr.f.DateOfBirth': 'Datum narození',
    'cr.f.PlaceOfBirth': 'Místo narození',
    'cr.f.CountryOfBirth': 'Země narození',
    'cr.f.DateOfDeath': 'Datum úmrtí',
    'cr.f.PlaceOfDeath': 'Místo úmrtí',
    'cr.f.Employers': 'Zaměstnavatelé',
    'cr.f.Titles': 'Profese',
    'cr.f.First': 'První práce',
    'cr.f.NotableCreations': 'Významná díla',
    'cr.f.Creations': 'Vytvořené postavy',
    'nav.about': 'Co je {u}',
    'nav.switch': 'Přepnout na {u}',
    'hub.explore': 'Prozkoumej',
    'hub.charactersDesc': 'Hrdinové, záporáci a antihrdinové – původ, schopnosti, komiksy, filmy a seriály.',
    'hub.eventsDesc': 'Velké crossovery a ságy – o čem byly a které komiksy k nim patří.',
    'hub.facts': 'V kostce',
    'hub.source': 'Text: vlastní shrnutí podle veřejně dostupných zdrojů o historii vydavatelství.',
    'ev.title': 'Hlavní události {ug}',
    'ev.lead': 'Velké crossovery, které změnily celý komiksový svět. Ke každé události najdeš shrnutí příběhu a seznam komiksů, ve kterých se odehrála.',
    'ev.loading': 'Načítám události…',
    'ev.loadingOne': 'Načítám událost…',
    'ev.loadingDetail': 'Načítám podrobný děj z Fandomu…',
    'ev.error': 'Událost se nepodařilo načíst.',
    'ev.count': ['{n} událost', '{n} události', '{n} událostí'],
    'ev.comicsCount': ['{n} komiks', '{n} komiksy', '{n} komiksů'],
    'ev.shown': ['(zobrazen {n})', '(zobrazeny {n})', '(zobrazeno {n})'],
    'ev.lore': 'O čem událost je',
    'ev.detail': 'Podrobný děj',
    'ev.comics': 'Komiksy události',
    'ev.all': 'Vše',
    'ev.main': 'Hlavní série',
    'ev.mainShort': 'Hlavní série',
    'ev.ties': 'Navazující sešity',
    'ev.order': 'seřazeno podle data vydání',
    'ev.noDetail': 'Podrobný děj se nepodařilo načíst.',
    'ev.openFandom': 'Otevřít na Fandomu',
    'u.characters': 'Postavy {ug}',
    'u.switch': 'Přepnout na',
    'u.search': 'Hledat',
    'u.searchPh': 'Jméno postavy…',
    'u.sort': 'Řadit',
    'u.sort.az': 'A → Z',
    'u.sort.za': 'Z → A',
    'u.sort.new': 'Od nejnovějších',
    'u.sort.old': 'Od nejstarších',
    'u.type': 'Typ postavy',
    'u.type.all': 'Všechny',
    'u.type.good': 'Hrdinové',
    'u.type.bad': 'Záporáci',
    'u.type.neutral': 'Antihrdinové / neutrální',
    'u.loading': 'Načítám postavy…',
    'u.none': 'Žádná postava neodpovídá filtru.',
    'u.count': '{n} z {total}',
    'align.good': 'Hrdina',
    'align.bad': 'Záporák',
    'align.neutral': 'Antihrdina',
    'c.loading': 'Načítám postavu…',
    'c.notFound': 'Postava nebyla nalezena.',
    'c.origin': 'Příběh a původ postavy',
    'c.originLoading': 'Načítám příběh z Fandomu…',
    'c.originError': 'Příběh se nepodařilo načíst ({e}).',
    'c.originEnOnly': '',
    'c.translate': 'Přeložit do češtiny',
    'c.translating': 'Překládám…',
    'c.translateGoogle': 'Přeložit pomocí Google Překladače',
    'c.machine': 'Strojový překlad z angličtiny.',
    'c.untranslated': 'Překlad se teď nepodařilo načíst, text je zatím v angličtině.',
    'c.retry': 'Zkusit znovu',
    'c.prevImage': 'Předchozí obrázek',
    'c.abilPanel': 'Schopnosti, dovednosti a slabiny',
    'c.personaPanel': 'Osobnost',
    'c.gearPanel': 'Vybavení, zbraně a doprava',
    'c.triviaPanel': 'Zajímavosti',
    'c.variants': 'Varianty z jiných realit',
    'c.showMore': 'Zobrazit vše',
    'c.nextImage': 'Další obrázek',
    'c.loadMore': 'Načíst další',
    'c.noStory': 'Příběh této postavy zatím v databázi není.',
    'c.searchFandom': 'Hledat postavu na Fandomu',
    'c.appsCount': 'Celkem výskytů v komiksech: {n}',
    'c.appsPartial': ['Zobrazen první komiks podle data vydání.', 'Zobrazeny první {n} komiksy podle data vydání.', 'Zobrazeno prvních {n} komiksů podle data vydání.'],
    's.universe': 'Vesmír / realita',
    's.currentAlias': 'Současná přezdívka',
    's.identity': 'Identita',
    's.skin': 'Barva kůže',
    's.features': 'Zvláštní znaky',
    's.citizenship': 'Občanství',
    's.marital': 'Rodinný stav',
    's.education': 'Vzdělání',
    's.origin': 'Původ',
    'c.showAll': 'Zobrazit celý příběh',
    'c.source': 'Zdroj',
    'c.more': 'Více na',
    'c.image': 'Obrázek',
    'c.specs': 'Specifikace',
    'c.powers': 'Schopnosti',
    'c.appearance': 'Vzhled',
    'c.comics': 'Komiksy, ve kterých se postava objevila',
    'c.comicsSource': 'Seznam sestaven z článku {a}.',
    'c.noComics': 'Žádné komiksy nenalezeny.',
    'c.firstApp': 'První výskyt',
    'c.series': 'Komiksová série',
    'c.collected': 'Souborné vydání',
    'c.comic': 'Komiks',
    'c.cover': 'Obálka',
    'c.tv': 'TV seriály',
    'c.films': 'Filmy',
    'c.poster': 'Plakát',
    'c.tvShow': 'Seriál',
    'c.film': 'Film',
    'c.mediaSource': 'Seznam filmů a seriálů: Wikidata · plakáty: Wikipedie.',
    's.realName': 'Skutečné jméno',
    's.birthplace': 'Místo narození',
    's.firstApp': 'První výskyt',
    's.publisher': 'Vydavatel',
    's.creators': 'Tvůrci',
    's.occupation': 'Povolání',
    's.base': 'Základna',
    's.aliases': 'Přezdívky / alter ega',
    's.teams': 'Týmy / organizace',
    'c.openTeam': 'Otevřít stránku týmu',
    'c.storyCut': 'Příběh pokračuje na Fandomu (v angličtině) – odkaz níže.',
    'c.moreOnFandom': 'Další informace na',
    'c.teamsNow': 'Současné týmy',
    'c.teamsFormer': 'Bývalé týmy',
    'c.teamsOther': 'Další týmy',
    'c.since': 'od {y}',
    'c.teamApps': ['{n} společný výskyt v komiksech', '{n} společné výskyty v komiksech', '{n} společných výskytů v komiksech'],
    'gr.teams.other': 'Další členové',
    's.abilities': 'Schopnosti',
    's.relatives': 'Příbuzní a partneři',
    's.enemies': 'Nepřátelé',
    's.gender': 'Pohlaví',
    's.species': 'Druh',
    's.height': 'Výška',
    's.weight': 'Váha',
    's.eyes': 'Barva očí',
    's.hair': 'Barva vlasů',
    'st.intelligence': 'Inteligence',
    'st.strength': 'Síla',
    'st.speed': 'Rychlost',
    'st.durability': 'Odolnost',
    'st.power': 'Moc',
    'st.combat': 'Boj',
  },
  en: {
    'site.lead': 'Pick a universe. Heroes, villains, antiheroes – all in one place.',
    'site.note': 'Unofficial fan site. Marvel, DC and all characters are trademarks of their respective owners. Character data: Marvel Database and DC Database (Fandom, CC BY-SA), Wikidata, Superhero API.',
    'nav.choose': 'Choose a universe',
    'nav.home': 'Home',
    'nav.main': 'Main navigation',
    'nav.characters': 'Characters',
    'nav.events': 'Major events',
    'nav.writers': 'Writers',
    'nav.teams': 'Teams',
    'nav.places': 'Locations',
    'nav.realities': 'Multiverse',
    'hub.realitiesDesc': 'Parallel Earths and alternate realities – where the characters come from and who lives there.',
    'hub.realitiesDesc.marvel': 'Earth-616, the Ultimate Universe (Earth-1610), Earth-X, Age of Apocalypse… – parallel Earths and who lives there.',
    'hub.realitiesDesc.dc': 'New Earth, Prime Earth, Earth-Two, Earth-Three… – the parallel Earths of the DC multiverse and who lives there.',
    'gr.realities.title': '{u} parallel Earths',
    'gr.realities.kind': 'Reality',
    'gr.realities.about': 'About this reality',
    'gr.realities.related': 'Characters from this reality on the site',
    'gr.residents': 'Best-known characters of this reality (Fandom)',
    'gr.chars': ['{n} character', '{n} characters'],
    'gr.sort.chars': 'By number of characters',
    'gr.type': 'Type',
    'gr.type.all': 'All types',
    'gr.type.city': 'Cities, districts and streets',
    'gr.type.country': 'Countries',
    'gr.type.building': 'Buildings, bases and landmarks',
    'gr.type.region': 'Regions, islands and landscapes',
    'gr.type.planet': 'Planets and moons',
    'gr.type.dimension': 'Dimensions and realms',
    'gr.type.space': 'Space and ships',
    'gr.type.other': 'Other',
    'gr.f.Title': 'Name',
    'gr.f.EarthNumber': 'Earth number',
    'nav.eventsShort': 'Events',
    'nav.media': 'Film & TV',
    'nav.creators': 'Creators',
    'hub.teamsDesc': 'Team histories, leaders and every member.',
    'hub.teamsDesc.marvel': 'Avengers, X-Men, Fantastic Four, Guardians of the Galaxy… – history, leaders and every member.',
    'hub.teamsDesc.dc': 'Justice League, Teen Titans, Suicide Squad, Green Lantern Corps… – history, leaders and every member.',
    'hub.placesDesc': 'Cities, countries and worlds – and who lives there.',
    'hub.placesDesc.marvel': 'Cities, countries and worlds – Wakanda, Latveria, Asgard, Krakoa… and who lives there.',
    'hub.placesDesc.dc': 'Cities, countries and worlds – Gotham City, Metropolis, Themyscira, Krypton… and who lives there.',
    'hub.mediaDesc': 'Every film and TV series by year and franchise – and which characters appear.',
    'gr.teams.title': '{u} teams',
    'gr.places.title': '{u} locations',
    'gr.teams.kind': 'Team',
    'gr.places.kind': 'Location',
    'gr.teams.about': 'About the team',
    'gr.places.about': 'About the location',
    'gr.teams.leaders': 'Leaders',
    'gr.teams.members': 'Current members',
    'gr.teams.former': 'Former members',
    'gr.places.leaders': 'Rulers',
    'gr.places.members': 'Residents',
    'gr.related': 'Characters connected to the location',
    'gr.realities.residentsNote': 'Fandom characters without their own page on this site – links go to Fandom.',
    'gr.apps': ['{n} appearance', '{n} appearances'],
    'gr.searchPh': 'Name…',
    'gr.sort.apps': 'By appearances',
    'gr.loading': 'Loading…',
    'gr.error': 'Could not be loaded.',
    'gr.none': 'Nothing matches the search.',
    'gr.facts': 'Details',
    'gr.first': 'First appearance',
    'gr.creators': 'Creators',
    'gr.comics': 'Comic appearances',
    'gr.noAbout': 'Fandom has no description.',
    'gr.f.Status': 'Status',
    'gr.f.Identity': 'Identity',
    'gr.f.BaseOfOperations': 'Base',
    'gr.f.PlaceOfFormation': 'Place of formation',
    'gr.f.Universe': 'Universe',
    'gr.f.Reality': 'Reality',
    'gr.f.Galaxy': 'Galaxy',
    'gr.f.Planet': 'Planet',
    'gr.f.Country': 'Country',
    'gr.f.Capital': 'Capital',
    'gr.f.Government': 'Government',
    'gr.f.Population': 'Population',
    'gr.f.Language': 'Language',
    'gr.f.Demonym': 'Demonym',
    'md.title': '{u} films & TV',
    'md.lead': 'Live-action and animated films and series with {u} characters – from the oldest to the newest.',
    'md.all': 'All',
    'md.films': 'Films',
    'md.tv': 'TV series',
    'md.kind': 'Type',
    'md.franchise': 'Franchise',
    'md.allFr': 'All franchises',
    'md.sort.new': 'Newest first',
    'md.sort.old': 'Oldest first',
    'md.film': 'Film',
    'md.tvOne': 'TV series',
    'md.chars': 'Characters',
    'md.about': 'About',
    'md.noAbout': 'The description could not be loaded.',
    'md.count': ['{n} title', '{n} titles'],
    'md.charsCount': ['{n} character', '{n} characters'],
    'md.searchPh': 'Film or series title…',
    'md.wiki': 'Wikipedia',
    'md.source': 'Comic book source',
    'md.basedOn': 'Based on',
    'md.charsOf': '{u} Comics characters',
    'md.basedBy': 'Original creators',
    'md.stories': 'Adapted comics',
    'q.open': 'Search the site',
    'q.ph': 'Characters, teams, places, films, creators…',
    'q.none': 'Nothing found.',
    'q.close': 'Close',
    'q.hint': 'Shortcut: / or Ctrl+K',
    'cr.switch': 'Role',
    'nav.pencilers': 'Artists',
    'ev.people': 'Creators of the main series',
    'ev.writers': 'Writers',
    'ev.pencilers': 'Pencils',
    'cr.created': 'Characters created',
    'cr.createdMore': ['Show {n}', 'Show all {n}'],
    'cr.alsoRole': 'Also as',
    'hub.pencilersDesc': 'The pencilers who gave the characters their look – biography and every comic they drew.',
    'cr.penciler.title': '{u} artists',
    'cr.penciler.comics': 'Comics drawn',
    'cr.penciler.role': 'Artist (penciler)',
    'hub.writersDesc': 'The people who write the stories – biography and every comic they wrote.',
    'cr.writer.title': '{u} writers',
    'cr.writer.comics': 'Comics written',
    'cr.writer.role': 'Writer',
    'cr.loading': 'Loading…',
    'cr.loadingOne': 'Loading creator…',
    'cr.error': 'The creator could not be loaded.',
    'cr.none': 'No name matches the search.',
    'cr.searchPh': 'Name…',
    'cr.sort.works': 'By number of comics',
    'cr.works': ['{n} comic', '{n} comics'],
    'cr.bio': 'Biography',
    'cr.info': 'Details',
    'cr.noBio': 'Fandom has no biography yet.',
    'cr.sortComics': 'Sort comics',
    'cr.sort.az': 'Alphabetically',
    'cr.sort.new': 'Newest first',
    'cr.sort.old': 'Oldest first',
    'cr.loadingComics': 'Loading comics…',
    'cr.noComics': 'The list of comics could not be loaded.',
    'cr.noDate': 'date unknown',
    'cr.f.Name': 'Name',
    'cr.f.RealName': 'Full name',
    'cr.f.Pseudonyms': 'Pseudonyms',
    'cr.f.Gender': 'Gender',
    'cr.f.DateOfBirth': 'Date of birth',
    'cr.f.PlaceOfBirth': 'Place of birth',
    'cr.f.CountryOfBirth': 'Country of birth',
    'cr.f.DateOfDeath': 'Date of death',
    'cr.f.PlaceOfDeath': 'Place of death',
    'cr.f.Employers': 'Employers',
    'cr.f.Titles': 'Roles',
    'cr.f.First': 'First work',
    'cr.f.NotableCreations': 'Notable works',
    'cr.f.Creations': 'Characters created',
    'nav.about': 'What is {u}',
    'nav.switch': 'Switch to {u}',
    'hub.explore': 'Explore',
    'hub.charactersDesc': 'Heroes, villains and antiheroes – origins, powers, comics, films and TV series.',
    'hub.eventsDesc': 'The big crossovers and sagas – what they were about and which comics belong to them.',
    'hub.facts': 'At a glance',
    'hub.source': 'Text: our own summary based on publicly available sources on the publisher\'s history.',
    'ev.title': '{u} major events',
    'ev.lead': 'The big crossovers that changed the whole comic book world. Each event has a story summary and a list of the comics it happened in.',
    'ev.loading': 'Loading events…',
    'ev.loadingOne': 'Loading event…',
    'ev.loadingDetail': 'Loading the detailed plot from Fandom…',
    'ev.error': 'The event could not be loaded.',
    'ev.count': ['{n} event', '{n} events'],
    'ev.comicsCount': ['{n} comic', '{n} comics'],
    'ev.shown': '({n} shown)',
    'ev.lore': 'What the event is about',
    'ev.detail': 'Detailed plot',
    'ev.comics': 'Comics of the event',
    'ev.all': 'All',
    'ev.main': 'Main series',
    'ev.mainShort': 'Main series',
    'ev.ties': 'Tie-ins',
    'ev.order': 'sorted by release date',
    'ev.noDetail': 'The detailed plot could not be loaded.',
    'ev.openFandom': 'Open on Fandom',
    'u.characters': '{u} characters',
    'u.switch': 'Switch to',
    'u.search': 'Search',
    'u.searchPh': 'Character name…',
    'u.sort': 'Sort',
    'u.sort.az': 'A → Z',
    'u.sort.za': 'Z → A',
    'u.sort.new': 'Newest first',
    'u.sort.old': 'Oldest first',
    'u.type': 'Character type',
    'u.type.all': 'All',
    'u.type.good': 'Heroes',
    'u.type.bad': 'Villains',
    'u.type.neutral': 'Antiheroes / neutral',
    'u.loading': 'Loading characters…',
    'u.none': 'No character matches the filter.',
    'u.count': '{n} of {total}',
    'align.good': 'Hero',
    'align.bad': 'Villain',
    'align.neutral': 'Antihero',
    'c.loading': 'Loading character…',
    'c.notFound': 'Character not found.',
    'c.origin': 'Origin story',
    'c.originLoading': 'Loading the story from Wikipedia…',
    'c.originError': 'Could not load the story ({e}).',
    'c.originEnOnly': '',
    'c.translate': 'Translate',
    'c.translating': 'Translating…',
    'c.translateGoogle': 'Translate with Google',
    'c.machine': '',
    'c.untranslated': '',
    'c.retry': 'Retry',
    'c.prevImage': 'Previous image',
    'c.abilPanel': 'Powers, abilities and weaknesses',
    'c.personaPanel': 'Personality',
    'c.gearPanel': 'Equipment, weapons and transportation',
    'c.triviaPanel': 'Trivia',
    'c.variants': 'Variants from other realities',
    'c.showMore': 'Show all',
    'c.nextImage': 'Next image',
    'c.loadMore': 'Load more',
    'c.noStory': 'This character\'s story is not in the database yet.',
    'c.searchFandom': 'Search on the Fandom wiki',
    'c.appsCount': 'Total comic appearances: {n}',
    'c.appsPartial': 'Showing the first {n} by release date.',
    's.universe': 'Universe / reality',
    's.currentAlias': 'Current alias',
    's.identity': 'Identity',
    's.skin': 'Skin',
    's.features': 'Unusual features',
    's.citizenship': 'Citizenship',
    's.marital': 'Marital status',
    's.education': 'Education',
    's.origin': 'Origin',
    'c.showAll': 'Show the full story',
    'c.source': 'Source',
    'c.more': 'More on',
    'c.image': 'Image',
    'c.specs': 'Specifications',
    'c.powers': 'Power stats',
    'c.appearance': 'Appearance',
    'c.comics': 'Comics this character appeared in',
    'c.comicsSource': 'List compiled from the {a} article.',
    'c.noComics': 'No comics found.',
    'c.firstApp': 'First appearance',
    'c.series': 'Comic series',
    'c.collected': 'Collected edition',
    'c.comic': 'Comic',
    'c.cover': 'Cover',
    'c.tv': 'TV series',
    'c.films': 'Movies',
    'c.poster': 'Poster',
    'c.tvShow': 'TV series',
    'c.film': 'Movie',
    'c.mediaSource': 'Movies and TV series: Wikidata · posters: Wikipedia.',
    's.realName': 'Real name',
    's.birthplace': 'Place of birth',
    's.firstApp': 'First appearance',
    's.publisher': 'Publisher',
    's.creators': 'Creators',
    's.occupation': 'Occupation',
    's.base': 'Base',
    's.aliases': 'Aliases / alter egos',
    's.teams': 'Teams / organizations',
    'c.openTeam': 'Open the team page',
    'c.storyCut': 'The story continues on Fandom – link below.',
    'c.moreOnFandom': 'More on',
    'c.teamsNow': 'Current teams',
    'c.teamsFormer': 'Former teams',
    'c.teamsOther': 'Other teams',
    'c.since': 'since {y}',
    'c.teamApps': ['{n} comic appearance together', '{n} comic appearances together'],
    'gr.teams.other': 'Other members',
    's.abilities': 'Abilities',
    's.relatives': 'Relatives and partners',
    's.enemies': 'Enemies',
    's.gender': 'Gender',
    's.species': 'Species',
    's.height': 'Height',
    's.weight': 'Weight',
    's.eyes': 'Eye color',
    's.hair': 'Hair color',
    'st.intelligence': 'Intelligence',
    'st.strength': 'Strength',
    'st.speed': 'Speed',
    'st.durability': 'Durability',
    'st.power': 'Power',
    'st.combat': 'Combat',
  },
};

// ?lang=en v adrese má přednost (dá se sdílet), jinak uložená volba, jinak čeština
function readLang() {
  const forced = new URLSearchParams(location.search).get('lang');
  if (forced === 'en' || forced === 'cs') {
    try { localStorage.setItem('lang', forced); } catch { /* ignore */ }
    return forced;
  }
  try { return localStorage.getItem('lang') === 'en' ? 'en' : 'cs'; } catch { return 'cs'; }
}

export const lang = readLang();
document.documentElement.lang = lang;

// 2. pád názvu univerza (Postavy Marvelu, Hlavní události DC)
const GEN = { cs: { Marvel: 'Marvelu', DC: 'DC' }, en: {} };

// Množné číslo: hodnota může být pole tvarů – čeština [1, 2–4, 5+], angličtina [1, jinak]
function plural(forms, n) {
  if (!Array.isArray(forms)) return forms;
  n = Math.abs(Number(n));
  if (lang === 'cs') return forms[n === 1 ? 0 : n >= 2 && n <= 4 ? 1 : 2] ?? forms.at(-1);
  return forms[n === 1 ? 0 : 1] ?? forms.at(-1);
}

export function t(key, vars = {}) {
  const s = plural(STRINGS[lang][key] ?? STRINGS.cs[key] ?? key, vars.n);
  if (vars.u && !vars.ug) vars = { ...vars, ug: GEN[lang]?.[vars.u] || vars.u };
  return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

// Slovník hodnot z Wikidat (týmy, povolání, schopnosti…) – en -> cs.
// data/cs.json = české názvy z Wikidat, data/cs-extra.json = ruční překlady (null = nezobrazovat).
let dict = {};
const hidden = new Set();
export async function loadDictionary() {
  const load = async f => { try { return await (await fetch(f)).json(); } catch { return {}; } };
  const [wd, extra] = await Promise.all([lang === 'cs' ? load('data/cs.json') : {}, load('data/cs-extra.json')]);
  for (const [k, v] of Object.entries(extra)) if (v === null) hidden.add(k);
  dict = lang === 'cs' ? { ...wd, ...extra } : {};
}
export function tv(v) {
  if (v == null) return v;
  if (Array.isArray(v)) return v.map(tv).filter(Boolean);
  if (hidden.has(v)) return null;
  return (lang === 'cs' && (dict[v] || dict[String(v).toLowerCase()])) || v;
}

// Strojový překlad delších anglických textů (origin story, popis) přímo v prohlížeči.
// Používá vestavěný překladač prohlížeče (Translator API v Chrome 138+), který běží v zařízení.
// Vrací: 'done' | 'unsupported' | funkci, kterou je nutné spustit kliknutím (stažení jazykového modelu).
// Strojový překlad přes webovou službu Google Překladače (funguje i na mobilu, bez přesměrování a captchy).
// Texty se posílají po dávkách, každý prvek na vlastním řádku.
const GT = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=cs&dt=t&q=';
const trCache = new Map();

// onBatch(indexy, překlady) se volá hned po každé dávce – text se na stránce mění postupně odshora
async function webTranslate(texts, onBatch) {
  const batches = [];
  let cur = [];
  let len = 0;
  texts.forEach((txt, i) => {
    if (trCache.has(txt)) { onBatch([i], [trCache.get(txt)]); return; }
    const enc = encodeURIComponent(txt).length + 3;
    if (cur.length && len + enc > 1800) { batches.push(cur); cur = []; len = 0; }
    cur.push(i);
    len += enc;
  });
  if (cur.length) batches.push(cur);
  const one = async q => {
    const r = await fetch(GT + encodeURIComponent(q));
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const d = await r.json();
    return (d[0] || []).map(x => x[0]).join('');
  };
  let failed = 0;
  const runBatch = async idx => {
    try {
      const src = idx.map(i => texts[i].replace(/\s*\n\s*/g, ' '));
      let parts = (await one(src.join('\n'))).split('\n').map(x => x.trim());
      if (parts.length !== src.length) parts = await Promise.all(src.map(one));   // zalomení nesedí – po jednom
      idx.forEach((i, k) => trCache.set(texts[i], parts[k]));
      onBatch(idx, parts);
    } catch { failed++; }
  };
  // až 6 dávek souběžně, v pořadí od začátku textu
  let next = 0;
  const worker = async () => { while (next < batches.length) await runBatch(batches[next++]); };
  await Promise.all(Array.from({ length: Math.min(6, batches.length) }, worker));
  if (failed && failed === batches.length) throw new Error('translate failed');
}

// Vlastní jména (postavy, týmy, místa, komiksy) zůstávají v originále: před překladem se nahradí
// zástupnými značkami ZX0XZ a po překladu se vrátí. Chrání se slova s velkým písmenem uprostřed věty.
const NOT_NAMES = new Set(('I January February March April May June July August September October November December ' +
  'Monday Tuesday Wednesday Thursday Friday Saturday Sunday American British English French German Russian Chinese ' +
  'Japanese African European Asian Soviet Christmas Mr Mrs Ms Dr').split(' '));
function protect(text) {
  const names = [];
  const masked = text.replace(/(^|[^.!?:;"“(\s]\s+)([A-Z][\w'’.-]*[\w’'](?:\s+(?:of|the|de|von|van)?\s*[A-Z][\w'’.-]*[\w’'])*)/g, (m, pre, name) => {
    if (!pre || NOT_NAMES.has(name)) return m;
    names.push(name);
    return `${pre}ZX${names.length - 1}XZ`;
  });
  return { masked, names };
}
const unprotect = (text, names) => text.replace(/ZX\s?(\d+)\s?XZ[a-zá-ž]*/gi, (m, k) => names[+k] ?? m);

export async function translateEnglish(elements) {
  if (lang !== 'cs') return 'done';
  const els = elements.filter(e => e && e.textContent.trim());
  if (!els.length) return 'done';
  // 1) překlad přímo v prohlížeči (Chrome), pokud je hned k dispozici
  if ('Translator' in self) {
    const opts = { sourceLanguage: 'en', targetLanguage: 'cs' };
    try {
      const avail = await Promise.race([self.Translator.availability(opts), new Promise(r => setTimeout(() => r('unavailable'), 3000))]);
      if (avail === 'available') {
        const tr = await self.Translator.create(opts);
        for (const e of els) {
          try {
            const { masked, names } = protect(e.textContent);
            e.textContent = unprotect(await tr.translate(masked), names);
          } catch { /* ponechat anglicky */ }
        }
        return 'done';
      }
    } catch { /* pokračovat webovým překladem */ }
  }
  // 2) jinak webová služba
  try {
    const prot = els.map(e => protect(e.textContent.trim()));
    await webTranslate(prot.map(x => x.masked), (idx, parts) => {
      idx.forEach((i, k) => { if (parts[k]) els[i].textContent = unprotect(parts[k], prot[i].names); });
    });
    return 'done';
  } catch {
    return 'unsupported';
  }
}

// Přeloží celý blok textu (příběh postavy, děj události) s poznámkou nahoře; při chybě tlačítko „Zkusit znovu“
export async function translateBox(box) {
  if (lang !== 'cs') return;
  const els = [...box.querySelectorAll('p, h3, h4, li')].filter(e => !e.classList.contains('source') && !e.classList.contains('state'));
  const note = document.createElement('p');
  note.className = 'source tr-note';
  note.textContent = t('c.translating');
  box.prepend(note);
  const res = await translateEnglish(els);
  if (res === 'done') { note.textContent = t('c.machine'); return; }
  note.textContent = `${t('c.untranslated')} `;
  const retry = document.createElement('button');
  retry.type = 'button';
  retry.className = 'btn';
  retry.textContent = t('c.retry');
  retry.onclick = () => { note.remove(); translateBox(box); };
  note.append(retry);
}

// Přeloží prvky s atributy data-i18n / data-i18n-placeholder / data-i18n-aria
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach(n => { n.textContent = t(n.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach(n => { n.placeholder = t(n.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach(n => { n.setAttribute('aria-label', t(n.dataset.i18nAria)); });
}

// Přepínač jazyka vpravo nahoře
function addSwitcher() {
  const wrap = document.createElement('div');
  wrap.className = 'lang-switch';
  wrap.setAttribute('role', 'group');
  wrap.setAttribute('aria-label', 'Jazyk / Language');
  for (const [code, label] of [['cs', 'CZ'], ['en', 'EN']]) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed', String(code === lang));
    b.onclick = () => {
      if (code === lang) return;
      try { localStorage.setItem('lang', code); } catch { /* bez úložiště jen pro tuto stránku */ }
      const url = new URL(location.href);
      url.searchParams.set('lang', code);
      location.href = url.toString();
    };
    wrap.append(b);
  }
  const bar = document.querySelector('.topbar');
  if (bar) bar.append(wrap);
  else { wrap.classList.add('floating'); document.body.append(wrap); }
}

addSwitcher();
applyStatic();
