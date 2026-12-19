(() => {
  "use strict";

  const STORAGE_KEY = "tripleshorts.urls.v1";
  const SETTINGS_KEY = "tripleshorts.settings.v2";
  const SAMPLE_URLS = [
    "https://www.youtube.com/shorts/nNbUePyyk3M",
    "https://www.youtube.com/shorts/8QLWAtLpA9Q",
    "https://www.youtube.com/shorts/-FQWOqhoIFI"
  ];
  const slots = [0, 1, 2].map(index => ({
    index,
    player: null,
    videoId: null,
    ready: false,
    loop: true,
    muted: false,
    volume: 100,
    pendingStart: false,
    pendingRestart: false
  }));

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const urlInputs = slots.map(slot => $("#url" + (slot.index + 1)));


  function applyShareParameter() {
    const shared = new URLSearchParams(window.location.search).get("s");
    if (!shared) return;
    const ids = shared.split(",");
    if (ids.length > 3 || ids.some(id => !/^[a-zA-Z0-9_-]{11}$/.test(id))) {
      setStatus("INVALID SHARE URL");
      setError(0, "?s= の動画IDを確認してください（最大3本・各11文字）。");
      return;
    }
    ids.forEach((id, index) => {
      urlInputs[index].value = "https://www.youtube.com/shorts/" + id;
      slots[index].videoId = id;
    });
    saveUrls();
    window.__tripleShortsShareIds = ids;
  }

  function loadSharedPlayers() {
    const ids = window.__tripleShortsShareIds;
    if (!Array.isArray(ids)) return;
    ids.forEach((id, index) => createPlayer(index, id));
    setStatus("SHARED SHORTS LOADED");
  }

  function setStatus(message) {
    $("#playerStatus").textContent = message;
  }

  function setSlotState(index, message) {
    $("#state" + index).textContent = message;
  }

  function setError(index, message) {
    $("#error" + index).textContent = message || "";
  }

  function parseYouTubeUrl(raw) {
    let url;
    try {
      url = new URL(raw.trim());
    } catch {
      throw new Error("URLの形式を確認してください。");
    }

    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (!["youtube.com", "m.youtube.com", "music.youtube.com", "youtu.be"].includes(host)) {
      throw new Error("YouTubeのURLを入力してください。");
    }

    let id = "";
    if (host === "youtu.be") {
      id = url.pathname.split("/").filter(Boolean)[0] || "";
    } else if (url.pathname === "/watch") {
      id = url.searchParams.get("v") || "";
    } else {
      const parts = url.pathname.split("/").filter(Boolean);
      if (["shorts", "embed", "live", "v"].includes(parts[0])) id = parts[1] || "";
    }

    if (!/^[a-zA-Z0-9_-]{11}$/.test(id)) {
      throw new Error("動画IDを読み取れません。Shortsまたは通常動画の共有URLを使ってください。");
    }
    return id;
  }

  function saveUrls() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(urlInputs.map(input => input.value.trim())));
      $("#saveIndicator").textContent = "この端末に保存済み";
    } catch {
      $("#saveIndicator").textContent = "保存できませんでした";
    }
  }

  function saveSettings() {
    const settings = slots.map(slot => ({
      loop: slot.loop,
      muted: slot.muted,
      volume: slot.volume
    }));
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* storage may be unavailable */ }
  }

  function restoreLocalData() {
    try {
      const urls = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (Array.isArray(urls)) urls.slice(0, 3).forEach((value, index) => {
        if (typeof value === "string") urlInputs[index].value = value;
      });
      const settings = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null");
      if (Array.isArray(settings)) settings.slice(0, 3).forEach((item, index) => {
        if (!item || typeof item !== "object") return;
        const slot = slots[index];
        slot.loop = item.loop !== false;
        slot.muted = item.muted === true;
        slot.volume = Number.isFinite(item.volume) ? Math.max(0, Math.min(100, item.volume)) : 100;
        $('[data-loop="' + index + '"]').checked = slot.loop;
        $('[data-mute="' + index + '"]').checked = slot.muted;
        $('[data-volume="' + index + '"]').value = String(slot.volume);
        $("#volumeValue" + index).textContent = slot.volume + "%";
      });
    } catch { /* ignore malformed or unavailable local storage */ }
  }

  function updateControls(index) {
    const slot = slots[index];
    const card = $('.player-card[data-player="' + index + '"]');
    $$(".individual-play,.individual-pause", card).forEach(button => { button.disabled = !slot.ready; });
    $("#empty" + index).hidden = Boolean(slot.videoId);
  }

  function createPlayer(index, videoId) {
    const slot = slots[index];
    if (slot.player && typeof slot.player.destroy === "function") {
      try { slot.player.destroy(); } catch { /* player may already be gone */ }
    }
    slot.player = null;
    slot.videoId = videoId;
    slot.ready = false;
    slot.pendingStart = false;
    slot.pendingRestart = false;
    setError(index, "");
    setSlotState(index, "読み込み中");
    updateControls(index);

    if (!window.YT || !window.YT.Player) {
      setError(index, "YouTubeプレイヤーを読み込めません。通信状態を確認してください。");
      setSlotState(index, "API未接続");
      return;
    }

    slot.player = new YT.Player("player" + index, {
      width: "100%",
      height: "100%",
      videoId,
      playerVars: {
        autoplay: 0,
        controls: 1,
        playsinline: 1,
        rel: 0,
        loop: 0,
        enablejsapi: 1,
        origin: window.location.origin
      },
      events: {
        onReady: event => {
          slot.ready = true;
          event.target.setVolume(slot.volume);
          if (slot.muted) event.target.mute(); else event.target.unMute();
          setSlotState(index, "再生準備完了");
          updateControls(index);
          if (slot.pendingRestart) {
            slot.pendingRestart = false;
            slot.pendingStart = false;
            event.target.seekTo(0, true);
            event.target.playVideo();
          } else if (slot.pendingStart) {
            slot.pendingStart = false;
            event.target.playVideo();
          }
        },
        onStateChange: event => {
          if (event.data === YT.PlayerState.PLAYING) setSlotState(index, "再生中");
          else if (event.data === YT.PlayerState.PAUSED) setSlotState(index, "一時停止");
          else if (event.data === YT.PlayerState.BUFFERING) setSlotState(index, "バッファ中");
          else if (event.data === YT.PlayerState.ENDED) {
            if (slot.loop) {
              event.target.seekTo(0, true);
              event.target.playVideo();
            } else setSlotState(index, "再生終了");
          } else if (event.data === YT.PlayerState.CUED) setSlotState(index, "再生準備完了");
        },
        onError: event => {
          const messages = {
            2: "動画IDまたはURLが無効です。",
            5: "HTML5プレイヤーで再生できません。",
            100: "動画が削除されたか、非公開です。",
            101: "この動画は埋め込み再生できません。",
            150: "この動画は埋め込み再生できません。",
            153: "プレイヤーの参照元を確認できません。ページを再読み込みしてください。"
          };
          setError(index, messages[event.data] || "YouTubeで再生エラーが発生しました（" + event.data + "）。");
          setSlotState(index, "再生エラー");
        }
      }
    });
  }

  function loadSlot(index) {
    const raw = urlInputs[index].value.trim();
    if (!raw) {
      setError(index, "先にYouTube URLを入力してください。");
      return false;
    }
    let videoId;
    try { videoId = parseYouTubeUrl(raw); }
    catch (error) {
      setError(index, error.message);
      setSlotState(index, "URLエラー");
      return false;
    }
    saveUrls();
    createPlayer(index, videoId);
    return true;
  }

  function playSlot(index) {
    const slot = slots[index];
    if (!slot.videoId) {
      if (!loadSlot(index)) return;
    }
    if (slot.ready && slot.player) slot.player.playVideo();
    else slot.pendingStart = true;
  }

  function restartAll() {
    let loaded = 0;
    slots.forEach((slot, index) => {
      const raw = urlInputs[index].value.trim();
      if (!raw) return;
      try {
        const requestedId = parseYouTubeUrl(raw);
        if (requestedId !== slot.videoId) {
          createPlayer(index, requestedId);
          loaded++;
        }
      } catch (error) {
        setError(index, error.message);
        setSlotState(index, "URLエラー");
      }
    });
    const available = slots.filter((slot, index) => slot.videoId && urlInputs[index].value.trim());
    if (!available.length) {
      setStatus("URLを入力してください");
      return;
    }
    // Keep these calls inside the click gesture so browsers can honor playback requests.
    available.forEach(slot => {
      if (slot.ready && slot.player) {
        slot.pendingStart = false;
        slot.player.seekTo(0, true);
        slot.player.playVideo();
      } else {
        slot.pendingStart = false;
        slot.pendingRestart = true;
      }
    });
    setStatus(loaded ? "LOADING FROM BEGINNING" : "RESTART REQUEST SENT");
  }

  function pauseAll() {
    slots.forEach(slot => {
      slot.pendingStart = false;
      slot.pendingRestart = false;
      if (slot.ready && slot.player) slot.player.pauseVideo();
    });
    setStatus("PAUSED");
  }

  function setVolume(index, value) {
    const slot = slots[index];
    slot.volume = Number(value);
    $("#volumeValue" + index).textContent = slot.volume + "%";
    if (slot.player && slot.ready) {
      slot.player.setVolume(slot.volume);
      if (slot.volume > 0 && slot.muted) {
        slot.muted = false;
        $('[data-mute="' + index + '"]').checked = false;
        slot.player.unMute();
      }
    }
    saveSettings();
  }

  function setMuted(index, muted) {
    const slot = slots[index];
    slot.muted = muted;
    if (slot.player && slot.ready) {
      if (muted) slot.player.mute(); else slot.player.unMute();
    }
    saveSettings();
  }

  function setLoop(index, loop) {
    slots[index].loop = loop;
    saveSettings();
  }

  function loadSamples() {
    SAMPLE_URLS.forEach((url, index) => { urlInputs[index].value = url; });
    saveUrls();
    slots.forEach((slot, index) => loadSlot(index));
    setStatus("SAMPLE VIDEOS LOADED");
  }

  function clearAll() {
    slots.forEach((slot, index) => {
      if (slot.player && typeof slot.player.destroy === "function") {
        try { slot.player.destroy(); } catch { /* ignore */ }
      }
      slot.player = null;
      slot.videoId = null;
      slot.ready = false;
      slot.pendingStart = false;
      urlInputs[index].value = "";
      setError(index, "");
      setSlotState(index, "未読み込み");
      updateControls(index);
    });
    try { localStorage.removeItem(STORAGE_KEY); } catch { /* ignore */ }
    $("#saveIndicator").textContent = "URLを消去しました";
    setStatus("READY TO PLAY");
  }

  function bindEvents() {
    urlInputs.forEach((input, index) => {
      input.addEventListener("input", saveUrls);
      input.addEventListener("keydown", event => {
        if (event.key === "Enter") loadSlot(index);
      });
      $('.load-button[data-load="' + index + '"]').addEventListener("click", () => loadSlot(index));
      $('.individual-play[data-player="' + index + '"]').addEventListener("click", () => playSlot(index));
      $('.individual-pause[data-player="' + index + '"]').addEventListener("click", () => {
        slots[index].pendingStart = false;
        if (slots[index].player && slots[index].ready) slots[index].player.pauseVideo();
      });
      $('[data-volume="' + index + '"]').addEventListener("input", event => setVolume(index, event.target.value));
      $('[data-mute="' + index + '"]').addEventListener("change", event => setMuted(index, event.target.checked));
      $('[data-loop="' + index + '"]').addEventListener("change", event => setLoop(index, event.target.checked));
    });
    $("#playAll").addEventListener("click", restartAll);
    $("#pauseAll").addEventListener("click", pauseAll);
    $("#sampleButton").addEventListener("click", loadSamples);
    $("#clearButton").addEventListener("click", clearAll);
  }

  function startWhenApiReady() {
    if (window.YT && window.YT.Player) {
      setStatus("READY TO PLAY");
      loadSharedPlayers();
      return;
    }
    window.onYouTubeIframeAPIReady = () => {
      setStatus("READY TO PLAY");
      if (Array.isArray(window.__tripleShortsShareIds)) loadSharedPlayers();
      else slots.forEach((slot, index) => {
        if (slot.videoId && !slot.player) createPlayer(index, slot.videoId);
      });
    };
    // If the API script was blocked, leave the UI usable and explain the issue on load.
    window.setTimeout(() => {
      if (!window.YT || !window.YT.Player) {
        setStatus("YOUTUBE API UNAVAILABLE");
        slots.forEach((slot, index) => {
          if (urlInputs[index].value.trim()) setError(index, "YouTube APIを読み込めません。広告ブロッカーやネットワーク設定を確認してください。");
        });
      }
    }, 12000);
  }

  restoreLocalData();
  applyShareParameter();
  bindEvents();
  startWhenApiReady();
})();
