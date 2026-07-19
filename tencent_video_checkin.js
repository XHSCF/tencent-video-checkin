/**
 * 腾讯视频 VIP 会员每日签到（Quantumult X）
 *
 * - Rewrite 模式：捕获本人账号发出的 CheckIn 请求，将认证字段保存到本机 $prefs。
 * - 定时任务模式：读取本机认证字段并执行签到。
 * - 本文件不包含 Cookie、Token、uskey 等账号凭证。
 */

const TITLE = "腾讯视频签到";
const PREF_KEY = "tencent_video_checkin.auth.v1";
const MAX_ATTEMPTS = 2;
const RETRY_DELAY_MS = 1200;
const CHECK_IN_URL =
  "https://vip.video.qq.com/rpc/trpc.new_task_system.task_system.TaskSystem/CheckIn?rpc_data=%7B%7D";

const DEFAULT_HEADERS = {
  Accept: "application/json, text/plain, */*",
  Origin: "https://film.video.qq.com",
  Referer: "https://film.video.qq.com/x/grade/",
};

if (typeof $request !== "undefined") {
  captureCredentials();
} else {
  runCheckIn()
    .catch((error) => {
      const message = safeMessage(error);
      notify("运行异常", message);
      log(`运行异常：${message}`);
    })
    .then(() => $done());
}

function captureCredentials() {
  const headers = $request.headers || {};
  const credential = {
    version: 1,
    cookie: getHeader(headers, "Cookie"),
    uskey: getHeader(headers, "uskey"),
    uskeyBusInfosInput: getHeader(headers, "uskey_bus_infos_input"),
    userAgent: getHeader(headers, "User-Agent"),
    origin: getHeader(headers, "Origin") || DEFAULT_HEADERS.Origin,
    referer: getHeader(headers, "Referer") || DEFAULT_HEADERS.Referer,
    savedAt: new Date().toISOString(),
  };

  const missing = [];
  if (!credential.cookie) missing.push("Cookie");
  if (!credential.uskey) missing.push("uskey");
  if (!credential.uskeyBusInfosInput) missing.push("uskey_bus_infos_input");

  if (missing.length > 0) {
    notify("凭证捕获不完整", `缺少：${missing.join("、")}`);
    log(`未保存凭证，缺少：${missing.join(", ")}`);
    $done({});
    return;
  }

  const saved = $prefs.setValueForKey(JSON.stringify(credential), PREF_KEY);
  if (saved) {
    notify("凭证保存成功", "以后可以由定时任务自动签到");
    log("认证字段已保存到 Quantumult X 本机。");
  } else {
    notify("凭证保存失败", "请检查 Quantumult X 权限后重试");
    log("$prefs.setValueForKey 返回失败。");
  }

  $done({});
}

