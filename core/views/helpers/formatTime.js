// Formatea la hora a HH:MM
// Uso:
// {{formatTime creado}}  → 15:45

module.exports = function(dateString) {
  if (!dateString) return '';

  const date = new Date(dateString);
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');

  return `${h}:${m}`;
};
