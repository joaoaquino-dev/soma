import { formatBRL } from '../utils/currency';

// Reais em destaque, centavos atenuados: o olho lê a ordem de grandeza primeiro.
export default function Money({ value, centsClass = 'opacity-60', className = '' }) {
  const text = formatBRL(value);
  const i = text.lastIndexOf(',');
  return (
    <span className={`num ${className}`}>
      {i < 0 ? text : <>{text.slice(0, i)}<span className={centsClass}>{text.slice(i)}</span></>}
    </span>
  );
}
