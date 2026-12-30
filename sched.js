/* График сотрудников · октябрь 2026 – январь 2027. Коды дня:
   . выходной  8 смена  M мероприятие  D дежурство
   T обучение  S собрание  V отпуск
   1 смена «1»  e мероприятие «1»  4/5/6/2 число в салоне */
var SCHED_STATE = { day: 0, person: "", group: "all" };

var SCHED_OCT = {
  year: 2026,
  month: 10,
  title: "Октябрь",
  gen: "октября",
  short: "ОКТ",
  groups: [
    {
      id: "sales",
      title: "TENET",
      note: "В салоне по графику — 4",
      floor: "4444444444444444444444444444444",
      people: [
        { id: "spitsyn", last: "Спицын", first: "Александр", days: ".8M.S88.8M.888.8M.888.8M.888.8M" },
        { id: "ahmad", last: "Ахмадуллин", first: "Тимур", days: "D..MS...DMM...D8M..D88..D8..88D" },
        { id: "velid", last: "Велиджанов", first: "Артем", days: ".DMMSTD88..D88..MM..D88...8D8.." },
        { id: "dem", last: "Демьянов", first: "Глеб", days: "8..MD..88D..8D8..MD..88M..D88.." },
        { id: "lav", last: "Лавров", first: "Михаил", days: "8..DS8...MM.D88..D88...DM8...DM" },
        { id: "sid", last: "Сидоров", first: "Вадим", days: ".8D.S88D..M8..8D..88..DMM..8D8." },
        { id: "tal", last: "Тальков", first: "Сергей", days: "88M.SD88..D8...8DM..8D..MD8...M" }
      ]
    },
    {
      id: "plus",
      title: "TENET PLUS",
      note: "В смене один. Возможны усиления",
      people: [
        { id: "bik", last: "Бикулов", first: "Камиль", days: "88..88...88..888..88...88..888." },
        { id: "naz", last: "Назарян", first: "Карен", days: "..88..888..88...88..888..88...8" }
      ]
    },
    {
      id: "spec",
      title: "Администратор",
      note: "Отдельная лента графика",
      people: [
        { id: "shab", last: "Шабакаева", first: "Алиса", days: ".8M..88..MM..888MM..888MM..888M" },
        { id: "man", last: "Манукян", first: "Анна", days: "8..M8..88..8..................." }
      ]
    },
    {
      id: "office",
      title: "КСО",
      note: "В салоне по графику — 2",
      floor: "2222222222222222222222222222222",
      people: [
        { id: "myas", last: "Мясоедова", first: "", days: "8...888...M88...MM8...8MMVVVVVV" },
        { id: "vor", last: "Воронина", first: "", days: "..MM8..88M..888...888..MM8.8..M" },
        { id: "nes", last: "Неськина", first: "", days: "88...8...MM8...8MM...88...8888M" },
        { id: "akh", last: "Ахметов", first: "", days: ".8MM..888....888...888...88.88." }
      ]
    },
    {
      id: "one",
      title: "Трейд-ин",
      note: "В клетке графика стоит 1, не 8",
      people: [
        { id: "ish", last: "Ишмедов", first: "", days: "..ee1..11...11..ee1..11...e1..e" },
        { id: "nag", last: "Нагриманов", first: "", days: "11..11...ee...11e....111.e..11e" },
        { id: "kri", last: "Кривцов", first: "", days: "11...11..ee1..11...11..11e..11." }
      ]
    },
    {
      id: "extra",
      title: "Техник",
      note: "",
      people: [
        { id: "oso", last: "Осокин", first: "Сергей", days: ".8MM...88M...888...888...MM8..." },
        { id: "mol", last: "Молчанов", first: "Владимир", days: "8...888...M88...MM8...888...88M" }
      ]
    }
  ]
};


