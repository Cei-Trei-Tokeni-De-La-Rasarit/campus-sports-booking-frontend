// Pictograma și culoarea benzii de pe cardul catalogului, pentru sporturile
// cunoscute (cheia: numele sportului cu litere mici).
const SPORT_STYLES = {
  tenis: {icon: '🎾', color: '#dcedc8'},
  fotbal: {icon: '⚽', color: '#d7ecd9'},
  fitness: {icon: '🏋️', color: '#f8d9d4'},
  baschet: {icon: '🏀', color: '#fde0c2'},
  înot: {icon: '🏊', color: '#cfe8f7'},
};

const DEFAULT_ICON = '🏅';

/**
 * Pictograma și culoarea de fundal pentru un sport. Sporturile necunoscute
 * primesc o culoare stabilă, calculată din nume.
 * @param {string} sport
 * @return {{icon: string, color: string}}
 */
export function getSportStyle(sport) {
  const name = sport.trim().toLowerCase();
  if (SPORT_STYLES[name]) {
    return SPORT_STYLES[name];
  }
  let hash = 0;
  for (const character of name) {
    hash = (hash * 31 + character.codePointAt(0)) % 360;
  }
  return {icon: DEFAULT_ICON, color: `hsl(${hash} 60% 88%)`};
}
