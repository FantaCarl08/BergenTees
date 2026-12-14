// Each question has five answer groups, from most obvious to most obscure.
// Use | for alternative spellings. Rarity is hand-picked, not measured from players.
const QUESTIONS = [
 ["Name a planet in our solar system",["earth","mars"],["jupiter","saturn"],["venus"],["mercury","neptune"],["uranus"]],
 ["Name a country that starts with B",["brazil","belgium"],["bangladesh","bulgaria","bolivia"],["belarus","bahamas","bahrain","barbados","botswana"],["benin","belize","burundi","bosnia and herzegovina|bosnia"],["bhutan","brunei","burkina faso"]],
 ["Name a colour of the rainbow",["red","blue"],["green","yellow"],["orange"],["violet|purple"],["indigo"]],
 ["Name a Norwegian city",["oslo","bergen"],["trondheim","stavanger","tromsø|tromso"],["kristiansand","drammen","bodø|bodo","ålesund|alesund"],["fredrikstad","sandnes","haugesund","lillehammer","molde"],["hamar","harstad","arendal","skien","gjøvik|gjovik"]],
 ["Name an animal on a farm",["cow","pig"],["sheep","horse","chicken"],["goat","duck"],["turkey","goose","donkey","rabbit"],["llama","alpaca","mule","quail","ostrich"]],
 ["Name a chemical element",["oxygen","hydrogen","gold"],["carbon","iron","nitrogen","helium","silver"],["sodium","calcium","copper","zinc","neon"],["argon","cobalt","tungsten","xenon","boron"],["yttrium","rhenium","osmium","hafnium","ytterbium"]],
 ["Name one of Snow White's seven dwarfs",["grumpy"],["dopey","happy"],["sleepy","doc"],["sneezy"],["bashful"]],
 ["Name a string instrument",["guitar","violin"],["cello","bass|double bass","harp"],["banjo","ukulele","viola"],["mandolin","sitar","lute"],["balalaika","hardanger fiddle|hardingfele","zither","bouzouki","langeleik"]],
 ["Name a continent",["europe","africa"],["asia"],["north america","south america"],["australia|oceania"],["antarctica"]],
 ["Name a zodiac sign",["leo","scorpio"],["cancer","gemini","virgo"],["aries","taurus","libra"],["pisces","capricorn"],["sagittarius","aquarius"]],
 ["Name a country that borders Germany",["france","poland"],["austria","netherlands|the netherlands"],["switzerland","denmark"],["belgium","czech republic|czechia"],["luxembourg"]],
 ["Name a fruit",["apple","banana"],["orange","strawberry","pear","grape"],["mango","pineapple","kiwi","peach"],["papaya","fig","lychee","pomegranate"],["durian","rambutan","persimmon","quince","mangosteen"]],
 ["Name a chess piece",["king","queen"],["knight","horse"],["pawn"],["bishop"],["rook|castle"]],
 ["Name a country in South America",["brazil","argentina"],["chile","colombia","peru"],["venezuela","ecuador","bolivia"],["uruguay","paraguay"],["guyana","suriname"]],
 ["Name an Olympic winter sport",["skiing|alpine skiing","ice hockey|hockey"],["snowboarding","biathlon","figure skating"],["curling","ski jumping","cross country skiing"],["bobsleigh|bobsled","speed skating","luge"],["skeleton","nordic combined","short track","ski mountaineering"]],
 ["Name a shape",["circle","square"],["triangle","rectangle"],["pentagon","hexagon","oval"],["octagon","rhombus","trapezoid"],["heptagon","nonagon","decagon","parallelogram","kite"]],
 ["Name a month with exactly 30 days",["june"],["april"],["september"],["november"],[]],
 ["Name a Nordic capital",["oslo"],["stockholm"],["copenhagen"],["helsinki"],["reykjavik|reykjavík"]],
 ["Name a Beatle",["john lennon|john|lennon"],["paul mccartney|paul|mccartney"],["ringo starr|ringo|starr"],["george harrison|george|harrison"],[]],
 ["Name a primary or secondary colour of light",["red"],["blue"],["green"],["yellow"],["cyan","magenta"]],
 ["Name a bone in the human body",["skull","rib|ribs"],["femur|thigh bone","spine"],["tibia","humerus","pelvis","collarbone|clavicle"],["fibula","radius","ulna","scapula|shoulder blade","sternum"],["stapes","hyoid","sacrum","patella","talus","incus","malleus"]]
];
