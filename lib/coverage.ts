// Coverage page lists, from Figma "Syka Website Pages (Copy)", node 8803:9388 (Dec 2026).
// Only the Coverage page uses them. Home, Business and the globe keep `supportedCountries` in lib/countries.ts.
// Figma errors fixed here: Canada was listed twice, and Hong Kong was in both lists (it stays On-request).

export type CoverageCountry = {
  /** ISO 3166-1 alpha-2, or "EU" for the European Union entry. */
  code: string;
  name: string;
  currency: string;
};

/** Local payout rails available today, in Figma order. */
export const liveRails: CoverageCountry[] = [
  { code: "AR", name: "Argentina", currency: "Argentine Peso" },
  { code: "GH", name: "Ghana", currency: "Ghanaian Cedi" },
  { code: "DJ", name: "Djibouti", currency: "Djiboutian Franc" },
  { code: "BR", name: "Brazil", currency: "Brazilian Real" },
  { code: "CL", name: "Chile", currency: "Chilean Peso" },
  { code: "EU", name: "European Union", currency: "Euro" },
  { code: "PE", name: "Peru", currency: "Peruvian Sol" },
  { code: "CA", name: "Canada", currency: "Canadian Dollar" },
  { code: "NG", name: "Nigeria", currency: "Nigerian Naira" },
  { code: "MX", name: "Mexico", currency: "Mexican Peso" },
  { code: "GB", name: "United Kingdom", currency: "Pound Sterling" },
  { code: "ID", name: "Indonesia", currency: "Indonesian Rupiah" },
  { code: "CN", name: "China", currency: "Chinese Yuan" },
  { code: "TH", name: "Thailand", currency: "Thai Baht" },
  { code: "US", name: "United States", currency: "US Dollar" },
  { code: "TR", name: "Türkiye", currency: "Turkish Lira" },
  { code: "VN", name: "Vietnam", currency: "Vietnamese Dong" },
  { code: "PH", name: "Philippines", currency: "Philippine Peso" },
  { code: "GG", name: "Guernsey", currency: "Guernsey Pound" },
  { code: "BO", name: "Bolivia", currency: "Bolivian Boliviano" },
  { code: "CR", name: "Costa Rica", currency: "Costa Rican Colón" },
  { code: "DO", name: "Dominican Republic", currency: "Dominican Peso" },
  { code: "EC", name: "Ecuador", currency: "US Dollar" },
  { code: "SV", name: "El Salvador", currency: "US Dollar" },
  { code: "GT", name: "Guatemala", currency: "Guatemalan Quetzal" },
  { code: "HN", name: "Honduras", currency: "Honduran Lempira" },
  { code: "PY", name: "Paraguay", currency: "Paraguayan Guaraní" },
  { code: "UY", name: "Uruguay", currency: "Uruguayan Peso" },
  { code: "AD", name: "Andorra", currency: "Euro" },
  { code: "AT", name: "Austria", currency: "Euro" },
  { code: "BE", name: "Belgium", currency: "Euro" },
  { code: "BG", name: "Bulgaria", currency: "Euro" },
  { code: "HR", name: "Croatia", currency: "Euro" },
  { code: "CZ", name: "Czech Republic", currency: "Czech Koruna" },
  { code: "DK", name: "Denmark", currency: "Danish Krone" },
  { code: "EE", name: "Estonia", currency: "Euro" },
  { code: "FI", name: "Finland", currency: "Euro" },
  { code: "FR", name: "France", currency: "Euro" },
  { code: "GE", name: "Georgia", currency: "Georgian Lari" },
  { code: "DE", name: "Germany", currency: "Euro" },
  { code: "GR", name: "Greece", currency: "Euro" },
  { code: "HU", name: "Hungary", currency: "Hungarian Forint" },
  { code: "IS", name: "Iceland", currency: "Icelandic Króna" },
  { code: "IE", name: "Ireland", currency: "Euro" },
  { code: "IT", name: "Italy", currency: "Euro" },
  { code: "LV", name: "Latvia", currency: "Euro" },
  { code: "LI", name: "Liechtenstein", currency: "Swiss Franc" },
  { code: "LT", name: "Lithuania", currency: "Euro" },
  { code: "LU", name: "Luxembourg", currency: "Euro" },
  { code: "MT", name: "Malta", currency: "Euro" },
  { code: "MD", name: "Moldova", currency: "Moldovan Leu" },
  { code: "NL", name: "Netherlands", currency: "Euro" },
  { code: "NO", name: "Norway", currency: "Norwegian Krone" },
  { code: "PL", name: "Poland", currency: "Polish Złoty" },
  { code: "PT", name: "Portugal", currency: "Euro" },
  { code: "RO", name: "Romania", currency: "Romanian Leu" },
  { code: "SM", name: "San Marino", currency: "Euro" },
  { code: "RS", name: "Serbia", currency: "Serbian Dinar" },
  { code: "SK", name: "Slovakia", currency: "Euro" },
  { code: "SI", name: "Slovenia", currency: "Euro" },
  { code: "ES", name: "Spain", currency: "Euro" },
  { code: "SE", name: "Sweden", currency: "Swedish Krona" },
  { code: "CH", name: "Switzerland", currency: "Swiss Franc" },
  { code: "AU", name: "Australia", currency: "Australian Dollar" },
  { code: "BD", name: "Bangladesh", currency: "Bangladeshi Taka" },
  { code: "KH", name: "Cambodia", currency: "Cambodian Riel" },
  { code: "JP", name: "Japan", currency: "Japanese Yen" },
  { code: "MY", name: "Malaysia", currency: "Malaysian Ringgit" },
  { code: "MN", name: "Mongolia", currency: "Mongolian Tögrög" },
  { code: "MM", name: "Myanmar", currency: "Myanmar Kyat" },
  { code: "NP", name: "Nepal", currency: "Nepalese Rupee" },
  { code: "PK", name: "Pakistan", currency: "Pakistani Rupee" },
  { code: "KR", name: "Republic of Korea", currency: "South Korean Won" },
  { code: "SG", name: "Singapore", currency: "Singapore Dollar" },
  { code: "EG", name: "Egypt", currency: "Egyptian Pound" },
  { code: "IL", name: "Israel", currency: "Israeli New Shekel" },
  { code: "JO", name: "Jordan", currency: "Jordanian Dinar" },
  { code: "MA", name: "Morocco", currency: "Moroccan Dirham" },
  { code: "QA", name: "Qatar", currency: "Qatari Riyal" },
  { code: "SA", name: "Saudi Arabia", currency: "Saudi Riyal" },
  { code: "TN", name: "Tunisia", currency: "Tunisian Dinar" },
  { code: "AE", name: "United Arab Emirates", currency: "UAE Dirham" },
];

/** Corridors supported for partners with a forecast. */
export const onRequest: CoverageCountry[] = [
  { code: "IN", name: "India", currency: "Indian Rupee" },
  { code: "HK", name: "Hong Kong", currency: "Hong Kong Dollar" },
];

/** Flag exported from the Figma list at 2x (92px square, shown at 46px). */
export const coverageFlag = (code: string) => `/coverage/flags/${code.toLowerCase()}.png`;
