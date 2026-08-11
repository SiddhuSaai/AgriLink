/**
 * End-to-end integration test against a RUNNING server and the REAL Atlas
 * cluster. Not a unit test with mocks — it drives the same HTTP API the three
 * frontend apps call, so a pass here means the farmer/buyer/admin flows
 * genuinely work cross-app, not just that the functions return.
 *
 *   npm run e2e --workspace=server
 *   API_BASE=http://localhost:4100 npm run e2e --workspace=server
 *
 * Creates its own throwaway accounts (phones starting +9190000000xx) and
 * deletes them at the end, so it's safe to run against the live database.
 */

const BASE = process.env.API_BASE || "http://localhost:4000"

let passed = 0
let failed = 0
const failures = []

function check(name, condition, detail = "") {
  if (condition) {
    passed++
    console.log(`  ✓ ${name}`)
  } else {
    failed++
    failures.push(`${name}${detail ? ` — ${detail}` : ""}`)
    console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ""}`)
  }
}

function section(title) {
  console.log(`\n\x1b[1m${title}\x1b[0m`)
}

async function call(path, { method = "GET", body, token, form, raw = false } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined && !form) headers["Content-Type"] = "application/json"

  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: form ? form : body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (raw) return { status: res.status, res }
  if (res.status === 204) return { status: 204, data: null }
  const type = res.headers.get("content-type") || ""
  const data = type.includes("json") ? await res.json() : await res.text()
  return { status: res.status, data }
}

// A genuine 1x1 PNG — real bytes with a real PNG magic number, so the mimetype
// validation and the GridFS round-trip are both exercised for real.
const PNG_BYTES = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64"
)

async function signUp(phone, name, role) {
  const pre = await call("/auth/check-phone", { method: "POST", body: { phone, role } })
  if (pre.data?.status === "existing") {
    // Left over from an interrupted run — log in and delete, then start clean.
    const login = await call("/auth/login", { method: "POST", body: { phone, otp: pre.data.devCode } })
    if (login.data?.token) await call("/auth/me", { method: "DELETE", token: login.data.token })
    return signUp(phone, name, role)
  }
  const otp = pre.data?.devCode
  const reg = await call("/auth/register", { method: "POST", body: { phone, name, role, otp } })
  return { ...reg, otp, pre }
}

async function main() {
  console.log(`AgriLink end-to-end test against ${BASE}\n${"=".repeat(60)}`)

  const stamp = Date.now().toString().slice(-4)
  const FARMER_PHONE = "+919000000011"
  const FARMER2_PHONE = "+919000000012"
  const BUYER_PHONE = "+919000000021"
  const cleanup = []

  // ---------------------------------------------------------------- health
  section("1. Health & Atlas connectivity")
  const health = await call("/health")
  check("GET /health returns ok", health.data?.ok === true)
  check("connected to a real database", health.data?.db === "connected", health.data?.db)
  check(
    "all 3 Atlas Search indexes queryable",
    health.data?.searchReady === 3,
    `${health.data?.searchReady} ready`
  )

  // ------------------------------------------------------------------ auth
  // Pre-flight: remove any accounts a PREVIOUS interrupted run left behind.
  // Without this the very first assertion below ("a new number is new") fails
  // for a reason that has nothing to do with the code under test — a crashed
  // run would poison every subsequent run until someone cleaned up by hand.
  for (const phone of [FARMER_PHONE, FARMER2_PHONE, BUYER_PHONE]) {
    for (const role of ["farmer", "buyer"]) {
      const pre = await call("/auth/check-phone", { method: "POST", body: { phone, role } })
      if (pre.data?.status !== "existing") continue
      const login = await call("/auth/login", { method: "POST", body: { phone, otp: pre.data.devCode } })
      if (login.data?.token) await call("/auth/me", { method: "DELETE", token: login.data.token })
    }
  }

  section("2. Phone + OTP auth (farmer / buyer)")
  const newCheck = await call("/auth/check-phone", { method: "POST", body: { phone: FARMER_PHONE, role: "farmer" } })
  check("check-phone issues an OTP for a new number", newCheck.data?.status === "new" && !!newCheck.data?.devCode)
  check("OTP has a real expiry window", newCheck.data?.expiresInSeconds > 0)

  const badOtp = await call("/auth/register", {
    method: "POST",
    body: { phone: FARMER_PHONE, name: "X", role: "farmer", otp: "000000" },
  })
  check("wrong OTP is rejected", badOtp.status === 401, `got ${badOtp.status}`)

  const farmer = await signUp(FARMER_PHONE, "Test Farmer", "farmer")
  check("farmer registers with a valid OTP", farmer.status === 201 && !!farmer.data?.token)
  check("farmer has role=farmer", farmer.data?.user?.role === "farmer")
  const farmerToken = farmer.data?.token
  cleanup.push(farmerToken)

  const replay = await call("/auth/login", { method: "POST", body: { phone: FARMER_PHONE, otp: farmer.otp } })
  check("OTP is single-use (replay rejected)", replay.status === 401, `got ${replay.status}`)

  const relogin = await call("/auth/check-phone", { method: "POST", body: { phone: FARMER_PHONE, role: "farmer" } })
  check("check-phone reports an existing account", relogin.data?.status === "existing")
  const loginAgain = await call("/auth/login", { method: "POST", body: { phone: FARMER_PHONE, otp: relogin.data.devCode } })
  check("farmer can log back in with a fresh OTP", loginAgain.status === 200 && !!loginAgain.data?.token)

  const buyer = await signUp(BUYER_PHONE, "Test Buyer", "buyer")
  const buyerToken = buyer.data?.token
  cleanup.push(buyerToken)
  check("buyer registers", buyer.status === 201 && buyer.data?.user?.role === "buyer")

  const mismatch = await call("/auth/check-phone", { method: "POST", body: { phone: BUYER_PHONE, role: "farmer" } })
  check("a buyer's number is rejected by the farmer app", mismatch.data?.status === "role_mismatch")

  const adminSelfReg = await call("/auth/register", {
    method: "POST",
    body: { phone: "+919000000099", name: "Sneaky", role: "admin", otp: "123456" },
  })
  check("admin role cannot be self-registered", adminSelfReg.status === 400, `got ${adminSelfReg.status}`)

  section("3. Admin email/password auth")
  const adminLogin = await call("/auth/login", {
    method: "POST",
    body: { email: process.env.ADMIN_EMAIL || "admin@agrilink.dev", password: process.env.ADMIN_PASSWORD || "AgriLink@2026" },
  })
  check("admin logs in with email + password", adminLogin.status === 200, JSON.stringify(adminLogin.data).slice(0, 120))
  check("admin has role=admin", adminLogin.data?.user?.role === "admin")
  const adminToken = adminLogin.data?.token

  const wrongPw = await call("/auth/login", { method: "POST", body: { email: "admin@agrilink.dev", password: "nope" } })
  check("wrong admin password rejected", wrongPw.status === 401)

  // -------------------------------------------------------------- products
  section("4. Admin-managed categories")
  const anonCategories = await call("/categories")
  check("categories are publicly readable", anonCategories.status === 200 && Array.isArray(anonCategories.data?.categories))

  const farmerCreatesCategory = await call("/categories", { method: "POST", token: farmerToken, body: { name: "Nope" } })
  check("a farmer cannot create a category (RBAC)", farmerCreatesCategory.status === 403)

  const catForm = new FormData()
  catForm.append("name", `E2E Test Produce ${stamp}`)
  catForm.append("description", "Created by the integration test")
  catForm.append("icon", "Carrot")
  catForm.append("sortOrder", "99")
  catForm.append("image", new Blob([PNG_BYTES], { type: "image/png" }), "cat.png")
  const createdCategory = await call("/categories", { method: "POST", form: catForm, token: adminToken })
  check("admin creates a category with an image", createdCategory.status === 201, JSON.stringify(createdCategory.data).slice(0, 200))
  const category = createdCategory.data?.category
  check("category gets a url-safe slug", /^[a-z0-9-]+$/.test(category?.slug || ""), category?.slug)
  check("category image stored in GridFS", !!category?.image)

  const catImage = await call(`/categories/images/${category?.image}`, { raw: true })
  check("category image serves over HTTP", catImage.status === 200)

  const dupeCategory = await call("/categories", {
    method: "POST",
    token: adminToken,
    body: { name: `E2E Test Produce ${stamp}` },
  })
  check("duplicate category name rejected", dupeCategory.status === 409, `got ${dupeCategory.status}`)

  const inCategoryList = await call("/categories")
  check("new category appears in the public list", inCategoryList.data?.categories?.some((c) => c._id === category?._id))

  section("5. Product CRUD + variants + real image upload (GridFS)")
  const form = new FormData()
  const fields = {
    title: `E2E Alphonso Mangoes ${stamp}`,
    description: "Vine-ripened test mangoes grown with drip irrigation, harvested this week for the integration test.",
    category: category?._id,
    farmName: "E2E Test Farm",
    village: "Ratnagiri",
    district: "Ratnagiri",
    state: "Maharashtra",
    harvestDate: new Date(Date.now() - 3 * 86400000).toISOString().slice(0, 10),
    irrigationMethod: "Drip",
    fertilizerUsed: "Organic/Compost",
    pesticideStatus: "Organic-approved",
    certification: "Organic (NPOP)",
    shelfLifeDays: "7",
    storageAdvice: "Keep cool and dry.",
    variants: JSON.stringify([
      { label: "1 dozen", price: 450, mrp: 500, quantity: 50 },
      { label: "2 dozen", price: 850, mrp: 1000, quantity: 20 },
    ]),
  }
  Object.entries(fields).forEach(([k, v]) => form.append(k, v))
  // Six photos — the documented maximum.
  for (let i = 0; i < 6; i++) form.append("images", new Blob([PNG_BYTES], { type: "image/png" }), `mango${i}.png`)

  const created = await call("/products", { method: "POST", form, token: farmerToken })
  check("farmer creates a product with variants + images", created.status === 201, JSON.stringify(created.data).slice(0, 250))
  const product = created.data?.product
  check("all 6 images stored in GridFS", product?.images?.length === 6, `${product?.images?.length} stored`)
  check("both pack sizes saved", product?.variants?.length === 2)
  check("each variant has its own id", product?.variants?.every((v) => !!v._id))
  check("rollup price = cheapest variant", product?.price === 450, `₹${product?.price}`)
  check("rollup unit = cheapest variant's label", product?.unit === "1 dozen", product?.unit)
  check("rollup stock = sum of all variants", product?.quantity === 70, `${product?.quantity}`)
  check("rollup mrp comes from the cheapest variant", product?.mrp === 500, `₹${product?.mrp}`)
  check("categoryName denormalized onto the product", product?.categoryName === category?.name)
  check("crop passport split into discrete fields", product?.village === "Ratnagiri" && product?.state === "Maharashtra")
  check("farmVillage derived from the split fields", product?.farmVillage === "Ratnagiri, Ratnagiri, Maharashtra", product?.farmVillage)
  check("embedding is not leaked to the client", product && product.embedding === undefined)
  check("new listing defaults to status=pending", product?.status === "pending")

  const tooManyImages = new FormData()
  Object.entries(fields).forEach(([k, v]) => tooManyImages.append(k, v))
  for (let i = 0; i < 7; i++) tooManyImages.append("images", new Blob([PNG_BYTES], { type: "image/png" }), `x${i}.png`)
  const overLimit = await call("/products", { method: "POST", form: tooManyImages, token: farmerToken })
  check("more than 6 images rejected", overLimit.status === 400, `got ${overLimit.status}`)

  const badMrpForm = new FormData()
  Object.entries({ ...fields, variants: JSON.stringify([{ label: "1 kg", price: 100, mrp: 90, quantity: 5 }]) }).forEach(
    ([k, v]) => badMrpForm.append(k, v)
  )
  const badMrp = await call("/products", { method: "POST", form: badMrpForm, token: farmerToken })
  check("a 'was' price below the selling price is rejected", badMrp.status === 400)

  const dupeLabelForm = new FormData()
  Object.entries({
    ...fields,
    variants: JSON.stringify([
      { label: "1 kg", price: 100, quantity: 5 },
      { label: "1 KG", price: 190, quantity: 5 },
    ]),
  }).forEach(([k, v]) => dupeLabelForm.append(k, v))
  const dupeLabel = await call("/products", { method: "POST", form: dupeLabelForm, token: farmerToken })
  check("duplicate pack-size labels rejected", dupeLabel.status === 400)

  const noVariantsForm = new FormData()
  Object.entries({ ...fields, variants: JSON.stringify([]) }).forEach(([k, v]) => noVariantsForm.append(k, v))
  const noVariants = await call("/products", { method: "POST", form: noVariantsForm, token: farmerToken })
  check("a listing with no pack sizes is rejected", noVariants.status === 400)

  const imageRes = await call(`/products/images/${product?.images?.[0]}`, { raw: true })
  check("GridFS image serves over HTTP", imageRes.status === 200)
  check("image has an image/* content type", (imageRes.res.headers.get("content-type") || "").startsWith("image/"))
  const imageBytes = Buffer.from(await imageRes.res.arrayBuffer())
  check("image bytes round-trip intact", imageBytes.equals(PNG_BYTES), `${imageBytes.length} vs ${PNG_BYTES.length} bytes`)

  const badFile = new FormData()
  Object.entries(fields).forEach(([k, v]) => badFile.append(k, v))
  badFile.append("images", new Blob([Buffer.from("%PDF-1.4 not an image")], { type: "application/pdf" }), "x.pdf")
  const rejectedUpload = await call("/products", { method: "POST", form: badFile, token: farmerToken })
  check("non-image upload is rejected", rejectedUpload.status === 400, `got ${rejectedUpload.status}`)

  const futureHarvest = new FormData()
  Object.entries({ ...fields, harvestDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) }).forEach(
    ([k, v]) => futureHarvest.append(k, v)
  )
  const futureRes = await call("/products", { method: "POST", form: futureHarvest, token: farmerToken })
  check("future harvest date rejected", futureRes.status === 400)

  const buyerCreate = await call("/products", { method: "POST", form: new FormData(), token: buyerToken })
  check("a buyer cannot create a listing (RBAC)", buyerCreate.status === 403, `got ${buyerCreate.status}`)

  // Second listing so the Fair Price Negotiator has a real comparable.
  const form2 = new FormData()
  Object.entries({
    ...fields,
    title: `E2E Nagpur Oranges ${stamp}`,
    variants: JSON.stringify([{ label: "1 dozen", price: 350, quantity: 80 }]),
  }).forEach(([k, v]) => form2.append(k, v))
  const created2 = await call("/products", { method: "POST", form: form2, token: farmerToken })
  const product2 = created2.data?.product
  check("second listing created", created2.status === 201)

  const edited = await call(`/products/${product?._id}`, {
    method: "PUT",
    form: (() => {
      const f = new FormData()
      // Same variant ids, new price on the cheaper pack — ids must survive an
      // edit or existing cart lines would be orphaned.
      f.append(
        "variants",
        JSON.stringify([
          { _id: product.variants[0]._id, label: "1 dozen", price: 425, mrp: 500, quantity: 50 },
          { _id: product.variants[1]._id, label: "2 dozen", price: 850, mrp: 1000, quantity: 20 },
        ])
      )
      return f
    })(),
    token: farmerToken,
  })
  check("farmer edits a pack size price", edited.status === 200 && edited.data?.product?.price === 425)
  check("variant ids survive an edit", edited.data?.product?.variants?.[0]?._id === product.variants[0]._id)

  const removedPhoto = await call(`/products/${product?._id}`, {
    method: "PUT",
    form: (() => {
      const f = new FormData()
      f.append("removeImages", String(product.images[5]))
      return f
    })(),
    token: farmerToken,
  })
  check("farmer removes one photo", removedPhoto.data?.product?.images?.length === 5)

  const foreignEdit = await call(`/products/${product?._id}`, {
    method: "PUT",
    form: (() => {
      const f = new FormData()
      f.append("title", "hacked")
      return f
    })(),
    token: buyerToken,
  })
  check("a non-owner cannot edit a listing", foreignEdit.status === 403 || foreignEdit.status === 404)

  const mine = await call("/products/mine", { token: farmerToken })
  check("farmer sees their own listings incl. pending", (mine.data?.products?.length || 0) >= 2)

  // -------------------------------------------------------- public browsing
  section("6. Public marketplace (no auth) — cross-app visibility")
  const publicList = await call("/products")
  check("logged-out visitor can browse", publicList.status === 200)
  check(
    "the farmer's brand-new listing is publicly visible",
    publicList.data?.products?.some((p) => p._id === product?._id),
    "pending listings must not be hidden"
  )

  // Backs the buyer app's "recently viewed" rail, which stores ids only and
  // resolves them here — so ids that no longer exist just don't come back.
  const byIds = await call(`/products?ids=${product?._id},${product2?._id},000000000000000000000000,garbage`)
  check("resolve-by-ids returns only live products", byIds.data?.products?.length === 2, `${byIds.data?.products?.length} returned`)
  check("resolve-by-ids preserves the requested order", byIds.data?.products?.[0]?._id === product?._id)

  const publicOne = await call(`/products/${product?._id}`)
  check("logged-out visitor can open a product page", publicOne.status === 200)
  check("product page includes the farmer's public identity", !!publicOne.data?.product?.owner?.name)
  check("Crop Passport is present", !!publicOne.data?.product?.irrigationMethod && !!publicOne.data?.product?.farmVillage)

  section("7. Atlas Search — hybrid / vector / text")
  // Atlas Search indexes are eventually consistent: a document is durable in
  // MongoDB the instant the write returns, but takes a few seconds to appear
  // in the search index. That's a real property of the system, not a flake —
  // so poll for it rather than asserting instantly (which would fail) or
  // sleeping a fixed amount (which would be slower and still racy).
  // Plain browse, by contrast, is a normal find() and is immediate — asserted
  // in section 5 above, which is what makes a new listing feel instant.
  async function searchFinds(mode, query, id, timeoutMs = 45000) {
    const deadline = Date.now() + timeoutMs
    let last = 0
    for (;;) {
      const r = await call(`/products?q=${encodeURIComponent(query)}&mode=${mode}&limit=20`)
      last = r.data?.products?.length ?? 0
      if (r.data?.products?.some((p) => p._id === id)) return { ok: true, count: last }
      if (Date.now() > deadline) return { ok: false, count: last }
      await new Promise((r) => setTimeout(r, 2500))
    }
  }
  for (const mode of ["hybrid", "vector", "text"]) {
    const r = await searchFinds(mode, "organic alphonso mangoes drip irrigated", product?._id)
    check(`${mode} search returns the listing`, r.ok, `${r.count} results after index sync window`)
  }
  const filtered = await call(`/products?category=${category?.slug}&minPrice=400&maxPrice=500`)
  check(
    "category (by slug) + price filters work",
    filtered.status === 200 && filtered.data?.products?.every((p) => String(p.category) === String(category._id) && p.price >= 400 && p.price <= 500),
    `${filtered.data?.products?.length} results`
  )
  const emptyPrice = await call(`/products?minPrice=&maxPrice=`)
  check("empty price params don't become a filter", emptyPrice.status === 200 && (emptyPrice.data?.products?.length || 0) > 0)
  const badCategory = await call(`/products?category=does-not-exist`)
  check("an unknown category slug returns nothing rather than erroring", badCategory.status === 200 && badCategory.data?.products?.length === 0)

  // ------------------------------------------------------------ cart/orders
  section("8. Cart → checkout → order (buyer)")
  const ownListing = await call("/cart/items", { method: "POST", body: { productId: product?._id }, token: farmerToken })
  check("farmer can't add to cart (buyer-only route)", ownListing.status === 403)

  const v1 = product.variants[0] // 1 dozen @ 425
  const v2 = product.variants[1] // 2 dozen @ 850

  // No variantId — must resolve to the cheapest pack, which is what a grid
  // card's quick-add advertised.
  const defaultAdd = await call("/cart/items", { method: "POST", body: { productId: product?._id, quantity: 1 }, token: buyerToken })
  check("adding with no variant picks the cheapest pack", String(defaultAdd.data?.cart?.items?.[0]?.variantId) === String(v1._id))
  await call(`/cart/items/${product?._id}/${v1._id}`, { method: "DELETE", token: buyerToken })

  const add = await call("/cart/items", {
    method: "POST",
    body: { productId: product?._id, variantId: v1._id, quantity: 2 },
    token: buyerToken,
  })
  check("buyer adds a specific pack size to cart", add.status === 201 && add.data?.cart?.items?.length === 1)
  check("cart prices off the chosen variant", add.data?.summary?.subtotal === 425 * 2, `subtotal=${add.data?.summary?.subtotal}`)
  check("cart reports the saving", add.data?.summary?.savings === (500 - 425) * 2, `savings=${add.data?.summary?.savings}`)

  // The same product at a different pack size is a SEPARATE cart line.
  const addOtherPack = await call("/cart/items", {
    method: "POST",
    body: { productId: product?._id, variantId: v2._id, quantity: 1 },
    token: buyerToken,
  })
  check("same product at another pack size is a separate line", addOtherPack.data?.cart?.items?.length === 2)
  check("subtotal spans both pack sizes", addOtherPack.data?.summary?.subtotal === 425 * 2 + 850)

  const overStock = await call("/cart/items", {
    method: "POST",
    body: { productId: product?._id, variantId: v1._id, quantity: 999 },
    token: buyerToken,
  })
  check("cart rejects more than that variant's stock", overStock.status === 400)

  // Drop the second pack line again so the checkout maths below stays simple.
  await call(`/cart/items/${product?._id}/${v2._id}`, { method: "DELETE", token: buyerToken })

  const addSecond = await call("/cart/items", { method: "POST", body: { productId: product2?._id, quantity: 1 }, token: buyerToken })
  check("second product added to cart", addSecond.status === 201 && addSecond.data?.cart?.items?.length === 2)

  const qtyUpdate = await call(`/cart/items/${product?._id}/${v1._id}`, { method: "PUT", body: { quantity: 3 }, token: buyerToken })
  check("cart quantity updates", qtyUpdate.data?.cart?.items?.find((i) => String(i.variantId) === String(v1._id))?.quantity === 3)

  const noAddress = await call("/orders/checkout", { method: "POST", body: {}, token: buyerToken })
  check("checkout requires a delivery address", noAddress.status === 400)

  const variantStock = async (pid, vid) => {
    const p = (await call(`/products/${pid}`)).data?.product
    return p?.variants?.find((v) => String(v._id) === String(vid))?.quantity
  }
  const stockBefore = await variantStock(product._id, v1._id)
  const checkout = await call("/orders/checkout", {
    method: "POST",
    body: { deliveryAddress: "12 MG Road, Bengaluru, Karnataka 560001" },
    token: buyerToken,
  })
  check("checkout creates orders", checkout.status === 201, JSON.stringify(checkout.data).slice(0, 200))
  check("cart split into one order per farmer", checkout.data?.orders?.length === 1, `${checkout.data?.orders?.length} orders`)
  const order = checkout.data?.orders?.[0]
  check("order snapshots title + price", order?.items?.[0]?.title?.includes("E2E") && order?.items?.[0]?.price > 0)

  const stockAfter = await variantStock(product._id, v1._id)
  check("the ordered variant's stock is decremented", stockAfter === stockBefore - 3, `${stockBefore} -> ${stockAfter}`)
  const untouched = await variantStock(product._id, v2._id)
  check("the other pack size is untouched", untouched === 20, `${untouched}`)
  check("order snapshots the pack size label", order?.items?.some((i) => i.variantLabel === "1 dozen"))

  const cartAfter = await call("/cart", { token: buyerToken })
  check("cart is emptied after checkout", cartAfter.data?.cart?.items?.length === 0)

  section("9. Order fulfilment (farmer) — cross-app")
  const farmerOrders = await call("/orders", { token: farmerToken })
  check("farmer sees the buyer's order", farmerOrders.data?.orders?.some((o) => o._id === order?._id))
  check("order is populated with buyer details", !!farmerOrders.data?.orders?.[0]?.buyer?.name)

  const buyerOrders = await call("/orders", { token: buyerToken })
  check("buyer sees their own order", buyerOrders.data?.orders?.some((o) => o._id === order?._id))

  const illegalJump = await call(`/orders/${order?._id}/status`, { method: "PUT", body: { status: "delivered" }, token: farmerToken })
  check("illegal status jump (pending → delivered) rejected", illegalJump.status === 400, `got ${illegalJump.status}`)

  const buyerStatus = await call(`/orders/${order?._id}/status`, { method: "PUT", body: { status: "accepted" }, token: buyerToken })
  check("buyer cannot change order status (RBAC)", buyerStatus.status === 403)

  for (const status of ["accepted", "packed", "out_for_delivery", "delivered"]) {
    const r = await call(`/orders/${order?._id}/status`, { method: "PUT", body: { status }, token: farmerToken })
    check(`farmer advances order to "${status}"`, r.status === 200 && r.data?.order?.status === status)
  }
  const afterDelivered = await call(`/orders/${order?._id}/status`, { method: "PUT", body: { status: "packed" }, token: farmerToken })
  check("a delivered order can't move backwards", afterDelivered.status === 400)

  section("10. Order rejection restores stock")
  await call("/cart/items", { method: "POST", body: { productId: product?._id, variantId: v1._id, quantity: 4 }, token: buyerToken })
  const co2 = await call("/orders/checkout", { method: "POST", body: { deliveryAddress: "Test address" }, token: buyerToken })
  const order2 = co2.data?.orders?.[0]
  const beforeReject = await variantStock(product._id, v1._id)
  const rejected = await call(`/orders/${order2?._id}/status`, { method: "PUT", body: { status: "rejected" }, token: farmerToken })
  check("farmer can reject a pending order", rejected.status === 200)
  const afterReject = await variantStock(product._id, v1._id)
  check("rejecting returns stock to the right variant", afterReject === beforeReject + 4, `${beforeReject} -> ${afterReject}`)

  // ----------------------------------------------------------------- review
  section("11. Reviews (gated on a delivered order)")
  const badReview = await call("/reviews", {
    method: "POST",
    body: { productId: product?._id, orderId: order2?._id, rating: 5, comment: "nope" },
    token: buyerToken,
  })
  check("can't review from a non-delivered order", badReview.status === 400)

  const review = await call("/reviews", {
    method: "POST",
    body: { productId: product?._id, orderId: order?._id, rating: 5, comment: "Very fresh, arrived quickly." },
    token: buyerToken,
  })
  check("buyer reviews a delivered product", review.status === 201, JSON.stringify(review.data).slice(0, 150))

  const dupe = await call("/reviews", {
    method: "POST",
    body: { productId: product?._id, orderId: order?._id, rating: 3 },
    token: buyerToken,
  })
  check("duplicate review rejected", dupe.status === 409)

  const rated = await call(`/products/${product?._id}`)
  check("rating denormalized onto the product", rated.data?.product?.ratingAvg === 5 && rated.data?.product?.ratingCount === 1)

  const reviewList = await call(`/reviews/product/${product?._id}`)
  check("reviews are publicly readable", reviewList.status === 200 && reviewList.data?.reviews?.length === 1)

  // ------------------------------------------------------------------ offer
  section("12. AI Fair Price Negotiator")
  const offer = await call("/offers", {
    method: "POST",
    body: { productId: product?._id, variantId: v2._id, offeredPrice: 700, quantity: 5, deliveryAddress: "Test address, Bengaluru" },
    token: buyerToken,
  })
  check("buyer makes an offer", offer.status === 201, JSON.stringify(offer.data).slice(0, 200))
  check("fair price computed from real aggregation", typeof offer.data?.offer?.fairPrice === "number" && offer.data.offer.fairPrice > 0)
  check("reasoning is a real sentence", (offer.data?.offer?.reasoning || "").length > 30)
  check("offer is anchored to the chosen pack size", offer.data?.offer?.unit === "2 dozen" && offer.data?.offer?.listedPrice === 850)
  console.log(`      → "${offer.data?.offer?.reasoning}"`)

  const selfOffer = await call("/offers", {
    method: "POST",
    body: { productId: product?._id, offeredPrice: 1, quantity: 1, deliveryAddress: "x" },
    token: farmerToken,
  })
  check("farmer can't offer on their own listing", selfOffer.status === 400 || selfOffer.status === 403)

  const farmerOffers = await call("/offers", { token: farmerToken })
  check("farmer sees the incoming offer", farmerOffers.data?.offers?.some((o) => o._id === offer.data?.offer?._id))

  const stockPreAccept = await variantStock(product._id, v2._id)
  const accepted = await call(`/offers/${offer.data?.offer?._id}/status`, {
    method: "PUT",
    body: { status: "accepted" },
    token: farmerToken,
  })
  check("farmer accepts the offer", accepted.status === 200)
  check("accepting creates a real order", !!accepted.data?.order?._id)
  check("offer-derived order starts at accepted", accepted.data?.order?.status === "accepted")
  check("order uses the OFFERED price, not the listed price", accepted.data?.order?.items?.[0]?.price === 700)
  const stockPostAccept = await variantStock(product._id, v2._id)
  check("accepting an offer decrements that variant's stock", stockPostAccept === stockPreAccept - 5, `${stockPreAccept} -> ${stockPostAccept}`)

  const reAccept = await call(`/offers/${offer.data?.offer?._id}/status`, {
    method: "PUT",
    body: { status: "accepted" },
    token: farmerToken,
  })
  check("an offer can't be accepted twice", reAccept.status === 400)

  // ------------------------------------------------------------------ stats
  section("13. Aggregation dashboards ($facet)")
  const farmerStats = await call("/stats/dashboard", { token: farmerToken })
  check("farmer dashboard returns", farmerStats.status === 200)
  check("farmer revenue is computed", typeof farmerStats.data?.revenue === "number", `₹${farmerStats.data?.revenue}`)
  check("best-sellers computed via $unwind/$group", Array.isArray(farmerStats.data?.bestSellers) && farmerStats.data.bestSellers.length > 0)
  check("low-stock list present", Array.isArray(farmerStats.data?.products?.lowStock))

  const buyerStats = await call("/stats/dashboard", { token: buyerToken })
  check("buyer dashboard returns", buyerStats.status === 200 && buyerStats.data?.role === "buyer")
  check("buyer total spent computed", typeof buyerStats.data?.totalSpent === "number", `₹${buyerStats.data?.totalSpent}`)

  // ------------------------------------------------------------------ admin
  section("14. Admin panel (RBAC + moderation)")
  const buyerHitsAdmin = await call("/admin/stats", { token: buyerToken })
  check("non-admin blocked from /api/admin/*", buyerHitsAdmin.status === 403)
  const anonAdmin = await call("/admin/stats")
  check("unauthenticated blocked from /api/admin/*", anonAdmin.status === 401)

  const users = await call("/admin/users?role=farmer", { token: adminToken })
  check("admin lists farmers", users.status === 200 && users.data?.users?.some((u) => u.phone === FARMER_PHONE))
  check("password hashes never leave the server", users.data?.users?.every((u) => u.passwordHash === undefined))

  const verify = await call(`/admin/users/${farmer.data?.user?.id}/verify`, {
    method: "PUT",
    body: { verified: true },
    token: adminToken,
  })
  check("admin verifies a farmer", verify.status === 200 && verify.data?.farmer?.verified === true)

  const verifiedOnProduct = await call(`/products/${product?._id}`)
  check("verification is visible to buyers on the product page", verifiedOnProduct.data?.product?.owner?.verified === true)

  const adminProducts = await call("/admin/products", { token: adminToken })
  check("admin lists all listings unscoped", adminProducts.data?.products?.some((p) => p._id === product?._id))

  const approve = await call(`/admin/products/${product?._id}/moderate`, {
    method: "PUT",
    body: { status: "verified" },
    token: adminToken,
  })
  check("admin approves a listing", approve.status === 200 && approve.data?.product?.status === "verified")

  const reject = await call(`/admin/products/${product2?._id}/moderate`, {
    method: "PUT",
    body: { status: "rejected" },
    token: adminToken,
  })
  check("admin rejects a listing", reject.status === 200)
  const afterModeration = await call("/products")
  check(
    "a rejected listing disappears from public browse",
    !afterModeration.data?.products?.some((p) => p._id === product2?._id)
  )

  const platform = await call("/admin/stats", { token: adminToken })
  check("platform stats return", platform.status === 200)
  check("GMV computed across all orders", typeof platform.data?.gmv === "number", `₹${platform.data?.gmv}`)
  check("users grouped by role", !!platform.data?.users?.byRole)

  // ------------------------------------------------------- knowledge base
  section("15. Farming Assistant (RAG over the shared knowledge base)")
  const farmerUpload = await call("/documents/text", {
    method: "POST",
    body: { title: "Nope", text: "should not work" },
    token: farmerToken,
  })
  check("farmers can't write to the shared knowledge base", farmerUpload.status === 403)

  const kb = await call("/documents/text", {
    method: "POST",
    token: adminToken,
    body: {
      title: `E2E Drip Irrigation Guide ${stamp}`,
      text: `Drip irrigation delivers water directly to the base of each plant through tubes and emitters, typically cutting water use by 30 to 50 percent compared with flood irrigation for the same yield. It also reduces weed growth because only the crop rows are watered, and lowers fungal disease risk because the foliage stays dry. The tradeoff is upfront cost and maintenance: drip lines need checking for clogged emitters and a reasonably clean water source or filter.`,
    },
  })
  check("admin adds a knowledge-base article", kb.status === 201)

  // Ingestion (chunk + embed) is async by design — poll for ready.
  let doc = null
  for (let i = 0; i < 40; i++) {
    const list = await call("/documents", { token: adminToken })
    doc = list.data?.documents?.find((d) => d._id === kb.data?.document?._id)
    if (doc?.status === "ready" || doc?.status === "error") break
    await new Promise((r) => setTimeout(r, 1500))
  }
  check("article is chunked + embedded in the background", doc?.status === "ready", `status=${doc?.status} ${doc?.error || ""}`)
  check("chunks were produced", (doc?.chunkCount || 0) > 0, `${doc?.chunkCount} chunks`)

  // Chat is SSE, so read the stream rather than JSON.
  const chatRes = await fetch(`${BASE}/api/chat/message`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${farmerToken}` },
    body: JSON.stringify({ content: "How much water does drip irrigation save?" }),
  })
  const chatBody = await chatRes.text()
  check("assistant streams a response", chatRes.status === 200 && chatBody.includes("event: token"))
  check("assistant finishes with a done event", chatBody.includes("event: done"))
  const doneLine = chatBody.split("\n").find((l) => l.startsWith("data:") && l.includes("sources"))
  check("answer is grounded in retrieved sources", !!doneLine && doneLine.includes("documentTitle"))
  check("retrieval found the seeded article", (doneLine || "").includes("Drip Irrigation"))

  section("16. Search Playground (mode comparison)")
  for (const mode of ["vector", "text", "hybrid"]) {
    const r = await call(`/search?q=${encodeURIComponent("mangoes")}&mode=${mode}`, { token: buyerToken })
    check(`playground ${mode} mode returns results`, r.status === 200 && Array.isArray(r.data?.results))
  }
  const anonPlayground = await call("/search?q=x")
  check("playground requires auth", anonPlayground.status === 401)

  // ---------------------------------------------------------------- cleanup
  section("17. Cascade delete & cleanup")
  const imageIdBeforeDelete = product?.images?.[0]
  // A category that listings still reference must NOT be deletable — that
  // would orphan them behind a dangling reference.
  const guardedDelete = await call(`/categories/${category?._id}`, { method: "DELETE", token: adminToken })
  check("a category still in use can't be deleted", guardedDelete.status === 409, `got ${guardedDelete.status}`)

  const delProduct = await call(`/products/${product2?._id}`, { method: "DELETE", token: farmerToken })
  check("farmer deletes a listing", delProduct.status === 204)

  await call(`/documents/${kb.data?.document?._id}`, { method: "DELETE", token: adminToken })

  for (const token of cleanup) {
    if (token) await call("/auth/me", { method: "DELETE", token })
  }
  const orphanImage = await call(`/products/images/${imageIdBeforeDelete}`, { raw: true })
  check("deleting an account cleans up its GridFS images", orphanImage.status === 404, `got ${orphanImage.status}`)

  const goneCheck = await call("/auth/check-phone", { method: "POST", body: { phone: FARMER_PHONE, role: "farmer" } })
  check("deleted account is really gone", goneCheck.data?.status === "new")

  // With every listing gone the category is now unreferenced and deletable.
  const finalDelete = await call(`/categories/${category?._id}`, { method: "DELETE", token: adminToken })
  check("an unused category can be deleted", finalDelete.status === 204, `got ${finalDelete.status}`)
  const catImageGone = await call(`/categories/images/${category?.image}`, { raw: true })
  check("deleting a category cleans up its GridFS image", catImageGone.status === 404)

  // ----------------------------------------------------------------- report
  console.log(`\n${"=".repeat(60)}`)
  console.log(`\x1b[1m${passed} passed, ${failed} failed\x1b[0m`)
  if (failures.length) {
    console.log("\nFailures:")
    failures.forEach((f) => console.log(`  ✗ ${f}`))
  }
  process.exit(failed ? 1 : 0)
}

main().catch((err) => {
  console.error("\nE2E run crashed:", err)
  process.exit(1)
})