var SCHED_NOV = {
  year: 2026,
  month: 11,
  title: "Ноябрь",
  gen: "ноября",
  short: "НОЯ",
  groups: [
    {
      id: "sales",
      title: "TENET",
      note: "В салоне по графику — 4, 28–29 ноября — 5",
      floor: "44444444444444444444444444554",
      people: [
        { id: "spitsyn", last: "Спицын", first: "Александр", days: "..88888.88888888V.888.88.88888" },
        { id: "ahmad", last: "Ахмадуллин", first: "Тимур", days: "88.88S..888.888.V.888...8888.." },
        { id: "volk", last: "Волкодаев", first: "Сергей", days: "..888S.888..88.888..888...888." },
        { id: "dem", last: "Демьянов", first: "Глеб", days: "888..888T..8....8888....8888.8" },
        { id: "lav", last: "Лавров", first: "Михаил", days: "8...88..8888..8888...8888....88" },
        { id: "sid", last: "Сидоров", first: "Вадим", days: ".888.S88..888..8V..888.888..88" },
        { id: "tal", last: "Тальков", first: "Сергей", days: "88...888T.....88.888..888...88." }
      ]
    },
    {
      id: "plus",
      title: "TENET PLUS",
      note: "В смене один или двое",
      people: [
        { id: "bik", last: "Бикулов", first: "Камиль", days: "11..11..11..11..11..11..11111." },
        { id: "naz", last: "Назарян", first: "Карен", days: "..11..11..11111..11111..11..11" },
        { id: "deg", last: "Дегтев", first: "", days: "1..11111..11..11..11..11..11..." },
        { id: "kov", last: "Ковалев", first: "", days: ".............................." }
      ]
    },
    {
      id: "spec",
      title: "Администратор",
      note: "Шабакаева и Михалкина чередуют тройки дней",
      people: [
        { id: "shab", last: "Шабакаева", first: "Алиса", days: "...888...888...888...888...888" },
        { id: "mikh", last: "Михалкина", first: "Настя", days: "888...888...888...888...888..." }
      ]
    },
    {
      id: "office",
      title: "КСО",
      note: "",
      people: [
        { id: "myas", last: "Мясоедова", first: "", days: "V..888..888..88888...888...888" },
        { id: "vor", last: "Воронина", first: "", days: "888...888..8888..888....888..." },
        { id: "nes", last: "Неськина", first: "", days: ".88..888V.........888...888..." },
        { id: "akh", last: "Ахметов", first: "", days: "8..888...8888..88...8888...888" }
      ]
    },
    {
      id: "one",
      title: "Трейд-ин",
      note: "В клетке графика стоит 1",
      floor: "211222211112222111222211222221",
      people: [
        { id: "ish", last: "Ишмедов", first: "", days: "11..11...11...11..11..111..111" },
        { id: "nag", last: "Нагриманов", first: "", days: "1..1111....1111....1111..111.." },
        { id: "kri", last: "Кривцов", first: "", days: "..11..111..111..11..11...1111." }
      ]
    },
    {
      id: "extra",
      title: "Техник",
      note: "",
      people: [
        { id: "oso", last: "Осокин", first: "Сергей", days: "..888...888...888...888...888." },
        { id: "mol", last: "Молчанов", first: "Владимир", days: "88...888...888...888...888...8" }
      ]
    }
  ]
};

