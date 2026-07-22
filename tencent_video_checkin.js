/**
 * 腾讯视频 VIP 每日签到提醒（Quantumult X）
 *
 * 腾讯签到所需的 uskey 由腾讯视频 App 临时生成，无法可靠跨天重放。
 * 本脚本只在定时任务触发时发送可点击通知，不收集或保存账号凭证。
 */

const TITLE = "腾讯视频签到提醒";
const SIGN_IN_URL = "https://film.video.qq.com/x/grade/";

if (typeof $request !== "undefined") {
  // 兼容用户尚未删除的旧 Rewrite：不修改请求，也不发送重复通知。
  console.log(`[${TITLE}] 已忽略旧的凭证捕获 Rewrite 请求。`);
  $done({});
} else {
  $notify(
    TITLE,
    "今天别忘了签到",
    "点击通知打开腾讯视频 VIP 成长页面",
    { "open-url": SIGN_IN_URL }
  );
  console.log(`[${TITLE}] 已发送可点击签到提醒。`);
  $done();
}
