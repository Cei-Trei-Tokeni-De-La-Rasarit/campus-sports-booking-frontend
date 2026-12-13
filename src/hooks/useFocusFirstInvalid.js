// Focusul pe primul câmp greșit după o trimitere eșuată a unui formular.
import {useEffect, useRef, useState} from 'react';

/**
 * Pune focusul pe primul câmp cu `aria-invalid="true"` din formular, după
 * fiecare trimitere pentru care s-a cerut asta. Nu face nimic la prima
 * afișare și nici dacă niciun câmp nu e greșit.
 * @return {[React.RefObject<?HTMLFormElement>, function(): void]} Ref-ul
 *     formularului și funcția de apelat în `handleSubmit`, în același
 *     handler în care se setează erorile (ca să fie randate împreună).
 */
export function useFocusFirstInvalid() {
  const formRef = useRef(null);
  const [attempts, setAttempts] = useState(0);

  useEffect(() => {
    if (attempts > 0) {
      formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
    }
  }, [attempts]);

  return [formRef, () => setAttempts((count) => count + 1)];
}
