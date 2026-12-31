import { createSectionStores } from './section-store';

// Only for code that runs in the browser: on the server this module is shared
// by every request, so a store kept here would leak text between users.
export const browserStores = createSectionStores(
  (url, init) => fetch(url, init),
  {
    getItem: (key) => sessionStorage.getItem(key),
    setItem: (key, value) => sessionStorage.setItem(key, value),
    removeItem: (key) => sessionStorage.removeItem(key),
  },
);