var SCHED_DEC = {
  year: 2026,
  month: 12,
  title: "Декабрь",
  gen: "декабря",
  short: "ДЕК",
  groups: [
    {
      id: "sales",
      title: "TENET",
      note: "В салоне по графику — 4–6",
      floor: "4444445544555544555455445655554",
      people: [
        { id: "spitsyn", last: "Спицын", first: "Александр", days: "VVVVV8888T8888..888.88.8888888." },
        { id: "ahmad", last: "Ахмадуллин", first: "Тимур", days: "D..S888..TD88...88D...88D...888" },
        { id: "baz", last: "Базарнов", first: "Роман", days: ".D88...D88T..D88...888...D88..." },
        { id: "volk", last: "Волкодаев", first: "Сергей", days: "888S..D..T888...D88..D8..888..D" },
        { id: "dem", last: "Демьянов", first: "Глеб", days: "...D888..T88D...888...D88...D88" },
        { id: "lav", last: "Лавров", first: "Михаил", days: "VVVVVVV8D8T..88D...8D...88..8D8" },
        { id: "randin", last: "Рандин", first: "Иван", days: "88.S8D8..TD88...8D8...8D8...88." },
        { id: "sid", last: "Сидоров", first: "Вадим", days: "..88D..888T..8D8...888...88D..." },
        { id: "tal", last: "Тальков", first: "Сергей", days: "88D8...8.DT..888...D88...8D8..." }
      ]
    },
    {
      id: "plus",
      title: "TENET PLUS",
      note: "В смене один или двое. Возможны усиления при необходимости",
      people: [
        { id: "bik", last: "Бикулов", first: "Камиль", days: ".111..11.1.11..111..11...11..1." },
        { id: "naz", last: "Назарян", first: "Карен", days: "1...11..111..11...11..111..11.." },
        { id: "kov", last: "Ковалев", first: "Сергей", days: "..11..11..11..11..11..11..11..1" }
      ]
    },
    {
      id: "spec",
      title: "Администратор",
      note: "Отдельная лента графика",
      people: [
        { id: "shab", last: "Шабакаева", first: "Алиса", days: "8..888...888...888...888...888." },
        { id: "mikh", last: "Михалкина", first: "Анастасия", days: ".88...888...888...888...888...8" }
      ]
    },
    {
      id: "office",
      title: "КСО",
      note: "В салоне по графику — 2",
      floor: "2222222222222222222222222222220",
      people: [
        { id: "myas", last: "Мясоедова", first: "", days: "88....888..888...88...888...88." },
        { id: "vor", last: "Воронина", first: "", days: "..888..888...8888..88...888...." },
        { id: "nes", last: "Неськина", first: "", days: "888..88..88...88...888...888..." },
        { id: "akh", last: "Ахметов", first: "", days: "...888....888...888..888...888." }
      ]
    },
    {
      id: "one",
      title: "Трейд-ин",
      note: "В клетке графика стоит 1",
      floor: "1121222112222211222221122221111",
      people: [
        { id: "ish", last: "Ишмедов", first: "", days: "1.1...11..111..11.11.11.111...." },
        { id: "kor", last: "Коровин", first: "", days: ".11.11..111..11..1111..1.1...11" },
        { id: "kri", last: "Кривцов", first: "", days: "...1111..1.111..11..1..11.111.." }
      ]
    },
    {
      id: "extra",
      title: "Техник",
      note: "Смена 12 часов",
      people: [
        { id: "maks", last: "Максимов", first: "Сергей", days: ".888...888...888...888...888..." },
        { id: "mol", last: "Молчанов", first: "Владимир", days: "8...888...888...888...888...888" }
      ]
    }
  ]
};

