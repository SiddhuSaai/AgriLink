// English — the SOURCE locale for prose the SERVER composes.
//
// Distinct from packages/shared/src/i18n/locales/en.js, which holds the
// client's UI chrome. A string belongs HERE when the server is the only thing
// that knows the numbers in it: a validation error naming the field that
// failed, a stock count, the Fair Price Negotiator's category average. Those
// cannot be pre-translated on the client because the client never sees the
// pieces separately from the sentence.
//
// Everything else belongs in the client bundle, where it costs no round trip.
//
// Reached via req.t(key, vars) inside a route handler (set by
// middleware/locale.js) or t(lang, key, vars) anywhere else. Same dotted-key
// convention and same English-fallback rule as the client engine, so a string
// can move between the two files without being rewritten.
//
// `npm run check-i18n` diffs ta/hi/te against this file.

export const en = {
  common: {
    untitled: "Untitled",
  },
  messages: {
    category: {
      starterAllExist: "All starter categories already exist.",
    },
  },
  // Everything that reaches a client as { error: "..." }. Keyed by resource so
  // the owning controller is obvious from the key alone.
  errors: {
    http: {
      noRoute: "No route for {method} {path}",
    },
    server: {
      internal: "Something went wrong on our end. Please try again.",
    },
    validation: {
      invalidFields: "Some fields are invalid.",
      invalidValue: "\"{value}\" isn't a valid {field}.",
    },
    duplicate: {
      field: "That {field} is already registered.",
      record: "That record already exists.",
    },
    upload: {
      fileTooLarge: "That file is too large — the limit is {limit}MB per image.",
      tooManyFiles: "You can upload at most {max} images.",
      failed: "Upload failed: {reason}",
    },
    cors: {
      originNotAllowed: "{reason}. Add it to CLIENT_ORIGIN in server/.env.",
    },
    auth: {
      missingToken: "You're not signed in.",
      invalidToken: "Your session has expired — please sign in again.",
      forbidden: "You don't have permission to do that.",
      invalidPhone: "Enter a valid 10-digit Indian mobile number",
      invalidRole: "Role must be either farmer or buyer",
      nameRequired: "Please enter your name",
      phoneTaken: "An account with that phone number already exists",
      noAccountForPhone: "There's no account with that phone number yet",
      emailPasswordRequired: "Enter both your email and password",
      invalidCredentials: "Incorrect email or password",
      userNotFound: "That account no longer exists",
      invalidEmail: "Enter a valid email address",
      emailTaken: "That email address is already in use",
    },
    product: {
      notFound: "Product not found",
      variantMissing: "That pack size is no longer available",
      imageType: "\"{name}\" is a {type} file. Images must be JPEG, PNG, WebP, GIF or AVIF.",
      unknownFileType: "unknown",
      variantsJson: "Pack sizes must be valid JSON",
      variantsArray: "Pack sizes must be a list",
      variantsRequired: "Add at least one pack size with a price and stock",
      tooManyVariants: "A listing can have at most {max} pack sizes",
      variantLabelRequired: "Pack size {index}: a label is required (e.g. \"1 kg\")",
      duplicateVariantLabel: "Two pack sizes are both called \"{label}\" — each must be distinct",
      variantPriceInvalid: "Pack size {index} (\"{label}\"): price must be greater than 0",
      variantStockInvalid: "Pack size {index} (\"{label}\"): stock must be a whole number of 0 or more",
      variantMrpInvalid: "Pack size {index} (\"{label}\"): the original price must be higher than the selling price, or left blank",
      categoryRequired: "Choose a category",
      categoryMissing: "That category no longer exists — pick another",
      categoryInactive: "\"{name}\" is no longer accepting new listings",
      villageRequired: "Village / town is required",
      districtRequired: "District is required",
      stateRequired: "State is required",
      harvestDateRequired: "A valid harvest date is required",
      harvestDateFuture: "The harvest date can't be in the future",
      irrigationInvalid: "Irrigation method must be one of {options}",
      fertilizerInvalid: "Fertilizer used must be one of {options}",
      pesticideInvalid: "Pesticide status must be one of {options}",
      certificationInvalid: "Certification must be one of {options}",
      shelfLifeInvalid: "Shelf life must be a whole number of days",
      titleDescriptionRequired: "A title and a description are required",
      tooManyImages: "A listing can have at most {max} photos",
      tooManyImagesExisting: "A listing can have at most {max} photos — this one already has {current}.",
      invalidStatus: "Status must be one of {options}",
    },
    cart: {
      productIdRequired: "A product is required",
      invalidQuantity: "Quantity must be a whole number of at least 1",
      ownListing: "You can't buy your own listing",
      noVariants: "This listing has no pack sizes available",
      itemNotInCart: "That item isn't in your cart",
      variantOutOfStock: "\"{title}\" ({label}) is out of stock.",
      variantLimited: "Only {available} × {label} of \"{title}\" available.",
      variantLimitedInCart: "Only {available} × {label} of \"{title}\" available — you already have {inCart} in your cart.",
    },
    coupon: {
      codeRequired: "Enter a coupon code",
      notFoundCode: "That coupon code doesn't exist",
      inactiveCode: "That coupon isn't active right now",
      expiredCode: "That coupon has expired",
      exhaustedCode: "That coupon has already been fully redeemed",
      belowMinimum: "This coupon needs a minimum order of {minOrderValue} — add {shortfall} more to use it.",
      noDiscount: "That coupon wouldn't discount this order",
      // Admin CRUD validation, not the buyer-facing apply flow above.
      notFound: "Coupon not found",
      codeTaken: "A coupon with the code \"{code}\" already exists",
      codeFormat: "Code must be 3-20 characters — letters, numbers, hyphens or underscores only",
      typeInvalid: "Type must be one of {options}",
      valueRequired: "A value is required",
      valuePositive: "Value must be a number greater than 0",
      percentTooHigh: "A percentage coupon can't discount more than 90%",
      minOrderInvalid: "Minimum order value must be 0 or more",
      maxDiscountInvalid: "Maximum discount must be greater than 0, or left blank",
      usageLimitInvalid: "Usage limit must be a whole number of 1 or more, or left blank",
      expiryInvalid: "That expiry date isn't valid",
    },
    order: {
      deliveryAddressRequired: "A delivery address is required",
      cartEmpty: "Your cart is empty",
      unavailableUnlisted: "an item that is no longer listed",
      unavailableRejected: "\"{title}\" (no longer available)",
      unavailableVariantRemoved: "\"{title}\" (that pack size was removed)",
      insufficientStock: "Only {available} × {label} of \"{title}\" left — reduce the quantity in your cart.",
      nothingOrderable: "Nothing in your cart can be ordered right now: {items}.",
      noPurchasableItems: "There's nothing in your cart that can be ordered",
      justSoldOut: "\"{title}\" ({label}) just sold out — please refresh your cart.",
      invalidStatus: "Status must be one of {options}",
      notFound: "Order not found",
      alreadyTerminal: "This order is already {status} and can't be changed.",
      invalidTransition: "Can't move an order from \"{from}\" to \"{to}\".",
      alreadyUpdated: "This order was already updated — refresh to see its current status.",
      statusLabel: {
        pending: "pending",
        accepted: "accepted",
        packed: "packed",
        out_for_delivery: "out for delivery",
        delivered: "delivered",
        rejected: "rejected",
      },
    },
    offer: {
      fieldsRequired: "A product, an offer price, a quantity and a delivery address are all required",
      invalidQuantity: "Quantity must be at least 1",
      invalidPrice: "Your offer price must be greater than 0",
      ownListing: "You can't make an offer on your own listing",
      insufficientStock: "Only {available} × {label} available",
      invalidStatus: "Status must be either accepted or rejected",
      notFound: "Offer not found",
      alreadyResolved: "This offer has already been resolved",
      productUnlisted: "\"{title}\" is no longer listed",
      variantRemoved: "The \"{label}\" pack size of \"{title}\" no longer exists.",
      notEnoughToAccept: "Only {available} × {label} of \"{title}\" left — not enough to accept this offer.",
      soldOutOnAccept: "\"{title}\" just sold out — not enough stock to accept this offer.",
    },
    review: {
      fieldsRequired: "A product, an order and a rating are all required",
      invalidRating: "Rating must be between 1 and 5",
      notDelivered: "You can only review products from your own delivered orders",
      notInOrder: "That product wasn't part of this order",
      duplicate: "You already reviewed this product for this order",
      notFound: "Review not found",
    },
    address: {
      labelRequired: "A label is required",
      line1Required: "Address line 1 is required",
      cityRequired: "City is required",
      stateRequired: "State is required",
      invalidPincode: "A valid 6-digit PIN code is required",
      notFound: "Address not found",
    },
    category: {
      nameRequired: "A name is required",
      nameInvalid: "The name must contain at least one letter or number",
      imageType: "The category image must be a JPEG, PNG, WebP, GIF, AVIF or SVG file.",
      duplicateNamed: "A category called \"{name}\" already exists.",
      duplicate: "A category with that name already exists.",
      notFound: "Category not found",
      inUse_one: "{count} listing still uses \"{name}\". Deactivate it instead to hide it from buyers and sellers without breaking that listing.",
      inUse_other: "{count} listings still use \"{name}\". Deactivate it instead to hide it from buyers and sellers without breaking those listings.",
    },
    banner: {
      imageRequired: "A banner image is required",
      imageType: "The banner image must be a JPEG, PNG, WebP, GIF or AVIF file.",
      productMissing: "That product no longer exists — pick another",
      notFound: "Banner not found",
    },
    admin: {
      farmerNotFound: "Farmer not found",
    },
    document: {
      fileRequired: "A file is required",
      titleTextRequired: "A title and some text are required",
      titleRequired: "A title is required",
      notFound: "Document not found",
      fileNotFound: "File not found",
    },
    chat: {
      conversationNotFound: "Conversation not found",
      titleRequired: "A title is required",
      contentRequired: "A message is required",
      streamFailed: "The assistant couldn't finish that answer. Please try again.",
    },
  },
  // The Fair Price Negotiator's reasoning. Each signal is a COMPLETE sentence
  // with placeholders, never a fragment to be glued to another — Tamil, Hindi
  // and Telugu put the verb in a different place, so a joined list of
  // translated clauses reads as nonsense. See lib/fairPrice.js.
  fairPrice: {
    suggestion: "Suggested fair price: {price} per {unit}.",
    noComparables: "Not enough comparable listings yet to suggest an adjustment — the listed price of {price} per {unit} is shown as the fair price.",
    signal: {
      categoryAverage: "The category average across {count} comparable {category} pack sizes is {price}.",
      farmerAverage: "This farmer's own average across {count} other {category} pack sizes is {price}.",
      bulk: "The requested {quantity} × {unit} is {percent}% of the {stock} currently in stock for that pack size — large enough to count as a bulk order, worth a modest discount.",
    },
  },
  // Prose the local answer composer emits (lib/llm.js). The retrieved
  // knowledge-base CONTENT stays in whatever language it was written in —
  // that is admin-curated text, not something to machine-translate.
  assistant: {
    noResults: "I couldn't find anything in the farming knowledge base for \"{question}\". Try asking about crop care, fertilizers, irrigation, pest control, harvest timing, or storage.",
    intro: "Here's what I found on **{question}**:",
    sourcesOutro: "Sources are cited above — check them for the full detail.",
  },
}
