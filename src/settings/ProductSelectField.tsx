import { PopupSelect } from '../ui/PopupSelect';

type Props = {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
};

export function ProductSelectField({ label, value, options, onChange }: Props) {
  const values = options.includes(value) ? options : [value, ...options];
  return (
    <div className="product-form-field">
      <PopupSelect
        ariaLabel={label}
        label={label}
        value={value}
        options={values.map((option) => ({ value: option, label: option }))}
        onChange={onChange}
        floatingMenu
      />
    </div>
  );
}
