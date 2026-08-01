/**
 * Chess.com Stats & Giant Killer Application Logic
 * Fetches player profile, ratings, stats, and scans monthly archives for highest rated victories.
 */

document.addEventListener('DOMContentLoaded', () => {
  // DOM Elements
  const searchForm = document.getElementById('search-form');
  const usernameInput = document.getElementById('username-input');
  const scanDepthSelect = document.getElementById('scan-depth');
  const sampleBtns = document.querySelectorAll('.sample-btn');

  const progressSection = document.getElementById('progress-section');
  const progressStatusTitle = document.getElementById('progress-status-title');
  const progressStatusDesc = document.getElementById('progress-status-desc');
  const progressBarFill = document.getElementById('progress-bar-fill');
  const progressCount = document.getElementById('progress-count');
  const progressPercent = document.getElementById('progress-percent');

  const errorCard = document.getElementById('error-card');
  const errorTitle = document.getElementById('error-title');
  const errorMessage = document.getElementById('error-message');

  const dashboardResults = document.getElementById('dashboard-results');

  // Player Header Elements
  const playerAvatar = document.getElementById('player-avatar');
  const playerStatusBadge = document.getElementById('player-status-badge');
  const playerTitle = document.getElementById('player-title');
  const playerUsername = document.getElementById('player-username');
  const playerProfileLink = document.getElementById('player-profile-link');
  const playerName = document.getElementById('player-name');
  const playerJoined = document.getElementById('player-joined');
  const playerLastOnline = document.getElementById('player-last-online');
  const playerFollowers = document.getElementById('player-followers');

  const qsArchives = document.getElementById('qs-archives');
  const qsGames = document.getElementById('qs-games');
  const qsWins = document.getElementById('qs-wins');

  // Ultimate Trophy Elements
  const ultimateVictimName = document.getElementById('ultimate-victim-name');
  const ultimateVictimRating = document.getElementById('ultimate-victim-rating');
  const ultimateFormat = document.getElementById('ultimate-format');
  const ultimateMethod = document.getElementById('ultimate-method');
  const ultimateColor = document.getElementById('ultimate-color');
  const ultimateDate = document.getElementById('ultimate-date');
  const ultimateUserRating = document.getElementById('ultimate-user-rating');
  const ultimateGameLink = document.getElementById('ultimate-game-link');

  // Format Giant Bodies
  const giantBulletBody = document.getElementById('giant-bullet-body');
  const giantBlitzBody = document.getElementById('giant-blitz-body');
  const giantRapidBody = document.getElementById('giant-rapid-body');
  const giantDailyBody = document.getElementById('giant-daily-body');

  // Stats Grid
  const statsCardsGrid = document.getElementById('stats-cards-grid');

  // Tabs
  const tabBtns = document.querySelectorAll('.tab-btn');
  const tabPanes = document.querySelectorAll('.tab-pane');

  // Initial Event Listeners
  searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const user = usernameInput.value.trim();
    if (user) {
      fetchPlayerData(user);
    }
  });

  sampleBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const user = btn.getAttribute('data-username');
      usernameInput.value = user;
      fetchPlayerData(user);
    });
  });

  // Tab switching
  tabBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      tabBtns.forEach(b => b.classList.remove('active'));
      tabPanes.forEach(p => p.classList.remove('active'));
      
      btn.classList.add('active');
      const targetTab = document.getElementById(btn.getAttribute('data-tab'));
      if (targetTab) {
        targetTab.classList.add('active');
      }
    });
  });

  /**
   * Main Controller Function
   */
  async function fetchPlayerData(rawUsername) {
    const username = rawUsername.toLowerCase().trim();

    // Reset UI
    hideError();
    dashboardResults.classList.add('hidden');
    progressSection.classList.remove('hidden');
    updateProgress(0, 'Connecting to Chess.com API...', 'Fetching player profile & stats');

    try {
      // 1. Fetch Profile & Stats in parallel
      const [profileRes, statsRes, archivesRes] = await Promise.all([
        fetch(`https://api.chess.com/pub/player/${username}`),
        fetch(`https://api.chess.com/pub/player/${username}/stats`),
        fetch(`https://api.chess.com/pub/player/${username}/games/archives`)
      ]);

      if (profileRes.status === 404) {
        throw new Error(`Player "${rawUsername}" was not found on Chess.com.`);
      }

      if (!profileRes.ok || !statsRes.ok) {
        throw new Error(`Chess.com API request failed (HTTP ${profileRes.status}).`);
      }

      const profileData = await profileRes.json();
      const statsData = await statsRes.json();
      const archivesData = archivesRes.ok ? await archivesRes.json() : { archives: [] };

      // Render Base Profile & Stats immediately
      renderProfile(profileData);
      renderStatsOverview(statsData);

      // 2. Process Archives & Find Highest Rated Victories
      const rawArchivesList = archivesData.archives || [];
      const scanDepth = parseInt(scanDepthSelect.value, 10);
      let targetArchives = rawArchivesList;

      if (scanDepth > 0 && rawArchivesList.length > scanDepth) {
        targetArchives = rawArchivesList.slice(-scanDepth);
      }

      qsArchives.textContent = targetArchives.length;

      if (targetArchives.length === 0) {
        updateProgress(100, 'Finished', 'No game archives found for this player.');
        renderDefeatResults([], 0, 0);
        dashboardResults.classList.remove('hidden');
        progressSection.classList.add('hidden');
        return;
      }

      // Scan Archives with progress bar
      const defeatAnalysis = await scanArchives(targetArchives, username);

      // Render Trophy, Defeat Tables, and Top 10 Most Played Opponents
      renderDefeatResults(defeatAnalysis.allWins, defeatAnalysis.totalGamesScanned, defeatAnalysis.totalWins);
      renderMostPlayedOpponents(defeatAnalysis.opponentsMap);

      // Show Dashboard
      progressSection.classList.add('hidden');
      dashboardResults.classList.remove('hidden');

    } catch (err) {
      console.error(err);
      progressSection.classList.add('hidden');
      showError('Error Fetching Data', err.message || 'An unexpected error occurred.');
    }
  }

  /**
   * Render User Profile Header
   */
  function renderProfile(data) {
    playerUsername.textContent = data.username;
    playerProfileLink.href = data.url || `https://www.chess.com/member/${data.username}`;
    
    if (data.avatar) {
      playerAvatar.src = data.avatar;
    } else {
      playerAvatar.src = 'https://www.chess.com/bundles/web/images/user-image.svg';
    }

    if (data.title) {
      playerTitle.textContent = data.title;
      playerTitle.classList.remove('hidden');
    } else {
      playerTitle.classList.add('hidden');
    }

    playerName.textContent = data.name ? data.name : (data.location ? `📍 ${data.location}` : 'Chess Player');
    playerStatusBadge.textContent = (data.status || 'active').toUpperCase();

    if (data.joined) {
      const joinDate = new Date(data.joined * 1000);
      playerJoined.textContent = joinDate.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    } else {
      playerJoined.textContent = 'N/A';
    }

    if (data.last_online) {
      const lastOnlineDate = new Date(data.last_online * 1000);
      playerLastOnline.textContent = lastOnlineDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    } else {
      playerLastOnline.textContent = 'Recently';
    }

    playerFollowers.textContent = data.followers ? data.followers.toLocaleString() : '0';
  }

  /**
   * Render Ratings Overview Grid (Rapid, Blitz, Bullet, Daily)
   */
  function renderStatsOverview(stats) {
    statsCardsGrid.innerHTML = '';

    const formats = [
      { key: 'chess_blitz', label: 'Blitz', icon: 'fa-bolt-lightning', colorClass: 'blitz-color' },
      { key: 'chess_rapid', label: 'Rapid', icon: 'fa-stopwatch', colorClass: 'rapid-color' },
      { key: 'chess_bullet', label: 'Bullet', icon: 'fa-bolt', colorClass: 'bullet-color' },
      { key: 'chess_daily', label: 'Daily', icon: 'fa-calendar-days', colorClass: 'daily-color' }
    ];

    formats.forEach(fmt => {
      const data = stats[fmt.key];
      if (!data) return;

      const currentRating = data.last ? data.last.rating : 'Unrated';
      const bestRating = data.best ? data.best.rating : '--';
      
      const record = data.record || { win: 0, loss: 0, draw: 0 };
      const total = record.win + record.loss + record.draw;
      const winPct = total > 0 ? ((record.win / total) * 100).toFixed(1) : '0.0';
      const lossPct = total > 0 ? ((record.loss / total) * 100).toFixed(1) : '0.0';
      const drawPct = total > 0 ? ((record.draw / total) * 100).toFixed(1) : '0.0';

      const card = document.createElement('div');
      card.className = 'stat-card';
      card.innerHTML = `
        <div class="stat-card-header">
          <div class="stat-title">
            <i class="fa-solid ${fmt.icon} ${fmt.colorClass}"></i>
            <span>${fmt.label}</span>
          </div>
          <span class="format-badge ${fmt.label.toLowerCase()}-bg">${winPct}% Win</span>
        </div>
        <div class="rating-display">
          <span class="current-rating">${currentRating}</span>
          <span class="best-rating">Peak: <strong>${bestRating}</strong></span>
        </div>
        <div class="record-row">
          <span class="rec-win">${record.win.toLocaleString()}W</span>
          <span class="rec-loss">${record.loss.toLocaleString()}L</span>
          <span class="rec-draw">${record.draw.toLocaleString()}D</span>
        </div>
        <div class="winrate-bar-bg" title="Wins: ${winPct}%, Losses: ${lossPct}%, Draws: ${drawPct}%">
          <div class="win-segment" style="width: ${winPct}%;"></div>
          <div class="loss-segment" style="width: ${lossPct}%;"></div>
          <div class="draw-segment" style="width: ${drawPct}%;"></div>
        </div>
      `;
      statsCardsGrid.appendChild(card);
    });

    // Puzzles / Tactics card if available
    if (stats.tactics && stats.tactics.highest) {
      const card = document.createElement('div');
      card.className = 'stat-card';
      card.innerHTML = `
        <div class="stat-card-header">
          <div class="stat-title">
            <i class="fa-solid fa-puzzle-piece" style="color: var(--accent-purple);"></i>
            <span>Puzzles</span>
          </div>
          <span class="format-badge" style="background: rgba(139, 92, 246, 0.15); color: var(--accent-purple);">Tactics</span>
        </div>
        <div class="rating-display">
          <span class="current-rating">${stats.tactics.highest.rating}</span>
          <span class="best-rating">Highest Rating</span>
        </div>
        <div class="record-row">
          <span class="rec-win">Puzzle Rush: ${stats.puzzle_rush && stats.puzzle_rush.best ? stats.puzzle_rush.best.score : 'N/A'}</span>
        </div>
      `;
      statsCardsGrid.appendChild(card);
    }
  }

  /**
   * Scan Monthly Game Archives & Filter Victories + Opponent Head-to-Head Stats
   */
  async function scanArchives(archivesList, username) {
    const wins = [];
    const opponentsMap = {};
    let totalGamesScanned = 0;
    let totalWinsScanned = 0;

    const totalArchives = archivesList.length;

    for (let i = 0; i < totalArchives; i++) {
      const url = archivesList[i];
      const monthLabel = url.split('/').slice(-2).join('/');
      
      const pct = Math.round(((i + 1) / totalArchives) * 100);
      updateProgress(
        pct, 
        `Scanning Archives (${i + 1}/${totalArchives})...`, 
        `Analyzing ${monthLabel} games archive (${totalGamesScanned.toLocaleString()} games scanned)`
      );

      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const data = await res.json();
        const games = data.games || [];

        totalGamesScanned += games.length;

        for (const game of games) {
          // Process all games (both rated and unrated/casual)
          const isWhite = game.white.username.toLowerCase() === username;
          const isBlack = game.black.username.toLowerCase() === username;

          if (!isWhite && !isBlack) continue;

          const userObj = isWhite ? game.white : game.black;
          const oppObj = isWhite ? game.black : game.white;

          const oppName = oppObj.username;
          const oppKey = oppName.toLowerCase();

          // Initialize opponent stats if new
          if (!opponentsMap[oppKey]) {
            opponentsMap[oppKey] = {
              username: oppName,
              totalGames: 0,
              wins: 0,
              losses: 0,
              draws: 0,
              maxRating: 0,
              lastPlayed: new Date((game.end_time || 0) * 1000),
              lastGameUrl: game.url
            };
          }

          const oppStat = opponentsMap[oppKey];
          oppStat.totalGames++;

          const oppRating = oppObj.rating || 0;
          if (oppRating > oppStat.maxRating) {
            oppStat.maxRating = oppRating;
          }

          const gameDate = new Date((game.end_time || 0) * 1000);
          if (gameDate > oppStat.lastPlayed) {
            oppStat.lastPlayed = gameDate;
            oppStat.lastGameUrl = game.url;
          }

          // Check outcome for user vs opponent
          if (userObj.result === 'win') {
            oppStat.wins++;
            totalWinsScanned++;

            wins.push({
              opponentUsername: oppObj.username,
              opponentRating: oppRating,
              userRating: userObj.rating || 0,
              color: isWhite ? 'White' : 'Black',
              timeClass: game.time_class || 'custom',
              timeControl: game.time_control || '',
              endReason: formatWinReason(oppObj.result),
              date: gameDate,
              url: game.url,
              rated: game.rated,
              gameObj: game
            });
          } else if (oppObj.result === 'win') {
            oppStat.losses++;
          } else {
            oppStat.draws++;
          }
        }
      } catch (err) {
        console.warn(`Failed to fetch archive ${url}:`, err);
      }
    }

    updateProgress(100, 'Processing Victory Trophies...', 'Sorting and categorizing highest-rated defeats...');

    return {
      allWins: wins,
      opponentsMap,
      totalGamesScanned,
      totalWins: totalWinsScanned
    };
  }

  /**
   * Render Defeat Results (Trophy Cards & Tables)
   */
  function renderDefeatResults(wins, totalGamesScanned, totalWins) {
    qsGames.textContent = totalGamesScanned.toLocaleString();
    qsWins.textContent = totalWins.toLocaleString();

    if (wins.length === 0) {
      renderNoWinsState();
      return;
    }

    // Sort wins descending by opponent rating
    wins.sort((a, b) => b.opponentRating - a.opponentRating);

    // 1. Ultimate Giant Slayer Overall
    const ultimateWin = wins[0];
    ultimateVictimName.textContent = ultimateWin.opponentUsername;
    ultimateVictimRating.textContent = ultimateWin.opponentRating;
    ultimateFormat.textContent = `${capitalize(ultimateWin.timeClass)} (${ultimateWin.timeControl})`;
    ultimateMethod.textContent = ultimateWin.endReason;
    ultimateColor.textContent = ultimateWin.color === 'White' ? '♔ White' : '♚ Black';
    ultimateDate.textContent = ultimateWin.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    ultimateUserRating.textContent = ultimateWin.userRating;
    ultimateGameLink.href = ultimateWin.url;

    // 2. Format Giants
    const bulletWins = wins.filter(w => w.timeClass === 'bullet');
    const blitzWins = wins.filter(w => w.timeClass === 'blitz');
    const rapidWins = wins.filter(w => w.timeClass === 'rapid');
    const dailyWins = wins.filter(w => w.timeClass === 'daily');

    renderGiantCard(giantBulletBody, bulletWins[0]);
    renderGiantCard(giantBlitzBody, blitzWins[0]);
    renderGiantCard(giantRapidBody, rapidWins[0]);
    renderGiantCard(giantDailyBody, dailyWins[0]);

    // 3. Top 5 Tables per tab
    renderDefeatTable('top-defeats-all', wins.slice(0, 10));
    renderDefeatTable('top-defeats-blitz', blitzWins.slice(0, 5));
    renderDefeatTable('top-defeats-rapid', rapidWins.slice(0, 5));
    renderDefeatTable('top-defeats-bullet', bulletWins.slice(0, 5));
    renderDefeatTable('top-defeats-daily', dailyWins.slice(0, 5));
  }

  /**
   * Helper to render format giant body card
   */
  function renderGiantCard(container, win) {
    if (!win) {
      container.innerHTML = `<div class="no-defeat-box"><i class="fa-solid fa-ghost"></i> No victories recorded in this format yet</div>`;
      return;
    }

    container.innerHTML = `
      <div class="giant-victim-box">
        <div class="victim-name-row">
          <strong>${win.opponentUsername}</strong>
          <span class="victim-rating-badge">${win.opponentRating} ELO</span>
        </div>
        <div class="victim-meta">
          <span><i class="fa-solid fa-hand-fist"></i> ${win.endReason} (${win.color})</span>
          <span><i class="fa-solid fa-calendar"></i> ${win.date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}</span>
        </div>
      </div>
      <a href="${win.url}" target="_blank" rel="noopener" class="game-link-btn">
        <i class="fa-solid fa-up-right-from-square"></i> View Victory Game
      </a>
    `;
  }

  /**
   * Helper to render defeat table
   */
  function renderDefeatTable(containerId, winList) {
    const container = document.getElementById(containerId);
    if (!container) return;

    if (!winList || winList.length === 0) {
      container.innerHTML = `<div class="no-defeat-box">No victories found for this filter.</div>`;
      return;
    }

    let rowsHtml = '';
    winList.forEach((win, index) => {
      rowsHtml += `
        <tr>
          <td><span class="rank-badge">#${index + 1}</span></td>
          <td class="table-opponent">${win.opponentUsername}</td>
          <td><span class="table-rating">${win.opponentRating}</span></td>
          <td>${capitalize(win.timeClass)}</td>
          <td>${win.color === 'White' ? '♔ White' : '♚ Black'}</td>
          <td>${win.endReason}</td>
          <td>${win.date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</td>
          <td><a href="${win.url}" target="_blank" rel="noopener" class="table-link-btn">Game Link <i class="fa-solid fa-external-link"></i></a></td>
        </tr>
      `;
    });

    container.innerHTML = `
      <table class="defeats-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Opponent</th>
            <th>Rating</th>
            <th>Format</th>
            <th>Color</th>
            <th>Method</th>
            <th>Date</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  }

  /**
   * Render Top 10 Most Played Opponents Table
   */
  function renderMostPlayedOpponents(opponentsMap) {
    const container = document.getElementById('most-played-container');
    if (!container) return;

    if (!opponentsMap || Object.keys(opponentsMap).length === 0) {
      container.innerHTML = `<div class="no-defeat-box">No opponent history found.</div>`;
      return;
    }

    const rivalsList = Object.values(opponentsMap);
    // Sort descending by totalGames played
    rivalsList.sort((a, b) => b.totalGames - a.totalGames);

    const top10 = rivalsList.slice(0, 10);

    let rowsHtml = '';
    top10.forEach((rival, index) => {
      const winPct = ((rival.wins / rival.totalGames) * 100).toFixed(1);
      const profileUrl = `https://www.chess.com/member/${rival.username}`;

      rowsHtml += `
        <tr>
          <td><span class="rank-badge">#${index + 1}</span></td>
          <td class="table-opponent">
            <a href="${profileUrl}" target="_blank" rel="noopener" class="profile-external-link" style="color: #fff; text-decoration: none;">
              ${rival.username} <i class="fa-solid fa-arrow-up-right-from-square" style="font-size: 0.75rem; color: var(--text-muted);"></i>
            </a>
          </td>
          <td><strong style="font-family: 'Outfit', sans-serif; font-size: 1.1rem; color: var(--primary-gold);">${rival.totalGames}</strong></td>
          <td>
            <span class="h2h-badge">
              <span class="h2h-w">${rival.wins}W</span> &bull; 
              <span class="h2h-l">${rival.losses}L</span> &bull; 
              <span class="h2h-d">${rival.draws}D</span>
            </span>
          </td>
          <td><span class="winrate-pill">${winPct}% Win</span></td>
          <td><span class="table-rating">${rival.maxRating || '--'}</span></td>
          <td><a href="${rival.lastGameUrl}" target="_blank" rel="noopener" class="table-link-btn">Latest Game <i class="fa-solid fa-external-link"></i></a></td>
        </tr>
      `;
    });

    container.innerHTML = `
      <table class="defeats-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Opponent (Rival)</th>
            <th>Games Played</th>
            <th>Head-to-Head Record</th>
            <th>Win Rate</th>
            <th>Peak Opponent Rating</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    `;
  }

  function renderNoWinsState() {
    ultimateVictimName.textContent = 'No Victories Found';
    ultimateVictimRating.textContent = '0';
    ultimateFormat.textContent = 'N/A';
    ultimateMethod.textContent = 'N/A';
    ultimateColor.textContent = 'N/A';
    ultimateDate.textContent = 'N/A';
    ultimateUserRating.textContent = 'N/A';
    ultimateGameLink.href = '#';

    giantBulletBody.innerHTML = `<div class="no-defeat-box">No victories recorded</div>`;
    giantBlitzBody.innerHTML = `<div class="no-defeat-box">No victories recorded</div>`;
    giantRapidBody.innerHTML = `<div class="no-defeat-box">No victories recorded</div>`;
    giantDailyBody.innerHTML = `<div class="no-defeat-box">No victories recorded</div>`;

    document.getElementById('top-defeats-all').innerHTML = `<div class="no-defeat-box">No recorded rated victories in analyzed archives.</div>`;
  }

  /**
   * Helper Functions
   */
  function updateProgress(percent, title, desc) {
    progressBarFill.style.width = `${percent}%`;
    progressPercent.textContent = `${percent}%`;
    if (title) progressStatusTitle.textContent = title;
    if (desc) progressStatusDesc.textContent = desc;
    progressCount.textContent = `${percent}% complete`;
  }

  function showError(title, msg) {
    errorTitle.textContent = title;
    errorMessage.textContent = msg;
    errorCard.classList.remove('hidden');
  }

  function hideError() {
    errorCard.classList.add('hidden');
  }

  function formatWinReason(result) {
    switch (result) {
      case 'checkmated': return 'Checkmate';
      case 'resigned': return 'Resignation';
      case 'timeout': return 'Timeout';
      case 'abandoned': return 'Abandonment';
      case 'kingofthehill': return 'King of the Hill';
      case 'threecheck': return 'Three Check';
      case 'agreed': return 'Agreed';
      default: return capitalize(result || 'Win');
    }
  }

  function capitalize(str) {
    if (!str) return '';
    return str.charAt(0).toUpperCase() + str.slice(1);
  }
});