async function runCheckIn() {
  const credential = loadCredentials();
  if (!credential) {
    notify("尚未获取凭证", "请先启用 Rewrite，并手动完成一次签到");
    return;
  }

  const headers = {
    ...DEFAULT_HEADERS,
    Cookie: credential.cookie,
    uskey: credential.uskey,
    uskey_bus_infos_input: credential.uskeyBusInfosInput,
    "User-Agent": credential.userAgent || "Mozilla/5.0",
    Origin: credential.origin || DEFAULT_HEADERS.Origin,
    Referer: credential.referer || DEFAULT_HEADERS.Referer,
    traceparent: createTraceparent(),
  };

  const requestOptions = {
    url: CHECK_IN_URL,
    method: "GET",
    headers,
  };

  const response = await fetchWithRetry(requestOptions);

  const statusCode = Number(response.statusCode || response.status || 0);
  const body = response.body || "";

  if (statusCode === 401 || statusCode === 403) {
    notify("登录凭证已失效", `HTTP ${statusCode}，请重新手动签到并捕获凭证`);
    return;
  }

  if (statusCode === 429) {
    notify("请求过于频繁", "服务器限制访问，请稍后再试");
    return;
  }

  if (statusCode < 200 || statusCode >= 300) {
    notify("请求失败", `HTTP ${statusCode || "未知"}`);
    log(`服务器返回非成功状态：${statusCode}，响应长度：${body.length}`);
    return;
  }

  let result;
  try {
    result = JSON.parse(body);
  } catch (_) {
    notify("响应解析失败", `HTTP ${statusCode}，正文不是有效 JSON`);
    log(`无法解析响应，响应长度：${body.length}`);
    return;
  }

  const rawMessage = String(result.err_msg || result.msg || "");
  const safeServerMessage = sanitizeServerMessage(rawMessage);
  if (Number(result.ret) === 0 && result.check_in_score !== undefined) {
    notify("签到成功", `本次获得 ${result.check_in_score} 点 V力值`);
    return;
  }

  if (
    Number(result.ret) === -2002 ||
    /已.*签|重复|已经.*完成|already|has\s+check(?:ed)?\s+in|check(?:ed)?\s+in/i.test(
      rawMessage
    )
  ) {
    notify("今日已签到", "服务器确认今日已完成签到");
    return;
  }

  if (/登录|未登录|凭证|cookie|token|uskey|失效|过期|auth/i.test(rawMessage)) {
    notify(
      "登录凭证可能失效",
      safeServerMessage || "请重新手动签到并捕获凭证"
    );
    return;
  }

  if (Number(result.ret) === 0) {
    notify("请求成功", safeServerMessage || "服务器未返回成长值");
    return;
  }

  notify(
    "签到失败",
    `ret=${result.ret ?? "未知"}${safeServerMessage ? `，${safeServerMessage}` : ""}`
  );
}

async function fetchWithRetry(options) {
  let lastError;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await $task.fetch(options);
      const statusCode = Number(response.statusCode || response.status || 0);
      const retryableStatus = statusCode === 429 || statusCode >= 500;

      if (retryableStatus && attempt < MAX_ATTEMPTS) {
        log(`HTTP ${statusCode}，将在短暂等待后重试。`);
        await delay(RETRY_DELAY_MS);
        continue;
      }

      return response;
    } catch (error) {
      lastError = error;
      if (attempt >= MAX_ATTEMPTS) throw error;
      log("网络请求失败，将在短暂等待后重试一次。");
      await delay(RETRY_DELAY_MS);
    }
  }

  throw lastError || new Error("请求失败");
}

function delay(milliseconds) {
  return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

function loadCredentials() {
  const raw = $prefs.valueForKey(PREF_KEY);
  if (!raw) return null;

  try {
    const value = JSON.parse(raw);
    if (!value.cookie || !value.uskey || !value.uskeyBusInfosInput) return null;
    return value;
  } catch (_) {
    return null;
  }
}

function getHeader(headers, targetName) {
  const target = targetName.toLowerCase();
  for (const name of Object.keys(headers)) {
    if (name.toLowerCase() === target) return String(headers[name] || "");
  }
  return "";
}

function createTraceparent() {
  return `00-${randomHex(32)}-${randomHex(16)}-01`;
}

function randomHex(length) {
  let output = "";
  while (output.length < length) {
    output += Math.floor(Math.random() * 0x100000000)
      .toString(16)
      .padStart(8, "0");
  }
  return output.slice(0, length);
}

function safeMessage(error) {
  const message = error && error.message ? error.message : String(error || "未知错误");
  return message.replace(/\s+/g, " ").slice(0, 160);
}

function sanitizeServerMessage(value) {
  return String(value || "")
    .replace(/https?:\/\/\S+/gi, "[已隐藏链接]")
    .replace(
      /\b(cookie|token|uskey|ticket|session|openid|userid|uin)\b\s*[:=]\s*[^\s|,;]+/gi,
      "$1=[已隐藏]"
    )
    .replace(/\b[1-9][0-9]{4,15}\b/g, "[已隐藏账号]")
    .replace(/\b[a-f0-9]{32,}\b/gi, "[已隐藏标识]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

function notify(subtitle, body) {
  $notify(TITLE, subtitle, body);
}

function log(message) {
  console.log(`[${TITLE}] ${message}`);
}
