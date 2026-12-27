import { useLanguage } from '../lib/language.jsx';

// The answer row of an OMR sheet. `answer` is known only after the server has marked the question.
export default function Options({ name, options, selected, answer, onSelect, disabled }) {
  const { t, letters } = useLanguage();
  const marked = answer !== undefined && answer !== null;
  return (
    <div className="options" role="radiogroup" aria-label={t('chooseAnswer')}>
      {options.map((o, i) => {
        const right = marked && i === answer, wrong = marked && i === selected && i !== answer;
        return (
          <label key={i} className={`option${selected === i ? ' picked' : ''}${right ? ' right' : ''}${wrong ? ' wrong' : ''}${marked ? ' marked' : ''}`}>
            <input type="radio" name={name} checked={selected === i} disabled={disabled || marked} onChange={() => onSelect(i)} />
            <span className="bubble" aria-hidden="true">{letters[i]}</span>
            <span className="option-text">{o}</span>
            {right && <em>{t(selected === i ? 'markedRight' : 'rightAnswer')}</em>}
            {wrong && <em>{t('yourWrong')}</em>}
          </label>
        );
      })}
    </div>
  );
}
