type JsdomGlobal = {
  window: {
    localStorage: Storage;
  };
};

const jsdomGlobal = (globalThis as unknown as { jsdom?: JsdomGlobal }).jsdom;

if (jsdomGlobal) {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get: () => jsdomGlobal.window.localStorage,
  });
}