var SCHED_JAN = {
  year: 2027,
  month: 1,
  title: "Январь",
  gen: "января",
  short: "ЯНВ",
  groups: [
    {
      id: "sales",
      title: "TENET",
      note: "В салоне по графику — 3–5",
      floor: "0034330334455554455555554455555",
      people: [
        { id: "spitsyn", last: "Спицын", first: "Александр", days: "...8......88888..8888888..88888" },
        { id: "ahmad", last: "Ахмадуллин", first: "Тимур", days: "..D8...8D.S888..8D8..88D..888.." },
        { id: "volk", last: "Волкодаев", first: "Сергей", days: "....88...D88..8D8...88D..888..D" },
        { id: "dem", last: "Демьянов", first: "Глеб", days: "....8D...8S.D88..88D..888..D88." },
        { id: "lav", last: "Лавров", first: "Михаил", days: "....D8...88...D88..88D..888..D8" },
        { id: "randin", last: "Рандин", first: "Иван", days: "..8D...88.SD88...8D8...8D8..888" },
        { id: "sid", last: "Сидоров", first: "Вадим", days: "VVVVVVVVVVD88..8D8..888...D8D.." },
        { id: "tal", last: "Тальков", first: "Сергей", days: "..88...D88S..D88..88D..88D...88" }
      ]
    },
    {
      id: "spec",
      title: "Администратор",
      note: "Отдельная лента графика",
      people: [
        { id: "shab", last: "Шабакаева", first: "Алиса", days: ".....8.88...888...888...888...." },
        { id: "mikh", last: "Михалкина", first: "Анастасия", days: "..888....888...888...888...888." }
      ]
    },
    {
      id: "office",
      title: "КСО",
      note: "В салоне по графику — 2",
      floor: "2222222222222222222222222222222",
      people: [
        { id: "myas", last: "Мясоедова", first: "", days: "..8..8...888..8888..8888...888." },
        { id: "vor", last: "Воронина", first: "", days: "..888..888VVVVVVVVVVVVVV888...8" },
        { id: "nes", last: "Неськина", first: "", days: "..8888....8.8888..8888...888..." },
        { id: "akh", last: "Ахметов", first: "", days: "..8....88..888..8888..888...888" }
      ]
    },
    {
      id: "one",
      title: "Трейд-ин",
      note: "В клетке графика стоит 1",
      people: [
        { id: "ish", last: "Ишмедов", first: "", days: "..1..1.11.1.11...11.1111...11.1" },
        { id: "kor", last: "Коровин", first: "", days: "....11.1.1.1.1111..1..111.111.." },
        { id: "kri", last: "Кривцов", first: "", days: "...11...111...1111..11..111..11" }
      ]
    },
    {
      id: "extra",
      title: "Техник",
      note: "",
      people: [
        { id: "mol", last: "Молчанов", first: "Владимир", days: "..............................." }
      ]
    }
  ]
};

var SCHED_MONTHS = { jan: SCHED_JAN, dec: SCHED_DEC, nov: SCHED_NOV, oct: SCHED_OCT };
function schedPickMonth(){
  var n = new Date();
  var y = n.getFullYear(), mo = n.getMonth() + 1;
  var keys = Object.keys(SCHED_MONTHS);
  for(var i = 0; i < keys.length; i++){
    var m = SCHED_MONTHS[keys[i]];
    if(m.year === y && m.month === mo) return m;
  }
  return SCHED_MONTHS.dec || SCHED_MONTHS.nov || SCHED_MONTHS.oct;
}
var SCHED = schedPickMonth();


var SCHED_KIND = {
  ".": { label: "Выходной", short: "", cls: "off" },
  "8": { label: "Смена", short: "8", cls: "s8" },
  "M": { label: "Мероприятие", short: "8", cls: "ev" },
  "D": { label: "Дежурство", short: "8", cls: "du" },
  "T": { label: "Обучение", short: "тр", cls: "tr" },
  "S": { label: "Собрание", short: "С", cls: "mt" },
  "V": { label: "Отпуск", short: "", cls: "va" },
  "1": { label: "Смена", short: "1", cls: "s1" },
  "e": { label: "Мероприятие", short: "1", cls: "ev" },
  "4": { label: "В салоне", short: "4", cls: "fl" },
  "5": { label: "В салоне", short: "5", cls: "fl" },
  "6": { label: "В салоне", short: "6", cls: "fl" },
  "2": { label: "В салоне", short: "2", cls: "fl" },
  "0": { label: "В салоне", short: "0", cls: "fl" }
};

