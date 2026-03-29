<script lang="ts">
  const milestones = [
    "Import legacy LH football team files into a canonical JSON model.",
    "Generate playable teams from NFLverse historical and current-season data.",
    "Run browser-based single games with human-vs-CPU and CPU-vs-CPU modes.",
    "Persist seasons, leaders, and standings in local storage."
  ];
</script>

<section class="hero">
  <div>
    <p class="label">NFLverse-first pipeline</p>
    <h2>Modernize LH Football without losing the original data model</h2>
    <p>
      This app treats the original LH Football files as compatibility inputs, then converts them into
      typed JSON for the web simulation engine and UI.
    </p>
  </div>
  <div class="card">
    <h3>Implementation status</h3>
    <ul>
      {#each milestones as milestone}
        <li>{milestone}</li>
      {/each}
    </ul>
  </div>
</section>

<section class="grid">
  <article class="card">
    <h3>Legacy compatibility</h3>
    <p>
      The importer understands the original `FOOT.&lt;year&gt;` record layout and can extend to
      league and conference files.
    </p>
  </article>

  <article class="card">
    <h3>NFLverse ingestion</h3>
    <p>
      Historical and modern data are normalized into repeatable season snapshots before ratings are
      generated.
    </p>
  </article>

  <article class="card">
    <h3>Simulation engine</h3>
    <p>
      The game state, play resolution, schedules, and persistence layers are separated so the engine
      can be tested outside the UI.
    </p>
  </article>
</section>

<style>
  .hero,
  .grid {
    display: grid;
    gap: 1rem;
  }

  .hero {
    grid-template-columns: 2fr 1fr;
    align-items: start;
    margin-bottom: 1.5rem;
  }

  .grid {
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  }

  .card {
    background: #0d1f35;
    border: 1px solid #1e3757;
    border-radius: 0.75rem;
    padding: 1rem;
  }

  .label {
    margin: 0;
    color: #8bd3ff;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    font-size: 0.75rem;
  }

  h2,
  h3 {
    margin-top: 0;
  }

  ul {
    margin: 0;
    padding-left: 1.25rem;
  }

  @media (max-width: 800px) {
    .hero {
      grid-template-columns: 1fr;
    }
  }
</style>
