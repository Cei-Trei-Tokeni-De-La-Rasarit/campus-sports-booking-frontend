// Culoarea benzii (fundal pastel) și a textului de pe ea (ton închis al
// aceleiași nuanțe, contrast peste 4,5:1) pentru sporturile cunoscute
// (cheia: numele sportului cu litere mici).
const SPORT_STYLES = {
  tenis: {color: '#dcedc8', ink: '#33510f'},
  fotbal: {color: '#d7ecd9', ink: '#1b5227'},
  fitness: {color: '#f8d9d4', ink: '#7a2418'},
  baschet: {color: '#fde0c2', ink: '#7a3a05'},
  înot: {color: '#cfe8f7', ink: '#0d4a73'},
};

/**
 * Culoarea de fundal și culoarea textului pentru banda unui sport. Sporturile
 * necunoscute primesc culori stabile, calculate din nume.
 * @param {string} sport
 * @return {{color: string, ink: string}}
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
  return {color: `hsl(${hash} 60% 90%)`, ink: `hsl(${hash} 55% 25%)`};
}