function schedDays(){
  return new Date(SCHED.year, SCHED.month, 0).getDate();
}
function schedGen(){
  return SCHED.gen || SCHED.title.toLowerCase() + "я";
}
function schedWd(i){
  return ["вс","пн","вт","ср","чт","пт","сб"][new Date(SCHED.year, SCHED.month - 1, i + 1).getDay()];
}
function schedWeekend(day){
  var w = new Date(SCHED.year, SCHED.month - 1, day).getDay();
  return w === 0 || w === 6;
}
function schedPeople(){
  var out = [];
  SCHED.groups.forEach(function(g){
    g.people.forEach(function(p){ out.push(Object.assign({ group: g.id, groupTitle: g.title }, p)); });
  });
  return out;
}
function schedPerson(id){
  return schedPeople().filter(function(p){ return p.id === id; })[0] || null;
}
function schedCode(person, day){
  var c = (person.days || "")[day - 1] || ".";
  var id = person && person.id;
  var plain = schedWeekend(day) || id === "ish" || id === "nag" || id === "kor" || id === "kri" || id === "oso" || id === "maks" || id === "mol";
  if(plain && c === "M") return "8";
  if(plain && c === "e") return "1";
  return c;
}
function schedFull(p){
  return (p.last + " " + (p.first || "")).trim();
}
function schedTodayDay(){
  var n = new Date();
  if(n.getFullYear() === SCHED.year && n.getMonth() + 1 === SCHED.month) return n.getDate();
  return 0;
}
function schedDayWord(day){
  return ["воскресенье","понедельник","вторник","среда","четверг","пятница","суббота"][new Date(SCHED.year, SCHED.month - 1, day).getDay()];
}
function schedStats(p){
  var s = { work: 0, duty: 0, event: 0, train: 0, meet: 0, off: 0, vac: 0 };
  for(var i = 0; i < schedDays(); i++){
    var c = schedCode(p, i + 1);
    if(c === ".") s.off++;
    else if(c === "D"){ s.work++; s.duty++; }
    else if(c === "M" || c === "e"){ s.work++; s.event++; }
    else if(c === "T") s.train++;
    else if(c === "S") s.meet++;
    else if(c === "V") s.vac++;
    else s.work++;
  }
  return s;
}
function schedOnFloor(code){
  return code === "8" || code === "M" || code === "D" || code === "1" || code === "e" || code === "T" || code === "S";
}

function schedRoster(day){
  var buckets = { duty: [], work: [], event: [], train: [], meet: [], vac: [], off: [] };
  schedPeople().forEach(function(p){
    var c = schedCode(p, day);
    var row = { p: p, c: c, k: SCHED_KIND[c] || SCHED_KIND["."] };
    if(c === "D") buckets.duty.push(row);
    else if(c === "M" || c === "e") buckets.event.push(row);
    else if(c === "T") buckets.train.push(row);
    else if(c === "S") buckets.meet.push(row);
    else if(c === "V") buckets.vac.push(row);
    else if(c === "." ) buckets.off.push(row);
    else buckets.work.push(row);
  });
  return buckets;
}

function schedNames(rows){
  if(!rows.length) return "—";
  return rows.map(function(r){ return schedFull(r.p); }).join(", ");
}

function schedCopy(day){
  var b = schedRoster(day);
  var lines = [
    day + " " + schedGen() + ", " + schedDayWord(day),
    "Дежурство: " + schedNames(b.duty),
    "Смена: " + schedNames(b.work),
    "Мероприятие: " + schedNames(b.event),
    "Обучение: " + schedNames(b.train),
    "Собрание: " + schedNames(b.meet),
    "Отпуск: " + schedNames(b.vac),
    "Выходной: " + schedNames(b.off),
    "В салоне: " + (SCHED.groups[0].note || "")
  ];
  return lines.join("\n");
}

function schedCell(code, day, opts){
  opts = opts || {};
  var k = SCHED_KIND[code] || SCHED_KIND["."];
  var cls = "sc-c k-" + k.cls;
  if(schedWeekend(day)) cls += " we";
  if(day === SCHED_STATE.day) cls += " pick";
  if(opts.today) cls += " tod";
  var label = k.short;
  if(code === "V"){
    label = "";
  }
  var title = (opts.name ? opts.name + " · " : "") + day + " " + schedGen() + " · " + k.label;
  var attrs = " data-sched-day=\"" + day + "\"" + (opts.person ? " data-sched-person=\"" + opts.person + "\"" : "");
  return "<button type=\"button\" class=\"" + cls + "\" title=\"" + title + "\"" + attrs + "><span>" + label + "</span></button>";
}

