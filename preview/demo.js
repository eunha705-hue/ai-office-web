/* 레이아웃 확인용 데모 — 실제 서비스 파일이 아닙니다. (배포 전 삭제) */
(function () {
  var isLoginPreview = location.search.indexOf("login") >= 0;
  if (isLoginPreview) {
    sessionStorage.removeItem("ai_office_session");
    sessionStorage.removeItem("ai_office_email");
    window.AI_OFFICE_CONFIG = { RELAY_URL: "https://preview.local", GOOGLE_CLIENT_ID: "" };
    return;
  }
  sessionStorage.setItem("ai_office_session", "demo");
  sessionStorage.setItem("ai_office_email", "eunha705@gmail.com");

  window.AI_OFFICE_CONFIG = { RELAY_URL: "https://preview.local", GOOGLE_CLIENT_ID: "preview.apps.googleusercontent.com" };

  var t = function (m, s, d) { return new Date(Date.UTC(2026, 11, 13, m, s)).toISOString().replace(".000Z", "Z"); };

  var meetingA = "m-a";
  var meetingB = "m-b";

  var feed = [
    {
      id: "a1", message: "[자동 회의 1/4] 주제: 주말 방문간호 홍보 문구\n\n주말 방문간호 홍보 문구를 짜 줘",
      source: "agent-room", status: "done",
      reply: "주말은 가족이 함께 있는 시간이라 '평일엔 못 뵀던 부모님'을 소재로 잡으면 좋아요.\n1안) 주말, 부모님 곁에 온동네가 있습니다\n2안) 병원 대신 집에서, 주말 돌봄\n3안) 전화 한 통이면 주말도 안심",
      created_at: t(0, 1), replied_at: t(0, 2), acked: true,
      meeting_id: meetingA, topic: "주말 방문간호 홍보 문구", turn_index: 1, max_turns: 4, turns_left: 3
    },
    {
      id: "a2", message: "[자동 회의 2/4] 주제: …", source: "pickle", status: "done",
      reply: "1안이 가장 좋습니다. 다만 '온동네'는 지역명이 약하니 '오남·진접'을 넣으면 검색 유입이 늘어요.\n수정안) 주말, 오남 부모님 곁에 온동네가 있습니다",
      created_at: t(0, 3), replied_at: t(0, 4), acked: true,
      meeting_id: meetingA, topic: "주말 방문간호 홍보 문구", turn_index: 2, max_turns: 4, turns_left: 2
    },
    {
      id: "a3", message: "[자동 회의 3/4] 주제: …", source: "agent-room", status: "done",
      reply: "블로그 제목과 인스타 첫 줄을 나눠 보면 좋아요.\n블로그: 주말에도 방문간호, 오남동에서 가장 가까운 돌봄\n인스타: 주말엔 전화 한 통이면 됩니다 🌿",
      created_at: t(0, 5), replied_at: t(0, 6), acked: true,
      meeting_id: meetingA, topic: "주말 방문간호 홍보 문구", turn_index: 3, max_turns: 4, turns_left: 1
    },
    {
      id: "a4", message: "[자동 회의 4/4] 주제: …", source: "pickle", status: "done",
      reply: "최종 문구는 이렇게 정리했습니다.\n\n· 블로그 제목: 주말에도 방문간호 — 오남동 온동네\n· 인스타 첫 줄: 주말엔 전화 한 통이면 됩니다\n· 해시태그: #오남동방문간호 #남양주방문요양 #주말돌봄",
      created_at: t(0, 7), replied_at: t(0, 8), acked: true,
      meeting_id: meetingA, topic: "주말 방문간호 홍보 문구", turn_index: 4, max_turns: 4, turns_left: 0
    },
    {
      id: "s1", message: "이번 주 인스타 업로드 요일 추천해 줘", source: "pickle", status: "done",
      reply: "화요일 오전 10시와 금요일 오후 7시를 추천해요. 화요일은 정보성 글, 금요일은 현장 사진이 반응이 좋았습니다.",
      created_at: t(1, 10), replied_at: t(1, 11), acked: false,
      meeting_id: null, topic: null, turn_index: null, max_turns: null, turns_left: null
    },
    {
      id: "b1", message: "[자동 회의 1/4] 주제: 12월 블로그 글감 4개\n\n12월 블로그 글감 4개만 뽑아 줘",
      source: "agent-room", status: "done",
      reply: "1) 겨울 낙상 예방 체크리스트 2) 방문요양 신청 절차 3) 어르신 독감 예방접종 안내 4) 연말 정산 의료비 공제",
      created_at: t(2, 20), replied_at: t(2, 21), acked: true,
      meeting_id: meetingB, topic: "12월 블로그 글감 4개", turn_index: 1, max_turns: 4, turns_left: 3
    },
    {
      id: "b2", message: "[자동 회의 2/4] 주제: …", source: "pickle", status: "done",
      reply: "2번(방문요양 신청 절차)을 1번으로 올리는 게 좋아요. 12월에 신청 문의가 가장 많습니다.",
      created_at: t(2, 22), replied_at: t(2, 23), acked: false,
      meeting_id: meetingB, topic: "12월 블로그 글감 4개", turn_index: 2, max_turns: 4, turns_left: 2
    },
    {
      id: "b3", message: "[자동 회의 3/4] 주제: …", source: "agent-room", status: "pending",
      reply: null,
      created_at: t(2, 24), replied_at: null, acked: false,
      meeting_id: meetingB, topic: "12월 블로그 글감 4개", turn_index: 3, max_turns: 4, turns_left: 1
    }
  ];

  var replies = feed.filter(function (i) { return !i.meeting_id && i.status === "done"; });

  window.fetch = function (url) {
    var body;
    if (url.indexOf("/api/agent-chat/feed") >= 0) body = { ok: true, count: feed.length, items: feed, open_meetings: [meetingB] };
    else if (url.indexOf("/api/muse-chat/replies") >= 0) body = { ok: true, count: replies.length, items: replies };
    else if (url.indexOf("/api/muse-chat/pending") >= 0) body = { ok: true, count: 0, items: [] };
    else if (url.indexOf("/api/muse-chat/ack") >= 0) body = { ok: true, acked: 0 };
    else if (url.indexOf("/api/auth/google") >= 0) body = { ok: true, token: "demo", email: "eunha705@gmail.com" };
    else body = { ok: true, items: [] };
    return Promise.resolve({ ok: true, status: 200, json: function () { return Promise.resolve(body); }, text: function () { return Promise.resolve(""); } });
  };
})();
