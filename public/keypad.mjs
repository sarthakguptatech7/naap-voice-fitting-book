// Keep unfinished digits out of the fitting. An accepted value goes through the
// same validation and review as a spoken change.
export function editDigits(buffer, key, {maximum=100}={}) {
  if (key === 'clear') return '';
  if (key === 'erase') return buffer.slice(0, -1);
  if (['¼', '½', '¾'].includes(key)) {
    const whole = buffer.split('.')[0];
    if (!whole || +whole >= maximum) return buffer;
    const digits = {'¼':'25','½':'5','¾':'75'}[key];
    return whole + (buffer === whole + '.' + digits ? '' : '.' + digits);
  }
  if (key === '.') return buffer && !buffer.includes('.') && +buffer < maximum ? buffer + '.' : buffer;
  if (!/^\d$/.test(key)) return buffer;
  const next = (buffer + key).replace(/^0+(?=\d)/, '');
  return /^\d{1,3}(?:\.\d{0,2})?$/.test(next) && +next <= maximum ? next : buffer;
}

export function validInches(buffer, maximum=100) {
  return /^\d{1,3}(?:\.\d{1,2})?$/.test(buffer) && +buffer >= 1 && +buffer <= maximum && Number.isInteger(+buffer * 4);
}
