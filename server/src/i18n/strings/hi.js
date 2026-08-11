// हिन्दी — Hindi translations of the prose the SERVER composes. Mirrors the
// key structure of strings/en.js exactly; anything missing falls back to
// English via t()'s ladder in ../index.js.
//
// Register matches packages/shared/src/i18n/locales/hi.js: everyday Hindi in
// the voice of Flipkart / Paytm / PhonePe, आप forms throughout, loanwords that
// people actually say kept as loanwords in Devanagari (ऑर्डर, कार्ट, स्टॉक,
// डिलीवरी, पैक साइज़).
//
// Notes on choices that are load-bearing rather than stylistic:
//   • Errors are read by someone who is already stuck, so every one of them
//     says what went wrong AND what to do — "कार्ट में मात्रा घटाएँ", not a
//     bare "स्टॉक अपर्याप्त". No officialese: कीमत not मूल्य, हाल not स्थिति.
//   • errors.order.statusLabel.* are glued INTO sentences ("यह ऑर्डर पहले ही
//     {status} है"), so they are inflected as participles (डिलीवर हो चुका)
//     rather than reusing the client's standalone badge labels (डिलीवर हो
//     गया), which would be ungrammatical in that frame.
//   • fairPrice.* are whole sentences, never fragments. English can glue
//     clauses; Hindi puts the verb last, so each signal is written as a
//     complete sentence with the placeholders moved to where Hindi word order
//     needs them. The bulk signal is worded neutrally ("माँगी गई मात्रा"), not
//     addressed to "you" — the same reasoning text is shown to the buyer who
//     proposed the offer AND to the farmer reviewing it.
//   • File type names (JPEG, PNG…), env var names (CLIENT_ORIGIN), JSON and
//     API key stay in Latin — they are literal identifiers, not words.