function schedRow(p, today){
  var cells = "";
  var vacOpen = false;
  for(var d = 1; d <= schedDays(); d++){
    var c = schedCode(p, d);
    var start = c === "V" && !vacOpen;
    if(c === "V") vacOpen = true; else vacOpen = false;
    cells += schedCell(c, d, { person: p.id, name: schedFull(p), today: d === today, vacStart: start });
  }
  var st = schedStats(p);
  var on = SCHED_STATE.person === p.id ? " on" : "";
  var code = schedCode(p, SCHED_STATE.day || today || 1);
  var now = SCHED_KIND[code] || SCHED_KIND["."];
  return "<div class=\"sc-row" + on + "\">" +
    "<button type=\"button\" class=\"sc-name\" data-sched-person=\"" + p.id + "\">" +
      "<b>" + p.last + "</b>" +
      (p.first ? "<small>" + p.first + "</small>" : "") +
      "<em class=\"k-" + now.cls + "\">" + now.label + "</em>" +
    "</button>" +
    "<div class=\"sc-days\">" + cells + "</div>" +
    "<div class=\"sc-sum\"><b>" + st.work + "</b>" + (st.duty ? "<i>" + st.duty + "</i>" : "<i class=\"ghost\">·</i>") + "</div>" +
  "</div>";
}

function schedFloorRow(title, pattern, today){
  var cells = "";
  for(var d = 1; d <= schedDays(); d++){
    var c = pattern[d - 1];
    cells += schedCell(c, d, { today: d === today, name: title });
  }
  return "<div class=\"sc-row floor\">" +
    "<div class=\"sc-name\"><b>" + title + "</b><small>по графику</small></div>" +
    "<div class=\"sc-days\">" + cells + "</div>" +
    "<div class=\"sc-sum\"><b></b><i class=\"ghost\"></i></div>" +
  "</div>";
}

function schedHead(today){
  var days = "";
  for(var d = 1; d <= schedDays(); d++){
    var cls = "sc-h";
    if(schedWeekend(d)) cls += " we";
    if(d === SCHED_STATE.day) cls += " pick";
    if(d === today) cls += " tod";
    days += "<button type=\"button\" class=\"" + cls + "\" data-sched-day=\"" + d + "\"><small>" + schedWd(d - 1) + "</small><b>" + d + "</b></button>";
  }
  return "<div class=\"sc-row head\">" +
    "<div class=\"sc-name\"><b>Сотрудник</b><small>" + SCHED.title + " " + SCHED.year + "</small></div>" +
    "<div class=\"sc-days\">" + days + "</div>" +
    "<div class=\"sc-sum\"><b>см</b><i>дж</i></div>" +
  "</div>";
}

function schedDeptBlock(g, on){
  var mine = [];
  g.people.forEach(function(p){ if(on[p.id]) mine.push(on[p.id]); });
  if(!mine.length) return "";
  return "<div class=\"sc-dept\"><p>" + g.title + "</p><ul>" + mine.map(function(r){
    var badge = r.c === "D" ? "<i class=\"sc-badge\">дежурство</i>" : "";
    return "<li><button type=\"button\" data-sched-person=\"" + r.p.id + "\"><b>" + schedFull(r.p) + "</b>" + badge + "</button></li>";
  }).join("") + "</ul></div>";
}

function schedShiftBoard(b){
  var on = {};
  b.duty.concat(b.event, b.work).forEach(function(r){ on[r.p.id] = r; });
  var left = "";
  var mid = "";
  var right = "";
  SCHED.groups.forEach(function(g){
    var block = schedDeptBlock(g, on);
    if(!block) return;
    if(g.id === "sales" || g.id === "plus") left += block;
    else if(g.id === "spec" || g.id === "extra") right += block;
    else mid += block;
  });
  if(!left && !mid && !right) return "<p class=\"sc-empty\">Никого в смене</p>";
  return "<div class=\"sc-depts\"><div class=\"sc-col\">" + left + "</div><div class=\"sc-col\">" + mid + "</div><div class=\"sc-col\">" + right + "</div></div>";
}

