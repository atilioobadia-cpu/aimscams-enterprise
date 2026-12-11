import { PopupSelect, type PopupSelectOption } from './PopupSelect';
import { RequiredText } from './RequiredText';

type Props = {
  label: string;
  value: string;
  options: readonly PopupSelectOption[];
  onChange: (value: string) => void;
  disabled?: boolean;
  floatingMenu?: boolean;
};

export function FormPopupSelect({ label, value, options, onChange, disabled, floatingMenu = false }: Props) {
  return (
    <div className="ui-form-select-row">
      <span className="ui-form-select-label"><RequiredText text={label} /></span>
      <PopupSelect ariaLabel={label} value={value} options={options} onChange={onChange} disabled={disabled} floatingMenu={floatingMenu} />
    </div>
  );
}
