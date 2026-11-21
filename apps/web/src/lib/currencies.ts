// Sarvix's full currency list: flags, symbols, and names.
// Generated from world-countries dataset with curated popular currencies on top.
// No "@/" imports: currency.check.ts runs it under plain ts-node.

import { formatAmount } from "./display";
import { currentDisplay } from "./displayState";

export type CurrencyInfo = {
  code: string;
  name: string;
  symbol: string;
  flag: string;
};

export const POPULAR_CURRENCIES = ["USD","INR","EUR","GBP","CAD","AUD","JPY","CHF","CNY","SGD","NZD","AED","SAR"] as const;

export const ALL_CURRENCIES: CurrencyInfo[] = [
  {
    "code": "USD",
    "name": "United States dollar",
    "symbol": "$",
    "flag": "🇺🇸"
  },
  {
    "code": "INR",
    "name": "Indian rupee",
    "symbol": "₹",
    "flag": "🇮🇳"
  },
  {
    "code": "EUR",
    "name": "Euro",
    "symbol": "€",
    "flag": "🇪🇺"
  },
  {
    "code": "GBP",
    "name": "Pound sterling",
    "symbol": "£",
    "flag": "🇬🇧"
  },
  {
    "code": "CAD",
    "name": "Canadian dollar",
    "symbol": "$",
    "flag": "🇨🇦"
  },
  {
    "code": "AUD",
    "name": "Australian dollar",
    "symbol": "$",
    "flag": "🇦🇺"
  },
  {
    "code": "JPY",
    "name": "Japanese yen",
    "symbol": "¥",
    "flag": "🇯🇵"
  },
  {
    "code": "CHF",
    "name": "Swiss franc",
    "symbol": "Fr.",
    "flag": "🇨🇭"
  },
  {
    "code": "CNY",
    "name": "Chinese yuan",
    "symbol": "¥",
    "flag": "🇨🇳"
  },
  {
    "code": "SGD",
    "name": "Singapore dollar",
    "symbol": "$",
    "flag": "🇸🇬"
  },
  {
    "code": "NZD",
    "name": "New Zealand dollar",
    "symbol": "$",
    "flag": "🇳🇿"
  },
  {
    "code": "AED",
    "name": "United Arab Emirates dirham",
    "symbol": "د.إ",
    "flag": "🇦🇪"
  },
  {
    "code": "SAR",
    "name": "Saudi riyal",
    "symbol": "ر.س",
    "flag": "🇸🇦"
  },
  {
    "code": "AFN",
    "name": "Afghan afghani",
    "symbol": "؋",
    "flag": "🇦🇫"
  },
  {
    "code": "ALL",
    "name": "Albanian lek",
    "symbol": "L",
    "flag": "🇦🇱"
  },
  {
    "code": "AMD",
    "name": "Armenian dram",
    "symbol": "֏",
    "flag": "🇦🇲"
  },
  {
    "code": "ANG",
    "name": "Netherlands Antillean guilder",
    "symbol": "ƒ",
    "flag": "🇨🇼"
  },
  {
    "code": "AOA",
    "name": "Angolan kwanza",
    "symbol": "Kz",
    "flag": "🇦🇴"
  },
  {
    "code": "ARS",
    "name": "Argentine peso",
    "symbol": "$",
    "flag": "🇦🇷"
  },
  {
    "code": "AWG",
    "name": "Aruban florin",
    "symbol": "ƒ",
    "flag": "🇦🇼"
  },
  {
    "code": "AZN",
    "name": "Azerbaijani manat",
    "symbol": "₼",
    "flag": "🇦🇿"
  },
  {
    "code": "BAM",
    "name": "Bosnia and Herzegovina convertible mark",
    "symbol": "KM",
    "flag": "🇧🇦"
  },
  {
    "code": "BBD",
    "name": "Barbadian dollar",
    "symbol": "$",
    "flag": "🇧🇧"
  },
  {
    "code": "BDT",
    "name": "Bangladeshi taka",
    "symbol": "৳",
    "flag": "🇧🇩"
  },
  {
    "code": "BGN",
    "name": "Bulgarian lev",
    "symbol": "лв",
    "flag": "🇧🇬"
  },
  {
    "code": "BHD",
    "name": "Bahraini dinar",
    "symbol": ".د.ب",
    "flag": "🇧🇭"
  },
  {
    "code": "BIF",
    "name": "Burundian franc",
    "symbol": "Fr",
    "flag": "🇧🇮"
  },
  {
    "code": "BMD",
    "name": "Bermudian dollar",
    "symbol": "$",
    "flag": "🇧🇲"
  },
  {
    "code": "BND",
    "name": "Brunei dollar",
    "symbol": "$",
    "flag": "🇧🇳"
  },
  {
    "code": "BOB",
    "name": "Bolivian boliviano",
    "symbol": "Bs.",
    "flag": "🇧🇴"
  },
  {
    "code": "BRL",
    "name": "Brazilian real",
    "symbol": "R$",
    "flag": "🇧🇷"
  },
  {
    "code": "BSD",
    "name": "Bahamian dollar",
    "symbol": "$",
    "flag": "🇧🇸"
  },
  {
    "code": "BTN",
    "name": "Bhutanese ngultrum",
    "symbol": "Nu.",
    "flag": "🇧🇹"
  },
  {
    "code": "BWP",
    "name": "Botswana pula",
    "symbol": "P",
    "flag": "🇧🇼"
  },
  {
    "code": "BYN",
    "name": "Belarusian ruble",
    "symbol": "Br",
    "flag": "🇧🇾"
  },
  {
    "code": "BZD",
    "name": "Belize dollar",
    "symbol": "$",
    "flag": "🇧🇿"
  },
  {
    "code": "CDF",
    "name": "Congolese franc",
    "symbol": "FC",
    "flag": "🇨🇩"
  },
  {
    "code": "CKD",
    "name": "Cook Islands dollar",
    "symbol": "$",
    "flag": "🇨🇰"
  },
  {
    "code": "CLP",
    "name": "Chilean peso",
    "symbol": "$",
    "flag": "🇨🇱"
  },
  {
    "code": "COP",
    "name": "Colombian peso",
    "symbol": "$",
    "flag": "🇨🇴"
  },
  {
    "code": "CRC",
    "name": "Costa Rican colón",
    "symbol": "₡",
    "flag": "🇨🇷"
  },
  {
    "code": "CUC",
    "name": "Cuban convertible peso",
    "symbol": "$",
    "flag": "🇨🇺"
  },
  {
    "code": "CUP",
    "name": "Cuban peso",
    "symbol": "$",
    "flag": "🇨🇺"
  },
  {
    "code": "CVE",
    "name": "Cape Verdean escudo",
    "symbol": "Esc",
    "flag": "🇨🇻"
  },
  {
    "code": "CZK",
    "name": "Czech koruna",
    "symbol": "Kč",
    "flag": "🇨🇿"
  },
  {
    "code": "DJF",
    "name": "Djiboutian franc",
    "symbol": "Fr",
    "flag": "🇩🇯"
  },
  {
    "code": "DKK",
    "name": "Danish krone",
    "symbol": "kr",
    "flag": "🇩🇰"
  },
  {
    "code": "DOP",
    "name": "Dominican peso",
    "symbol": "$",
    "flag": "🇩🇴"
  },
  {
    "code": "DZD",
    "name": "Algerian dinar",
    "symbol": "د.ج",
    "flag": "🇩🇿"
  },
  {
    "code": "EGP",
    "name": "Egyptian pound",
    "symbol": "£",
    "flag": "🇪🇬"
  },
  {
    "code": "ERN",
    "name": "Eritrean nakfa",
    "symbol": "Nfk",
    "flag": "🇪🇷"
  },
  {
    "code": "ETB",
    "name": "Ethiopian birr",
    "symbol": "Br",
    "flag": "🇪🇹"
  },
  {
    "code": "FJD",
    "name": "Fijian dollar",
    "symbol": "$",
    "flag": "🇫🇯"
  },
  {
    "code": "FKP",
    "name": "Falkland Islands pound",
    "symbol": "£",
    "flag": "🇫🇰"
  },
  {
    "code": "FOK",
    "name": "Faroese króna",
    "symbol": "kr",
    "flag": "🇫🇴"
  },
  {
    "code": "GEL",
    "name": "lari",
    "symbol": "₾",
    "flag": "🇬🇪"
  },
  {
    "code": "GGP",
    "name": "Guernsey pound",
    "symbol": "£",
    "flag": "🇬🇬"
  },
  {
    "code": "GHS",
    "name": "Ghanaian cedi",
    "symbol": "₵",
    "flag": "🇬🇭"
  },
  {
    "code": "GIP",
    "name": "Gibraltar pound",
    "symbol": "£",
    "flag": "🇬🇮"
  },
  {
    "code": "GMD",
    "name": "dalasi",
    "symbol": "D",
    "flag": "🇬🇲"
  },
  {
    "code": "GNF",
    "name": "Guinean franc",
    "symbol": "Fr",
    "flag": "🇬🇳"
  },
  {
    "code": "GTQ",
    "name": "Guatemalan quetzal",
    "symbol": "Q",
    "flag": "🇬🇹"
  },
  {
    "code": "GYD",
    "name": "Guyanese dollar",
    "symbol": "$",
    "flag": "🇬🇾"
  },
  {
    "code": "HKD",
    "name": "Hong Kong dollar",
    "symbol": "$",
    "flag": "🇭🇰"
  },
  {
    "code": "HNL",
    "name": "Honduran lempira",
    "symbol": "L",
    "flag": "🇭🇳"
  },
  {
    "code": "HTG",
    "name": "Haitian gourde",
    "symbol": "G",
    "flag": "🇭🇹"
  },
  {
    "code": "HUF",
    "name": "Hungarian forint",
    "symbol": "Ft",
    "flag": "🇭🇺"
  },
  {
    "code": "IDR",
    "name": "Indonesian rupiah",
    "symbol": "Rp",
    "flag": "🇮🇩"
  },
  {
    "code": "ILS",
    "name": "Israeli new shekel",
    "symbol": "₪",
    "flag": "🇮🇱"
  },
  {
    "code": "IMP",
    "name": "Manx pound",
    "symbol": "£",
    "flag": "🇮🇲"
  },
  {
    "code": "IQD",
    "name": "Iraqi dinar",
    "symbol": "ع.د",
    "flag": "🇮🇶"
  },
  {
    "code": "IRR",
    "name": "Iranian rial",
    "symbol": "﷼",
    "flag": "🇮🇷"
  },
  {
    "code": "ISK",
    "name": "Icelandic króna",
    "symbol": "kr",
    "flag": "🇮🇸"
  },
  {
    "code": "JEP",
    "name": "Jersey pound",
    "symbol": "£",
    "flag": "🇯🇪"
  },
  {
    "code": "JMD",
    "name": "Jamaican dollar",
    "symbol": "$",
    "flag": "🇯🇲"
  },
  {
    "code": "JOD",
    "name": "Jordanian dinar",
    "symbol": "د.ا",
    "flag": "🇯🇴"
  },
  {
    "code": "KES",
    "name": "Kenyan shilling",
    "symbol": "Sh",
    "flag": "🇰🇪"
  },
  {
    "code": "KGS",
    "name": "Kyrgyzstani som",
    "symbol": "с",
    "flag": "🇰🇬"
  },
  {
    "code": "KHR",
    "name": "Cambodian riel",
    "symbol": "៛",
    "flag": "🇰🇭"
  },
  {
    "code": "KID",
    "name": "Kiribati dollar",
    "symbol": "$",
    "flag": "🇰🇮"
  },
  {
    "code": "KMF",
    "name": "Comorian franc",
    "symbol": "Fr",
    "flag": "🇰🇲"
  },
  {
    "code": "KPW",
    "name": "North Korean won",
    "symbol": "₩",
    "flag": "🇰🇵"
  },
  {
    "code": "KRW",
    "name": "South Korean won",
    "symbol": "₩",
    "flag": "🇰🇷"
  },
  {
    "code": "KWD",
    "name": "Kuwaiti dinar",
    "symbol": "د.ك",
    "flag": "🇰🇼"
  },
  {
    "code": "KYD",
    "name": "Cayman Islands dollar",
    "symbol": "$",
    "flag": "🇰🇾"
  },
  {
    "code": "KZT",
    "name": "Kazakhstani tenge",
    "symbol": "₸",
    "flag": "🇰🇿"
  },
  {
    "code": "LAK",
    "name": "Lao kip",
    "symbol": "₭",
    "flag": "🇱🇦"
  },
  {
    "code": "LBP",
    "name": "Lebanese pound",
    "symbol": "ل.ل",
    "flag": "🇱🇧"
  },
  {
    "code": "LKR",
    "name": "Sri Lankan rupee",
    "symbol": "Rs  රු",
    "flag": "🇱🇰"
  },
  {
    "code": "LRD",
    "name": "Liberian dollar",
    "symbol": "$",
    "flag": "🇱🇷"
  },
  {
    "code": "LSL",
    "name": "Lesotho loti",
    "symbol": "L",
    "flag": "🇱🇸"
  },
  {
    "code": "LYD",
    "name": "Libyan dinar",
    "symbol": "ل.د",
    "flag": "🇱🇾"
  },
  {
    "code": "MAD",
    "name": "Moroccan dirham",
    "symbol": "DH",
    "flag": "🇪🇭"
  },
  {
    "code": "MDL",
    "name": "Moldovan leu",
    "symbol": "L",
    "flag": "🇲🇩"
  },
  {
    "code": "MGA",
    "name": "Malagasy ariary",
    "symbol": "Ar",
    "flag": "🇲🇬"
  },
  {
    "code": "MKD",
    "name": "denar",
    "symbol": "den",
    "flag": "🇲🇰"
  },
  {
    "code": "MMK",
    "name": "Burmese kyat",
    "symbol": "Ks",
    "flag": "🇲🇲"
  },
  {
    "code": "MNT",
    "name": "Mongolian tögrög",
    "symbol": "₮",
    "flag": "🇲🇳"
  },
  {
    "code": "MOP",
    "name": "Macanese pataca",
    "symbol": "P",
    "flag": "🇲🇴"
  },
  {
    "code": "MRU",
    "name": "Mauritanian ouguiya",
    "symbol": "UM",
    "flag": "🇪🇭"
  },
  {
    "code": "MUR",
    "name": "Mauritian rupee",
    "symbol": "₨",
    "flag": "🇲🇺"
  },
  {
    "code": "MVR",
    "name": "Maldivian rufiyaa",
    "symbol": ".ރ",
    "flag": "🇲🇻"
  },
  {
    "code": "MWK",
    "name": "Malawian kwacha",
    "symbol": "MK",
    "flag": "🇲🇼"
  },
  {
    "code": "MXN",
    "name": "Mexican peso",
    "symbol": "$",
    "flag": "🇲🇽"
  },
  {
    "code": "MYR",
    "name": "Malaysian ringgit",
    "symbol": "RM",
    "flag": "🇲🇾"
  },
  {
    "code": "MZN",
    "name": "Mozambican metical",
    "symbol": "MT",
    "flag": "🇲🇿"
  },
  {
    "code": "NAD",
    "name": "Namibian dollar",
    "symbol": "$",
    "flag": "🇳🇦"
  },
  {
    "code": "NGN",
    "name": "Nigerian naira",
    "symbol": "₦",
    "flag": "🇳🇬"
  },
  {
    "code": "NIO",
    "name": "Nicaraguan córdoba",
    "symbol": "C$",
    "flag": "🇳🇮"
  },
  {
    "code": "NOK",
    "name": "Norwegian krone",
    "symbol": "kr",
    "flag": "🇳🇴"
  },
  {
    "code": "NPR",
    "name": "Nepalese rupee",
    "symbol": "₨",
    "flag": "🇳🇵"
  },
  {
    "code": "OMR",
    "name": "Omani rial",
    "symbol": "ر.ع.",
    "flag": "🇴🇲"
  },
  {
    "code": "PAB",
    "name": "Panamanian balboa",
    "symbol": "B/.",
    "flag": "🇵🇦"
  },
  {
    "code": "PEN",
    "name": "Peruvian sol",
    "symbol": "S/.",
    "flag": "🇵🇪"
  },
  {
    "code": "PGK",
    "name": "Papua New Guinean kina",
    "symbol": "K",
    "flag": "🇵🇬"
  },
  {
    "code": "PHP",
    "name": "Philippine peso",
    "symbol": "₱",
    "flag": "🇵🇭"
  },
  {
    "code": "PKR",
    "name": "Pakistani rupee",
    "symbol": "₨",
    "flag": "🇵🇰"
  },
  {
    "code": "PLN",
    "name": "Polish złoty",
    "symbol": "zł",
    "flag": "🇵🇱"
  },
  {
    "code": "PYG",
    "name": "Paraguayan guaraní",
    "symbol": "₲",
    "flag": "🇵🇾"
  },
  {
    "code": "QAR",
    "name": "Qatari riyal",
    "symbol": "ر.ق",
    "flag": "🇶🇦"
  },
  {
    "code": "RON",
    "name": "Romanian leu",
    "symbol": "lei",
    "flag": "🇷🇴"
  },
  {
    "code": "RSD",
    "name": "Serbian dinar",
    "symbol": "дин.",
    "flag": "🇷🇸"
  },
  {
    "code": "RUB",
    "name": "Russian ruble",
    "symbol": "₽",
    "flag": "🇷🇺"
  },
  {
    "code": "RWF",
    "name": "Rwandan franc",
    "symbol": "Fr",
    "flag": "🇷🇼"
  },
  {
    "code": "SBD",
    "name": "Solomon Islands dollar",
    "symbol": "$",
    "flag": "🇸🇧"
  },
  {
    "code": "SCR",
    "name": "Seychellois rupee",
    "symbol": "₨",
    "flag": "🇸🇨"
  },
  {
    "code": "SDG",
    "name": "Sudanese pound",
    "symbol": "PT",
    "flag": "🇸🇩"
  },
  {
    "code": "SEK",
    "name": "Swedish krona",
    "symbol": "kr",
    "flag": "🇸🇪"
  },
  {
    "code": "SHP",
    "name": "Saint Helena pound",
    "symbol": "£",
    "flag": "🇸🇭"
  },
  {
    "code": "SLL",
    "name": "Sierra Leonean leone",
    "symbol": "Le",
    "flag": "🇸🇱"
  },
  {
    "code": "SOS",
    "name": "Somali shilling",
    "symbol": "Sh",
    "flag": "🇸🇴"
  },
  {
    "code": "SRD",
    "name": "Surinamese dollar",
    "symbol": "$",
    "flag": "🇸🇷"
  },
  {
    "code": "SSP",
    "name": "South Sudanese pound",
    "symbol": "£",
    "flag": "🇸🇸"
  },
  {
    "code": "STN",
    "name": "São Tomé and Príncipe dobra",
    "symbol": "Db",
    "flag": "🇸🇹"
  },
  {
    "code": "SYP",
    "name": "Syrian pound",
    "symbol": "£",
    "flag": "🇸🇾"
  },
  {
    "code": "SZL",
    "name": "Swazi lilangeni",
    "symbol": "L",
    "flag": "🇸🇿"
  },
  {
    "code": "THB",
    "name": "Thai baht",
    "symbol": "฿",
    "flag": "🇹🇭"
  },
  {
    "code": "TJS",
    "name": "Tajikistani somoni",
    "symbol": "ЅМ",
    "flag": "🇹🇯"
  },
  {
    "code": "TMT",
    "name": "Turkmenistan manat",
    "symbol": "m",
    "flag": "🇹🇲"
  },
  {
    "code": "TND",
    "name": "Tunisian dinar",
    "symbol": "د.ت",
    "flag": "🇹🇳"
  },
  {
    "code": "TOP",
    "name": "Tongan paʻanga",
    "symbol": "T$",
    "flag": "🇹🇴"
  },
  {
    "code": "TRY",
    "name": "Turkish lira",
    "symbol": "₺",
    "flag": "🇹🇷"
  },
  {
    "code": "TTD",
    "name": "Trinidad and Tobago dollar",
    "symbol": "$",
    "flag": "🇹🇹"
  },
  {
    "code": "TVD",
    "name": "Tuvaluan dollar",
    "symbol": "$",
    "flag": "🇹🇻"
  },
  {
    "code": "TWD",
    "name": "New Taiwan dollar",
    "symbol": "$",
    "flag": "🇹🇼"
  },
  {
    "code": "TZS",
    "name": "Tanzanian shilling",
    "symbol": "Sh",
    "flag": "🇹🇿"
  },
  {
    "code": "UAH",
    "name": "Ukrainian hryvnia",
    "symbol": "₴",
    "flag": "🇺🇦"
  },
  {
    "code": "UGX",
    "name": "Ugandan shilling",
    "symbol": "Sh",
    "flag": "🇺🇬"
  },
  {
    "code": "UYU",
    "name": "Uruguayan peso",
    "symbol": "$",
    "flag": "🇺🇾"
  },
  {
    "code": "UZS",
    "name": "Uzbekistani soʻm",
    "symbol": "so'm",
    "flag": "🇺🇿"
  },
  {
    "code": "VES",
    "name": "Venezuelan bolívar soberano",
    "symbol": "Bs.S.",
    "flag": "🇻🇪"
  },
  {
    "code": "VND",
    "name": "Vietnamese đồng",
    "symbol": "₫",
    "flag": "🇻🇳"
  },
  {
    "code": "VUV",
    "name": "Vanuatu vatu",
    "symbol": "Vt",
    "flag": "🇻🇺"
  },
  {
    "code": "WST",
    "name": "Samoan tālā",
    "symbol": "T",
    "flag": "🇼🇸"
  },
  {
    "code": "XAF",
    "name": "Central African CFA franc",
    "symbol": "Fr",
    "flag": "🇨🇫"
  },
  {
    "code": "XCD",
    "name": "Eastern Caribbean dollar",
    "symbol": "$",
    "flag": "🇦🇮"
  },
  {
    "code": "XOF",
    "name": "West African CFA franc",
    "symbol": "Fr",
    "flag": "🇧🇯"
  },
  {
    "code": "XPF",
    "name": "CFP franc",
    "symbol": "₣",
    "flag": "🇳🇨"
  },
  {
    "code": "YER",
    "name": "Yemeni rial",
    "symbol": "﷼",
    "flag": "🇾🇪"
  },
  {
    "code": "ZAR",
    "name": "South African rand",
    "symbol": "R",
    "flag": "🇿🇦"
  },
  {
    "code": "ZMW",
    "name": "Zambian kwacha",
    "symbol": "ZK",
    "flag": "🇿🇲"
  },
  {
    "code": "ZWB",
    "name": "Zimbabwean bonds",
    "symbol": "$",
    "flag": "🇿🇼"
  }
];

