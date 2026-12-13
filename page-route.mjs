// Shared by the local server and the published Worker. Fragments are browser-only.
export function publicPage(url) {
  const { pathname, searchParams } = url;
  if (pathname === '/demo') return '/demo.html';
  if (pathname === '/book') return '/book.html';
  if (pathname !== '/' && pathname !== '/index.html') return pathname;
  if (searchParams.has('check') || searchParams.get('book') === '1' ||
      searchParams.get('practice') === '1' || searchParams.get('whatsapp') === 'setup') {
    return '/book.html';
  }
  return '/index.html';
}
