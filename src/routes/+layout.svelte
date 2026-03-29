<script lang="ts">
  const year = new Date().getFullYear();
</script>

<svelte:head>
  <title>LH Football Web</title>
  <meta
    name="description"
    content="A web-first modernization of LH Football with legacy file compatibility and NFLverse-powered team generation."
  />
</svelte:head>

<div class="app-shell">
  <header class="site-header">
    <div>
      <p class="eyebrow">LH Games modernization</p>
      <h1>LH Football Web</h1>
    </div>
    <nav>
      <a href="/">Home</a>
      <a href="/teams">Teams</a>
      <a href="/game">Game</a>
      <a href="/season">Season</a>
      <a href="/import">Import</a>
      <a href="/export">Export</a>
    </nav>
  </header>

  <main>
    <slot />
  </main>

  <footer>
    <p>Built with AGPL obligations in mind. Source must remain available to network users.</p>
    <p>&copy; {year} LH Football Web.</p>
  </footer>
</div>

<style>
  :global(body) {
    margin: 0;
    font-family: Arial, Helvetica, sans-serif;
    background: #081321;
    color: #f3f7fb;
  }

  :global(a) {
    color: #8bd3ff;
    text-decoration: none;
  }

  :global(a:hover) {
    text-decoration: underline;
  }

  .app-shell {
    min-height: 100vh;
    display: grid;
    grid-template-rows: auto 1fr auto;
  }

  .site-header,
  footer {
    display: flex;
    justify-content: space-between;
    gap: 1rem;
    align-items: center;
    padding: 1rem 1.5rem;
    background: #0d1f35;
    border-bottom: 1px solid #1e3757;
  }

  footer {
    border-top: 1px solid #1e3757;
    border-bottom: 0;
    font-size: 0.875rem;
    flex-wrap: wrap;
  }

  nav {
    display: flex;
    gap: 1rem;
    flex-wrap: wrap;
  }

  main {
    padding: 1.5rem;
  }

  .eyebrow {
    margin: 0;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 0.75rem;
    color: #8bd3ff;
  }

  h1 {
    margin: 0.25rem 0 0;
    font-size: 1.75rem;
  }
</style>