export const hi = {
  common: {
    untitled: "बिना नाम",
  },
  messages: {
    category: {
      starterAllExist: "शुरुआती सेट की सभी कैटेगरी पहले से मौजूद हैं।",
    },
  },
  errors: {
    http: {
      noRoute: "{method} {path} के लिए कोई रूट नहीं है",
    },
    server: {
      internal: "हमारी तरफ़ से कुछ गड़बड़ हो गई। कृपया फिर कोशिश करें।",
    },
    validation: {
      invalidFields: "कुछ जानकारी सही नहीं भरी गई है।",
      invalidValue: "“{value}” सही {field} नहीं है।",
    },
    duplicate: {
      field: "यह {field} पहले से रजिस्टर्ड है।",
      record: "यह जानकारी पहले से मौजूद है।",
    },
    upload: {
      fileTooLarge: "यह फ़ाइल बहुत बड़ी है — एक फ़ोटो ज़्यादा से ज़्यादा {limit}MB की हो सकती है।",
      tooManyFiles: "आप ज़्यादा से ज़्यादा {max} फ़ोटो अपलोड कर सकते हैं।",
      failed: "अपलोड नहीं हो पाया: {reason}",
    },
    cors: {
      originNotAllowed: "{reason}। इसे server/.env की CLIENT_ORIGIN में जोड़ें।",
    },
    auth: {
      missingToken: "आप लॉग इन नहीं हैं।",
      invalidToken: "आपका सेशन ख़त्म हो गया — कृपया दोबारा लॉग इन करें।",
      forbidden: "आपको यह करने की इजाज़त नहीं है।",
      invalidPhone: "10 अंकों का सही भारतीय मोबाइल नंबर डालें",
      invalidRole: "अकाउंट या तो किसान का हो सकता है या खरीदार का",
      nameRequired: "कृपया अपना नाम डालें",
      phoneTaken: "इस मोबाइल नंबर से पहले से एक अकाउंट बना हुआ है",
      noAccountForPhone: "इस मोबाइल नंबर से अभी कोई अकाउंट नहीं बना है",
      emailPasswordRequired: "ईमेल और पासवर्ड, दोनों डालें",
      invalidCredentials: "ईमेल या पासवर्ड ग़लत है",
      userNotFound: "यह अकाउंट अब मौजूद नहीं है",
      invalidEmail: "सही ईमेल पता डालें",
      emailTaken: "यह ईमेल पता पहले से इस्तेमाल में है",
    },
    product: {
      notFound: "प्रोडक्ट नहीं मिला",
      variantMissing: "यह पैक साइज़ अब उपलब्ध नहीं है",
      imageType: "“{name}” एक {type} फ़ाइल है। फ़ोटो JPEG, PNG, WebP, GIF या AVIF में ही होनी चाहिए।",
      unknownFileType: "अनजान",
      variantsJson: "पैक साइज़ सही JSON में होने चाहिए",
      variantsArray: "पैक साइज़ एक सूची के रूप में होने चाहिए",
      variantsRequired: "कम से कम एक पैक साइज़ जोड़ें, उसकी कीमत और स्टॉक के साथ",
      tooManyVariants: "एक लिस्टिंग में ज़्यादा से ज़्यादा {max} पैक साइज़ हो सकते हैं",
      variantLabelRequired: "पैक साइज़ {index}: लेबल लिखना ज़रूरी है (जैसे “1 kg”)",
      duplicateVariantLabel: "दो पैक साइज़ का लेबल एक ही है — “{label}” — हर एक अलग होना चाहिए",
      variantPriceInvalid: "पैक साइज़ {index} (“{label}”): कीमत 0 से ज़्यादा होनी चाहिए",
      variantStockInvalid: "पैक साइज़ {index} (“{label}”): स्टॉक 0 या उससे ज़्यादा, पूरी संख्या में होना चाहिए",
      variantMrpInvalid: "पैक साइज़ {index} (“{label}”): पहले वाली कीमत, बेचने की कीमत से ज़्यादा होनी चाहिए — या खाली छोड़ दें",
      categoryRequired: "कोई कैटेगरी चुनें",
      categoryMissing: "यह कैटेगरी अब मौजूद नहीं है — कोई दूसरी चुनें",
      categoryInactive: "“{name}” में अब नई लिस्टिंग नहीं जोड़ी जा सकतीं",
      villageRequired: "गाँव / कस्बा लिखना ज़रूरी है",
      districtRequired: "ज़िला लिखना ज़रूरी है",
      stateRequired: "राज्य चुनना ज़रूरी है",
      harvestDateRequired: "कटाई की सही तारीख डालना ज़रूरी है",
      harvestDateFuture: "कटाई की तारीख आने वाले दिनों की नहीं हो सकती",
      irrigationInvalid: "सिंचाई का तरीका इनमें से एक होना चाहिए: {options}",
      fertilizerInvalid: "डाली गई खाद इनमें से एक होनी चाहिए: {options}",
      pesticideInvalid: "कीटनाशक की जानकारी इनमें से एक होनी चाहिए: {options}",
      certificationInvalid: "सर्टिफिकेट इनमें से एक होना चाहिए: {options}",
      shelfLifeInvalid: "कितने दिन चलेगा — यह पूरी संख्या में, दिनों में लिखें",
      titleDescriptionRequired: "प्रोडक्ट का नाम और जानकारी, दोनों ज़रूरी हैं",
      tooManyImages: "एक लिस्टिंग में ज़्यादा से ज़्यादा {max} फ़ोटो लग सकती हैं",
      tooManyImagesExisting: "एक लिस्टिंग में ज़्यादा से ज़्यादा {max} फ़ोटो लग सकती हैं — इसमें पहले से {current} लगी हैं।",
      invalidStatus: "हाल इनमें से एक होना चाहिए: {options}",
    },
    cart: {
      productIdRequired: "कोई प्रोडक्ट चुनना ज़रूरी है",
      invalidQuantity: "मात्रा कम से कम 1 और पूरी संख्या में होनी चाहिए",
      ownListing: "आप अपनी ही लिस्टिंग नहीं खरीद सकते",
      noVariants: "इस लिस्टिंग में कोई पैक साइज़ उपलब्ध नहीं है",
      itemNotInCart: "यह सामान आपके कार्ट में नहीं है",
      variantOutOfStock: "“{title}” ({label}) का स्टॉक ख़त्म हो गया है।",
      variantLimited: "“{title}” के सिर्फ़ {available} × {label} ही बचे हैं।",
      variantLimitedInCart: "“{title}” के सिर्फ़ {available} × {label} ही बचे हैं — और {inCart} पहले से आपके कार्ट में हैं।",
    },
    coupon: {
      codeRequired: "कूपन कोड डालें",
      notFoundCode: "यह कूपन कोड मौजूद नहीं है",
      inactiveCode: "यह कूपन अभी सक्रिय नहीं है",
      expiredCode: "इस कूपन की समय सीमा समाप्त हो चुकी है",
      exhaustedCode: "यह कूपन पूरी तरह से इस्तेमाल हो चुका है",
      belowMinimum: "इस कूपन के लिए कम से कम {minOrderValue} का ऑर्डर ज़रूरी है — इसे इस्तेमाल करने के लिए {shortfall} और जोड़ें।",
      noDiscount: "इस कूपन से इस ऑर्डर पर कोई छूट नहीं मिलेगी",
      notFound: "कूपन नहीं मिला",
      codeTaken: "“{code}” कोड वाला कूपन पहले से मौजूद है",
      codeFormat: "कोड 3-20 अक्षरों का होना चाहिए — सिर्फ़ अक्षर, अंक, हाइफ़न या अंडरस्कोर",
      typeInvalid: "प्रकार इनमें से एक होना चाहिए: {options}",
      valueRequired: "एक मान डालना ज़रूरी है",
      valuePositive: "मान 0 से बड़ी संख्या होनी चाहिए",
      percentTooHigh: "प्रतिशत वाला कूपन 90% से ज़्यादा छूट नहीं दे सकता",
      minOrderInvalid: "न्यूनतम ऑर्डर मूल्य 0 या उससे ज़्यादा होना चाहिए",
      maxDiscountInvalid: "अधिकतम छूट 0 से बड़ी होनी चाहिए, या खाली छोड़ दें",
      usageLimitInvalid: "इस्तेमाल की सीमा 1 या उससे ज़्यादा की पूरी संख्या होनी चाहिए, या खाली छोड़ दें",
      expiryInvalid: "यह समाप्ति तिथि सही नहीं है",
    },
    order: {
      deliveryAddressRequired: "डिलीवरी का पता डालना ज़रूरी है",
      cartEmpty: "आपका कार्ट खाली है",
      unavailableUnlisted: "एक सामान, जो अब लिस्ट में नहीं है",
      unavailableRejected: "“{title}” (अब उपलब्ध नहीं)",
      unavailableVariantRemoved: "“{title}” (वह पैक साइज़ हटा दिया गया)",
      insufficientStock: "“{title}” के सिर्फ़ {available} × {label} बचे हैं — कार्ट में मात्रा घटाएँ।",
      nothingOrderable: "अभी आपके कार्ट में से कुछ भी ऑर्डर नहीं हो सकता: {items}।",
      noPurchasableItems: "आपके कार्ट में ऐसा कुछ नहीं है जो अभी ऑर्डर किया जा सके",
      justSoldOut: "“{title}” ({label}) अभी-अभी बिक गया — कृपया अपना कार्ट दोबारा खोलें।",
      invalidStatus: "हाल इनमें से एक होना चाहिए: {options}",
      notFound: "ऑर्डर नहीं मिला",
      alreadyTerminal: "यह ऑर्डर पहले ही {status} है, अब इसमें बदलाव नहीं हो सकता।",
      invalidTransition: "ऑर्डर को “{from}” से सीधे “{to}” नहीं किया जा सकता।",
      alreadyUpdated: "यह ऑर्डर पहले ही अपडेट हो चुका है — इसका मौजूदा हाल देखने के लिए पेज दोबारा खोलें।",
      statusLabel: {
        pending: "इंतज़ार में",
        accepted: "स्वीकार हो चुका",
        packed: "पैक हो चुका",
        out_for_delivery: "रास्ते में",
        delivered: "डिलीवर हो चुका",
        rejected: "रद्द हो चुका",
      },
    },
    offer: {
      fieldsRequired: "प्रोडक्ट, ऑफर की कीमत, मात्रा और डिलीवरी का पता — चारों ज़रूरी हैं",
      invalidQuantity: "मात्रा कम से कम 1 होनी चाहिए",
      invalidPrice: "आपके ऑफर की कीमत 0 से ज़्यादा होनी चाहिए",
      ownListing: "आप अपनी ही लिस्टिंग पर ऑफर नहीं भेज सकते",
      insufficientStock: "सिर्फ़ {available} × {label} ही बचे हैं",
      invalidStatus: "ऑफर को सिर्फ़ स्वीकार या मना किया जा सकता है",
      notFound: "ऑफर नहीं मिला",
      alreadyResolved: "इस ऑफर पर पहले ही फ़ैसला हो चुका है",
      productUnlisted: "“{title}” अब लिस्ट में नहीं है",
      variantRemoved: "“{title}” का “{label}” पैक साइज़ अब मौजूद नहीं है।",
      notEnoughToAccept: "“{title}” के सिर्फ़ {available} × {label} बचे हैं — यह ऑफर स्वीकार करने के लिए इतने काफ़ी नहीं हैं।",
      soldOutOnAccept: "“{title}” अभी-अभी बिक गया — यह ऑफर स्वीकार करने लायक स्टॉक नहीं बचा।",
    },
    review: {
      fieldsRequired: "प्रोडक्ट, ऑर्डर और रेटिंग — तीनों ज़रूरी हैं",
      invalidRating: "रेटिंग 1 से 5 के बीच होनी चाहिए",
      notDelivered: "आप सिर्फ़ उन्हीं प्रोडक्ट का रिव्यू दे सकते हैं जो आपके डिलीवर हो चुके ऑर्डर में थे",
      notInOrder: "यह प्रोडक्ट इस ऑर्डर में नहीं था",
      duplicate: "इस ऑर्डर के लिए आप इस प्रोडक्ट का रिव्यू पहले ही दे चुके हैं",
      notFound: "रिव्यू नहीं मिला",
    },
    address: {
      labelRequired: "पते का नाम लिखना ज़रूरी है",
      line1Required: "पते की लाइन 1 लिखना ज़रूरी है",
      cityRequired: "शहर लिखना ज़रूरी है",
      stateRequired: "राज्य चुनना ज़रूरी है",
      invalidPincode: "6 अंकों का सही पिन कोड डालें",
      notFound: "पता नहीं मिला",
    },
    category: {
      nameRequired: "नाम लिखना ज़रूरी है",
      nameInvalid: "नाम में कम से कम एक अक्षर या अंक होना चाहिए",
      imageType: "कैटेगरी की फ़ोटो JPEG, PNG, WebP, GIF, AVIF या SVG फ़ाइल होनी चाहिए।",
      duplicateNamed: "“{name}” नाम की कैटेगरी पहले से मौजूद है।",
      duplicate: "इस नाम की कैटेगरी पहले से मौजूद है।",
      notFound: "कैटेगरी नहीं मिली",
      inUse_one: "“{name}” अब भी {count} लिस्टिंग में इस्तेमाल हो रही है। इसे डिलीट करने के बजाय छिपा दें — तब खरीदारों और विक्रेताओं को यह नहीं दिखेगी और वह लिस्टिंग भी नहीं टूटेगी।",
      inUse_other: "“{name}” अब भी {count} लिस्टिंग में इस्तेमाल हो रही है। इसे डिलीट करने के बजाय छिपा दें — तब खरीदारों और विक्रेताओं को यह नहीं दिखेगी और वे लिस्टिंग भी नहीं टूटेंगी।",
    },
    banner: {
      imageRequired: "बैनर की फ़ोटो लगाना ज़रूरी है",
      imageType: "बैनर की फ़ोटो JPEG, PNG, WebP, GIF या AVIF फ़ाइल होनी चाहिए।",
      productMissing: "यह प्रोडक्ट अब मौजूद नहीं है — कोई दूसरा चुनें",
      notFound: "बैनर नहीं मिला",
    },
    admin: {
      farmerNotFound: "किसान नहीं मिला",
    },
    document: {
      fileRequired: "फ़ाइल चुनना ज़रूरी है",
      titleTextRequired: "शीर्षक और लेख, दोनों लिखना ज़रूरी है",
      titleRequired: "शीर्षक लिखना ज़रूरी है",
      notFound: "दस्तावेज़ नहीं मिला",
      fileNotFound: "फ़ाइल नहीं मिली",
    },
    chat: {
      conversationNotFound: "बातचीत नहीं मिली",
      titleRequired: "नाम लिखना ज़रूरी है",
      contentRequired: "कुछ लिखना ज़रूरी है",
      streamFailed: "सहायक वह जवाब पूरा नहीं कर पाया। कृपया फिर कोशिश करें।",
    },
  },
  fairPrice: {
    suggestion: "सुझाई गई सही कीमत: {price} प्रति {unit}।",
    noComparables: "अभी इतनी मिलती-जुलती लिस्टिंग नहीं हैं कि कीमत में बदलाव सुझाया जा सके — इसलिए {price} प्रति {unit} की लिस्ट कीमत को ही सही कीमत माना गया है।",
    signal: {
      categoryAverage: "{category} के {count} मिलते-जुलते पैक साइज़ का औसत भाव {price} है।",
      farmerAverage: "इसी किसान के {category} के {count} दूसरे पैक साइज़ का अपना औसत भाव {price} है।",
      bulk: "माँगी गई {quantity} × {unit} की मात्रा उस पैक साइज़ के मौजूदा {stock} स्टॉक का {percent}% है — इतनी बड़ी खरीद थोक ऑर्डर मानी जाती है, जिस पर थोड़ी छूट बनती है।",
    },
  },
  assistant: {
    noResults: "“{question}” के बारे में खेती के नॉलेज बेस में मुझे कुछ नहीं मिला। फ़सल की देखभाल, खाद, सिंचाई, कीड़ों से बचाव, कटाई के सही समय या रखरखाव के बारे में पूछकर देखें।",
    intro: "**{question}** के बारे में मुझे यह मिला:",
    sourcesOutro: "स्रोत ऊपर दिए गए हैं — पूरी जानकारी के लिए उन्हें देखें।",
  },
}
