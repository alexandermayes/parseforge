// Tests inject their own GitHub, Discord and Claude fakes. Anything that slips
// past one fails here instead of calling the real service.
globalThis.fetch = (async () => {
  throw new Error("Tests must not use the network");
}) as typeof fetch;
