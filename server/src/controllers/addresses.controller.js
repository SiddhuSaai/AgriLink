import { User } from "../models/User.js"

const PINCODE_PATTERN = /^\d{6}$/

// `partial`: create requires every field; edit only validates whatever the
// caller actually sent, so a PUT that only changes `label` doesn't have to
// resend the rest of the address.
function validate(body, t, { partial = false } = {}) {
  const { label, line1, city, state, pincode } = body
  if ((!partial || label !== undefined) && (!label || !label.trim())) return t("errors.address.labelRequired")
  if ((!partial || line1 !== undefined) && (!line1 || !line1.trim())) return t("errors.address.line1Required")
  if ((!partial || city !== undefined) && (!city || !city.trim())) return t("errors.address.cityRequired")
  if ((!partial || state !== undefined) && (!state || !state.trim())) return t("errors.address.stateRequired")
  if ((!partial || pincode !== undefined) && (!pincode || !PINCODE_PATTERN.test(String(pincode).trim()))) {
    return t("errors.address.invalidPincode")
  }
  return null
}

export async function list(req, res) {
  const user = await User.findById(req.userId).select("addresses")
  res.json({ addresses: user.addresses })
}

export async function create(req, res) {
  const error = validate(req.body, req.t)
  if (error) return res.status(400).json({ error })

  const { label, line1, line2, city, state, pincode, phone } = req.body
  const user = await User.findById(req.userId).select("addresses")

  // The first address on file is always the default — otherwise checkout
  // has nothing to pre-fill and "no default" is a state the UI would have
  // to design around for no real benefit.
  const makeDefault = user.addresses.length === 0
  if (makeDefault) user.addresses.forEach((a) => (a.isDefault = false))

  user.addresses.push({
    label: label.trim(),
    line1: line1.trim(),
    line2: line2?.trim() || undefined,
    city: city.trim(),
    state: state.trim(),
    pincode: pincode.trim(),
    phone: phone?.trim() || undefined,
    isDefault: makeDefault,
  })
  await user.save()
  res.status(201).json({ addresses: user.addresses })
}

export async function update(req, res) {
  const error = validate(req.body, req.t, { partial: true })
  if (error) return res.status(400).json({ error })

  const user = await User.findById(req.userId).select("addresses")
  const address = user.addresses.id(req.params.id)
  if (!address) return res.status(404).json({ error: req.t("errors.address.notFound") })

  const { label, line1, line2, city, state, pincode, phone } = req.body
  if (label !== undefined) address.label = label.trim()
  if (line1 !== undefined) address.line1 = line1.trim()
  if (line2 !== undefined) address.line2 = line2.trim()
  if (city !== undefined) address.city = city.trim()
  if (state !== undefined) address.state = state.trim()
  if (pincode !== undefined) address.pincode = pincode.trim()
  if (phone !== undefined) address.phone = phone.trim()

  await user.save()
  res.json({ addresses: user.addresses })
}

// Separate from `update` — flipping the default is a one-off action the UI
// fires with no form behind it, not a field edit.
export async function setDefault(req, res) {
  const user = await User.findById(req.userId).select("addresses")
  const address = user.addresses.id(req.params.id)
  if (!address) return res.status(404).json({ error: req.t("errors.address.notFound") })

  user.addresses.forEach((a) => (a.isDefault = String(a._id) === String(address._id)))
  await user.save()
  res.json({ addresses: user.addresses })
}

export async function remove(req, res) {
  const user = await User.findById(req.userId).select("addresses")
  const address = user.addresses.id(req.params.id)
  if (!address) return res.status(404).json({ error: req.t("errors.address.notFound") })

  const wasDefault = address.isDefault
  address.deleteOne()
  // Hand the default to whatever's left so a buyer with addresses on file
  // never ends up with none of them marked default.
  if (wasDefault && user.addresses.length > 0) user.addresses[0].isDefault = true

  await user.save()
  res.json({ addresses: user.addresses })
}