function schedDateNotes(b){
  var bits = [];
  function add(rows, label, cls){
    rows.forEach(function(r){
      bits.push("<button type=\"button\" class=\"sc-note " + cls + "\" data-sched-person=\"" + r.p.id + "\"><i></i><b>" + r.p.last + "</b><span>" + label + "</span></button>");
    });
  }
  add(b.meet, "собрание", "mt");
  add(b.train, "обучение", "tr");
  add(b.vac, "отпуск", "va");
  if(!bits.length) return "";
  return "<div class=\"sc-notes\">" + bits.join("") + "</div>";
}

function schedPersonCard(p, day){
  if(!p) return "";
  var st = schedStats(p);
  var c = schedCode(p, day);
  var k = SCHED_KIND[c] || SCHED_KIND["."];
  var bits = [];
  for(var d = 1; d <= schedDays(); d++){
    var cd = schedCode(p, d);
    var kk = SCHED_KIND[cd] || SCHED_KIND["."];
    var cls = "pip k-" + kk.cls + (d === day ? " pick" : "");
    bits += "<button type=\"button\" class=\"" + cls + "\" data-sched-person=\"" + p.id + "\" data-sched-day=\"" + d + "\" title=\"" + d + " · " + kk.label + "\">" + d + "</button>";
  }
  return "<aside class=\"sc-card\">" +
    "<div class=\"sc-card-top\">" +
      "<div><p class=\"eyebrow\">Карточка</p><h3>" + schedFull(p) + "</h3><p>" + p.groupTitle + "</p></div>" +
      "<button type=\"button\" class=\"btn ghost\" data-sched-clear>Закрыть</button>" +
    "</div>" +
    "<div class=\"sc-card-now k-" + k.cls + "\"><b>" + day + " " + schedGen() + "</b><span>" + k.label + (k.short ? " · " + k.short : "") + "</span></div>" +
    "<div class=\"sc-metrics\">" +
      "<div><b>" + st.work + "</b><span>смен</span></div>" +
      "<div><b>" + st.duty + "</b><span>дежурств</span></div>" +
      "<div><b>" + st.event + "</b><span>мероприятий</span></div>" +
      "<div><b>" + st.off + "</b><span>выходных</span></div>" +
    "</div>" +
    "<div class=\"sc-pips\">" + bits + "</div>" +
  "</aside>";
}

