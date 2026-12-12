// Keep the independent tape reader out of the owner's storage and app lifecycle.
const params = new URLSearchParams(location.search);
const checking = params.has('check');
try {
  if (checking) {
    document.body.replaceChildren();
    await import('./reader.mjs');
  } else await import('./app.mjs');
} catch (error) {
  console.error('Naap failed to open', error?.name);
  const message=document.createElement('p');
  message.textContent='Naap could not load. Check your connection and reload. Your saved slips have not been cleared.';
  message.style.padding='2rem';
  document.body.replaceChildren(message);
}