export const CURRENCY_MAP: Record<string, CurrencyInfo> = Object.fromEntries(
  ALL_CURRENCIES.map((c) => [c.code, c])
);

export const CURRENCY_DICT: Record<string, CurrencyInfo> = CURRENCY_MAP;

export function getCurrency(code: string): CurrencyInfo | undefined {
  return CURRENCY_MAP[code.toUpperCase()];
}

export function getCurrencySymbol(code: string): string {
  return CURRENCY_MAP[code.toUpperCase()]?.symbol ?? code;
}

export function formatCurrency(
  amount: number,
  currencyCode: string = "USD",
  opts: { short?: boolean; decimals?: number } = {}
): string {
  const code = (currencyCode || "USD").toUpperCase();
  const symbol = getCurrencySymbol(code);
  const display = currentDisplay();
  const prefs = opts.short ? { ...display, shortNumbers: true } : display;
  try {
    return formatAmount(amount, symbol, prefs, {
      currency: code,
      decimals: opts.decimals ?? (code === "JPY" || code === "KRW" ? 0 : 2),
      short: opts.short,
    });
  } catch {
    const decimals = opts.decimals ?? (code === "JPY" || code === "KRW" ? 0 : 2);
    const formatted = Math.abs(amount).toLocaleString("en-US", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const sign = amount < 0 ? "-" : "";
    return `${sign}${symbol}${formatted}`;
  }
}
