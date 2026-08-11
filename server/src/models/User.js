import mongoose from "mongoose"

// India-only, fixed +91 country code: exactly 10 digits, first digit 6-9
// (the valid range for Indian mobile numbers).
export const PHONE_PATTERN = /^\+91[6-9]\d{9}$/

// Embedded, not a separate collection — an address only ever belongs to
// exactly one user and is never queried independently, so there's no
// relational reason to give it its own collection. Each subdocument still
// gets its own ObjectId (Mongoose default), which is all the address-book
// CRUD endpoints need for edit/delete/set-default targeting.
const addressSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true }, // "Home", "Work", "Other"
    line1: { type: String, required: true, trim: true },
    line2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    pincode: { type: String, required: true, trim: true },
    // Delivery contact — deliberately separate from the account's login
    // phone (someone else might receive the parcel at this address).
    phone: { type: String, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true }
)

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    // Farmer/buyer accounts authenticate by phone+OTP; admin accounts (seed-only,
    // never self-registered) authenticate by email+password. Both fields are
    // schema-optional with a sparse unique index so the two populations don't
    // collide on "multiple docs with email: undefined" — required-ness is
    // enforced per-role in the controller, not here.
    phone: { type: String, unique: true, sparse: true, trim: true },
    email: { type: String, unique: true, sparse: true, lowercase: true, trim: true },
    passwordHash: { type: String },
    role: { type: String, enum: ["farmer", "buyer", "admin"], default: "buyer" },
    // Farmer-only gate: unrelated to whether their products are visible
    // (a product's own `status` controls that) — this is account-level trust,
    // set by an admin. Meaningless for buyer/admin accounts.
    verified: { type: Boolean, default: false },
    // Buyer-only in practice (checkout delivery addresses), but not
    // role-restricted at the schema level — the API scopes who can write it.
    addresses: { type: [addressSchema], default: [] },
  },
  { timestamps: true }
)

export const User = mongoose.model("User", userSchema)
