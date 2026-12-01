(() => {
  'use strict';

  const rawFile = location.pathname.split('/').pop().toLowerCase();
  const fileName = (!rawFile || rawFile === 'index.html') ? 'index.html' : rawFile;
  const isRoomPage = (fileName === 'sirkel-room.html');
  const views = ['sirkelDiscover', 'sirkelMine', 'sirkelRoom', 'sirkelChoose'];

  // Helper functions
  const say = msg => {
    if (window.MR && typeof window.MR.say === 'function') {
      window.MR.say(msg);
      return;
    }
    const toastMsg = document.getElementById('toastMsg');
    const toastEl = document.getElementById('toast');
    if (toastMsg) toastMsg.textContent = msg;
    if (toastEl && window.bootstrap) {
      const toast = window.bootstrap.Toast.getOrCreateInstance(toastEl, { delay: 2000 });
      toast.show();
    }
  };

  const burst = (x, y) => {
    if (window.MR && typeof window.MR.burstLikes === 'function') {
      window.MR.burstLikes(x, y);
      return;
    }
    const emojis = ['❤️', '🔥', '✨', '🎵', '👏'];
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const p = document.createElement('span');
        p.className = 'mr-floating-particle';
        p.textContent = emojis[Math.floor(Math.random() * emojis.length)];
        p.style.setProperty('--rx', ((Math.random() - 0.5) * 80).toFixed(0) + 'px');
        p.style.setProperty('--rr', ((Math.random() - 0.5) * 40).toFixed(0) + 'deg');
        p.style.left = (x !== undefined ? x : (window.innerWidth - 80)) + 'px';
        p.style.top = (y !== undefined ? y : (window.innerHeight - 90)) + 'px';
        document.body.appendChild(p);
        setTimeout(() => p.remove(), 1400);
      }, i * 60);
    }
  };

  const escapeHtml = str => {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  };

  // Switch between views
  const showView = name => {
    const inRoom = (name === 'sirkelRoom');
    views.forEach(id => {
      const view = document.getElementById(id);
      if (view) view.classList.toggle('d-none', id !== name);
    });

    const topline = document.querySelector('.sirkel-topline');
    if (topline) {
      topline.classList.toggle('d-none', name !== 'sirkelDiscover');
    }

    const layout = document.querySelector('.layout');
    if (layout) {
      layout.classList.toggle('sirkel-choose-layout', name === 'sirkelChoose');
      layout.classList.toggle('sirkel-chat-closed', !inRoom);
    }

    const rightSidebar = document.querySelector('.target-chat-sidebar');
    if (rightSidebar) {
      rightSidebar.classList.toggle('d-none', !inRoom);
    }

    document.body.classList.toggle('in-sirkel-room', inRoom);

    document.querySelectorAll('.sirkel-tab').forEach(tab => tab.classList.remove('active'));
    if (name === 'sirkelDiscover') {
      document.querySelector('.sirkel-tab[href="sirkel-kita.html"]')?.classList.add('active');
    }
    if (name === 'sirkelMine') {
      document.querySelector('.sirkel-tab[href="sirkel-sendiri.html"]')?.classList.add('active');
    }

    // When viewing sirkelRoom, synchronize state
    setJoinedState(inRoom);
  };

  // Parse room song label into { title, artist, display }
  const parseRoomSong = raw => {
    const cleaned = (raw || '')
      .replace(/^♪\s*(Playing:|Sedang diputar:)?\s*/i, '')
      .replace(/^(Playing:|Sedang diputar:)\s*/i, '')
      .trim();
    if (!cleaned) return { title: 'Evaluasi', artist: 'Hindia', display: 'Evaluasi - Hindia' };
    if (cleaned.includes('·') || cleaned.includes('—')) {
      const sep = cleaned.includes('·') ? '·' : '—';
      const parts = cleaned.split(sep).map(s => s.trim()).filter(Boolean);
      if (parts.length >= 2) {
        return { title: parts.slice(1).join(' '), artist: parts[0], display: `${parts.slice(1).join(' ')} - ${parts[0]}` };
      }
    }
    const dashParts = cleaned.split(' - ').map(s => s.trim()).filter(Boolean);
    if (dashParts.length >= 2) {
      return { title: dashParts[0], artist: dashParts.slice(1).join(' - '), display: `${dashParts[0]} - ${dashParts.slice(1).join(' - ')}` };
    }
    return { title: cleaned, artist: 'MoodRoom', display: cleaned };
  };

  const syncRoomPlayerUI = state => {
    if (!state) return;
    const dashParts = (state.title || '').split(' - ').map(s => s.trim());
    const songTitle = dashParts[0] || state.title || 'Evaluasi';
    const songArtist = dashParts.slice(1).join(' - ') || 'MoodRoom Artist';

    const trackTitleEl = document.getElementById('roomTrackTitle');
    if (trackTitleEl) trackTitleEl.textContent = songTitle;

    const trackArtistEl = document.getElementById('roomTrackArtist');
    if (trackArtistEl) trackArtistEl.textContent = songArtist;

    const liveNowEl = document.getElementById('liveRoomNowPlaying');
    if (liveNowEl) liveNowEl.textContent = `♪ ${songTitle} · ${songArtist}`;

    const roomPlayBtn = document.getElementById('roomPlay');
    if (roomPlayBtn) {
      roomPlayBtn.innerHTML = state.playing
        ? '<i class="bi bi-pause-fill"></i> Jeda'
        : '<i class="bi bi-play-fill"></i> Putar';
    }

    const progSpan = document.querySelector('.room-track-progress span');
    if (progSpan) progSpan.style.width = `${Math.max(0, Math.min(100, Number(state.pct) || 0))}%`;

    const timesEl = document.querySelector('.room-track-times');
    if (timesEl) {
      timesEl.innerHTML = `<small>${state.curStr || '0:00'}</small><small>${state.totalStr || '3:31'}</small>`;
    }

    const volEl = document.querySelector('.room-volume');
    if (volEl) {
      const volPct = Math.max(0, Math.min(100, (Number(state.volume) || 0) * 10));
      volEl.innerHTML = `<i class="bi bi-volume-${volPct === 0 ? 'mute' : 'up'}"></i> ${volPct}% · Volume saya`;
    }

    const coverEl = document.querySelector('.room-album-cover');
    if (coverEl) {
      if (state.cover) {
        coverEl.style.background = `url('${state.cover}') center/cover no-repeat`;
        coverEl.querySelectorAll('span, i').forEach(el => el.classList.add('d-none'));
      } else {
        coverEl.style.background = '';
        coverEl.querySelectorAll('span, i').forEach(el => el.classList.remove('d-none'));
      }
    }
  };

  const updateQueueSummary = () => {
    const list = document.getElementById('roomRequestList');
    if (!list) return;
    const rows = [...list.querySelectorAll('.room-request-row')];
    const playingCount = rows.filter(r => r.classList.contains('is-playing')).length;
    const acceptedCount = rows.filter(r => !r.classList.contains('is-playing') && r.querySelector('.room-request-status')?.classList.contains('accepted')).length;
    const waitingCount = rows.filter(r => !r.classList.contains('is-playing') && r.querySelector('.room-request-status')?.classList.contains('waiting')).length;

    const pEl = document.getElementById('queuePlayingCount');
    if (pEl) pEl.textContent = `${playingCount} diputar`;
    const aEl = document.getElementById('queueAcceptedCount');
    if (aEl) aEl.textContent = `${acceptedCount} diterima`;
    const summaryP = pEl?.closest('p');
    if (summaryP && aEl) {
      summaryP.innerHTML = `<b id="queuePlayingCount">${playingCount} diputar</b> · <b id="queueAcceptedCount">${acceptedCount} diterima</b> · ${waitingCount} menunggu persetujuan`;
    }
  };

  const promoteRowToPlaying = row => {
    const list = document.getElementById('roomRequestList');
    if (!list || !row) return null;

    const prevPlaying = list.querySelector('.room-request-row.is-playing');
    if (prevPlaying && prevPlaying !== row) {
      prevPlaying.classList.remove('is-playing');
      const prevStatus = prevPlaying.querySelector('.room-request-status');
      if (prevStatus) {
        prevStatus.className = 'room-request-status accepted';
        prevStatus.innerHTML = '<i class="bi bi-check-circle"></i> Selesai · Antre ulang';
      }
      const prevActions = prevPlaying.querySelector('.room-request-actions');
      if (prevActions) {
        prevActions.innerHTML = '<button type="button" class="btn btn-pink btn-xs queue-advance">Majukan</button>';
      }
      list.appendChild(prevPlaying);
    }

    row.classList.add('is-playing');
    const avatarText = row.querySelector('.room-request-avatar')?.textContent?.trim() || 'MR';
    const metaText = row.querySelector('.room-request-song span')?.textContent || '';
    const requesterMatch = metaText.match(/@[A-Za-z0-9_.]+/);
    const requester = requesterMatch ? requesterMatch[0] : '@host';

    const statusEl = row.querySelector('.room-request-status');
    if (statusEl) {
      statusEl.className = 'room-request-status';
      statusEl.innerHTML = `<i class="bi bi-soundwave"></i> Giliran ${escapeHtml(requester)}`;
    }
    const actionsEl = row.querySelector('.room-request-actions');
    if (actionsEl) {
      actionsEl.innerHTML = '<span class="room-playing-label">Diputar</span>';
    }
    if (list.firstElementChild !== row) {
      list.prepend(row);
    }

    const turnLabel = document.querySelector('.room-turn-label');
    if (turnLabel) {
      turnLabel.innerHTML = `<span>${escapeHtml(avatarText)}</span> Giliran ${escapeHtml(requester)}`;
    }

    const boldEl = row.querySelector('.room-request-song b');
    const songTitle = boldEl?.childNodes?.[0]?.textContent?.trim() || row.dataset.song || '';
    const songArtist = boldEl?.querySelector('small')?.textContent?.replace(/^[—–-]\s*/, '').trim() || '';
    updateQueueSummary();
    return songArtist ? `${songTitle} - ${songArtist}` : songTitle;
  };

  const syncRoomQueueForActiveSong = (rawSong, hostLabel = '@host') => {
    const list = document.getElementById('roomRequestList');
    if (!list) return;
    const parsed = parseRoomSong(rawSong);
    const rows = [...list.querySelectorAll('.room-request-row')];
    const match = rows.find(r => (r.dataset.song || '').toLowerCase().trim() === parsed.title.toLowerCase().trim());
    if (match) {
      promoteRowToPlaying(match);
      return;
    }
    const playingRow = list.querySelector('.room-request-row.is-playing') || rows[0];
    if (!playingRow) return;
    const cleanHost = (hostLabel || '@host').replace(/^Host:\s*/i, '').trim();
    const avatarInitial = cleanHost.replace(/^@/, '').substring(0, 2).toUpperCase() || 'HO';
    playingRow.dataset.song = parsed.title;
    const avatarEl = playingRow.querySelector('.room-request-avatar');
    if (avatarEl) avatarEl.textContent = avatarInitial;
    const songEl = playingRow.querySelector('.room-request-song');
    if (songEl) {
      songEl.innerHTML = `<b>${escapeHtml(parsed.title)} <small>— ${escapeHtml(parsed.artist)}</small></b><span>Diputar oleh ${escapeHtml(cleanHost)} · LIVE</span>`;
    }
    const statusEl = playingRow.querySelector('.room-request-status');
    if (statusEl) {
      statusEl.className = 'room-request-status';
      statusEl.innerHTML = `<i class="bi bi-soundwave"></i> Giliran ${escapeHtml(cleanHost)}`;
    }
    const turnLabel = document.querySelector('.room-turn-label');
    if (turnLabel) {
      turnLabel.innerHTML = `<span>${escapeHtml(avatarInitial)}</span> Giliran ${escapeHtml(cleanHost)}`;
    }
    updateQueueSummary();
  };

  const playNextFromRoomQueue = () => {
    const list = document.getElementById('roomRequestList');
    if (!list) return false;
    const nextRow = list.querySelector('.room-request-row:not(.is-playing) .room-request-status.accepted')?.closest('.room-request-row');
    if (!nextRow) return false;
    const songDisplay = promoteRowToPlaying(nextRow);
    if (!songDisplay) return false;
    playRoomTrack(songDisplay);
    say(`Memutar berikutnya di room: ${songDisplay} ⏭️`);
    return true;
  };

  window.MR_ROOM_NEXT = playNextFromRoomQueue;

  const playRoomTrack = rawSong => {
    const parsed = parseRoomSong(rawSong);
    if (window.MR && typeof window.MR.playTitle === 'function') {
      window.MR.playTitle(parsed.display);
      if (typeof window.MR.getPlayerState === 'function') {
        syncRoomPlayerUI(window.MR.getPlayerState());
      }
    } else {
      syncRoomPlayerUI({
        title: parsed.display,
        playing: false,
        pct: 0,
        curStr: '0:00',
        totalStr: '3:31',
        volume: 7,
        cover: ''
      });
    }
  };

  document.addEventListener('mr:player-state', event => {
    if (document.body.classList.contains('in-sirkel-room')) {
      syncRoomPlayerUI(event.detail);
    }
  });

  // Sync Room Information in Right Sidebar
  const syncRoomInfo = (name, host, avatar, nowPlaying, listeners) => {
    const roomNameEl = document.getElementById('roomName');
    if (roomNameEl && name) roomNameEl.textContent = name;

    const titleEl = document.getElementById('liveRoomTitle');
    if (titleEl && name) titleEl.textContent = name;

    const hostEl = document.getElementById('liveRoomHost');
    if (hostEl && host) hostEl.textContent = host.startsWith('Host:') ? host : `Host: ${host}`;

    const avatarEl = document.getElementById('liveRoomAvatar');
    if (avatarEl && avatar) avatarEl.textContent = avatar;

    const nowPlayingEl = document.getElementById('liveRoomNowPlaying');
    if (nowPlayingEl && nowPlaying) nowPlayingEl.textContent = nowPlaying.startsWith('♪') ? nowPlaying : `♪ ${nowPlaying}`;

    const listenersEl = document.getElementById('listeners');
    if (listenersEl && listeners) listenersEl.textContent = listeners;
  };

  // Right Chat Elements
  const liveChatMessages = document.getElementById('liveChatMessages');
  const liveMessageInput = document.getElementById('liveMessageInput');
  const sendLiveMessage = document.getElementById('sendLiveMessage');
  const liveChatForm = document.getElementById('liveChatForm');
  const joinBtn = document.getElementById('joinBtn');
  const closeLiveChat = document.getElementById('closeLiveChat');
  const listenersEl = document.getElementById('listeners');
  const liveChatPrompt = document.getElementById('liveChatPrompt');
  const liveChatPinnedText = document.getElementById('liveChatPinnedText');

  // Track joined state
  let joined = isRoomPage;

  const setJoinedState = isJoined => {
    joined = isJoined;
    if (liveMessageInput) {
      liveMessageInput.disabled = !joined;
      liveMessageInput.placeholder = joined ? 'Tulis pesan ke room...' : 'Gabung untuk ikut ngobrol...';
    }
    if (sendLiveMessage) {
      sendLiveMessage.disabled = !joined;
    }
    if (joinBtn) {
      if (isRoomPage) {
        joinBtn.innerHTML = '<i class="bi bi-box-arrow-right"></i> Keluar Room';
      } else {
        joinBtn.innerHTML = joined
          ? '<i class="bi bi-box-arrow-right"></i> Keluar Nongkrong'
          : '<i class="bi bi-headphones"></i> Gabung Nongkrong';
      }
    }
    if (liveChatPrompt) {
      liveChatPrompt.innerHTML = joined
        ? 'Reaksi cepat ke room? 👀'
        : 'Reaksi cepat setelah bergabung? 👀<small>Gabung untuk ikut ngobrol.</small>';
    }
    if (liveChatPinnedText) {
      liveChatPinnedText.textContent = joined
        ? 'Live chat room · Obrolan tersinkron'
        : 'Pratinjau live chat · Gabung untuk ikut mengirim';
    }
  };

  // Initialize joined state
  setJoinedState(isRoomPage);

  // Send message to live chat
  const sendChatMessage = (text, isReaction = false) => {
    const trimmed = (text || '').trim();
    if (!trimmed) return;

    if (!joined) {
      setJoinedState(true);
      say('Bergabung ke obrolan room 🎉');
    }

    if (!liveChatMessages) return;

    // Get current session or fallback
    let userName = '@dimas';
    let userAvatar = 'DI';
    try {
      const session = JSON.parse(localStorage.getItem('moodroom_session') || 'null');
      if (session && session.username) {
        userName = session.username.startsWith('@') ? session.username : `@${session.username}`;
        userAvatar = (session.name || session.username).substring(0, 2).toUpperCase();
      }
    } catch (_) {}

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    const msgEl = document.createElement('div');
    msgEl.className = 'target-chat-message mine';
    msgEl.innerHTML = `
      <span class="target-chat-avatar pink">${userAvatar}</span>
      <div>
        <small>${userName} · <em>Kamu</em> · ${timeStr}</small>
        <p>${escapeHtml(trimmed)}</p>
      </div>
    `;

    liveChatMessages.appendChild(msgEl);
    liveChatMessages.scrollTop = liveChatMessages.scrollHeight;

    if (liveMessageInput) {
      liveMessageInput.value = '';
    }

    // Visual burst particles
    const rect = sendLiveMessage ? sendLiveMessage.getBoundingClientRect() : null;
    if (rect) {
      burst(rect.left + rect.width / 2, rect.top);
    } else {
      burst();
    }

    // Auto simulated response from other room members to make it lively
    if (!isReaction) {
      triggerSimulatedResponse(trimmed);
    }
  };

  // Simulated member replies
  const memberReplies = [
    { name: 'Andi', handle: '@andi', avatar: 'AN', text: 'Setuju banget sama lagunya! 🔥' },
    { name: 'Rina', handle: '@rina', avatar: 'RI', text: 'Mantap, vibes lagunya pas banget ✨' },
    { name: 'Budi', handle: '@budi', avatar: 'BU', text: 'Kopi + lagu ini nikmat pol ☕' },
    { name: 'Andi', handle: '@andi', avatar: 'AN', text: 'Habis ini giliran siapa nih yang antre? 👀' },
    { name: 'Rina', handle: '@rina', avatar: 'RI', text: 'Gas terus, jangan sampai berhenti musiknya 🎶' }
  ];

  let replyTimer = null;
  const triggerSimulatedResponse = userMsg => {
    clearTimeout(replyTimer);
    replyTimer = setTimeout(() => {
      if (!liveChatMessages) return;
      const pick = memberReplies[Math.floor(Math.random() * memberReplies.length)];
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const replyEl = document.createElement('div');
      replyEl.className = 'target-chat-message';
      replyEl.innerHTML = `
        <span class="target-chat-avatar">${pick.avatar}</span>
        <div>
          <small>${pick.handle} · ${timeStr}</small>
          <p>${escapeHtml(pick.text)}</p>
        </div>
      `;
      liveChatMessages.appendChild(replyEl);
      liveChatMessages.scrollTop = liveChatMessages.scrollHeight;
    }, 1800);
  };

  // Chat form submit
  if (liveChatForm) {
    liveChatForm.addEventListener('submit', e => {
      e.preventDefault();
      if (liveMessageInput) {
        sendChatMessage(liveMessageInput.value);
      }
    });
  } else if (sendLiveMessage) {
    sendLiveMessage.addEventListener('click', e => {
      e.preventDefault();
      if (liveMessageInput) {
        sendChatMessage(liveMessageInput.value);
      }
    });
  }

  // Allow enter key on liveMessageInput if no form
  if (liveMessageInput && !liveChatForm) {
    liveMessageInput.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        e.preventDefault();
        sendChatMessage(liveMessageInput.value);
      }
    });
  }

  // Quick reactions
  document.addEventListener('click', e => {
    const reactBtn = e.target.closest('[data-live-react]');
    if (!reactBtn) return;
    const emoji = reactBtn.dataset.liveReact;
    if (emoji) {
      const rect = reactBtn.getBoundingClientRect();
      burst(rect.left + rect.width / 2, rect.top);
      sendChatMessage(emoji, true);
    }
  });

  // Join button click handler
  if (joinBtn) {
    joinBtn.addEventListener('click', e => {
      if (isRoomPage) {
        // If on sirkel-room.html, clicking Keluar Room takes user back to sirkel-sendiri.html
        say('Keluar dari room...');
        setTimeout(() => {
          location.href = 'sirkel-sendiri.html';
        }, 350);
        return;
      }

      setJoinedState(!joined);

      if (joined) {
        if (listenersEl) {
          const c = (parseInt(listenersEl.textContent, 10) || 42) + 1;
          listenersEl.textContent = c;
          listenersEl.classList.add('sirkel-counter-pulse');
          setTimeout(() => listenersEl.classList.remove('sirkel-counter-pulse'), 400);
        }
        const r = e.currentTarget.getBoundingClientRect();
        burst(r.left + r.width / 2, r.top);
        say('Kamu bergabung ke room! 🎉');
        if (liveMessageInput) liveMessageInput.focus();

        if (liveChatMessages) {
          const sysNote = document.createElement('div');
          sysNote.className = 'target-chat-system-note';
          sysNote.textContent = 'Kamu baru saja bergabung ke room ✨';
          liveChatMessages.appendChild(sysNote);
          liveChatMessages.scrollTop = liveChatMessages.scrollHeight;
        }

        if (window.MR && typeof window.MR.playTitle === 'function') {
          window.MR.playTitle('Peradaban - .Feast');
        }
      } else {
        if (listenersEl) {
          const c = Math.max(1, (parseInt(listenersEl.textContent, 10) || 43) - 1);
          listenersEl.textContent = c;
        }
        say('Kamu keluar dari nongkrong');
      }
    });
  }

  // Close live chat
  if (closeLiveChat) {
    closeLiveChat.addEventListener('click', () => {
      const layout = document.querySelector('.layout');
      if (layout) {
        layout.classList.add('sirkel-chat-closed');
        say('Chat disembunyikan. Klik ikon chat di pemutar untuk membuka kembali 💬');
      }
    });
  }

  // Toggle chat via player or global event
  document.addEventListener('mr:chat-toggle', () => {
    if (!document.body.classList.contains('in-sirkel-room')) return;
    const layout = document.querySelector('.layout');
    if (layout) {
      layout.classList.toggle('sirkel-chat-closed');
      const isClosed = layout.classList.contains('sirkel-chat-closed');
      say(isClosed ? 'Chat disembunyikan' : 'Chat dibuka 💬');
    }
  });

  // Global click delegations for views & actions
  document.addEventListener('click', event => {
    const viewButton = event.target.closest('[data-sirkel-view]');
    if (viewButton) {
      const view = viewButton.dataset.sirkelView;
      if (view === 'discover') {
        if (fileName === 'sirkel.html' || fileName === 'sirkel') {
          location.href = 'sirkel-kita.html';
        } else {
          showView('sirkelDiscover');
        }
      }
      if (view === 'mine') {
        if (fileName === 'sirkel.html' || fileName === 'sirkel') {
          location.href = 'sirkel-sendiri.html';
        } else {
          showView('sirkelMine');
        }
      }
      if (view === 'choose') {
        if (fileName === 'sirkel.html' || fileName === 'sirkel') {
          showView('sirkelChoose');
        } else {
          location.href = 'sirkel.html';
        }
      }
      return;
    }

    const switchBtn = event.target.closest('[data-room-filter="switch"]');
    if (switchBtn) {
      event.preventDefault();
      location.href = 'sirkel.html';
      return;
    }

    // Join public room card click
    const joinPublicBtn = event.target.closest('.join-public');
    if (joinPublicBtn) {
      const room = joinPublicBtn.dataset.room || 'Sirkel Live';
      const card = joinPublicBtn.closest('.public-room-card');
      const host = card?.querySelector('.target-hostline b')?.textContent || '@host';
      const avatar = card?.querySelector('.target-host-avatar')?.textContent || 'BU';
      const playing = card?.querySelector('.target-room-info span:last-child')?.textContent || '♪ Playing';
      const listenersText = card?.querySelector('.target-room-info span:first-child')?.textContent || '42';
      const listenersCount = listenersText.match(/\d+/)?.[0] || '42';

      syncRoomInfo(room, host, avatar, playing, listenersCount);
      const roomCodeEl = document.getElementById('roomCodeLabel');
      if (roomCodeEl) roomCodeEl.textContent = '#' + room.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
      const ownerEl = document.getElementById('roomOwnerLabel');
      if (ownerEl) ownerEl.textContent = host;
      const memberMetaEl = document.getElementById('roomMemberMeta');
      if (memberMetaEl) memberMetaEl.textContent = `${listenersCount} Pendengar`;
      syncRoomQueueForActiveSong(playing, host);
      showView('sirkelRoom');
      playRoomTrack(playing);
      return;
    }

    // Open room from private sirkel
    const openRoomBtn = event.target.closest('.open-room');
    if (openRoomBtn) {
      const room = openRoomBtn.dataset.room || 'Kost Mamang';
      const card = openRoomBtn.closest('.private-dashboard-card');
      const cardSong = card?.querySelector('.private-queue-strip small')?.textContent || 'Sedang diputar: Hindia — Evaluasi';
      const cardOwner = (card?.querySelector('.private-owner-line')?.textContent || 'Pemilik: @dimas (kamu)').replace(/^Pemilik:\s*/i, '');
      const cardCode = (card?.querySelector('.private-code-line b')?.textContent || 'Kode: #KOST-MAMANG').replace(/^Kode:\s*/i, '');
      const cardMembers = card?.querySelector('.private-members small')?.textContent || '4 Member';
      const parsed = parseRoomSong(cardSong);

      if (fileName === 'sirkel-room.html') {
        syncRoomInfo(room, `Host: ${cardOwner}`, room.substring(0, 2).toUpperCase(), `${parsed.title} · ${parsed.artist}`, cardMembers.match(/\d+/)?.[0] || '4');
        playRoomTrack(parsed.display);
        say(`Membuka room ${room}`);
      } else {
        location.href = `sirkel-room.html?room=${encodeURIComponent(room)}&song=${encodeURIComponent(parsed.display)}&host=${encodeURIComponent(cardOwner)}&code=${encodeURIComponent(cardCode)}&members=${encodeURIComponent(cardMembers)}`;
      }
      return;
    }

    // Back button
    const backBtn = event.target.closest('#backSirkel, .back-to-discover');
    if (backBtn) {
      event.preventDefault();
      showView('sirkelDiscover');
      return;
    }

    // Copy room code buttons
    const copyBtn = event.target.closest('#copyRoomCode, #copyOwnRoom, #copyFriendRoom');
    if (copyBtn) {
      let code = '#KOST-MAMANG';
      if (copyBtn.id === 'copyFriendRoom') code = '#PULANG-PELAN';
      navigator.clipboard?.writeText(code).catch(() => {});
      say(`Kode room disalin: ${code} 📋`);
      return;
    }

    // Share link buttons
    const shareBtn = event.target.closest('#shareRoomLink, #sharePrivate, #shareFriendRoom');
    if (shareBtn) {
      navigator.clipboard?.writeText(location.href).catch(() => {});
      say('Link room disalin ke clipboard 🔗');
      return;
    }

    // Leave room button in room header
    const leaveBtn = event.target.closest('#leaveRoom');
    if (leaveBtn) {
      say('Keluar dari room...');
      if (isRoomPage) {
        setTimeout(() => {
          location.href = 'sirkel-sendiri.html';
        }, 300);
      } else {
        showView('sirkelDiscover');
      }
      return;
    }

    // Room audio controls
    const roomPlayBtn = event.target.closest('#roomPlay');
    if (roomPlayBtn) {
      const mainPlayBtn = document.getElementById('playBtn');
      if (mainPlayBtn) {
        mainPlayBtn.click();
        const isPaused = mainPlayBtn.querySelector('.bi-play-fill');
        roomPlayBtn.innerHTML = isPaused
          ? '<i class="bi bi-play-fill"></i> Putar'
          : '<i class="bi bi-pause-fill"></i> Jeda';
      }
      return;
    }

    const roomNextBtn = event.target.closest('#roomNext');
    if (roomNextBtn) {
      if (!playNextFromRoomQueue()) {
        const mainNextBtn = document.getElementById('nextBtn');
        if (mainNextBtn) mainNextBtn.click();
        say('Memutar lagu berikutnya ⏭️');
      }
      return;
    }

    // Queue buttons: Accept, Reject, Advance
    const queueAccept = event.target.closest('.queue-accept');
    if (queueAccept) {
      const row = queueAccept.closest('.room-request-row');
      if (row) {
        const statusEl = row.querySelector('.room-request-status');
        if (statusEl) {
          statusEl.className = 'room-request-status accepted';
          statusEl.innerHTML = '<i class="bi bi-check-circle"></i> Diterima · Berikutnya';
        }
        const actionsEl = row.querySelector('.room-request-actions');
        if (actionsEl) {
          actionsEl.innerHTML = '<button type="button" class="btn btn-pink btn-xs queue-advance">Majukan</button>';
        }
        updateQueueSummary();
        say('Pengajuan lagu diterima ✅');
      }
      return;
    }

    const queueReject = event.target.closest('.queue-reject');
    if (queueReject) {
      const row = queueReject.closest('.room-request-row');
      if (row) {
        row.style.opacity = '0.3';
        row.style.transition = 'opacity 0.3s';
        setTimeout(() => { row.remove(); updateQueueSummary(); }, 300);
        say('Pengajuan lagu ditolak ❌');
      }
      return;
    }

    const queueAdvance = event.target.closest('.queue-advance');
    if (queueAdvance) {
      const row = queueAdvance.closest('.room-request-row');
      const list = document.getElementById('roomRequestList');
      if (row && list) {
        const playingRow = list.querySelector('.is-playing');
        if (playingRow && playingRow.nextSibling !== row) {
          list.insertBefore(row, playingRow.nextSibling);
        }
        updateQueueSummary();
        say('Lagu dimajukan ke antrean berikutnya ⏭️');
      }
      return;
    }

    // Request song button
    const requestSongBtn = event.target.closest('#requestSongBtn');
    if (requestSongBtn) {
      const title = prompt('Masukkan judul lagu dan artis yang ingin diajukan:', 'Sore — Menari');
      if (title && title.trim()) {
        const list = document.getElementById('roomRequestList');
        if (list) {
          const parsedReq = parseRoomSong(title.trim());
          const newRow = document.createElement('div');
          newRow.className = 'room-request-row';
          newRow.dataset.song = parsedReq.title;
          newRow.innerHTML = `
            <span class="room-request-avatar pink">DI</span>
            <div class="room-request-song"><b>${escapeHtml(parsedReq.title)} <small>— ${escapeHtml(parsedReq.artist)}</small></b><span>Diajukan @dimas (kamu) · baru saja</span></div>
            <div class="room-request-status waiting"><i class="bi bi-clock"></i> Menunggu</div>
            <div class="room-request-actions"><button type="button" class="btn btn-pink btn-xs queue-accept">Terima</button><button type="button" class="btn btn-outline-pink btn-xs queue-reject">Tolak</button></div>
          `;
          list.appendChild(newRow);
          updateQueueSummary();
          say(`Lagu "${title.trim()}" berhasil diajukan 🎵`);
        }
      }
      return;
    }

    // Create room button
    const createRoomBtn = event.target.closest('#createRoomBtn');
    if (createRoomBtn) {
      const roomName = prompt('Beri nama room privat kamu:', 'Sirkel Santai');
      if (roomName && roomName.trim()) {
        say(`Room "${roomName.trim()}" berhasil dibuat! 🎧`);
        setTimeout(() => {
          location.href = `sirkel-room.html?room=${encodeURIComponent(roomName.trim())}`;
        }, 500);
      }
      return;
    }

    // Join by code button
    const joinByCode = event.target.closest('#joinByCode');
    if (joinByCode) {
      const codeInput = document.getElementById('roomCode');
      const code = (codeInput?.value || '').trim();
      if (!code) {
        say('Masukkan kode room terlebih dahulu');
        return;
      }
      say(`Bergabung ke room dengan kode ${code}...`);
      setTimeout(() => {
        location.href = `sirkel-room.html?code=${encodeURIComponent(code)}`;
      }, 500);
      return;
    }
  });

  // Filter chips in sirkelDiscover
  document.addEventListener('click', event => {
    const chip = event.target.closest('.sirkel-filter-chips .room-filter[data-room-filter]:not([data-room-filter="switch"])');
    if (!chip) return;
    document.querySelectorAll('.sirkel-filter-chips .room-filter').forEach(c => c.classList.remove('active'));
    chip.classList.add('active');
    const filter = chip.dataset.roomFilter;
    document.querySelectorAll('.public-room-wrap').forEach(wrap => {
      if (filter === 'all' || wrap.dataset.roomCategory === filter) {
        wrap.classList.remove('d-none');
      } else {
        wrap.classList.add('d-none');
      }
    });
  });

  // Search in sirkelDiscover
  const searchInput = document.getElementById('sirkelSearch');
  searchInput?.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    let count = 0;
    document.querySelectorAll('.public-room-wrap').forEach(wrap => {
      const match = !q || (wrap.dataset.roomSearch || '').toLowerCase().includes(q);
      wrap.classList.toggle('d-none', !match);
      if (match) count++;
    });
    const noResult = document.getElementById('sirkelNoResult');
    if (noResult) noResult.classList.toggle('d-none', count > 0);
  });

  // Check URL parameters for room name
  const urlParams = new URLSearchParams(location.search);
  const customRoom = urlParams.get('room');
  const customSongParam = urlParams.get('song');

  // Initial page view trigger
  if (fileName === 'sirkel.html' || fileName === 'sirkel') {
    showView('sirkelChoose');
  } else if (fileName === 'sirkel-sendiri.html') {
    showView('sirkelMine');
  } else if (fileName === 'sirkel-room.html') {
    const roomTitle = customRoom || 'Kost Mamang';
    const roomHost = urlParams.get('host') || '@dimas (kamu)';
    const roomCode = urlParams.get('code') || '#KOST-MAMANG';
    const roomMembers = urlParams.get('members') || '4 Member';
    const roomListeners = roomMembers.match(/\d+/)?.[0] || '4';
    const initialSong = customSongParam || 'Evaluasi - Hindia';
    const parsed = parseRoomSong(initialSong);

    const codeEl = document.getElementById('roomCodeLabel');
    if (codeEl) codeEl.textContent = roomCode;
    const ownerEl = document.getElementById('roomOwnerLabel');
    if (ownerEl) ownerEl.textContent = roomHost;
    const memberEl = document.getElementById('roomMemberMeta');
    if (memberEl) memberEl.textContent = roomMembers;

    syncRoomInfo(roomTitle, `Host: ${roomHost}`, roomTitle.substring(0, 2).toUpperCase(), `${parsed.title} · ${parsed.artist}`, roomListeners);
    syncRoomQueueForActiveSong(parsed.display, roomHost);
    showView('sirkelRoom');
    playRoomTrack(parsed.display);
  } else if (customRoom) {
    const customHost = urlParams.get('host') || '@hapisganteng';
    const customSong = customSongParam || 'Peradaban - Feast';
    const customListeners = urlParams.get('listeners') || '42';
    const initials = customHost.replace(/^@/, '').substring(0, 2).toUpperCase() || 'HA';
    const parsed = parseRoomSong(customSong);

    const codeEl = document.getElementById('roomCodeLabel');
    if (codeEl) codeEl.textContent = '#' + customRoom.toUpperCase().replace(/[^A-Z0-9]+/g, '-').replace(/^-|-$/g, '');
    const ownerEl = document.getElementById('roomOwnerLabel');
    if (ownerEl) ownerEl.textContent = customHost;
    const memberEl = document.getElementById('roomMemberMeta');
    if (memberEl) memberEl.textContent = `${customListeners} Pendengar`;

    syncRoomInfo(customRoom, customHost, initials, `${parsed.title} · ${parsed.artist}`, customListeners);
    syncRoomQueueForActiveSong(parsed.display, customHost);
    showView('sirkelRoom');
    playRoomTrack(parsed.display);
  } else {
    showView('sirkelDiscover');
  }
})();
