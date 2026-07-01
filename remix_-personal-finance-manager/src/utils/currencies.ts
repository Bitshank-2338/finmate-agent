export interface CurrencyInfo {
  code: string;
  name: string;
  symbol: string;
  country: string;
  usdToLocal: number; // How many Local Currency units for 1 USD. (e.g., 1 USD = 83.5 INR)
}

// Comprehensive registry of official currencies representing almost every country/territory in the world
export const WORLD_CURRENCIES: CurrencyInfo[] = [
  { code: 'USD', name: 'United States Dollar', symbol: '$', country: 'United States', usdToLocal: 1.0 },
  { code: 'EUR', name: 'Euro', symbol: '€', country: 'Eurozone (Germany, France, Italy, Spain, etc.)', usdToLocal: 0.92 },
  { code: 'GBP', name: 'British Pound Sterling', symbol: '£', country: 'United Kingdom', usdToLocal: 0.79 },
  { code: 'JPY', name: 'Japanese Yen', symbol: '¥', country: 'Japan', usdToLocal: 158.50 },
  { code: 'CAD', name: 'Canadian Dollar', symbol: 'C$', country: 'Canada', usdToLocal: 1.37 },
  { code: 'AUD', name: 'Australian Dollar', symbol: 'A$', country: 'Australia', usdToLocal: 1.50 },
  { code: 'CHF', name: 'Swiss Franc', symbol: 'CHF', country: 'Switzerland', usdToLocal: 0.89 },
  { code: 'CNY', name: 'Chinese Yuan Renminbi', symbol: '¥', country: 'China', usdToLocal: 7.26 },
  { code: 'INR', name: 'Indian Rupee', symbol: '₹', country: 'India', usdToLocal: 83.50 },
  { code: 'SGD', name: 'Singapore Dollar', symbol: 'S$', country: 'Singapore', usdToLocal: 1.35 },
  { code: 'HKD', name: 'Hong Kong Dollar', symbol: 'HK$', country: 'Hong Kong', usdToLocal: 7.81 },
  { code: 'NZD', name: 'New Zealand Dollar', symbol: 'NZ$', country: 'New Zealand', usdToLocal: 1.63 },
  { code: 'KRW', name: 'South Korean Won', symbol: '₩', country: 'South Korea', usdToLocal: 1385.0 },
  { code: 'BRL', name: 'Brazilian Real', symbol: 'R$', country: 'Brazil', usdToLocal: 5.45 },
  { code: 'RUB', name: 'Russian Ruble', symbol: '₽', country: 'Russia', usdToLocal: 87.50 },
  { code: 'ZAR', name: 'South African Rand', symbol: 'R', country: 'South Africa', usdToLocal: 18.20 },
  { code: 'MXN', name: 'Mexican Peso', symbol: 'Mex$', country: 'Mexico', usdToLocal: 18.30 },
  { code: 'TRY', name: 'Turkish Lira', symbol: '₺', country: 'Turkey', usdToLocal: 32.80 },
  { code: 'SAR', name: 'Saudi Riyal', symbol: 'SR', country: 'Saudi Arabia', usdToLocal: 3.75 },
  { code: 'AED', name: 'United Arab Emirates Dirham', symbol: 'AED', country: 'United Arab Emirates', usdToLocal: 3.67 },
  { code: 'ILS', name: 'Israeli New Shekel', symbol: '₪', country: 'Israel', usdToLocal: 3.72 },
  { code: 'SEK', name: 'Swedish Krona', symbol: 'kr', country: 'Sweden', usdToLocal: 10.50 },
  { code: 'NOK', name: 'Norwegian Krone', symbol: 'kr', country: 'Norway', usdToLocal: 10.60 },
  { code: 'DKK', name: 'Danish Krone', symbol: 'kr', country: 'Denmark', usdToLocal: 6.95 },
  { code: 'PLN', name: 'Polish Zloty', symbol: 'zł', country: 'Poland', usdToLocal: 4.02 },
  { code: 'THB', name: 'Thai Baht', symbol: '฿', country: 'Thailand', usdToLocal: 36.70 },
  { code: 'IDR', name: 'Indonesian Rupiah', symbol: 'Rp', country: 'Indonesia', usdToLocal: 16450.0 },
  { code: 'MYR', name: 'Malaysian Ringgit', symbol: 'RM', country: 'Malaysia', usdToLocal: 4.71 },
  { code: 'PHP', name: 'Philippine Peso', symbol: '₱', country: 'Philippines', usdToLocal: 58.80 },
  { code: 'VND', name: 'Vietnamese Dong', symbol: '₫', country: 'Vietnam', usdToLocal: 25450.0 },
  { code: 'TWD', name: 'New Taiwan Dollar', symbol: 'NT$', country: 'Taiwan', usdToLocal: 32.40 },
  { code: 'ARS', name: 'Argentine Peso', symbol: '$', country: 'Argentina', usdToLocal: 905.0 },
  { code: 'COP', name: 'Colombian Peso', symbol: 'Col$', country: 'Colombia', usdToLocal: 4150.0 },
  { code: 'CLP', name: 'Chilean Peso', symbol: 'CLP$', country: 'Chile', usdToLocal: 935.0 },
  { code: 'PEN', name: 'Peruvian Sol', symbol: 'S/.', country: 'Peru', usdToLocal: 3.80 },
  { code: 'EGP', name: 'Egyptian Pound', symbol: 'E£', country: 'Egypt', usdToLocal: 48.10 },
  { code: 'NGN', name: 'Nigerian Naira', symbol: '₦', country: 'Nigeria', usdToLocal: 1510.0 },
  { code: 'KES', name: 'Kenyan Shilling', symbol: 'KSh', country: 'Kenya', usdToLocal: 129.0 },
  { code: 'GHS', name: 'Ghanaian Cedi', symbol: 'GH₵', country: 'Ghana', usdToLocal: 15.10 },
  { code: 'MAD', name: 'Moroccan Dirham', symbol: 'DH', country: 'Morocco', usdToLocal: 9.95 },
  { code: 'DZD', name: 'Algerian Dinar', symbol: 'DA', country: 'Algeria', usdToLocal: 134.50 },
  { code: 'TND', name: 'Tunisian Dinar', symbol: 'DT', country: 'Tunisia', usdToLocal: 3.12 },
  { code: 'PKR', name: 'Pakistani Rupee', symbol: '₨', country: 'Pakistan', usdToLocal: 278.50 },
  { code: 'BDT', name: 'Bangladeshi Taka', symbol: '৳', country: 'Bangladesh', usdToLocal: 117.50 },
  { code: 'LKR', name: 'Sri Lankan Rupee', symbol: 'Rs', country: 'Sri Lanka', usdToLocal: 305.0 },
  { code: 'QAR', name: 'Qatari Riyal', symbol: 'QR', country: 'Qatar', usdToLocal: 3.64 },
  { code: 'KWD', name: 'Kuwaiti Dinar', symbol: 'KD', country: 'Kuwait', usdToLocal: 0.31 },
  { code: 'OMR', name: 'Omani Rial', symbol: 'RO', country: 'Oman', usdToLocal: 0.38 },
  { code: 'BHD', name: 'Bahraini Dinar', symbol: 'BD', country: 'Bahrain', usdToLocal: 0.38 },
  { code: 'JOD', name: 'Jordanian Dinar', symbol: 'JD', country: 'Jordan', usdToLocal: 0.71 },
  { code: 'HUF', name: 'Hungarian Forint', symbol: 'Ft', country: 'Hungary', usdToLocal: 371.50 },
  { code: 'CZK', name: 'Czech Koruna', symbol: 'Kč', country: 'Czech Republic', usdToLocal: 23.30 },
  { code: 'RON', name: 'Romanian Leu', symbol: 'lei', country: 'Romania', usdToLocal: 4.60 },
  { code: 'BGN', name: 'Bulgarian Lev', symbol: 'лв', country: 'Bulgaria', usdToLocal: 1.80 },
  { code: 'ISK', name: 'Icelandic Krona', symbol: 'kr', country: 'Iceland', usdToLocal: 139.0 },
  { code: 'HRK', name: 'Croatian Kuna', symbol: 'kn', country: 'Croatia', usdToLocal: 7.03 },
  { code: 'RSD', name: 'Serbian Dinar', symbol: 'дин.', country: 'Serbia', usdToLocal: 108.20 },
  { code: 'UAH', name: 'Ukrainian Hryvnia', symbol: '₴', country: 'Ukraine', usdToLocal: 40.60 },
  { code: 'GEL', name: 'Georgian Lari', symbol: '₾', country: 'Georgia', usdToLocal: 2.80 },
  { code: 'AMD', name: 'Armenian Dram', symbol: '֏', country: 'Armenia', usdToLocal: 388.0 },
  { code: 'AZN', name: 'Azerbaijani Manat', symbol: '₼', country: 'Azerbaijan', usdToLocal: 1.70 },
  { code: 'KZT', name: 'Kazakhstani Tenge', symbol: '₸', country: 'Kazakhstan', usdToLocal: 462.0 },
  { code: 'UZS', name: 'Uzbekistani Som', symbol: 'soʻm', country: 'Uzbekistan', usdToLocal: 12600.0 },
  { code: 'TMT', name: 'Turkmenistani Manat', symbol: 'T', country: 'Turkmenistan', usdToLocal: 3.50 },
  { code: 'TJS', name: 'Tajikistani Somoni', symbol: 'SM', country: 'Tajikistan', usdToLocal: 10.70 },
  { code: 'KGS', name: 'Kyrgyzstani Som', symbol: 'сом', country: 'Kyrgyzstan', usdToLocal: 87.20 },
  { code: 'AFN', name: 'Afghan Afghani', symbol: '؋', country: 'Afghanistan', usdToLocal: 70.50 },
  { code: 'NPR', name: 'Nepalese Rupee', symbol: 'रू', country: 'Nepal', usdToLocal: 133.60 },
  { code: 'BTN', name: 'Bhutanese Ngultrum', symbol: 'Nu.', country: 'Bhutan', usdToLocal: 83.50 },
  { code: 'MVR', name: 'Maldivian Rufiyaa', symbol: 'Rf', country: 'Maldives', usdToLocal: 15.40 },
  { code: 'MMK', name: 'Myanmar Kyat', symbol: 'K', country: 'Myanmar', usdToLocal: 2100.0 },
  { code: 'KHR', name: 'Cambodian Riel', symbol: '៛', country: 'Cambodia', usdToLocal: 4120.0 },
  { code: 'LAK', name: 'Lao Kip', symbol: '₭', country: 'Laos', usdToLocal: 21900.0 },
  { code: 'MNT', name: 'Mongolian Tugrik', symbol: '₮', country: 'Mongolia', usdToLocal: 3450.0 },
  { code: 'IQD', name: 'Iraqi Dinar', symbol: 'د.ع', country: 'Iraq', usdToLocal: 1310.0 },
  { code: 'IRR', name: 'Iranian Rial', symbol: '﷼', country: 'Iran', usdToLocal: 42000.0 },
  { code: 'SYP', name: 'Syrian Pound', symbol: '£S', country: 'Syria', usdToLocal: 13000.0 },
  { code: 'YER', name: 'Yemeni Rial', symbol: '﷼', country: 'Yemen', usdToLocal: 250.0 },
  { code: 'LBP', name: 'Lebanese Pound', symbol: 'ل.ل', country: 'Lebanon', usdToLocal: 89500.0 },
  { code: 'KPW', name: 'North Korean Won', symbol: '₩', country: 'North Korea', usdToLocal: 900.0 },
  { code: 'UYU', name: 'Uruguayan Peso', symbol: '$U', country: 'Uruguay', usdToLocal: 39.20 },
  { code: 'PYG', name: 'Paraguayan Guarani', symbol: '₲', country: 'Paraguay', usdToLocal: 7550.0 },
  { code: 'BOB', name: 'Bolivian Boliviano', symbol: 'Bs', country: 'Bolivia', usdToLocal: 6.91 },
  { code: 'VEF', name: 'Venezuelan Bolívar', symbol: 'Bs.S', country: 'Venezuela', usdToLocal: 36.40 },
  { code: 'ECU', name: 'Ecuadorian USD', symbol: '$', country: 'Ecuador', usdToLocal: 1.0 },
  { code: 'HTG', name: 'Haitian Gourde', symbol: 'G', country: 'Haiti', usdToLocal: 132.0 },
  { code: 'DOP', name: 'Dominican Peso', symbol: 'RD$', country: 'Dominican Republic', usdToLocal: 59.20 },
  { code: 'CUP', name: 'Cuban Peso', symbol: '$', country: 'Cuba', usdToLocal: 24.00 },
  { code: 'CRC', name: 'Costa Rican Colón', symbol: '₡', country: 'Costa Rica', usdToLocal: 525.00 },
  { code: 'PAB', name: 'Panamanian Balboa', symbol: 'B/.', country: 'Panama', usdToLocal: 1.0 },
  { code: 'NIO', name: 'Nicaraguan Córdoba', symbol: 'C$', country: 'Nicaragua', usdToLocal: 36.80 },
  { code: 'HNL', name: 'Honduran Lempira', symbol: 'L', country: 'Honduras', usdToLocal: 24.70 },
  { code: 'GTQ', name: 'Guatemalan Quetzal', symbol: 'Q', country: 'Guatemala', usdToLocal: 7.78 },
  { code: 'BZD', name: 'Belize Dollar', symbol: 'BZ$', country: 'Belize', usdToLocal: 2.0 },
  { code: 'JMD', name: 'Jamaican Dollar', symbol: 'J$', country: 'Jamaica', usdToLocal: 156.0 },
  { code: 'TTD', name: 'Trinidad and Tobago Dollar', symbol: 'TT$', country: 'Trinidad and Tobago', usdToLocal: 6.78 },
  { code: 'BBD', name: 'Barbados Dollar', symbol: 'Bds$', country: 'Barbados', usdToLocal: 2.0 },
  { code: 'BSD', name: 'Bahamian Dollar', symbol: 'B$', country: 'Bahamas', usdToLocal: 1.0 },
  { code: 'KYD', name: 'Cayman Islands Dollar', symbol: '$', country: 'Cayman Islands', usdToLocal: 0.83 },
  { code: 'ANG', name: 'Netherlands Antillean Guilder', symbol: 'ƒ', country: 'Curacao & Sint Maarten', usdToLocal: 1.79 },
  { code: 'SRD', name: 'Surinamese Dollar', symbol: '$', country: 'Suriname', usdToLocal: 31.50 },
  { code: 'GYD', name: 'Guyanese Dollar', symbol: '$', country: 'Guyana', usdToLocal: 209.0 },
  { code: 'FJD', name: 'Fijian Dollar', symbol: 'FJ$', country: 'Fiji', usdToLocal: 2.24 },
  { code: 'PGK', name: 'Papua New Guinean Kina', symbol: 'K', country: 'Papua New Guinea', usdToLocal: 3.88 },
  { code: 'SBD', name: 'Solomon Islands Dollar', symbol: 'SI$', country: 'Solomon Islands', usdToLocal: 8.50 },
  { code: 'VUV', name: 'Vanuatu Vatu', symbol: 'VT', country: 'Vanuatu', usdToLocal: 120.0 },
  { code: 'TOP', name: 'Tongan Paʻanga', symbol: 'T$', country: 'Tonga', usdToLocal: 2.36 },
  { code: 'WST', name: 'Samoan Tālā', symbol: 'WS$', country: 'Samoa', usdToLocal: 2.75 },
  { code: 'XPF', name: 'CFP Franc', symbol: '₣', country: 'French Polynesia, New Caledonia', usdToLocal: 110.0 },
  { code: 'UGX', name: 'Ugandan Shilling', symbol: 'USh', country: 'Uganda', usdToLocal: 3730.0 },
  { code: 'TZS', name: 'Tanzanian Shilling', symbol: 'TSh', country: 'Tanzania', usdToLocal: 2620.0 },
  { code: 'RWF', name: 'Rwandan Franc', symbol: 'FRw', country: 'Rwanda', usdToLocal: 1315.0 },
  { code: 'ETB', name: 'Ethiopian Birr', symbol: 'Br', country: 'Ethiopia', usdToLocal: 57.50 },
  { code: 'SDG', name: 'Sudanese Pound', symbol: 'SDG', country: 'Sudan', usdToLocal: 601.0 },
  { code: 'SSP', name: 'South Sudanese Pound', symbol: 'SSP', country: 'South Sudan', usdToLocal: 130.0 },
  { code: 'LYD', name: 'Libyan Dinar', symbol: 'LD', country: 'Libya', usdToLocal: 4.85 },
  { code: 'SLL', name: 'Sierra Leonean Leone', symbol: 'Le', country: 'Sierra Leone', usdToLocal: 22400.0 },
  { code: 'LRD', name: 'Liberian Dollar', symbol: 'L$', country: 'Liberia', usdToLocal: 194.0 },
  { code: 'GMD', name: 'Gambian Dalasi', symbol: 'D', country: 'Gambia', usdToLocal: 68.50 },
  { code: 'GNF', name: 'Guinean Franc', symbol: 'FG', country: 'Guinea', usdToLocal: 8600.0 },
  { code: 'AOA', name: 'Angolan Kwanza', symbol: 'Kz', country: 'Angola', usdToLocal: 855.0 },
  { code: 'MZN', name: 'Mozambican Metical', symbol: 'MT', country: 'Mozambique', usdToLocal: 63.90 },
  { code: 'ZMW', name: 'Zambian Kwacha', symbol: 'ZK', country: 'Zambia', usdToLocal: 25.50 },
  { code: 'MWK', name: 'Malawian Kwacha', symbol: 'MK', country: 'Malawi', usdToLocal: 1730.0 },
  { code: 'BWP', name: 'Botswana Pula', symbol: 'P', country: 'Botswana', usdToLocal: 13.60 },
  { code: 'SZL', name: 'Swazi Lilangeni', symbol: 'L', country: 'Eswatini', usdToLocal: 18.20 },
  { code: 'LSL', name: 'Lesotho Loti', symbol: 'L', country: 'Lesotho', usdToLocal: 18.20 },
  { code: 'NAD', name: 'Namibian Dollar', symbol: 'N$', country: 'Namibia', usdToLocal: 18.20 },
  { code: 'MGA', name: 'Malagasy Ariary', symbol: 'Ar', country: 'Madagascar', usdToLocal: 4520.0 },
  { code: 'MUR', name: 'Mauritian Rupee', symbol: 'Rs', country: 'Mauritius', usdToLocal: 46.80 },
  { code: 'SCR', name: 'Seychellois Rupee', symbol: 'SR', country: 'Seychelles', usdToLocal: 13.50 },
  { code: 'CVE', name: 'Cape Verdean Escudo', symbol: '$', country: 'Cape Verde', usdToLocal: 102.0 },
  { code: 'STD', name: 'São Tomé and Príncipe Dobra', symbol: 'Db', country: 'Sao Tome and Principe', usdToLocal: 22.50 },
  { code: 'DJF', name: 'Djiboutian Franc', symbol: 'Fdj', country: 'Djibouti', usdToLocal: 178.0 },
  { code: 'ERN', name: 'Eritrean Nakfa', symbol: 'Nkf', country: 'Eritrea', usdToLocal: 15.0 },
  { code: 'SOS', name: 'Somali Shilling', symbol: 'Sh.So.', country: 'Somalia', usdToLocal: 571.0 },
  { code: 'BIF', name: 'Burundian Franc', symbol: 'FBu', country: 'Burundi', usdToLocal: 2870.0 },
  { code: 'CDF', name: 'Congolese Franc', symbol: 'FC', country: 'DR Congo', usdToLocal: 2810.0 },
  { code: 'KMF', name: 'Comorian Franc', symbol: 'CF', country: 'Comoros', usdToLocal: 452.0 },
  { code: 'XOF', name: 'West African CFA Franc', symbol: 'CFA', country: 'Senegal, Ivory Coast, Mali, etc.', usdToLocal: 605.0 },
  { code: 'XAF', name: 'Central African CFA Franc', symbol: 'FCFA', country: 'Cameroon, Gabon, Congo, etc.', usdToLocal: 605.0 },
  { code: 'ZWG', name: 'Zimbabwe Gold', symbol: 'ZiG', country: 'Zimbabwe', usdToLocal: 13.50 }
];

// Helper to format currency values based on code
export function formatCurrencyValue(amount: number, code: string): string {
  const currencyInfo = WORLD_CURRENCIES.find(c => c.code === code) || WORLD_CURRENCIES[0];
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      currencyDisplay: 'symbol'
    }).format(amount);
  } catch (e) {
    // Fallback if the browser doesn't fully support the code
    return `${currencyInfo.symbol}${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${code}`;
  }
}

// Convert any amount from one currency to another using USD as pivot
export function convertCurrency(amount: number, fromCode: string, toCode: string): number {
  if (fromCode === toCode) return amount;
  const fromInfo = WORLD_CURRENCIES.find(c => c.code === fromCode) || WORLD_CURRENCIES[0];
  const toInfo = WORLD_CURRENCIES.find(c => c.code === toCode) || WORLD_CURRENCIES[0];
  
  // Convert fromCode to USD
  const usdAmount = amount / fromInfo.usdToLocal;
  // Convert USD to toCode
  return usdAmount * toInfo.usdToLocal;
}
