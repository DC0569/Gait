// layout.js - the header, footer and server box shared by every page. Edit them here only.
(() => {
  const page = location.pathname.split('/').pop() || 'index.html';
  const links = [['index.html', 'Home'], ['analyse.html', 'Analyse'], ['history.html', 'History'], ['about.html', 'About']]
    .map(([href, name]) => `<a href="${href}"${href === page ? ' aria-current="page"' : ''}>${name}</a>`).join('');

  document.body.insertAdjacentHTML('afterbegin', `
<header>
  <a class="brand" href="index.html"><h1>StrideSense</h1></a>
  <nav>${links}</nav>
  <button type="button" class="pills" id="modelBadge" popovertarget="serverForm" title="Server settings"><i></i><span id="modelText">Checking…</span></button>
</header>`);

  // The home page is one full screen, so only pages with <main> get the footer.
  document.querySelector('main')?.insertAdjacentHTML('afterend', `
<footer>
  <div><b>© 2027 StrideSense</b> — Vision Transformer-based gait analysis</div>
  <div>Built with PyTorch &amp; Flask · ViT-B/16 Model · B.Tech Major Project</div>
  <a class="about" href="about.html">About</a>
</footer>`);

  document.body.insertAdjacentHTML('beforeend', `
<form class="server" id="serverForm" popover>
  <label for="serverUrl">Server link</label>
  <input type="url" id="serverUrl" placeholder="https://xxxx.trycloudflare.com">
  <small>Leave empty on this PC.</small>
  <button>Save and test</button>
</form>`);
})();
