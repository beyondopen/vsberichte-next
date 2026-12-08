interface CheckboxFilterProps {
  id: string
  name: string
  label: string
  defaultChecked?: boolean
}

/** Native checkbox submitting `name=1` when checked (server component, applies via AutoSubmit). */
export default function CheckboxFilter({ id, name, label, defaultChecked = false }: CheckboxFilterProps) {
  return (
    <div className="flex items-center gap-2 py-2.5">
      <input
        id={id}
        name={name}
        type="checkbox"
        value="1"
        defaultChecked={defaultChecked}
        className="h-4 w-4 rounded border-gray-400 text-blue-700 focus:ring-2 focus:ring-ring"
      />
      <label htmlFor={id} className="text-sm font-medium text-gray-700 dark:text-gray-300">
        {label}
      </label>
    </div>
  )
}
