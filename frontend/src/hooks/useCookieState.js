import { useState, useCallback } from 'react';

function getCookie(name) {
  const match = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)'));
  if (match) return decodeURIComponent(match[2]);
  return null;
}

function setCookie(name, value, days = 30) {
  let expires = '';
  if (days) {
    const date = new Date();
    date.setTime(date.getTime() + days * 24 * 60 * 60 * 1000);
    expires = '; expires=' + date.toUTCString();
  }
  const isSecure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${encodeURIComponent(value)}${expires}; path=/; SameSite=Lax${isSecure}`;
}

function deleteCookie(name) {
  document.cookie = `${name}=; Max-Age=-99999999; path=/;`;
}

export function useCookieState(key, initialValue, daysToExpire = 30) {
  const [storedValue, setStoredValue] = useState(() => {
    try {
      const item = getCookie(key);
      return item ? JSON.parse(item) : initialValue;
    } catch (error) {
      console.warn(`[useCookieState] Error al leer cookie "${key}":`, error);
      return initialValue;
    }
  });

  const setValue = useCallback(
    (value) => {
      try {
        setStoredValue((prev) => {
          const nextValue = typeof value === 'function' ? value(prev) : value;
          setCookie(key, JSON.stringify(nextValue), daysToExpire);
          return nextValue;
        });
      } catch (error) {
        console.error(
          `[useCookieState] Error al guardar cookie "${key}":`,
          error
        );
      }
    },
    [key, daysToExpire]
  );

  const removeValue = useCallback(() => {
    try {
      deleteCookie(key);
      setStoredValue(initialValue);
    } catch (error) {
      console.error(
        `[useCookieState] Error al eliminar cookie "${key}":`,
        error
      );
    }
  }, [key, initialValue]);

  return [storedValue, setValue, removeValue];
}
