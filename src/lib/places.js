import { DISTRICTS } from "../data/divisionMap.js";

const clean = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export const ALIASES = {
  chittagong: "chattogram", chittagonj: "chattogram", ctg: "chattogram",
  comilla: "cumilla", jessore: "jashore", barisal: "barishal", bogra: "bogura",
  "coxs bazar": "coxs-bazar", "cox bazar": "coxs-bazar", coxsbazar: "coxs-bazar",
  "chapainawabganj": "chapai-nawabganj", "nawabganj": "chapai-nawabganj", "chapai nawabganj": "chapai-nawabganj",
  netrakona: "netrokona", moulvibazar: "moulvibazar", maulvibazar: "moulvibazar",
  khagrachari: "khagrachhari", khagrachhari: "khagrachhari", "narayangonj": "narayanganj",
  gaibandha: "gaibandha", jaipurhat: "joypurhat", sylet: "sylhet",
  uttara: "dhaka", mirpur: "dhaka", dhanmondi: "dhaka", banani: "dhaka", gulshan: "dhaka", mohammadpur: "dhaka",
  motijheel: "dhaka", badda: "dhaka", rampura: "dhaka", khilgaon: "dhaka", tejgaon: "dhaka", farmgate: "dhaka",
  mohakhali: "dhaka", shahbag: "dhaka", paltan: "dhaka", lalbagh: "dhaka", demra: "dhaka", jatrabari: "dhaka",
  savar: "dhaka", keraniganj: "dhaka", ashulia: "dhaka", shahjadpur: "dhaka", kamrangirchar: "dhaka",
  tongi: "gazipur", agrabad: "chattogram", pahartali: "chattogram", halishahar: "chattogram", panchlaish: "chattogram",
  khulshi: "chattogram", chawkbazar: "chattogram", "kazir dewri": "chattogram", bayezid: "chattogram",
  chhagalnaiya: "feni", sonagazi: "feni", parshuram: "feni", fulgazi: "feni", daganbhuiyan: "feni",
  zindabazar: "sylhet", ambarkhana: "sylhet", boyra: "khulna", sonadanga: "khulna", daulatpur: "khulna",
  "shaheb bazar": "rajshahi", naohata: "rajshahi",
};

const BY_ID = Object.fromEntries(DISTRICTS.map((district) => [district.id, district]));
const ID_BY_NAME = Object.fromEntries(DISTRICTS.map((district) => [clean(district.name), district.id]));

export function aliasTarget(value) {
  return BY_ID[value] ? value : ID_BY_NAME[clean(value)] ?? null;
}

const LOOKUP = [
  ...DISTRICTS.map((district) => [clean(district.name), district.id]),
  ...Object.entries(ALIASES).map(([alias, target]) => [clean(alias), aliasTarget(target)]),
]
  .filter(([, id]) => id && BY_ID[id])
  .sort((a, b) => b[0].length - a[0].length);

const DIVISION_NAMES = ["barishal", "chattogram", "dhaka", "khulna", "mymensingh", "rajshahi", "rangpur", "sylhet"];

function findIn(text) {
  const padded = ` ${clean(text)} `;
  const hit = LOOKUP.find(([name]) => padded.includes(` ${name} `));
  return hit ? BY_ID[hit[1]] : null;
}

const seen = new Map();
export function districtOf(issue) {
  const text = String(issue?.location ?? "");
  if (seen.has(text)) return seen.get(text);
  let found = null;
  for (const part of text.split(",").reverse()) {
    found = findIn(part);
    if (found) break;
  }
  found = found ?? findIn(text);
  if (seen.size > 5000) seen.clear();
  seen.set(text, found);
  return found;
}

export function divisionOf(issue) {
  const district = districtOf(issue);
  if (district) return district.division;
  const padded = ` ${clean(issue?.location)} `;
  return DIVISION_NAMES.find((name) => padded.includes(` ${name} `)) ?? null;
}

export function getDistrict(id) {
  return BY_ID[id] ?? null;
}
