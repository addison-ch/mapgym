/**
 * The 193 UN members, the two UN observer states (Palestine and Vatican City),
 * plus Kosovo and Taiwan: 197 in all. Edit this file to follow another standard.
 *
 * `id` is written into every saved review, so never change or reuse one.
 * Within a region, places are listed in the order they are introduced.
 */
export type RegionId =
  | 'south-america' | 'europe' | 'africa' | 'asia'
  | 'north-america' | 'caribbean-central' | 'oceania'

export interface Place {
  id: string
  /** ISO 3166-1 numeric code used by the map shapes; '' when there is none. */
  numeric: string
  name: string
  region: RegionId
  aliases: string[]
}

/** Regions in the order the daily quiz introduces them. */
export const REGIONS: { id: RegionId; name: string }[] = [
  { id: 'south-america', name: 'South America' },
  { id: 'europe', name: 'Europe' },
  { id: 'africa', name: 'Africa' },
  { id: 'asia', name: 'Asia' },
  { id: 'north-america', name: 'North America' },
  { id: 'caribbean-central', name: 'Central America and the Caribbean' },
  { id: 'oceania', name: 'Oceania' },
]

// id | numeric | name | aliases, separated by commas
const SOURCE: Record<RegionId, string> = {
  'south-america': `
BRA|076|Brazil|Brasil
ARG|032|Argentina
CHL|152|Chile
PER|604|Peru
COL|170|Colombia
VEN|862|Venezuela
BOL|068|Bolivia
ECU|218|Ecuador
PRY|600|Paraguay
URY|858|Uruguay
GUY|328|Guyana
SUR|740|Suriname`,
  europe: `
FRA|250|France
GBR|826|United Kingdom|UK,Great Britain,Britain
ESP|724|Spain
ITA|380|Italy
DEU|276|Germany
RUS|643|Russia|Russian Federation
UKR|804|Ukraine
POL|616|Poland
NOR|578|Norway
SWE|752|Sweden
FIN|246|Finland
ISL|352|Iceland
IRL|372|Ireland|Republic of Ireland
PRT|620|Portugal
GRC|300|Greece
ROU|642|Romania
BLR|112|Belarus
AUT|040|Austria
CHE|756|Switzerland
HUN|348|Hungary
CZE|203|Czechia|Czech Republic
BGR|100|Bulgaria
DNK|208|Denmark
NLD|528|Netherlands|Holland
BEL|056|Belgium
SRB|688|Serbia
HRV|191|Croatia
BIH|070|Bosnia and Herzegovina|Bosnia,Bosnia Herzegovina
SVK|703|Slovakia
LTU|440|Lithuania
LVA|428|Latvia
EST|233|Estonia
ALB|008|Albania
MKD|807|North Macedonia|Macedonia
SVN|705|Slovenia
MDA|498|Moldova
MNE|499|Montenegro
XKX||Kosovo
CYP|196|Cyprus
LUX|442|Luxembourg
MLT|470|Malta
AND|020|Andorra
MCO|492|Monaco
SMR|674|San Marino
LIE|438|Liechtenstein
VAT|336|Vatican City|Vatican,Holy See`,
  africa: `
EGY|818|Egypt
ZAF|710|South Africa
NGA|566|Nigeria
MDG|450|Madagascar
DZA|012|Algeria
MAR|504|Morocco
LBY|434|Libya
SDN|729|Sudan
ETH|231|Ethiopia
KEN|404|Kenya
COD|180|DR Congo|DRC,Democratic Republic of the Congo,Democratic Republic of Congo,Congo Kinshasa
AGO|024|Angola
TCD|148|Chad
NER|562|Niger
MLI|466|Mali
SOM|706|Somalia
TZA|834|Tanzania
NAM|516|Namibia
BWA|072|Botswana
ZWE|716|Zimbabwe
ZMB|894|Zambia
MOZ|508|Mozambique
GHA|288|Ghana
CIV|384|Ivory Coast|Cote d'Ivoire
SEN|686|Senegal
CMR|120|Cameroon
SSD|728|South Sudan
UGA|800|Uganda
CAF|140|Central African Republic|CAR
COG|178|Republic of the Congo|Republic of Congo,Congo Brazzaville
GAB|266|Gabon
MRT|478|Mauritania
TUN|788|Tunisia
ERI|232|Eritrea
MWI|454|Malawi
BFA|854|Burkina Faso
GIN|324|Guinea
LBR|430|Liberia
SLE|694|Sierra Leone
BEN|204|Benin
TGO|768|Togo
GNB|624|Guinea-Bissau
GMB|270|Gambia
GNQ|226|Equatorial Guinea
RWA|646|Rwanda
BDI|108|Burundi
DJI|262|Djibouti
LSO|426|Lesotho
SWZ|748|Eswatini|Swaziland
CPV|132|Cape Verde|Cabo Verde
STP|678|São Tomé and Príncipe|Sao Tome
COM|174|Comoros
SYC|690|Seychelles
MUS|480|Mauritius`,
  asia: `
CHN|156|China
IND|356|India
JPN|392|Japan
IDN|360|Indonesia
SAU|682|Saudi Arabia
KAZ|398|Kazakhstan
MNG|496|Mongolia
IRN|364|Iran
TUR|792|Turkey|Türkiye
PAK|586|Pakistan
THA|764|Thailand
VNM|704|Vietnam
PHL|608|Philippines
KOR|410|South Korea
PRK|408|North Korea
AFG|004|Afghanistan
IRQ|368|Iraq
MMR|104|Myanmar|Burma
MYS|458|Malaysia
BGD|050|Bangladesh
NPL|524|Nepal
LKA|144|Sri Lanka
YEM|887|Yemen
OMN|512|Oman
ARE|784|United Arab Emirates|UAE,Emirates
SYR|760|Syria
ISR|376|Israel
JOR|400|Jordan
UZB|860|Uzbekistan
TKM|795|Turkmenistan
KHM|116|Cambodia
LAO|418|Laos
TWN|158|Taiwan
GEO|268|Georgia
AZE|031|Azerbaijan
ARM|051|Armenia
KGZ|417|Kyrgyzstan
TJK|762|Tajikistan
BTN|064|Bhutan
LBN|422|Lebanon
KWT|414|Kuwait
QAT|634|Qatar
BHR|048|Bahrain
PSE|275|Palestine
TLS|626|Timor-Leste|East Timor
BRN|096|Brunei
SGP|702|Singapore
MDV|462|Maldives`,
  'north-america': `
USA|840|United States|USA,US,United States of America,America
CAN|124|Canada
MEX|484|Mexico`,
  'caribbean-central': `
CUB|192|Cuba
PAN|591|Panama
CRI|188|Costa Rica
NIC|558|Nicaragua
HND|340|Honduras
GTM|320|Guatemala
JAM|388|Jamaica
HTI|332|Haiti
DOM|214|Dominican Republic
BLZ|084|Belize
SLV|222|El Salvador
BHS|044|Bahamas
TTO|780|Trinidad and Tobago|Trinidad
BRB|052|Barbados
LCA|662|Saint Lucia
GRD|308|Grenada
VCT|670|Saint Vincent and the Grenadines|Saint Vincent
DMA|212|Dominica
ATG|028|Antigua and Barbuda|Antigua
KNA|659|Saint Kitts and Nevis|Saint Kitts`,
  oceania: `
AUS|036|Australia
NZL|554|New Zealand
PNG|598|Papua New Guinea|PNG
FJI|242|Fiji
SLB|090|Solomon Islands
VUT|548|Vanuatu
WSM|882|Samoa
TON|776|Tonga
KIR|296|Kiribati
FSM|583|Micronesia|Federated States of Micronesia
MHL|584|Marshall Islands
PLW|585|Palau
NRU|520|Nauru
TUV|798|Tuvalu`,
}

export const PLACES: Place[] = REGIONS.flatMap(({ id: region }) =>
  SOURCE[region].trim().split('\n').map((row) => {
    const [id = '', numeric = '', name = '', aliases = ''] = row.split('|')
    return { id, numeric, name, region, aliases: aliases ? aliases.split(',') : [] }
  }),
)

const BY_ID = new Map(PLACES.map((p) => [p.id, p]))

export function getPlace(id: string): Place {
  const place = BY_ID.get(id)
  if (!place) throw new Error(`Unknown place: ${id}`)
  return place
}

export const isPlaceId = (id: string) => BY_ID.has(id)
