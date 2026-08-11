// Mirrors the enums in server/src/models/Product.js. These stay hardcoded on
// purpose: they're closed vocabularies the UI renders labels and icons for, not
// user-extensible data.
//
// These arrays are VALUES, not copy — they're what gets sent to and validated
// by the server, so they stay English at rest in every language. Their on-screen
// labels are translated at render time by useEnumLabel() — see
// packages/shared/src/i18n/enums.js for the namespaces and how a value is
// slugged into a locale key. Adding a member here means adding its four
// translations there.
//
// Categories deliberately are NOT here any more — they became an admin-managed
// collection, so read them with useCategories() instead. See useCategories.js.
export const IRRIGATION_METHODS = ["Drip", "Flood/Furrow", "Sprinkler", "Rain-fed"]
export const FERTILIZER_TYPES = ["Organic/Compost", "Synthetic", "Mixed", "None"]
export const PESTICIDE_STATUSES = ["Pesticide-free", "Organic-approved", "Conventional"]
export const CERTIFICATIONS = ["None", "Organic (NPOP)", "Organic (PGS-India)", "GlobalGAP", "FPO / FPC"]

// Kept in sync with MAX_VARIANTS / MAX_IMAGES in server/src/models/Product.js —
// the server enforces both, these just let the form stop the user earlier with
// a better message than a rejected request.
export const MAX_VARIANTS = 6
export const MAX_IMAGES = 6

// For the buyer address book's State field — a dropdown avoids the
// inconsistent free-text casing/abbreviations a plain input invites.
export const INDIAN_STATES = [
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chhattisgarh",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
  "Delhi",
  "Jammu and Kashmir",
  "Ladakh",
  "Puducherry",
  "Chandigarh",
]
