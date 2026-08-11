import { useState } from "react"
import { Upload } from "lucide-react"
import { Input, Textarea, Button } from "../ui/Primitives.jsx"
import { PRODUCT_CATEGORIES } from "../../lib/constants.js"

export function ProductForm({ initialValues, onSubmit, onCancel, submitLabel = "Save", loading }) {
  const [fields, setFields] = useState({
    title: initialValues?.title || "",
    description: initialValues?.description || "",
    category: initialValues?.category || PRODUCT_CATEGORIES[0],
    price: initialValues?.price ?? "",
    unit: initialValues?.unit || "",
    quantity: initialValues?.quantity ?? "",
  })
  const [images, setImages] = useState([])

  const handleChange = (e) => setFields((f) => ({ ...f, [e.target.name]: e.target.value }))

  const handleSubmit = (e) => {
    e.preventDefault()
    onSubmit(fields, images)
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <Input name="title" value={fields.title} onChange={handleChange} placeholder="Product title" required />
      <Textarea name="description" value={fields.description} onChange={handleChange} placeholder="Description" rows={3} required />
      <div className="grid grid-cols-2 gap-3">
        <select
          name="category"
          value={fields.category}
          onChange={handleChange}
          className="h-11 rounded-xl border border-[var(--color-border)] bg-[var(--overlay-3)] px-3 text-sm text-[var(--color-text-primary)] outline-none focus:border-[var(--color-brand-500)]"
        >
          {PRODUCT_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <Input name="unit" value={fields.unit} onChange={handleChange} placeholder="Unit (kg, dozen...)" required />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Input name="price" type="number" min="0" step="0.01" value={fields.price} onChange={handleChange} placeholder="Price (₹)" required />
        <Input name="quantity" type="number" min="0" value={fields.quantity} onChange={handleChange} placeholder="Quantity available" required />
      </div>
      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[var(--color-border)] px-3 py-3 text-sm text-[var(--color-text-secondary)] transition-colors hover:border-[var(--color-border-hover)]">
        <Upload size={16} />
        {images.length ? `${images.length} image(s) selected` : "Add photos (optional)"}
        <input type="file" accept="image/*" multiple className="hidden" onChange={(e) => setImages(Array.from(e.target.files))} />
      </label>
      <div className="flex gap-2">
        <Button type="submit" loading={loading} className="flex-1">
          {submitLabel}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  )
}
