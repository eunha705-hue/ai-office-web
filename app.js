/* AI 비서실 대시보드 — 피클 AI × 메타 뮤즈
 * 비밀값 없음. config.js의 RELAY_URL / GOOGLE_CLIENT_ID 만 채우면 됩니다.
 */
(function () {
  "use strict";

  var CFG = window.AI_OFFICE_CONFIG || {};
  var RELAY = String(CFG.RELAY_URL || "").replace(/\/+$/, "");
  var CLIENT_ID = String(CFG.GOOGLE_CLIENT_ID || "");

  var SESSION_KEY = "ai_office_session";
  var EMAIL_KEY = "ai_office_email";
  var TURNS_KEY = "ai_office_turns";
  var MODE_KEY = "ai_office_mode";

  var OFFICE_POLL_MS = 25000;
  var CHAT_POLL_MS = 28000;

  var state = {
    token: sessionStorage.getItem(SESSION_KEY) || "",
    email: sessionStorage.getItem(EMAIL_KEY) || "",
    tab: "office",
    target: "pickle",
    mode: sessionStorage.getItem(MODE_KEY) || "meeting",
    turns: parseInt(sessionStorage.getItem(TURNS_KEY) || "4", 10) || 4,
    feed: [],
    officeItems: [],
    hiddenMeetings: {},
    hiddenIds: {},
    timers: {},
    busy: false
  };

  var $ = function (id) { return document.getElementById(id); };

  /* ---------------------------------------------------------------- 공통 */

  function toast(message) {
    var el = $("toast");
    el.textContent = message;
    el.hidden = false;
    clearTimeout(el._t);
    el._t = setTimeout(function () { el.hidden = true; }, 2600);
  }

  function api(path, options) {
    options = options || {};
    if (!RELAY) return Promise.reject(new Error("RELAY_URL_MISSING"));
    var headers = {};
    if (options.body) headers["Content-Type"] = "application/json";
    if (state.token) headers.Authorization = "Bearer " + state.token;
    return fetch(RELAY + path, {
      method: options.method || "GET",
      headers: headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
      cache: "no-store"
    }).then(function (res) {
      if (res.status === 401) {
        logout("세션이 만료됐어요. 다시 로그인해 주세요.");
        var err = new Error("UNAUTHORIZED");
        err.handled = true;
        throw err;
      }
      if (!res.ok) {
        return res.text().then(function (text) {
          var err = new Error("HTTP " + res.status + " " + text.slice(0, 200));
          err.status = res.status;
          err.body = text;
          throw err;
        });
      }
      return res.json();
    });
  }

  function hhmm(iso) {
    if (!iso) return "";
    var date = new Date(iso);
    if (isNaN(date.getTime())) return "";
    return String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  /* ---------------------------------------------------------------- 로그인 */

  function setHint(text, isError) {
    var hint = $("loginHint");
    if (!hint) return;
    hint.textContent = text;
    hint.classList.toggle("is-error", !!isError);
  }

  function logout(message) {
    state.token = "";
    state.email = "";
    sessionStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(EMAIL_KEY);
    stopTimers();
    $("appView").hidden = true;
    $("loginView").hidden = false;
    $("logoutBtn").hidden = true;
    if (message) setHint(message, true);
    else setHint("구글 계정으로 로그인해 주세요.", false);
    initGoogle();
  }

  function showApp() {
    $("loginView").hidden = true;
    $("appView").hidden = false;
    $("logoutBtn").hidden = false;
    applyTab(state.tab);
    refreshAll();
    startTimers();
  }

  function handleCredential(response) {
    if (!response || !response.credential) return;
    setHint("로그인 확인 중…", false);
    api("/api/auth/google", { method: "POST", body: { id_token: response.credential } })
      .then(function (data) {
        if (!data || !data.token) throw new Error("NO_TOKEN");
        state.token = data.token;
        state.email = data.email || "";
        sessionStorage.setItem(SESSION_KEY, state.token);
        sessionStorage.setItem(EMAIL_KEY, state.email);
        setHint("", false);
        showApp();
      })
      .catch(function (err) {
        if (err && err.handled) return;
        var message = "로그인에 실패했어요. 잠시 후 다시 시도해 주세요.";
        if (err && err.status === 403) message = "이 계정은 허용 목록에 없어요. 허용된 구글 계정으로 로그인해 주세요.";
        if (err && err.status === 503) message = "서버에 GOOGLE_CLIENT_ID가 아직 설정되지 않았어요.";
        setHint(message, true);
      });
  }

  var googleReady = false;
  function initGoogle() {
    if (googleReady || !CLIENT_ID) return;
    var script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = function () {
      try {
        google.accounts.id.initialize({
          client_id: CLIENT_ID,
          callback: handleCredential,
          auto_select: false,
          cancel_on_tap_outside: true
        });
        google.accounts.id.renderButton($("gsiButton"), {
          theme: "outline",
          size: "large",
          shape: "pill",
          text: "signin_with",
          logo_alignment: "left",
          locale: "ko",
          width: 300
        });
        googleReady = true;
      } catch (e) {
        setHint("구글 로그인 버튼을 불러오지 못했어요.", true);
      }
    };
    script.onerror = function () {
      setHint("구글 로그인 스크립트를 불러오지 못했어요. 네트워크를 확인해 주세요.", true);
    };
    document.head.appendChild(script);
  }

  /* ---------------------------------------------------------------- 탭 */

  function applyTab(tab) {
    state.tab = tab;
    var tabs = document.querySelectorAll(".tab");
    Array.prototype.forEach.call(tabs, function (btn) {
      var on = btn.getAttribute("data-tab") === tab;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
    });
    $("officePanel").hidden = tab !== "office";
    $("chatPanel").hidden = tab !== "chat";
    if (tab === "office") refreshOffice();
    else refreshChat();
  }

  /* ---------------------------------------------------------------- 폴링 */

  function startTimers() {
    stopTimers();
    state.timers.office = setInterval(function () {
      if (state.tab === "office" && !document.hidden) refreshOffice();
    }, OFFICE_POLL_MS);
    state.timers.chat = setInterval(function () {
      if (state.tab === "chat" && !document.hidden) refreshChat();
    }, CHAT_POLL_MS);
  }

  function stopTimers() {
    Object.keys(state.timers).forEach(function (key) {
      clearInterval(state.timers[key]);
      delete state.timers[key];
    });
  }

  function refreshAll() {
    if (state.tab === "office") refreshOffice();
    else refreshChat();
  }

  /* ---------------------------------------------------------------- 탭 1: 비서실 지시 */

  function refreshOffice() {
    if (!state.token) return;
    Promise.all([
      api("/api/muse-chat/replies?limit=40"),
      api("/api/muse-chat/pending?limit=50")
    ])
      .then(function (results) {
        var replies = (results[0] && results[0].items) || [];
        var pending = (results[1] && results[1].items) || [];
        var single = replies
          .filter(function (item) { return !item.meeting_id; })
          .concat(pending.filter(function (item) { return !item.meeting_id; }));
        single.sort(function (a, b) {
          return String(b.created_at).localeCompare(String(a.created_at));
        });
        state.officeItems = single.slice(0, 12);
        renderOffice();
      })
      .catch(function (err) {
        if (err && (err.handled || err.message === "RELAY_URL_MISSING")) return;
        $("officeStatus").textContent = "답변을 불러오지 못했어요. 잠시 후 다시 시도합니다.";
        $("officeStatus").className = "status-line is-warn";
      });
  }

  function stripMeetingHeader(text) {
    var value = String(text || "");
    var match = value.match(/^\[자동 회의 \d+\/\d+\]\s*주제:[^\n]*\n*/);
    if (match) return value.slice(match[0].length).trim();
    return value.trim();
  }

  function renderOffice() {
    var list = $("officeReplies");
    list.innerHTML = "";

    if (!state.officeItems.length) {
      var empty = el("p", "empty-state", "아직 주고받은 지시가 없어요.\n대상을 고르고 첫 질문을 보내 보세요.");
      empty.style.whiteSpace = "pre-line";
      list.appendChild(empty);
      setOfficeStatus(false);
      return;
    }

    var toAck = [];
    state.officeItems.forEach(function (item) {
      var isPickle = item.source === "pickle";
      var card = el("div", "reply-card " + (isPickle ? "pickle" : "muse"));

      var meta = el("div", "reply-meta");
      meta.appendChild(el("span", "who", isPickle ? "피클 AI" : "메타 뮤즈"));
      meta.appendChild(el("span", "", hhmm(item.replied_at || item.created_at)));
      card.appendChild(meta);

      var question = el("p", "question", stripMeetingHeader(item.message));
      card.appendChild(question);

      if (item.status === "done" && item.reply) {
        card.appendChild(el("p", "answer", item.reply));
        if (!item.acked) toAck.push(item.id);
      } else {
        card.appendChild(el("p", "pending", "답변을 기다리는 중…"));
      }

      list.appendChild(card);
    });

    setOfficeStatus(hasPendingOffice());

    if (toAck.length) {
      api("/api/muse-chat/ack", { method: "POST", body: { ids: toAck } }).catch(function () {});
    }
  }

  function hasPendingOffice() {
    return state.officeItems.some(function (i) { return i.status === "pending"; });
  }

  function setOfficeStatus(live) {
    var status = $("officeStatus");
    if (live) {
      status.textContent = "답변을 기다려요 · 25초마다 새 답을 확인합니다.";
      status.className = "status-line is-live";
    } else {
      status.textContent = "마지막 확인 " + hhmm(new Date().toISOString()) + " · 25초마다 새 답을 확인합니다.";
      status.className = "status-line";
    }
  }

  function sendOffice(event) {
    event.preventDefault();
    var input = $("officeInput");
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    var btn = $("officeForm").querySelector(".send-btn");
    btn.disabled = true;
    api("/api/muse-chat/send", {
      method: "POST",
      body: { message: text, source: state.target, meeting_turns: 1 }
    })
      .then(function () {
        input.value = "";
        toast(state.target === "pickle" ? "피클 AI에게 보냈어요" : "메타 뮤즈에게 보냈어요");
        refreshOffice();
      })
      .catch(function (err) {
        if (err && err.handled) return;
        toast("보내지 못했어요. 잠시 후 다시 시도해 주세요.");
      })
      .then(function () { btn.disabled = false; });
  }

  /* ---------------------------------------------------------------- 탭 2: 에이전트 채팅방 */

  function refreshChat() {
    if (!state.token) return;
    api("/api/agent-chat/feed?limit=100")
      .then(function (data) {
        state.feed = (data && data.items) || [];
        renderChat();
      })
      .catch(function (err) {
        if (err && (err.handled || err.message === "RELAY_URL_MISSING")) return;
        $("chatStatus").textContent = "대화를 불러오지 못했어요. 잠시 후 다시 시도합니다.";
        $("chatStatus").className = "status-line is-warn";
      });
  }

  function meetingLastTurns(items) {
    var map = {};
    items.forEach(function (item) {
      if (!item.meeting_id) return;
      var prev = map[item.meeting_id];
      if (!prev || (item.turn_index || 0) > (prev.turn_index || 0)) map[item.meeting_id] = item;
    });
    return map;
  }

  function targetLabel(source) {
    return source === "pickle" ? "피클AI" : "메타 뮤즈";
  }

  function aiClass(source) {
    return source === "pickle" ? "pickle" : "muse";
  }

  function aiName(source) {
    return source === "pickle" ? "피클 AI" : "메타 뮤즈";
  }

  function aiAvatar(source) {
    return source === "pickle" ? "🤖" : "🎭";
  }

  function renderChat() {
    var feedEl = $("chatFeed");
    feedEl.innerHTML = "";

    var items = state.feed.filter(function (item) {
      if (state.hiddenIds[item.id]) return false;
      if (item.meeting_id && state.hiddenMeetings[item.meeting_id]) return false;
      return true;
    });

    if (!items.length) {
      var empty = el("p", "empty-state", "아직 대화가 없어요.\n아래에서 1회 질문을 보내거나 🤝 자동 회의를 시작해 보세요.");
      empty.style.whiteSpace = "pre-line";
      feedEl.appendChild(empty);
      setChatStatus();
      return;
    }

    var lastTurns = meetingLastTurns(state.feed);
    var endedMeetings = {};

    items.forEach(function (item) {
      var isRelay = !!item.meeting_id && (item.turn_index || 0) >= 2;
      var turnLabel = item.meeting_id
        ? (item.turn_index || 1) + "/" + (item.max_turns || 1)
        : "";

      if (isRelay) {
        var badgeText = item.status === "pending"
          ? "🤝 회의 " + turnLabel + " · " + targetLabel(item.source) + "에게 전달 중"
          : "🤝 회의 " + turnLabel + " · " + targetLabel(item.source) + " 답변 도착";
        feedEl.appendChild(el("div", "relay-badge" + (item.status === "done" ? " is-done" : ""), badgeText));
      } else {
        // 사용자 말풍선 (오른쪽 · 노랑)
        var mine = el("div", "msg me");
        var mineWrap = el("div", "bubble-wrap");
        mineWrap.appendChild(el("div", "bubble user", stripMeetingHeader(item.message)));
        mineWrap.appendChild(el("span", "time", hhmm(item.created_at)));
        mine.appendChild(mineWrap);
        feedEl.appendChild(mine);
      }

      // AI 말풍선 (왼쪽 · 민트/연보라)
      var side = aiClass(item.source);
      var msg = el("div", "msg");
      msg.appendChild(el("div", "avatar " + side, aiAvatar(item.source)));

      var wrap = el("div", "bubble-wrap");
      var name = el("div", "bubble-name");
      name.appendChild(el("span", "", aiName(item.source)));
      if (turnLabel) name.appendChild(el("span", "turn-badge", turnLabel));
      wrap.appendChild(name);

      if (item.status === "done" && item.reply) {
        wrap.appendChild(el("div", "bubble " + side, item.reply));
        wrap.appendChild(el("span", "time", hhmm(item.replied_at || item.created_at)));
      } else {
        var typing = el("div", "bubble " + side + " typing");
        typing.appendChild(el("span", "", "답변 준비 중"));
        var dots = el("span", "dots");
        dots.appendChild(el("i"));
        dots.appendChild(el("i"));
        dots.appendChild(el("i"));
        typing.appendChild(dots);
        wrap.appendChild(typing);
      }

      msg.appendChild(wrap);
      feedEl.appendChild(msg);

      // 회의 종료 표시
      var meetingId = item.meeting_id;
      if (meetingId && !endedMeetings[meetingId]) {
        var last = lastTurns[meetingId];
        if (last && last.id === item.id && last.status === "done") {
          endedMeetings[meetingId] = true;
          feedEl.appendChild(el("div", "relay-badge is-end", "🏁 회의 " + (last.max_turns || "") + "턴 종료"));
        }
      }
    });

    setChatStatus();
  }

  function setChatStatus() {
    var status = $("chatStatus");
    var pending = state.feed.filter(function (i) { return i.status === "pending"; });
    if (pending.length) {
      var next = pending[0];
      status.textContent = "다음 답변을 기다려요 · " + aiName(next.source);
      status.className = "status-line is-live";
    } else {
      status.textContent = "다음 답변을 기다려요";
      status.className = "status-line";
    }
  }

  function sendChat(event) {
    event.preventDefault();
    var input = $("chatInput");
    var text = input.value.trim();
    if (!text) { input.focus(); return; }
    var isMeeting = state.mode === "meeting";
    var body = {
      message: text,
      source: isMeeting ? "web" : "pickle",
      meeting_turns: isMeeting ? state.turns : 1
    };
    var btn = $("chatForm").querySelector(".send-btn");
    btn.disabled = true;
    api("/api/muse-chat/send", { method: "POST", body: body })
      .then(function () {
        input.value = "";
        autosize(input);
        toast(isMeeting ? "자동 회의 " + state.turns + "턴을 시작했어요" : "질문을 보냈어요");
        refreshChat();
      })
      .catch(function (err) {
        if (err && err.handled) return;
        toast("보내지 못했어요. 잠시 후 다시 시도해 주세요.");
      })
      .then(function () { btn.disabled = false; });
  }

  function autosize(textarea) {
    textarea.style.height = "auto";
    textarea.style.height = Math.min(textarea.scrollHeight, 120) + "px";
  }

  function tidy() {
    var hidden = 0;
    var lastTurns = meetingLastTurns(state.feed);
    state.feed.forEach(function (item) {
      if (item.status !== "done") return;
      if (item.meeting_id) {
        var last = lastTurns[item.meeting_id];
        if (last && last.status === "done") {
          state.hiddenMeetings[item.meeting_id] = true;
          hidden += 1;
        }
      } else {
        state.hiddenIds[item.id] = true;
        hidden += 1;
      }
    });
    renderChat();
    toast(hidden ? "끝난 대화를 화면에서 접었어요" : "접을 대화가 없어요");
  }

  function undo() {
    state.hiddenMeetings = {};
    state.hiddenIds = {};
    renderChat();
    toast("다시 펼쳤어요");
  }

  /* ---------------------------------------------------------------- 초기화 */

  function bind() {
    document.querySelectorAll(".tab").forEach(function (btn) {
      btn.addEventListener("click", function () { applyTab(btn.getAttribute("data-tab")); });
    });

    document.querySelectorAll(".target-picker .chip").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.target = btn.getAttribute("data-target");
        document.querySelectorAll(".target-picker .chip").forEach(function (other) {
          other.classList.toggle("is-active", other === btn);
        });
      });
    });

    document.querySelectorAll(".mode-toggle button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.mode = btn.getAttribute("data-mode");
        sessionStorage.setItem(MODE_KEY, state.mode);
        document.querySelectorAll(".mode-toggle button").forEach(function (other) {
          other.classList.toggle("is-active", other === btn);
        });
        $("turnPills").classList.toggle("is-hidden", state.mode !== "meeting");
      });
    });

    document.querySelectorAll("#turnPills button").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.turns = parseInt(btn.getAttribute("data-turns"), 10) || 4;
        sessionStorage.setItem(TURNS_KEY, String(state.turns));
        document.querySelectorAll("#turnPills button").forEach(function (other) {
          other.classList.toggle("is-active", other === btn);
        });
      });
    });

    $("officeForm").addEventListener("submit", sendOffice);
    $("chatForm").addEventListener("submit", sendChat);
    $("tidyBtn").addEventListener("click", tidy);
    $("undoBtn").addEventListener("click", undo);
    $("logoutBtn").addEventListener("click", function () { logout("로그아웃했어요."); });

    var chatInput = $("chatInput");
    chatInput.addEventListener("input", function () { autosize(chatInput); });
    chatInput.addEventListener("keydown", function (event) {
      if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        sendChat(event);
      }
    });
    $("officeInput").addEventListener("keydown", function (event) {
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        sendOffice(event);
      }
    });

    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) refreshAll();
    });

    // 저장된 선택 복원
    if (state.mode !== "meeting") {
      document.querySelectorAll(".mode-toggle button").forEach(function (btn) {
        btn.classList.toggle("is-active", btn.getAttribute("data-mode") === state.mode);
      });
      $("turnPills").classList.toggle("is-hidden", true);
    }
    document.querySelectorAll("#turnPills button").forEach(function (btn) {
      btn.classList.toggle("is-active", parseInt(btn.getAttribute("data-turns"), 10) === state.turns);
    });
  }

  function boot() {
    bind();

    if (!RELAY) {
      $("gsiButton").hidden = true;
      setHint("config.js의 RELAY_URL이 비어 있어요. Render 주소를 넣어 주세요.", true);
      return;
    }
    if (!CLIENT_ID) {
      $("gsiButton").hidden = true;
      setHint("config.js의 GOOGLE_CLIENT_ID가 비어 있어요. Google Cloud의 웹 클라이언트 ID를 넣어 주세요.", true);
      return;
    }

    if (state.token) {
      api("/api/agent-chat/feed?limit=1")
        .then(function () { showApp(); })
        .catch(function (err) {
          if (err && err.handled) return;
          logout("로그인이 만료됐어요. 다시 로그인해 주세요.");
        });
    } else {
      initGoogle();
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