function sched(){
  var today = schedTodayDay();
  if(!SCHED_STATE.day) SCHED_STATE.day = today || 21;
  var day = SCHED_STATE.day;
  var b = schedRoster(day);
  var focus = schedPerson(SCHED_STATE.person);
  var dow = schedDayWord(day);
  var groups = SCHED.groups.filter(function(g){ return SCHED_STATE.group === "all" || g.id === SCHED_STATE.group; });
  var chips = "<button type=\"button\" class=\"chip" + (SCHED_STATE.group === "all" ? " on" : "") + "\" data-sched-group=\"all\">Все</button>" +
    SCHED.groups.map(function(g){
      return "<button type=\"button\" class=\"chip" + (SCHED_STATE.group === g.id ? " on" : "") + "\" data-sched-group=\"" + g.id + "\">" + g.title + "</button>";
    }).join("");

  var boards = groups.map(function(g){
    return "<section class=\"sc-block\" id=\"sched-" + g.id + "\">" +
      "<header class=\"sc-block-h\"><h2>" + g.title + "</h2>" + (g.note ? "<p>" + g.note + "</p>" : "") + "</header>" +
      "<div class=\"sc-scroll\">" +
        "<div class=\"sc-grid\">" +
          schedHead(today) +
          g.people.map(function(p){ return schedRow(p, today); }).join("") +
          (g.floor ? schedFloorRow("В салоне", g.floor, today) : "") +
        "</div>" +
      "</div>" +
    "</section>";
  }).join("");

  return "<div class=\"sched-page\">" +
    "<div class=\"banner\"><div><p class=\"eyebrow\">TENET · отдел продаж</p><b>График сотрудников</b></div><div class=\"banner-name\">" + SCHED.short + "</div></div>" +
    "<p class=\"lead\">" + SCHED.title + " " + SCHED.year + ". Нажмите день — увидите, кто в смене и на собрании. Нажмите фамилию — карточка месяца.</p>" +
    "<div class=\"sc-hero\">" +
      "<div class=\"sc-date\">" +
        "<button type=\"button\" class=\"sc-date-main\" data-sched-day=\"" + (today || day) + "\">" +
          "<small>" + (today === day ? "сегодня" : "выбран день") + "</small>" +
          "<strong>" + day + "</strong>" +
          "<em>" + dow + "</em>" +
        "</button>" +
        schedDateNotes(b) +
      "</div>" +
      "<article class=\"sc-hero-col work\"><p class=\"eyebrow\">В смене</p>" + schedShiftBoard(b) + "</article>" +
    "</div>" +
    "<div class=\"sc-legend\">" +
      "<span class=\"lg k-s8\"><i>8</i> Смена</span>" +
      "<span class=\"lg k-du\"><i>8</i> Дежурство</span>" +
      "<span class=\"lg k-ev\"><i>8</i> Мероприятие</span>" +
      "<span class=\"lg k-tr\"><i>тр</i> Обучение</span>" +
      "<span class=\"lg k-mt\"><i>С</i> Собрание</span>" +
      "<span class=\"lg k-va\"><i></i> Отпуск</span>" +
      "<span class=\"lg k-off\"><i></i> Выходной</span>" +
      "<span class=\"lg k-s1\"><i>1</i> Смена «1»</span>" +
    "</div>" +
    "<div class=\"sc-tools\">" +
      "<div class=\"study-pick\">" + chips + "</div>" +
      "<button type=\"button\" class=\"btn ghost\" id=\"schedCopy\">Скопировать день</button>" +
    "</div>" +
    schedPersonCard(focus, day) +
    boards +
    "<div class=\"sc-months\">" + Object.keys(SCHED_MONTHS).map(function(id){ var m = SCHED_MONTHS[id]; return "<button type=\"button\" class=\"chip" + (SCHED === m ? " on" : "") + "\" data-sched-month=\"" + id + "\">" + m.title + "</button>"; }).join("") + "</div>" +
    "<p class=\"sc-foot\">Жёлтая колонка справа у строки: смен. Цифра «в салоне» — как в исходном графике.</p>" +
  "</div>";
}

if(!window.__schedListen){
  window.__schedListen = true;
  document.addEventListener("click", function(ev){
    var t = ev.target.closest("[data-sched-person],[data-sched-day],[data-sched-group],[data-sched-clear],[data-sched-month],#schedCopy");
    if(!t) return;
    if(t.id === "schedCopy"){
      var text = schedCopy(SCHED_STATE.day || 21);
      var done = function(){ t.textContent = "Скопировано"; setTimeout(function(){ t.textContent = "Скопировать день"; }, 1400); };
      if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done).catch(done);
      else done();
      return;
    }
    if(t.hasAttribute("data-sched-clear")){ SCHED_STATE.person = ""; }
    if(t.hasAttribute("data-sched-group")) SCHED_STATE.group = t.getAttribute("data-sched-group");
    if(t.hasAttribute("data-sched-day")) SCHED_STATE.day = Number(t.getAttribute("data-sched-day")) || SCHED_STATE.day;
    if(t.hasAttribute("data-sched-month")){
      var mid = t.getAttribute("data-sched-month");
      if(SCHED_MONTHS[mid]){ SCHED = SCHED_MONTHS[mid]; SCHED_STATE.day = schedTodayDay() || 1; SCHED_STATE.person = ""; }
    }
    if(t.hasAttribute("data-sched-person")) SCHED_STATE.person = t.getAttribute("data-sched-person");
    if(typeof render === "function"){
      var scrolls = [];
      document.querySelectorAll(".sc-scroll").forEach(function(el){ scrolls.push(el.scrollLeft); });
      render();
      var nodes = document.querySelectorAll(".sc-scroll");
      for(var i = 0; i < nodes.length; i++) nodes[i].scrollLeft = scrolls[i] || 0;
    }
  });
}
