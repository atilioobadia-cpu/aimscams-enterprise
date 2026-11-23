import { PopupSelect, type PopupSelectOption } from './PopupSelect';

type Props = {
  label: string;
  value: string;
  options: readonly PopupSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
};

export function FormPopupSelect({ label, value, options, onChange, disabled }: Props) {
  return (
    <div className="ui-form-select-row">
      <span className="ui-form-select-label">{label}</span>
      <PopupSelect ariaLabel={label} value={value} options={options} onChange={onChange} disabled={disabled} />
    </div>
  );
}
